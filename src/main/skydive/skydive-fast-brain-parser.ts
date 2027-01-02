export type FastBrainPlan =
  | {
      action: 'guide'
      elementIndex?: number
      normBox?: [number, number, number, number]
      label: string
      reason: string
    }
  | {
      action: 'click'
      elementIndex?: number
      normX?: number
      normY?: number
      x?: number
      y?: number
      clickCount?: number
      mouseButton?: 'left' | 'right' | 'middle'
      label: string
      reason: string
    }
  | { action: 'typeText'; elementIndex?: number; text: string; label: string; reason: string }
  | { action: 'pasteText'; elementIndex?: number; text: string; label: string; reason: string }
  | { action: 'setValue'; elementIndex: number; value: string; label: string; reason: string }
  | { action: 'pressKey'; key: string; reason: string }
  | { action: 'hotkey'; key: string; reason: string }
  | {
      action: 'scroll'
      direction: 'up' | 'down' | 'left' | 'right'
      elementIndex?: number
      pages?: number
      reason: string
    }
  | {
      action: 'drag'
      fromElementIndex?: number
      toElementIndex?: number
      fromNormX?: number
      fromNormY?: number
      toNormX?: number
      toNormY?: number
      label: string
      reason: string
    }
  | { action: 'wait'; ms: number; reason: string }
  | { action: 'launchApp'; app: string; reason: string }
  | { action: 'handoff'; prompt: string; reason: string }
  | { action: 'done'; message: string }

function readFinite(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function readNormBox(value: unknown): [number, number, number, number] | undefined {
  if (!Array.isArray(value) || value.length !== 4) {
    return undefined
  }
  const nums = value.map(readFinite)
  if (nums.some((item) => item === undefined)) {
    return undefined
  }
  return [nums[0]!, nums[1]!, nums[2]!, nums[3]!]
}

function parsePlanObject(obj: Record<string, unknown>): FastBrainPlan | null {
  const action = typeof obj.action === 'string' ? obj.action.trim() : ''
  if (action === 'guide') {
    return {
      action: 'guide',
      elementIndex: readFinite(obj.elementIndex),
      normBox: readNormBox(obj.normBox),
      label: typeof obj.label === 'string' ? obj.label : '目标位置',
      reason: typeof obj.reason === 'string' ? obj.reason : '已在界面标出位置'
    }
  }
  if (action === 'click' || action === 'doubleClick' || action === 'rightClick') {
    const clickCount = action === 'doubleClick' ? 2 : readFinite(obj.clickCount)
    const mouseButton =
      action === 'rightClick'
        ? 'right'
        : obj.mouseButton === 'right' || obj.mouseButton === 'middle' || obj.mouseButton === 'left'
          ? obj.mouseButton
          : undefined
    return {
      action: 'click',
      elementIndex: readFinite(obj.elementIndex),
      normX: readFinite(obj.normX),
      normY: readFinite(obj.normY),
      x: readFinite(obj.x),
      y: readFinite(obj.y),
      ...(clickCount ? { clickCount } : {}),
      ...(mouseButton ? { mouseButton } : {}),
      label: typeof obj.label === 'string' ? obj.label : '控件',
      reason: typeof obj.reason === 'string' ? obj.reason : '点击目标控件'
    }
  }
  if (action === 'typeText' && typeof obj.text === 'string') {
    return {
      action: 'typeText',
      elementIndex: readFinite(obj.elementIndex),
      text: obj.text,
      label: typeof obj.label === 'string' ? obj.label : '输入框',
      reason: typeof obj.reason === 'string' ? obj.reason : '输入文本'
    }
  }
  if (action === 'pasteText' && typeof obj.text === 'string') {
    return {
      action: 'pasteText',
      elementIndex: readFinite(obj.elementIndex),
      text: obj.text,
      label: typeof obj.label === 'string' ? obj.label : '输入框',
      reason: typeof obj.reason === 'string' ? obj.reason : '粘贴文本'
    }
  }
  if (action === 'setValue' && typeof obj.value === 'string') {
    const elementIndex = readFinite(obj.elementIndex)
    if (elementIndex === undefined) {
      return null
    }
    return {
      action: 'setValue',
      elementIndex,
      value: obj.value,
      label: typeof obj.label === 'string' ? obj.label : '控件',
      reason: typeof obj.reason === 'string' ? obj.reason : '设置控件值'
    }
  }
  if (action === 'pressKey' && typeof obj.key === 'string' && obj.key.trim()) {
    return {
      action: 'pressKey',
      key: obj.key.trim(),
      reason: typeof obj.reason === 'string' ? obj.reason : `按下 ${obj.key.trim()}`
    }
  }
  if (action === 'hotkey' && typeof obj.key === 'string' && obj.key.trim()) {
    return {
      action: 'hotkey',
      key: obj.key.trim(),
      reason: typeof obj.reason === 'string' ? obj.reason : `执行快捷键 ${obj.key.trim()}`
    }
  }
  if (
    action === 'scroll' &&
    (obj.direction === 'up' ||
      obj.direction === 'down' ||
      obj.direction === 'left' ||
      obj.direction === 'right')
  ) {
    return {
      action: 'scroll',
      direction: obj.direction,
      elementIndex: readFinite(obj.elementIndex),
      pages: readFinite(obj.pages),
      reason: typeof obj.reason === 'string' ? obj.reason : '滚动画面'
    }
  }
  if (action === 'drag') {
    return {
      action: 'drag',
      fromElementIndex: readFinite(obj.fromElementIndex),
      toElementIndex: readFinite(obj.toElementIndex),
      fromNormX: readFinite(obj.fromNormX),
      fromNormY: readFinite(obj.fromNormY),
      toNormX: readFinite(obj.toNormX),
      toNormY: readFinite(obj.toNormY),
      label: typeof obj.label === 'string' ? obj.label : '拖拽元素',
      reason: typeof obj.reason === 'string' ? obj.reason : '拖拽控件'
    }
  }
  if (action === 'wait') {
    const ms = Math.max(200, Math.min(4000, readFinite(obj.ms) ?? 800))
    return {
      action: 'wait',
      ms,
      reason: typeof obj.reason === 'string' ? obj.reason : '等待界面响应'
    }
  }
  if (action === 'launchApp' && typeof obj.app === 'string' && obj.app.trim()) {
    return {
      action: 'launchApp',
      app: obj.app.trim(),
      reason: typeof obj.reason === 'string' ? obj.reason : `打开 ${obj.app.trim()}`
    }
  }
  if (action === 'handoff' && typeof obj.prompt === 'string') {
    return {
      action: 'handoff',
      prompt: obj.prompt,
      reason: typeof obj.reason === 'string' ? obj.reason : '转交主 Agent 处理'
    }
  }
  if (action === 'done') {
    return { action: 'done', message: typeof obj.message === 'string' ? obj.message : '已完成' }
  }
  return null
}

/** Parse either a tool-call payload `{ name, arguments }` or a raw JSON response from FastBrain. */
export function parseFastBrainToolCall(name: string, argumentsJson: string): FastBrainPlan | null {
  try {
    const parsed = JSON.parse(argumentsJson) as Record<string, unknown>
    return parsePlanObject({ action: name, ...parsed })
  } catch {
    return null
  }
}

export function parseFastBrainJson(raw: string): FastBrainPlan | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/iu, '')
    .replace(/\s*```$/u, '')
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) {
    return null
  }
  try {
    const obj = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>
    return parsePlanObject(obj)
  } catch {
    return null
  }
}
