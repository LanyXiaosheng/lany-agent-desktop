// The Lany Agent profile this lanyd opened at startup, which it serves for the process's life.

let served: string | null = null

export function recordLanydServedProfile(profileId: string): void {
  served = profileId
}

/** Null before a profile opens: nothing is served yet. */
export function lanydServedProfileId(): string | null {
  return served
}
