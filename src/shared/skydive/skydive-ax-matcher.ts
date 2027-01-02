import { parseComputerTreeText } from '../computer/computer-use-tree-text'
import type { DiveMode } from './skydive-types'

export type ParsedAxNode = {
  index: number
  depth: number
  role: string
  label: string
  rawLine: string
  disabled: boolean
}

export type AxMatchCandidate = {
  node: ParsedAxNode
  score: number
}

export type DiveSlashCommand = {
  command: 'ask' | 'guide' | 'act' | 'fix' | 'sum'
  modeOverride?: DiveMode
  forceHandoff?: boolean
  prompt: string
}

export type DiveLocalIntent =
  | { kind: 'handoff'; prompt: string }
  | { kind: 'launch'; appQuery: string }
  | { kind: 'guide'; targetQuery: string }
  | { kind: 'click'; targetQuery: string }
  | { kind: 'type'; text: string; targetQuery?: string }
  | { kind: 'scroll'; direction: 'up' | 'down' | 'left' | 'right' }
  | { kind: 'unknown'; prompt: string }

const HANDOFF_RE =
  /(派单|交给\s*(?:agent|bot|claude|codex|工作区)|修一下|修掉|改一下代码|看这个报错|帮我修|fix\s+(?:this|the)\s+(?:bug|css|error|layout|ui)|hand\s*off)/iu

const LAUNCH_RE = /^(?:(?:打开|启动|切到|切换到)\s*|(?:open|launch|switch\s+to)\s+)(.+)$/iu
const GUIDE_RE =
  /^(?:(?:指一下|指出|标出来|高亮|在哪里|在哪儿|怎么找|带我看)\s*|(?:point\s+to|highlight|show\s+me\s+where|where\s+is)\s+)(.+)$/iu
const CLICK_RE =
  /^(?:(?:点击|点一下|按下|点开|选中|选择|点)\s*|(?:click|tap|press|select)\s+)(.+)$/iu
const TYPE_RE = /^(?:(?:输入|打字|填写|写上)\s*|(?:type|enter|write)\s+)(.+)$/iu
const SCROLL_DOWN_RE = /(?:向下滚|往下滚|下滑|翻下一页|scroll\s+down|page\s+down)/iu
const SCROLL_UP_RE = /(?:向上滚|往上滚|上滑|翻上一页|scroll\s+up|page\s+up)/iu
const SCROLL_LEFT_RE = /(?:向左滚|往左滚|scroll\s+left)/iu
const SCROLL_RIGHT_RE = /(?:向右滚|往右滚|scroll\s+right)/iu
const SLASH_RE = /^\/(ask|guide|act|fix|sum)(?:\s+(.*))?$/iu

const INTERACTIVE_ROLE_WEIGHTS: readonly (readonly [RegExp, number])[] = [
  [/^(?:button|link|tab|menu item|radio button|check box|pop up button)$/i, 28],
  [/^(?:text field|search field|combo box|text area|text entry area)$/i, 24],
  [/^(?:row|cell|outline row|disclosure triangle|slider|switch)$/i, 16],
  [/^(?:heading|static text|text)$/i, 8]
]

const ELEMENT_PREFIX_RE = /^\t*(\d+)\s+(.*)$/u
const LEADING_TRAITS_RE = /^\(([^)]+)\)\s*(.*)$/u

/** Parse built-in Dive slash commands (/ask, /guide, /act, /fix, /sum). */
export function parseDiveSlashCommand(rawPrompt: string): DiveSlashCommand | null {
  const match = SLASH_RE.exec(rawPrompt.trim())
  if (!match) {
    return null
  }
  const command = match[1].toLowerCase() as DiveSlashCommand['command']
  const body = (match[2] ?? '').trim()
  if (command === 'sum') {
    return {
      command,
      modeOverride: 'ask',
      prompt: body || '总结当前窗口的核心内容与关键要点，输出清晰分点。'
    }
  }
  if (command === 'fix') {
    return {
      command,
      forceHandoff: true,
      prompt: body || '请结合当前屏幕画面与错误信息，帮我排查根因并修复。'
    }
  }
  if (command === 'ask') {
    return {
      command,
      modeOverride: 'ask',
      prompt: body || '解释当前屏幕上正在显示的内容，并指出需要注意的问题。'
    }
  }
  if (command === 'guide') {
    return {
      command,
      modeOverride: 'guide',
      prompt: body || '指出当前界面最关键的操作入口'
    }
  }
  return {
    command,
    modeOverride: 'act',
    prompt: body
  }
}

/** Parse rendered computer-use accessibility tree lines into searchable structured nodes. */
export function parseAxNodes(treeText: string): ParsedAxNode[] {
  const parsed = parseComputerTreeText(treeText)
  const nodes: ParsedAxNode[] = []
  for (const element of parsed.elements) {
    const firstLine = element.lines[0] ?? ''
    if (/^\d+\s+elements?$/iu.test(firstLine.trim())) {
      continue
    }
    const prefix = ELEMENT_PREFIX_RE.exec(firstLine)
    const body = prefix ? prefix[2].trim() : firstLine.trim()
    const { role, remainder } = splitRoleAndLabel(body)
    const traitMatch = LEADING_TRAITS_RE.exec(remainder)
    const traits = traitMatch?.[1] ?? ''
    const label = (traitMatch ? traitMatch[2] : remainder).trim()
    nodes.push({
      index: element.index,
      depth: element.depth,
      role,
      label,
      rawLine: element.lines.join(' ').trim(),
      disabled: /\bdisabled\b/i.test(traits)
    })
  }
  return nodes
}

