import { execFile } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const MACOS_APP_ALIASES: Readonly<Record<string, string>> = {
  计算器: 'Calculator',
  访达: 'Finder',
  文件: 'Finder',
  系统设置: 'System Settings',
  设置: 'System Settings',
  系统偏好设置: 'System Settings',
  微信: 'WeChat',
  浏览器: 'Google Chrome',
  谷歌浏览器: 'Google Chrome',
  chrome: 'Google Chrome',
  safari: 'Safari',
  终端: 'Terminal',
  备忘录: 'Notes',
  音乐: 'Music',
  日历: 'Calendar',
  邮件: 'Mail',
  信息: 'Messages',
  飞书: 'Lark',
  钉钉: 'DingTalk',
  企业微信: 'WeCom',
  预览: 'Preview',
  活动监视器: 'Activity Monitor',
  vscode: 'Visual Studio Code',
  cursor: 'Cursor'
}

/** Normalize Chinese / shorthand app queries into native macOS app names when applicable. */
export function resolveMacAppName(rawQuery: string): string {
  const trimmed = rawQuery.trim()
  if (process.platform !== 'darwin') {
    return trimmed
  }
  const exact = MACOS_APP_ALIASES[trimmed] ?? MACOS_APP_ALIASES[trimmed.toLowerCase()]
  return exact ?? trimmed
}

/** Native macOS fallback to launch an application via `open -a` when computer-sidecar is unavailable. */
export async function launchMacAppFallback(appName: string, activate: boolean): Promise<string> {
  const resolved = resolveMacAppName(appName)
  const args = activate ? ['-a', resolved] : ['-g', '-a', resolved]
  await execFileAsync('/usr/bin/open', args, { timeout: 6000 })
  return resolved
}

/** Query the frontmost non-Lany macOS application via System Events as a fallback when sidecar fails. */
export async function getFrontmostMacAppFallback(): Promise<string | null> {
  if (process.platform !== 'darwin') {
    return null
  }
  try {
    const script =
      'tell application "System Events" to get name of first application process whose frontmost is true'
    const { stdout } = await execFileAsync('/usr/bin/osascript', ['-e', script], { timeout: 3000 })
    const name = stdout.trim()
    return name || null
  } catch {
    return null
  }
}

/** Capture a compressed full-screen JPEG via macOS screencapture when sidecar snapshot fails. */
export async function captureMacScreenFallback(): Promise<{
  base64: string
  format: 'jpeg'
} | null> {
  if (process.platform !== 'darwin') {
    return null
  }
  const dir = mkdtempSync(join(tmpdir(), 'lany-dive-shot-'))
  const file = join(dir, 'screen.jpg')
  try {
    await execFileAsync('/usr/sbin/screencapture', ['-x', '-t', 'jpg', file], { timeout: 5000 })
    const buf = readFileSync(file)
    if (buf.length === 0) {
      return null
    }
    return { base64: buf.toString('base64'), format: 'jpeg' }
  } catch {
    return null
  } finally {
    try {
      rmSync(dir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors.
    }
  }
}
