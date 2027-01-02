import type { DiveActionType, DiveRiskCategory } from './skydive-types'

export type DiveRiskAssessment = {
  category: DiveRiskCategory
  requiresApproval: boolean
  requiresPhysicalClick: boolean
  reason: string
}

const PAYMENT_RE =
  /(支付|付款|下单|购买|结账|转账|确认付款|立即支付|pay\s*now|checkout|purchase|place\s+order|buy\s+now|transfer|wire\s+money)/iu

const DELETE_RE =
  /(删除|移除|清空|卸载|移到废纸篓|彻底删除|格式化|delete|remove|trash|uninstall|erase|format|drop\s+table|rm\s+-rf)/iu

const SEND_RE =
  /(发送|发给|提交|发布|群发|回复消息|发邮件|send|submit|publish|post\s+now|broadcast|tweet)/iu

const SYSTEM_RE =
  /(关机|重启|注销|退出登录|修改密码|重置系统|授权管理员|shut\s*down|restart|log\s*out|sign\s*out|sudo|keychain)/iu

const PROTECTED_WINDOW_NAMES = [
  'lany agent',
  'lany dive',
  'lany-agent-desktop',
  'lany-multi-agent-desktop'
]

/** Classify risk of a planned desktop action before invoking the computer-use sidecar. */
export function assessDiveActionRisk(input: {
  actionType: DiveActionType
  targetLabel?: string
  prompt?: string
  hotkey?: string
}): DiveRiskAssessment {
  const combined = [input.targetLabel ?? '', input.prompt ?? '', input.hotkey ?? ''].join(' ')
  if (PAYMENT_RE.test(combined)) {
    return {
      category: 'payment',
      requiresApproval: true,
      requiresPhysicalClick: true,
      reason: '涉及支付或交易动作，必须由你手动点击确认'
    }
  }
  if (DELETE_RE.test(combined)) {
    return {
      category: 'delete',
      requiresApproval: true,
      requiresPhysicalClick: true,
      reason: '涉及删除或不可逆变更，必须由你手动点击确认'
    }
  }
  if (SYSTEM_RE.test(combined)) {
    return {
      category: 'system',
      requiresApproval: true,
      requiresPhysicalClick: true,
      reason: '涉及系统级或高危权限操作，需要你确认后执行'
    }
  }
  if (input.actionType !== 'scroll' && input.actionType !== 'launchApp' && SEND_RE.test(combined)) {
    return {
      category: 'send',
      requiresApproval: true,
      requiresPhysicalClick: false,
      reason: '即将对外发送或提交内容，确认无误后再放行'
    }
  }
  return {
    category: 'safe',
    requiresApproval: false,
    requiresPhysicalClick: false,
    reason: ''
  }
}

/** Prevent an AI action from targeting Lany Dive's own approval surface or app chrome. */
export function isProtectedApprovalTarget(appName: string): boolean {
  const normalized = appName.trim().toLowerCase()
  return PROTECTED_WINDOW_NAMES.some((name) => normalized === name || normalized.includes(name))
}