const KNOWN_ROLES = [
  'pop up button',
  'radio button',
  'check box',
  'menu bar item',
  'menu item',
  'text entry area',
  'text field',
  'search field',
  'combo box',
  'static text',
  'outline row',
  'disclosure triangle',
  'scroll area',
  'scroll bar',
  'html content',
  'button',
  'link',
  'tab',
  'row',
  'cell',
  'heading',
  'image',
  'slider',
  'switch',
  'container',
  'text'
]

function splitRoleAndLabel(value: string): { role: string; remainder: string } {
  const lower = value.toLowerCase()
  for (const role of KNOWN_ROLES) {
    if (lower === role) {
      return { role, remainder: '' }
    }
    if (lower.startsWith(`${role} `)) {
      return { role, remainder: value.slice(role.length + 1).trim() }
    }
  }
  const space = value.indexOf(' ')
  if (space === -1) {
    return { role: lower, remainder: '' }
  }
  return { role: lower.slice(0, space), remainder: value.slice(space + 1).trim() }
}

/** Fast L0 intent classifier for voice/text desktop commands before invoking a cloud VLM. */
export function parseDiveLocalIntent(rawPrompt: string): DiveLocalIntent {
  const prompt = rawPrompt.trim().replace(/[。！？?!]+$/u, '')
  if (!prompt) {
    return { kind: 'unknown', prompt: '' }
  }
  if (HANDOFF_RE.test(prompt)) {
    return { kind: 'handoff', prompt }
  }
  if (SCROLL_DOWN_RE.test(prompt)) {
    return { kind: 'scroll', direction: 'down' }
  }
  if (SCROLL_UP_RE.test(prompt)) {
    return { kind: 'scroll', direction: 'up' }
  }
  if (SCROLL_LEFT_RE.test(prompt)) {
    return { kind: 'scroll', direction: 'left' }
  }
  if (SCROLL_RIGHT_RE.test(prompt)) {
    return { kind: 'scroll', direction: 'right' }
  }
  const guideMatch = GUIDE_RE.exec(prompt)
  if (guideMatch?.[1]?.trim()) {
    return { kind: 'guide', targetQuery: cleanTargetQuery(guideMatch[1]) }
  }
  const clickMatch = CLICK_RE.exec(prompt)
  if (clickMatch?.[1]?.trim()) {
    return { kind: 'click', targetQuery: cleanTargetQuery(clickMatch[1]) }
  }
  const typeMatch = TYPE_RE.exec(prompt)
  if (typeMatch?.[1]?.trim()) {
    return { kind: 'type', text: typeMatch[1].trim() }
  }
  const launchMatch = LAUNCH_RE.exec(prompt)
  if (launchMatch?.[1]?.trim()) {
    return { kind: 'launch', appQuery: cleanTargetQuery(launchMatch[1]) }
  }
  return { kind: 'unknown', prompt }
}

function cleanTargetQuery(raw: string): string {
  return raw
    .trim()
    .replace(/^(?:那个|这个|一下|the|a|an)\s+/iu, '')
    .replace(/\s*(?:按钮|图标|选项|菜单|输入框|框|button|icon|tab|menu|field)$/iu, '')
    .trim()
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[\s\-_'"`“”‘’]+/g, '')
}

function roleBonus(role: string): number {
  for (const [pattern, bonus] of INTERACTIVE_ROLE_WEIGHTS) {
    if (pattern.test(role)) {
      return bonus
    }
  }
  return 0
}

/** Fuzzy-match a spoken/typed control name against an accessibility tree snapshot. */
export function matchAxElement(treeText: string, query: string): AxMatchCandidate | null {
  const normalizedQuery = normalizeToken(query)
  if (!normalizedQuery) {
    return null
  }
  const queryWords = query
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.trim())
    .filter((word) => word.length > 0)

  let best: AxMatchCandidate | null = null
  for (const node of parseAxNodes(treeText)) {
    if (node.disabled || !node.label) {
      continue
    }
    const normalizedLabel = normalizeToken(node.label)
    if (!normalizedLabel) {
      continue
    }
    let score = 0
    if (normalizedLabel === normalizedQuery) {
      score = 120
    } else if (normalizedLabel.startsWith(normalizedQuery)) {
      score = 96
    } else if (normalizedLabel.includes(normalizedQuery)) {
      score = 82 - Math.min(20, Math.floor((normalizedLabel.length - normalizedQuery.length) / 4))
    } else if (queryWords.length > 1) {
      const hits = queryWords.filter((word) => node.label.toLowerCase().includes(word)).length
      if (hits === queryWords.length) {
        score = 72
      } else if (hits > 0) {
        score = Math.round((hits / queryWords.length) * 52)
      }
    }
    if (score === 0) {
      continue
    }
    score += roleBonus(node.role)
    if (!best || score > best.score) {
      best = { node, score }
    }
  }
  return best && best.score >= 55 ? best : null
}
