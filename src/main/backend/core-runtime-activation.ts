import type { BackendCoreHost } from './core-runtime'
import type { LanydHandle } from '../lanyd/serve-startup/lanyd-start-contract'
import type { BackendCoreProfileShutdown } from './core-profile-shutdown'
import { prepareBackendDaemon } from './core-daemon-startup'
import { prepareWorktreeRemovalsForStore } from '../workspaces/removal/worktree-removal-records-load'
import { worktreeRemovalLifetime } from '../workspaces/removal/worktree-removal-lifetime'
import { getAppEnvironment } from '../../shared/app-lifecycle/app-environment'
import {
  describeLanydBindExposure,
  resolveLanydBindHost
} from '../../shared/remote-runtime/lanyd-lifecycle/lanyd-bind-address'
import {
  startLanydAgentSessionRecordStoreOpen,
  stopLanydStructuredAgentSessions
} from '../lanyd/host-lifecycle/lanyd-lifecycle'
import type { BackendServiceCleanup } from './service-composition'
import { closeRemoteServerUpdater } from '../runtime/hosts/management/remote-server-updater'
import { bindLanydStopTerminalAdmission } from '../lanyd/host-lifecycle/managed-stop/lanyd-stop-terminal-admission'
import { beginLanydIdleExit } from '../lanyd/host-lifecycle/idle-exit/lanyd-managed-idle-exit-host'
import {
  lanydSchedulersKeepHostBusy,
  startLanydSchedulers
} from '../lanyd/host-runtime/lanyd-schedulers'
import {
  changedAiVaultSearchSettings,
  type AiVaultSearchSettings
} from '../../shared/ai-vault/search/ai-vault-search-settings'
import { adoptWslHostLoginEnvironmentLogged } from '../lanyd/host-runtime/lanyd-wsl-host-login-environment'
import { createLanydStartupTimingForHost } from '../lanyd/diagnostics/lanyd-startup-timing'
import { restoreLanydTerminalAuthority } from '../lanyd/host-runtime/lanyd-restored-terminal-authority'
import { installLanydFeatureReadiness } from '../runtime/rpc/startup/lanyd-readiness'
import { isAgentStatusHooksEnabled } from '../../shared/agent-hook-listener/configuration/agent-status-hooks-setting'
import {
  commitLanydCandidateWithHealth,
  lanydCandidateUncommitted
} from '../lanyd/host-lifecycle/lanyd-supervisor-channel'
import { installLanydConnectorHost } from '../lanyd/lanyd-lany-account'
import {
  attachLanydRuntimeServices,
  installLanydDaemonProviderRelayRoute,
  maintainLanydOrchestrationDbAtQuit,
  publishLanydRuntimeGraph,
  registerLanydRuntimeShutdownSteps,
  repairLanydDuplicatePtyPanes,
  startLanydHostSearchAndModels,
  startLanydManagedRuntimeReleases
} from '../lanyd/host-runtime/lanyd-runtime-attachments'

