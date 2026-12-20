import type * as core from './runtime-environment-managed-lanyd-operations'
import { submitEnvironmentStoreCommand } from './runtime-environment-store-worker-client'

export async function addManagedLanydEnvironment(
  ...args: Parameters<typeof core.addManagedLanydEnvironment>
): Promise<ReturnType<typeof core.addManagedLanydEnvironment>> {
  const reply = await submitEnvironmentStoreCommand({
    operation: 'addManagedLanydEnvironment',
    args
  })
  if (reply.operation !== 'addManagedLanydEnvironment') {
    throw new Error('Unexpected environment store response')
  }
  return reply.value
}

export async function removeManagedLanydEnvironment(
  ...args: Parameters<typeof core.removeManagedLanydEnvironment>
): Promise<ReturnType<typeof core.removeManagedLanydEnvironment>> {
  const reply = await submitEnvironmentStoreCommand({
    operation: 'removeManagedLanydEnvironment',
    args
  })
  if (reply.operation !== 'removeManagedLanydEnvironment') {
    throw new Error('Unexpected environment store response')
  }
  return reply.value
}

export async function refreshManagedLanydPairing(
  ...args: Parameters<typeof core.refreshManagedLanydPairing>
): Promise<ReturnType<typeof core.refreshManagedLanydPairing>> {
  const reply = await submitEnvironmentStoreCommand({
    operation: 'refreshManagedLanydPairing',
    args
  })
  if (reply.operation !== 'refreshManagedLanydPairing') {
    throw new Error('Unexpected environment store response')
  }
  return reply.value
}

export async function moveManagedLanydLocalPort(
  ...args: Parameters<typeof core.moveManagedLanydLocalPort>
): Promise<ReturnType<typeof core.moveManagedLanydLocalPort>> {
  const reply = await submitEnvironmentStoreCommand({
    operation: 'moveManagedLanydLocalPort',
    args
  })
  if (reply.operation !== 'moveManagedLanydLocalPort') {
    throw new Error('Unexpected environment store response')
  }
  return reply.value
}

export async function recordManagedLanydMigration(
  ...args: Parameters<typeof core.recordManagedLanydMigration>
): Promise<ReturnType<typeof core.recordManagedLanydMigration>> {
  const reply = await submitEnvironmentStoreCommand({
    operation: 'recordManagedLanydMigration',
    args
  })
  if (reply.operation !== 'recordManagedLanydMigration') {
    throw new Error('Unexpected environment store response')
  }
  return reply.value
}
