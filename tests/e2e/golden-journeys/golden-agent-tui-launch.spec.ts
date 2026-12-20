import { test } from '../desktop/electron-fixtures/lany-app'
import { expect } from '@stablyai/playwright-test'
import {
  configureGoldenStubAgent,
  getGoldenStubAgentLaunchEnv,
  launchGoldenStubAgentFromNewTab
} from './golden-stub-agent'
import {
  ensureTerminalVisible,
  waitForActiveWorktree,
  waitForSessionReady
} from '../desktop/renderer-probes/store'
import { focusActiveTerminalInput } from '../terminal/input/terminal'
import { getTerminalContent } from '../terminal/layout/terminal-pane-identity'

test.use({ launchEnv: getGoldenStubAgentLaunchEnv() })

test('launches an agent TUI with a live multiline composer', async ({ lanyPage }) => {
  await waitForSessionReady(lanyPage)
  await waitForActiveWorktree(lanyPage)
  await ensureTerminalVisible(lanyPage)
  await configureGoldenStubAgent(lanyPage)
  await launchGoldenStubAgentFromNewTab(lanyPage)

  const activeTab = lanyPage.locator('[data-testid="sortable-tab"][data-active="true"]')
  await expect(activeTab).toHaveAttribute('data-tab-title', /Codex|Golden Stub Agent/i)

  await focusActiveTerminalInput(lanyPage)
  await lanyPage.keyboard.type('hello from e2e')
  await lanyPage.keyboard.press('Shift+Enter')
  await lanyPage.keyboard.type('second line')

  await expect
    .poll(() => getTerminalContent(lanyPage), { timeout: 10_000 })
    .toContain('> hello from e2e\r\n  second line')
  expect(await getTerminalContent(lanyPage)).not.toContain('GOLDEN_STUB_AGENT_SUBMITTED')
})
