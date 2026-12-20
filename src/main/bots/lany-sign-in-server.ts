import { hostname } from 'node:os'
import type { LanySignInServer } from '../../shared/bots/host-lany-sign-in'

/** This host's name for its signed-out copy when it is a headless Lany Agent server (`lany serve`, lanyd),
 *  as `lany auth login` names it; null on a computer with Lany Agent's window. */
export function lanySignInServer(runtime: { servesWithoutWindow(): boolean }): LanySignInServer {
  return runtime.servesWithoutWindow() ? hostname().slice(0, 256) : null
}
