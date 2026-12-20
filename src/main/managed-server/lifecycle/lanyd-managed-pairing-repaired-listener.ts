let listener: (environmentId: string) => void | Promise<void> = () => {}

export function setManagedLanydPairingRepairedListener(
  next: (environmentId: string) => void | Promise<void>
): void {
  listener = next
}

export function notifyManagedLanydPairingRepaired(environmentId: string): void | Promise<void> {
  return listener(environmentId)
}
