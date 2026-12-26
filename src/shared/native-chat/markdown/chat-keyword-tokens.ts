import { botGroupMentionSegments } from '../../bots/bot-group-mentions'

export type ChatKeywordSegment =
  | { kind: 'text'; value: string }
  | { kind: 'mention'; value: string }
  | { kind: 'slashCommand'; value: string }

// Standalone `@keyword` tokens in prose (e.g. `@everyone`, `@产品`, `@frontend-dev`):
// ignores emails (`a@b.com`), scoped packages (`@scope/pkg`), file paths (`@src/a.ts`),
// and decorators (`@Component()`).
const GENERIC_MENTION_RE =
  /(^|[^\p{L}\p{N}_.@/\\])(@[\p{L}\p{N}_][\p{L}\p{N}_-]{0,31})(?![\p{L}\p{N}_@(/\\]|\.(?:[\p{L}\p{N}_]))/gu

// Standalone `/command` or `/skill-name` tokens in prose (e.g. `/lany-cli`, `/plan`, `/plugin:cmd`):
// ignores prose slashes (`商业/决策思考`, `a/b`, `10/20`), multi-segment paths (`/Users/a/b`, `/etc/hosts`),
// file paths with extensions (`/foo.ts`), and `//` comments.
const SLASH_COMMAND_RE =
  /(^|[\s([「【（，、：;；])(\/[a-zA-Z][a-zA-Z0-9_-]{0,47}(?::[\p{L}\p{N}_-]{1,32})?)(?![a-zA-Z0-9_/\\:-]|\.(?:[a-zA-Z0-9_]))/gu

function splitWithRegex(
  text: string,
  regex: RegExp,
  kind: 'mention' | 'slashCommand'
): ChatKeywordSegment[] {
  const segments: ChatKeywordSegment[] = []
  let cursor = 0
  for (const match of text.matchAll(regex)) {
    const prefix = match[1] ?? ''
    const token = match[2] ?? ''
    const start = match.index + prefix.length
    const end = start + token.length
    if (start > cursor) {
      segments.push({ kind: 'text', value: text.slice(cursor, start) })
    }
    segments.push({ kind, value: token })
    cursor = end
  }
  if (cursor === 0) {
    return [{ kind: 'text', value: text }]
  }
  if (cursor < text.length) {
    segments.push({ kind: 'text', value: text.slice(cursor) })
  }
  return segments
}

export function splitChatKeywordSegments(
  text: string,
  options: {
    names?: readonly string[]
    everyone?: boolean
    genericMentions?: boolean
    slashCommands?: boolean
  }
): ChatKeywordSegment[] {
  const { names = [], everyone = false, genericMentions = false, slashCommands = false } = options
  const hasAt = text.includes('@')
  const hasSlash = text.includes('/')
  if (!hasAt && !hasSlash) {
    return [{ kind: 'text', value: text }]
  }

  let segments: ChatKeywordSegment[] = [{ kind: 'text', value: text }]

  if (hasAt && (names.length > 0 || everyone)) {
    segments = botGroupMentionSegments(text, names, everyone).map((segment) => ({
      kind: segment.mention ? 'mention' : 'text',
      value: segment.text
    }))
  }

  if (hasAt && genericMentions) {
    segments = segments.flatMap((segment) =>
      segment.kind === 'text' && segment.value.includes('@')
        ? splitWithRegex(segment.value, GENERIC_MENTION_RE, 'mention')
        : [segment]
    )
  }

  if (hasSlash && slashCommands) {
    segments = segments.flatMap((segment) =>
      segment.kind === 'text' && segment.value.includes('/')
        ? splitWithRegex(segment.value, SLASH_COMMAND_RE, 'slashCommand')
        : [segment]
    )
  }

  return segments
}
