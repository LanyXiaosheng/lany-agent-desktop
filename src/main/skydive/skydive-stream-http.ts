import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { isLoopbackUrl } from './skydive-magpie'

type StreamResult = {
  status: number
  text: string
  errorBody?: string
}

function extractDeltaText(parsed: unknown): string {
  if (!parsed || typeof parsed !== 'object') {
    return ''
  }
  const choices = (parsed as { choices?: unknown }).choices
  if (!Array.isArray(choices) || choices.length === 0) {
    return ''
  }
  const first = choices[0] as {
    delta?: { content?: unknown }
    message?: { content?: unknown }
  }
  if (typeof first.delta?.content === 'string') {
    return first.delta.content
  }
  if (typeof first.message?.content === 'string') {
    return first.message.content
  }
  return ''
}

function consumeSseBuffer(
  buffer: string,
  onDelta: (chunk: string) => void
): { remainder: string; acc: string } {
  let acc = ''
  const lines = buffer.split(/\r?\n/u)
  const remainder = lines.pop() ?? ''
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line.startsWith('data:')) {
      continue
    }
    const payload = line.slice(5).trim()
    if (!payload || payload === '[DONE]') {
      continue
    }
    try {
      const piece = extractDeltaText(JSON.parse(payload))
      if (piece) {
        acc += piece
        onDelta(piece)
      }
    } catch {
      // Ignore partial or heartbeat SSE JSON payloads.
    }
  }
  return { remainder, acc }
}

/**
 * Stream an OpenAI-compatible `/chat/completions` SSE response, bypassing system proxy on loopback
 * hosts (Magpie/Ollama) and falling back cleanly when a gateway returns non-SSE JSON.
 */
export async function streamChatCompletion(input: {
  endpoint: string
  headers: Record<string, string>
  bodyJson: string
  timeoutMs: number
  signal?: AbortSignal
  onDelta: (chunk: string) => void
}): Promise<StreamResult> {
  if (isLoopbackUrl(input.endpoint)) {
    return await streamViaNodeHttp(input)
  }
  return await streamViaFetch(input)
}

async function streamViaFetch(input: {
  endpoint: string
  headers: Record<string, string>
  bodyJson: string
  timeoutMs: number
  signal?: AbortSignal
  onDelta: (chunk: string) => void
}): Promise<StreamResult> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), input.timeoutMs)
  const onParentAbort = (): void => controller.abort()
  input.signal?.addEventListener('abort', onParentAbort, { once: true })

  try {
    const response = await fetch(input.endpoint, {
      method: 'POST',
      headers: input.headers,
      body: input.bodyJson,
      signal: controller.signal
    })
    if (response.status < 200 || response.status >= 300) {
      return { status: response.status, text: '', errorBody: await response.text() }
    }
    const contentType = response.headers.get('content-type') ?? ''
    if (!contentType.includes('text/event-stream') || !response.body) {
      const raw = await response.text()
      const piece = parseNonStreamFallback(raw)
      if (piece) {
        input.onDelta(piece)
      }
      return { status: response.status, text: piece }
    }
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let fullText = ''
    while (true) {
      const { value, done } = await reader.read()
      if (done) {
        break
      }
      buffer += decoder.decode(value, { stream: true })
      const step = consumeSseBuffer(buffer, input.onDelta)
      buffer = step.remainder
      fullText += step.acc
    }
    if (buffer.trim()) {
      const tail = consumeSseBuffer(`${buffer}\n`, input.onDelta)
      fullText += tail.acc
    }
    return { status: response.status, text: fullText }
  } finally {
    clearTimeout(timeout)
    input.signal?.removeEventListener('abort', onParentAbort)
  }
}

function streamViaNodeHttp(input: {
  endpoint: string
  headers: Record<string, string>
  bodyJson: string
  timeoutMs: number
  signal?: AbortSignal
  onDelta: (chunk: string) => void
}): Promise<StreamResult> {
  return new Promise((resolve, reject) => {
    let parsed: URL
    try {
      parsed = new URL(input.endpoint)
    } catch (error) {
      reject(error)
      return
    }
    const transport = parsed.protocol === 'https:' ? httpsRequest : httpRequest
    const req = transport(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || undefined,
        path: `${parsed.pathname}${parsed.search}`,
        method: 'POST',
        headers: {
          ...input.headers,
          'Content-Length': String(Buffer.byteLength(input.bodyJson, 'utf8'))
        },
        timeout: input.timeoutMs
      },
      (res) => {
        const status = res.statusCode ?? 0
        const contentType = String(res.headers['content-type'] ?? '')
        const isSse = contentType.includes('text/event-stream')
        let buffer = ''
        let fullText = ''
        const rawChunks: Buffer[] = []

        res.on('data', (chunk: Buffer | string) => {
          const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk
          if (status < 200 || status >= 300 || !isSse) {
            rawChunks.push(buf)
            return
          }
          buffer += buf.toString('utf8')
          const step = consumeSseBuffer(buffer, input.onDelta)
          buffer = step.remainder
          fullText += step.acc
        })

        res.on('end', () => {
          if (status < 200 || status >= 300) {
            resolve({ status, text: '', errorBody: Buffer.concat(rawChunks).toString('utf8') })
            return
          }
          if (!isSse) {
            const raw = Buffer.concat(rawChunks).toString('utf8')
            const piece = parseNonStreamFallback(raw)
            if (piece) {
              input.onDelta(piece)
            }
            resolve({ status, text: piece })
            return
          }
          if (buffer.trim()) {
            const tail = consumeSseBuffer(`${buffer}\n`, input.onDelta)
            fullText += tail.acc
          }
          resolve({ status, text: fullText })
        })
      }
    )

    const onAbort = (): void => {
      req.destroy(new Error('Request aborted'))
    }
    if (input.signal) {
      if (input.signal.aborted) {
        req.destroy(new Error('Request aborted'))
        reject(new Error('Request aborted'))
        return
      }
      input.signal.addEventListener('abort', onAbort, { once: true })
    }
    req.on('timeout', () => req.destroy(new Error(`Timeout after ${input.timeoutMs}ms`)))
    req.on('error', (error) => {
      input.signal?.removeEventListener('abort', onAbort)
      reject(error)
    })
    req.on('close', () => input.signal?.removeEventListener('abort', onAbort))
    req.write(input.bodyJson)
    req.end()
  })
}

function parseNonStreamFallback(raw: string): string {
  try {
    return extractDeltaText(JSON.parse(raw))
  } catch {
    return ''
  }
}
