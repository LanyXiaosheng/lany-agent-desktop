import type { EmulatorShutdownOptions } from './backends/emulator-backend'
import { ensureSimulatorBooted, shutdownSimulatorDevice } from './simctl-simulator-devices'

/** The one record of which simulators Lany Agent booted, kept per device rather than per session: a
 *  re-attach or an overlapping attach finds the simulator already Booted, yet Lany Agent still owns it. */
export class SimulatorBootOwnership {
  private readonly bootedByLany = new Set<string>()

  async boot(udid: string): Promise<void> {
    if (await ensureSimulatorBooted(udid)) {
      this.bootedByLany.add(udid)
    }
  }

  /** Recycles a wedged boot without changing who owns the simulator. */
  async reboot(udid: string): Promise<void> {
    await shutdownSimulatorDevice(udid)
    await ensureSimulatorBooted(udid)
  }

  async shutdown(udid: string, options: EmulatorShutdownOptions = {}): Promise<void> {
    if (options.onlyIfBootedByLany && !this.bootedByLany.has(udid)) {
      return
    }
    await shutdownSimulatorDevice(udid)
    this.bootedByLany.delete(udid)
  }
}