export async function activateBackendRuntime(
  host: BackendCoreHost,
  registerCleanup: (cleanup: BackendServiceCleanup) => void,
  profileShutdown: BackendCoreProfileShutdown,
  setObservabilityCleanup: (close: () => Promise<void>) => void
): Promise<Pick<LanydHandle, 'readiness'>> {
  const { time: timed, report } = createLanydStartupTimingForHost(host.onProgress)
  // Overlap login-shell probing with imports and store startup.
  const loginEnvironment = adoptWslHostLoginEnvironmentLogged()
  const { ready: daemonStartup } = await prepareBackendDaemon(
    loginEnvironment,
    timed,
    registerCleanup
  )
  const { attachSharedRuntimeHostPorts, bindSharedRuntimeAgentHooks, createSharedLanyRuntime } =
    await import('./shared-runtime-construction')
  const { createLanydRuntimeRpcServer } = await import('../lanyd/host-runtime/lanyd-runtime-rpc')
  const { registerHeadlessPtyRuntime } = await import('../ipc/pty/register-headless-runtime')
  const { getLocalPtyProvider } = await import('../ipc/pty/provider/registry')
  const { installLanydObservability } = await import('../lanyd/diagnostics/lanyd-observability')
  setObservabilityCleanup(installLanydObservability())
  const { ServeReadinessPublisher } = await import('../server/serve-readiness')
  const { servePublishMode } = await import('../server/serve-pairing-readiness')
  const { buildLanydServeReadiness } = await import('../lanyd/serve-startup/lanyd-serve-readiness')
  const { createLanydProfileStateStartup } =
    await import('../lanyd/profile-state/lanyd-profile-state-startup')
  const { daemonOwnsFreshPersistentPtys, getDaemonProvider } =
    await import('../daemon/providers/lifecycle/daemon-provider-state')
  const { resolveDaemonSessionScrollbackRows } =
    await import('../daemon/sessions/daemon-session-scrollback-window')
  const { collectLanydHealth } = await import('../lanyd/diagnostics/lanyd-health')
  const { agentHookServer } = await import('../agent-hooks/server/agent-hook-server')
  await import('../agent-hooks/installation/managed-agent-hook-controls')
  const { installHookStatusSessionTabsRepublish } =
    await import('../agent-hooks/runtime/hook-status-session-tabs-republish')
  const { startLanydAgentHookServer, startLanydManagedAgentHooks, stopLanydAgentListeners } =
    await import('../lanyd/host-runtime/lanyd-managed-agent-hooks')
  const { AgentStatusObservedPaneIdentities, AgentStatusObservedPaneIdentityCapture } =
    await import('../runtime/terminal/identity/agent-status-observed-pane-identity')

  const { disposeWatcherProcessAndWait } =
    await import('../ipc/filesystem/watcher-process/parcel-watcher-process')

  let uninstallHookStatusRepublish = (): void => {}
  let uninstallObservedStatusIdentity = (): void => {}
  // Cleanups run in reverse: RPC, then recovery and watchers, then the final flush; the daemon
  // disconnect, registered above, runs last.
  // Registered first so it runs after every consumer of the orchestration database has stopped: a reclaim
  // commit while one still reads would rebuild its history caches on this thread.
  let returnFreePagesAtStop: (() => Promise<void>) | undefined
  registerCleanup(({ failed }) => (failed ? undefined : returnFreePagesAtStop?.()))
  registerCleanup(() => stopLanydAgentListeners(agentHookServer))
  registerCleanup(() => uninstallHookStatusRepublish())
  registerCleanup(() => uninstallObservedStatusIdentity())
  registerCleanup(profileShutdown.finalize)
  registerCleanup(stopLanydStructuredAgentSessions)
  registerCleanup(() => disposeWatcherProcessAndWait())
  // An update's download, staging and collection must not outlive the host that started them.
  registerCleanup(closeRemoteServerUpdater)
  const { startLanydDesktopPushService } = await import('../lanyd/host-runtime/lanyd-desktop-push')

  const runtimeUserDataPath = getAppEnvironment().getPath('userData')
  const { startEventLoopDelayProbe } = await import('../diagnostics/event-loop-delay-probe')
  startEventLoopDelayProbe('lanyd', runtimeUserDataPath)
  await timed('cli-launcher', () => host.prepareCliLauncher()).catch((error: unknown) => {
    console.warn('[lanyd] Could not prepare the profile CLI launcher', error)
  })
  const idleExitStartup = beginLanydIdleExit(runtimeUserDataPath)
  const { applyLanydSessionScannerIdleTimeout } =
    await import('../lanyd/host-runtime/lanyd-session-scanner-idle')
  await applyLanydSessionScannerIdleTimeout()
  // Initialize sealing before Store load unseals protected settings.
  await timed('secret-store', () => host.prepareSecrets(runtimeUserDataPath))
  const { store: profileStore, authority: profileStateAuthority } = await timed('profile', () =>
    createLanydProfileStateStartup(runtimeUserDataPath)
  )
  profileShutdown.store = profileStore
  await host.prepareFirstRunEducation?.(profileStore)
  installLanydDaemonProviderRelayRoute(daemonStartup, profileStore)
  const { installLanydUsageService } = await import('../lanyd/host-runtime/lanyd-usage-service')
  const usageClients = installLanydUsageService(profileStore, runtimeUserDataPath, registerCleanup)
  registerCleanup(() => worktreeRemovalLifetime.close())
  await timed('worktree-removals', () => prepareWorktreeRemovalsForStore(profileStore))
  const observedPaneIdentities = new AgentStatusObservedPaneIdentities()
  const observedStatusCapture = new AgentStatusObservedPaneIdentityCapture(observedPaneIdentities)
  uninstallObservedStatusIdentity = observedStatusCapture.subscribe(agentHookServer)
  const { startLanydStats } = await import('../lanyd/host-runtime/lanyd-stats')
  const stats = startLanydStats(runtimeUserDataPath, agentHookServer, registerCleanup, profileStore)
  await startLanydAgentHookServer(agentHookServer, {
    env: host.agentHookEnv ?? 'production',
    userDataPath: runtimeUserDataPath,
    endpointNamespace: host.agentHookEndpointNamespace,
    statusHooksEnabled: isAgentStatusHooksEnabled(profileStore.getSettings()),
    holdIngress: lanydCandidateUncommitted()
  })

  // Reconcile, daemon and runtime all consume this environment.
  await timed('login-env-wait', () => loginEnvironment)
  const managedAgentHooks = startLanydManagedAgentHooks(
    profileStore,
    (enabled) => agentHookServer.setStatusHooksEnabled(enabled),
    registerCleanup
  )

  // Boots the chat writer during the daemon wait, after login env; restoration consumes this attempt.
  const { installLegacyJournalRetirementRelay } =
    await import('../native-chat/agent-session-journal/journal-legacy-retirement-relay')
  registerCleanup(installLegacyJournalRetirementRelay())
  const chatJournal = await startLanydAgentSessionRecordStoreOpen(profileStore)

  // Install the daemon provider before PTY handlers can route their first call.
  await daemonStartup

  // Runtime constructor callbacks use this index only after it is installed.
  let sessionSearch: { apply(settings: AiVaultSearchSettings): void; dispose(): void } | null = null
  const { lanydCodexAccountHomes } =
    await import('../lanyd/account-launch/lanyd-codex-account-homes')
  const getSettings = () => profileStore.getSettings()
  const codexAccountHomes = lanydCodexAccountHomes(getSettings, registerCleanup)

  // Gates open where each phase finishes today; RPC starts after all of them.
  const featureReadiness = installLanydFeatureReadiness()
  const { createLanydAccountServices } =
    await import('../lanyd/account-launch/lanyd-account-services')
  const accountLaunch = createLanydAccountServices({
    store: profileStore,
    setClaudeStatusLineListener: (listener) =>
      agentHookServer.setClaudeStatusLineListener(listener),
    registerCleanup,
    clientCodexHomes: codexAccountHomes
  })
  const { loadAgentSessionClaimSigner } =
    await import('../runtime/agent-session/ownership/agent-session-claim-identity')
  const { createLanydPairedEnvironmentOptions } =
    await import('../lanyd/host-runtime/lanyd-paired-environment-options')
  const pairedEnvironments = createLanydPairedEnvironmentOptions()
  // A headless host runs its connectors and automations from startup.
  await (await import('../runtime/construction/bot-subsystems-slot')).loadBotSubsystems()
  const getAdditionalCodexHomePaths = (): readonly string[] =>
    codexAccountHomes.listSessionHomes().concat(accountLaunch?.listCodexSessionHomes() ?? [])
  const { runtime } = createSharedLanyRuntime({
    store: profileStore,
    stats,
    agentSessionClaimSigner: loadAgentSessionClaimSigner(runtimeUserDataPath, runtimeUserDataPath),
    agentHookServer,
    observedPaneIdentities,
    legacyStructuredSessionTabIds: chatJournal.open.legacySessionTabIds,
    accounts: {
      getAdditionalAiVaultCodexHomePaths: getAdditionalCodexHomePaths,
      ...accountLaunch?.runtimeDeps
    },
    pairedEnvironments: pairedEnvironments.runtimeOptions,
    desktopHost: host.desktopTerminal,
    ptyHost: {
      canRecoverPersistentLocalPtys: () => getDaemonProvider() !== null,
      areFreshLocalPtysPersistent: () => daemonOwnsFreshPersistentPtys(),
      headlessTerminalScrollbackRows: resolveDaemonSessionScrollbackRows()
    },
    applySessionSearchSettings: (before, after) => {
      const next = changedAiVaultSearchSettings(before, after)
      if (next) {
        sessionSearch?.apply(next)
      }
    }
  })
  bindLanydStopTerminalAdmission(runtime.terminalUpdateAdmission)
  profileShutdown.paneGrids = profileShutdown.paintLedger = runtime
  runtime.beginStructuredAgentSessionStartupOpen(chatJournal.maintenanceAfter, chatJournal.open)
  const relay = await attachLanydRuntimeServices({
    runtime,
    store: profileStore,
    userDataPath: runtimeUserDataPath,
    registerCleanup,
    attachAccounts: () => accountLaunch?.attachToRuntime(runtime)
  })
  // Restore prior desktop-pushed account selection before automations or CLI launches.
  const { restoreLanydHostAccountLaunchEnv } =
    await import('../lanyd/account-launch/lanyd-host-account-launch-env-store')
  restoreLanydHostAccountLaunchEnv(runtime, runtimeUserDataPath)
  featureReadiness.open('accounts')
  sessionSearch = await startLanydHostSearchAndModels(profileStore, runtimeUserDataPath)
  featureReadiness.open('sessionSearch')
  await repairLanydDuplicatePtyPanes(profileStore, runtime)

  // Status changes must republish session.tabs to paired clients.
  const getRuntime = () => runtime
  uninstallHookStatusRepublish = installHookStatusSessionTabsRepublish(agentHookServer, getRuntime)
  registerCleanup(runtime.attachAgentStatusStore(agentHookServer))
  host.installDesktopAgentStatusPublisher?.(runtime, agentHookServer, registerCleanup)

  // Headless registration threads Store into persistence; account homes prefer client then host selection.
  // WSL has no host selection and keeps the desktop-prepared environment.
  await registerHeadlessPtyRuntime(
    runtime,
    async (target, launchEnv, context) =>
      (await codexAccountHomes.selectLaunchHome(target, launchEnv, context)) ??
      (accountLaunch ? accountLaunch.prepareCodexHome(target, launchEnv, context) : null),
    getSettings,
    accountLaunch?.prepareClaudeAuth,
    profileStore,
    accountLaunch?.prepareCodexSessionResume,
    host.desktopTerminal
  )

  // Recover browser/orchestration authority before clients attach to the runtime graph.
  attachSharedRuntimeHostPorts(runtime, {})

  await restoreLanydTerminalAuthority(runtime, timed, featureReadiness)
  runtime.agentTransitions.seedRestoredRows()
  void runtime.sidebarFacts?.reconcileSortStampTiers(getLocalPtyProvider())

  registerLanydRuntimeShutdownSteps(runtime, profileStore, registerCleanup)
  returnFreePagesAtStop = () => maintainLanydOrchestrationDbAtQuit(runtime)
  // Recovery establishes terminal/dispatch identities before fencing observations; replay startup statuses into the resume recorder too.
  const hooks = bindSharedRuntimeAgentHooks(
    runtime,
    agentHookServer,
    observedPaneIdentities,
    observedStatusCapture
  )
  registerCleanup(hooks)
  await publishLanydRuntimeGraph(runtime)

  const connector = await installLanydConnectorHost(runtime, profileStore, registerCleanup)

  const bindHost = resolveLanydBindHost(host.options.bind)
  const rpc = createLanydRuntimeRpcServer(runtime, runtimeUserDataPath, host.options, bindHost)
  pairedEnvironments.bindRpc(rpc)
  runtime.setAgentSenderPeerKey(() => rpc.getE2EEPublicKey())
  // Stop RPC before cleanup can tear down writers and runtime state.
  registerCleanup(() => rpc.stop())
  await timed('rpc', () => rpc.start())
  // Nothing below may reach a client until a candidate's supervisor has durably committed it.
  const collectHealth = await commitLanydCandidateWithHealth(
    () =>
      collectLanydHealth(
        getAppEnvironment().getVersion(),
        profileStateAuthority,
        idleExitStartup.previousIdleStop
      ),
    () => ({
      pid: process.pid,
      runtimeId: runtime.getRuntimeId(),
      boundEndpoint: rpc.getWebSocketEndpoint()
    })
  )
  rpc.openCommittedAdmission()
  await agentHookServer.openHeldIngress()
  worktreeRemovalLifetime.resume(() => runtime.finishInterruptedWorktreeRemovals())
  void import('../workspaces/removal/worktree-trash')
    .then(async ({ collectWorktreeTrashSweepRoots, sweepStaleWorktreeTrash }) =>
      sweepStaleWorktreeTrash(
        await collectWorktreeTrashSweepRoots(profileStore.getRepos(), profileStore.getSettings(), {
          signal: worktreeRemovalLifetime.signal
        }),
        { signal: worktreeRemovalLifetime.signal }
      )
    )
    .catch((error) => {
      console.warn('[worktrees] Failed to sweep leftover worktree directories:', error)
    })
  const { automations } = startLanydSchedulers(runtime, profileStore, usageClients, registerCleanup)
  connector.connect()
  relay.start(rpc)
  startLanydDesktopPushService(runtime, rpc)
  console.error(`[lanyd] ${describeLanydBindExposure(bindHost)}`)

  const readiness = await buildLanydServeReadiness({
    options: host.options,
    runtimeId: runtime.getRuntimeId(),
    rpc,
    collectHealth
  })

  await new ServeReadinessPublisher().publish(readiness, servePublishMode(host.options))
  // Background chat-journal maintenance, CI-line watches and runtime release reclaim start once this host is serving.
  chatJournal.serving(runtime)
  await startLanydManagedRuntimeReleases(runtime)
  report()
  managedAgentHooks.readinessPublished()

  await idleExitStartup.start({
    rpc,
    agentStates: () => agentHookServer.getStatusSnapshot(),
    hasStagedMigration: () => profileStore.hasStagedLanydMigrationCatalog(),
    automationsBusy: () => lanydSchedulersKeepHostBusy(runtime, profileStore),
    emulatorsBusy: async () =>
      (await runtime.getEmulatorBridge()?.hasLiveManagedSessions()) ?? false,
    registerCleanup
  })
  host.exposeRuntime?.(runtime, profileStore, { stats, automations, getAdditionalCodexHomePaths })
  return { readiness }
}
