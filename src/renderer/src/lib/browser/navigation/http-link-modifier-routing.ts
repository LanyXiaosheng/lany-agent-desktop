/** Shift traditionally forces system browser; the inversion setting instead chooses the other destination when system is already default. */
export function resolveModifierRouting(
  modifierHeld: boolean,
  openLinksInApp: boolean,
  modifierInverts: boolean
): { wantsLany: boolean; wantsSystemBrowser: boolean } {
  if (!modifierHeld) {
    return { wantsLany: false, wantsSystemBrowser: false }
  }
  if (!modifierInverts) {
    return { wantsLany: false, wantsSystemBrowser: true }
  }
  return { wantsLany: !openLinksInApp, wantsSystemBrowser: openLinksInApp }
}
