// Sample plugin runs in a lazily forked plain-Node worker; its default export receives commands, events and capability-gated host API.
export default function activate(lany) {
  lany.commands.register('hello-ping', async () => {
    const stored = await lany.host.call('storage.get', { key: 'pings' })
    const count = (typeof stored?.value === 'number' ? stored.value : 0) + 1
    await lany.host.call('storage.set', { key: 'pings', value: count })
    // A string result is shown as-is in Lany Agent; objects are shown as JSON.
    return count === 1 ? 'Pong! First ping.' : `Pong! ${count} pings so far.`
  })

  lany.events.on('workspace.created', async (payload) => {
    lany.log(`${payload.kind} created: ${payload.workspaceId} at ${payload.path}`)
    await lany.host.call('notifications.show', {
      title: 'Workspace created',
      body: payload.path
    })
  })

  lany.events.on('agent.status.changed', (payload) => {
    lany.log(`agent status: ${payload.state} in ${payload.workspaceId ?? 'unknown workspace'}`)
  })
}
