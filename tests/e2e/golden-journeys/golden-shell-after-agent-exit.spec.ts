import { test } from '../desktop/electron-fixtures/lany-app'
import { expect } from '@stablyai/playwright-test'
import {
  configureGoldenStubAgent,
  getGoldenStubAgentLaunchEnv,
  GOLDEN_STUB_EXIT_MARKER,
  launchGoldenStubAgentFromNewTab
} from './golden-stub-agent'
import {
  ensureTerminalVisible,
  waitForActiveWorktree,
  waitForSessionReady
} from '../desktop/renderer-probes/store'
import { waitForRestoredTerminalInputReady } from '../terminal/readiness/restored-terminal-input-readiness'
import { focusActiveTerminalInput, waitForActivePanePtyId } from '../terminal/input/terminal'
import { waitForTerminalOutput } from '../terminal/layout/terminal-pane-operations'
import { createTerminalTabFromMenu } from '../terminal/layout/terminal-tab-menu'

test.use({ launchEnv: getGoldenStubAgentLaunchEnv() })

// Split the marker so terminal input echo cannot impersonate successful shell execution.
function buildSplitMarkerEcho(prefix: string, suffix: string): { command: string; marker: string } {
  const command =
    process.platform === 'win32'
      ? `Write-Output ('${prefix}' + '${suffix}')`
      : `echo "${prefix}""${suffix}"`
  return { command, marker: `${prefix}${suffix}` }
}

test('opens a clean live shell after an agent exits', async ({ lanyPage }) => {
  await waitForSessionReady(lanyPage)
  await waitForActiveWorktree(lanyPage)
  await ensureTerminalVisible(lanyPage)
  await configureGoldenStubAgent(lanyPage)
  await launchGoldenStubAgentFromNewTab(lanyPage)

  await lanyPage.keyboard.type('exit')
  await lanyPage.keyboard.press('Enter')
  await waitForTerminalOutput(lanyPage, GOLDEN_STUB_EXIT_MARKER, 15_000)

  const tabsBeforeShell = await lanyPage.locator('[data-testid="sortable-tab"]').count()
  await createTerminalTabFromMenu(lanyPage)
  await expect(lanyPage.locator('[data-testid="sortable-tab"]')).toHaveCount(tabsBeforeShell + 1)
  const shellPtyId = await waitForActivePanePtyId(lanyPage)
  // A bound pane can precede transport readiness; wait or marker keystrokes may be dropped.
  expect(await waitForRestoredTerminalInputReady(lanyPage, shellPtyId)).toBe(true)

  const afterAgent = buildSplitMarkerEcho('after-', 'agent')
  await focusActiveTerminalInput(lanyPage)
  await lanyPage.keyboard.type(afterAgent.command)
  await lanyPage.keyboard.press('Enter')
  await waitForTerminalOutput(lanyPage, afterAgent.marker, 15_000)

  const afterShiftEnter = buildSplitMarkerEcho('after-shift-', 'enter')
  await lanyPage.keyboard.press('Shift+Enter')
  await lanyPage.keyboard.type(afterShiftEnter.command)
  await lanyPage.keyboard.press('Enter')
  await waitForTerminalOutput(lanyPage, afterShiftEnter.marker, 15_000)
  await expect(lanyPage.locator('[data-testid="sortable-tab"]')).toHaveCount(tabsBeforeShell + 1)
})
