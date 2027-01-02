import { openSync, closeSync, writeSync, ftruncateSync, rmSync } from 'node:fs'
import type { IncomingMessage } from 'node:http'
import { request as httpsRequest } from 'node:https'

const MIRROR_PROBE_TIMEOUT_MS = 5_000
const CHUNK_TIMEOUT_MS = 30_000
const PARALLEL_WORKERS = 4
const CHUNK_SIZE_BYTES = 4 * 1024 * 1024
const MAX_CHUNK_RETRIES = 3

/** Convert a canonical huggingface.co resolve URL into a direct mirror URL (stripping ?download=true). */
export function buildHfMirrorUrl(canonicalUrl: string): string | null {
  try {
    const parsed = new URL(canonicalUrl)
    if (parsed.hostname !== 'huggingface.co') {
      return null
    }
    const rawEndpoint = process.env.HF_ENDPOINT?.trim()
    const mirrorBase =
      rawEndpoint && /^https:\/\//iu.test(rawEndpoint)
        ? rawEndpoint.replace(/\/+$/u, '')
        : 'https://hf-mirror.com'
    return `${mirrorBase}${parsed.pathname}`
  } catch {
    return null
  }
}

function directHttpsGet(
  url: string,
  headers: Record<string, string>,
  timeoutMs: number,
  signal: AbortSignal
): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('Aborted'))
      return
    }
    const req = httpsRequest(url, { method: 'GET', headers, timeout: timeoutMs }, (res) => {
      signal.removeEventListener('abort', onAbort)
      resolve(res)
    })
    const onAbort = (): void => {
      req.destroy(new Error('Aborted'))
    }
    signal.addEventListener('abort', onAbort, { once: true })
    req.on('timeout', () => req.destroy(new Error(`Timeout after ${timeoutMs}ms`)))
    req.on('error', (err) => {
      signal.removeEventListener('abort', onAbort)
      reject(err)
    })
    req.end()
  })
}

async function resolveMirrorCdnUrl(mirrorUrl: string, signal: AbortSignal): Promise<string | null> {
  let current = mirrorUrl
  for (let hop = 0; hop < 4; hop += 1) {
    const res = await directHttpsGet(
      current,
      { Range: 'bytes=0-0' },
      MIRROR_PROBE_TIMEOUT_MS,
      signal
    )
    const status = res.statusCode ?? 0
    const location = res.headers.location
    res.resume()
    if (status === 206) {
      return current
    }
    if ((status === 301 || status === 302 || status === 303 || status === 307) && location) {
      const next = new URL(location, current)
      // 308 back to huggingface.co means mirror is not accelerating for this IP.
      if (next.protocol !== 'https:' || next.hostname === 'huggingface.co') {
        return null
      }
      current = next.toString()
      continue
    }
    return null
  }
  return null
}

async function downloadRangeChunk(input: {
  url: string
  fd: number
  start: number
  end: number
  signal: AbortSignal
  onBytes: (delta: number) => void
}): Promise<void> {
  const expected = input.end - input.start + 1
  for (let attempt = 1; attempt <= MAX_CHUNK_RETRIES; attempt += 1) {
    let written = 0
    try {
      const res = await directHttpsGet(
        input.url,
        { Range: `bytes=${input.start}-${input.end}` },
        CHUNK_TIMEOUT_MS,
        input.signal
      )
      if (res.statusCode !== 206) {
        res.resume()
        throw new Error(`Mirror chunk HTTP ${res.statusCode ?? 0}`)
      }
      for await (const raw of res) {
        if (input.signal.aborted) {
          res.destroy()
          throw new Error('Aborted')
        }
        const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw as Uint8Array)
        writeSync(input.fd, buf, 0, buf.length, input.start + written)
        written += buf.length
        input.onBytes(buf.length)
      }
      if (written === expected) {
        return
      }
      throw new Error(`Short mirror chunk (${written}/${expected})`)
    } catch (error) {
      if (written > 0) {
        input.onBytes(-written)
      }
      if (input.signal.aborted || attempt === MAX_CHUNK_RETRIES) {
        throw error
      }
    }
  }
}

/**
 * Attempt a fast direct-to-mirror parallel Range download for HuggingFace assets.
 * Returns true if the full file was written to `dest`, or false to fall back to the default transport.
 */
export async function tryAcceleratedHfMirrorDownload(input: {
  url: string
  dest: string
  expectedSize: number
  signal: AbortSignal
  onProgress: (downloadedBytes: number) => void
}): Promise<boolean> {
  if (process.env.VITEST === 'true') {
    return false
  }
  const mirrorUrl = buildHfMirrorUrl(input.url)
  if (!mirrorUrl || input.expectedSize <= 0) {
    return false
  }
  let cdnUrl: string | null = null
  try {
    cdnUrl = await resolveMirrorCdnUrl(mirrorUrl, input.signal)
  } catch {
    return false
  }
  if (!cdnUrl) {
    return false
  }

  const chunks: { start: number; end: number }[] = []
  for (let start = 0; start < input.expectedSize; start += CHUNK_SIZE_BYTES) {
    chunks.push({ start, end: Math.min(start + CHUNK_SIZE_BYTES - 1, input.expectedSize - 1) })
  }

  let fd: number | null = null
  let nextIdx = 0
  let totalDownloaded = 0
  let lastReportedAt = 0

  try {
    fd = openSync(input.dest, 'w')
    ftruncateSync(fd, input.expectedSize)
    const activeFd = fd
    const workerCount = Math.min(PARALLEL_WORKERS, chunks.length)

    await Promise.all(
      Array.from({ length: workerCount }, async () => {
        while (nextIdx < chunks.length) {
          const chunk = chunks[nextIdx]
          nextIdx += 1
          await downloadRangeChunk({
            url: cdnUrl,
            fd: activeFd,
            start: chunk.start,
            end: chunk.end,
            signal: input.signal,
            onBytes: (delta) => {
              totalDownloaded = Math.max(0, totalDownloaded + delta)
              const now = Date.now()
              if (now - lastReportedAt >= 250 || totalDownloaded >= input.expectedSize) {
                lastReportedAt = now
                input.onProgress(totalDownloaded)
              }
            }
          })
        }
      })
    )
    closeSync(fd)
    fd = null
    return totalDownloaded === input.expectedSize
  } catch {
    if (fd !== null) {
      try {
        closeSync(fd)
      } catch {
        // Ignore close errors.
      }
    }
    try {
      rmSync(input.dest, { force: true })
    } catch {
      // Ignore cleanup errors.
    }
    if (input.signal.aborted) {
      throw new Error('Aborted')
    }
    return false
  }
}
