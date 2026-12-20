import type { LanyRuntimeService } from '../../lany-runtime'

export const availableRevealWorkspace: LanyRuntimeService['prepareStructuredAgentSessionRevealWorkspace'] =
  async () => ({
    current: () => true,
    check: () => {},
    release: Object.assign(() => {}, { isCurrent: () => true })
  })
