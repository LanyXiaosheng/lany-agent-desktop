export type LanyWorkspaceLayout = {
  path: string
  nestWorkspaces: boolean
}

export function normalizeWorkspaceDirHistory(value: unknown): LanyWorkspaceLayout[] {
  return Array.isArray(value) ? value.filter(isLanyWorkspaceLayout) : []
}

function isLanyWorkspaceLayout(value: unknown): value is LanyWorkspaceLayout {
  return (
    typeof value === 'object' &&
    value !== null &&
    'path' in value &&
    typeof value.path === 'string' &&
    'nestWorkspaces' in value &&
    typeof value.nestWorkspaces === 'boolean'
  )
}
