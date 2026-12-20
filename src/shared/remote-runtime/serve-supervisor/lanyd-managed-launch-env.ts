/** Managed launches alone enable idle exit and name the activation fence that keeps updates/rollbacks alive.
 * Dependency-free so the lanyd launcher can read it. */
export const LANYD_MANAGED_ACTIVATION_ROOT_ENV = 'LANY_LANYD_MANAGED_ACTIVATION_ROOT'

/** Host login env naming a machine's own managed-server data on a shared home; clones copy /etc/machine-id. */
export const LANY_MACHINE_NAME_ENV = 'LANY_MACHINE_NAME'
