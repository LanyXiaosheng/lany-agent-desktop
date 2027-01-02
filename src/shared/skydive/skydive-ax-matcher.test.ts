import { describe, expect, it } from 'vitest'
import {
  matchAxElement,
  parseAxNodes,
  parseDiveLocalIntent,
  parseDiveSlashCommand
} from './skydive-ax-matcher'
import { assessDiveActionRisk, isProtectedApprovalTarget } from './skydive-safety'

const SAMPLE_TREE = [
  'App: Chrome · Window: Settings',
  '',
  '0 container Main',
  '\t1 button Settings',
  '\t2 button (disabled) Save Draft',
  '\t3 search field Search settings',
  '\t4 button 发送消息',
  '\t5 button Delete Account',
  '',
  '6 elements'
].join('\n')

describe('skydive L0 AX matcher', () => {
  it('parses AX tree nodes with roles, labels, and disabled trait', () => {
    const nodes = parseAxNodes(SAMPLE_TREE)
    expect(nodes).toHaveLength(6)
    expect(nodes[1]).toMatchObject({ index: 1, role: 'button', label: 'Settings', disabled: false })
    expect(nodes[2]).toMatchObject({ index: 2, disabled: true })
    expect(nodes[3]).toMatchObject({
      index: 3,
      role: 'search field',
      label: 'Search settings'
    })
  })

  it('matches active interactive elements and skips disabled controls', () => {
    expect(matchAxElement(SAMPLE_TREE, 'Settings')?.node.index).toBe(1)
    expect(matchAxElement(SAMPLE_TREE, 'Search')?.node.index).toBe(3)
    expect(matchAxElement(SAMPLE_TREE, 'Save Draft')).toBeNull()
  })

  it('classifies Chinese and English voice/text intents accurately', () => {
    expect(parseDiveLocalIntent('指一下搜索框')).toEqual({
      kind: 'guide',
      targetQuery: '搜索'
    })
    expect(parseDiveLocalIntent('点击发送消息按钮')).toEqual({
      kind: 'click',
      targetQuery: '发送消息'
    })
    expect(parseDiveLocalIntent('打开计算器')).toEqual({
      kind: 'launch',
      appQuery: '计算器'
    })
    expect(parseDiveLocalIntent('看这个报错，交给 agent 修一下')).toEqual({
      kind: 'handoff',
      prompt: '看这个报错，交给 agent 修一下'
    })
    expect(parseDiveLocalIntent('向下滚动')).toEqual({
      kind: 'scroll',
      direction: 'down'
    })
    expect(parseDiveSlashCommand('/sum')).toMatchObject({ command: 'sum', modeOverride: 'ask' })
    expect(parseDiveSlashCommand('/fix 按钮错位')).toEqual({
      command: 'fix',
      forceHandoff: true,
      prompt: '按钮错位'
    })
    expect(parseDiveSlashCommand('/guide 导出按钮')).toEqual({
      command: 'guide',
      modeOverride: 'guide',
      prompt: '导出按钮'
    })
  })
})

describe('skydive safety policy', () => {
  it('requires physical click for delete and payment actions', () => {
    const pay = assessDiveActionRisk({ actionType: 'click', targetLabel: '立即支付' })
    expect(pay.category).toBe('payment')
    expect(pay.requiresApproval).toBe(true)
    expect(pay.requiresPhysicalClick).toBe(true)

    const del = assessDiveActionRisk({ actionType: 'click', targetLabel: 'Delete Account' })
    expect(del.category).toBe('delete')
    expect(del.requiresPhysicalClick).toBe(true)
  })

  it('requires approval for send actions but allows voice confirm', () => {
    const send = assessDiveActionRisk({ actionType: 'click', targetLabel: '发送消息' })
    expect(send.category).toBe('send')
    expect(send.requiresApproval).toBe(true)
    expect(send.requiresPhysicalClick).toBe(false)
  })

  it('allows safe navigation and protects Lany Dive window from self-click', () => {
    expect(
      assessDiveActionRisk({ actionType: 'click', targetLabel: 'Settings' }).requiresApproval
    ).toBe(false)
    expect(isProtectedApprovalTarget('Lany Agent')).toBe(true)
    expect(isProtectedApprovalTarget('Google Chrome')).toBe(false)
  })
})
