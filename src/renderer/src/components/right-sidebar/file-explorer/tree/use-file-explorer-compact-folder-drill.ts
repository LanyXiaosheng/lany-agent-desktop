import { useEffect, useRef } from 'react'
import { useAppStore } from '@/store/index'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { useLanyPreferences } from '@/lib/lany-preferences'
import { isDotfileRelativePath } from './file-explorer-entries'
import { fileExplorerDirDepth } from './file-explorer-dir-pages'
import type { DirCache } from './file-explorer-types'

/**
 * Auto-drills & shallowly pre-peeks single-child directory chains (e.g. Java `src/main/java/com/acme`)
 * while respecting hidden dotfiles (such as macOS `.DS_Store`), so 1 click lands straight on files.
 */
export function useFileExplorerCompactFolderDrill({
  workspaceKey,
  visibleFilesWorktreePath,
  displayRootPath,
  expanded,
  dirCache,
  loadingDirPaths,
  runtimeEnvironmentId,
  loadDir
}: {
  workspaceKey: string | null
  visibleFilesWorktreePath: string | null
  displayRootPath: string | null
  expanded: Set<string>
  dirCache: Record<string, DirCache>
  loadingDirPaths: ReadonlySet<string>
  runtimeEnvironmentId: string | null
  loadDir: (dirPath: string, depth: number) => Promise<boolean>
}): void {
  const { cleanMode } = useLanyPreferences()
  const showDotfiles = useAppStoreKey('showDotfilesByWorktree', (map) =>
    workspaceKey ? (map[workspaceKey] ?? !cleanMode) : !cleanMode
  )
  const autoDrilledRef = useRef<Set<string>>(new Set())
  const prePeekedRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    autoDrilledRef.current.clear()
    prePeekedRef.current.clear()
  }, [visibleFilesWorktreePath, showDotfiles])

  useEffect(() => {
    if (!workspaceKey || !visibleFilesWorktreePath) {
      return
    }
    const visibleChildrenOf = (dirPath: string) => {
      const cached = dirCache[dirPath]
      if (!cached || cached.error || cached.more) {
        return null
      }
      return cached.children.filter(
        (child) =>
          showDotfiles || !isDotfileRelativePath(child.relativePath, visibleFilesWorktreePath)
      )
    }

    const toAutoExpand: string[] = []
    for (const dirPath of expanded) {
      if (autoDrilledRef.current.has(dirPath)) {
        continue
      }
      const visible = visibleChildrenOf(dirPath)
      if (!visible) {
        continue
      }
      autoDrilledRef.current.add(dirPath)
      if (visible.length === 1 && visible[0]!.isDirectory) {
        const onlyChildPath = visible[0]!.path
        if (!expanded.has(onlyChildPath)) {
          toAutoExpand.push(onlyChildPath)
        }
      }
    }
    if (toAutoExpand.length > 0) {
      useAppStore.setState((state) => {
        const prev = state.expandedDirs[workspaceKey] ?? new Set<string>()
        const next = new Set(prev)
        let changed = false
        for (const path of toAutoExpand) {
          if (!next.has(path)) {
            next.add(path)
            changed = true
          }
        }
        return changed ? { expandedDirs: { ...state.expandedDirs, [workspaceKey]: next } } : state
      })
    }

    // On local repos, pre-peek child directories of expanded folders and follow single-child chains
    // so collapsed Java packages already display compacted (e.g. `java / com / ...`) before clicking.
    if (runtimeEnvironmentId !== null) {
      return
    }
    const dirsToCheck = new Set<string>([
      ...(displayRootPath ? [displayRootPath] : []),
      ...expanded
    ])
    for (const peekedPath of prePeekedRef.current) {
      const visible = visibleChildrenOf(peekedPath)
      if (visible && visible.length === 1 && visible[0]!.isDirectory) {
        dirsToCheck.add(peekedPath)
      }
    }
    const toPeek: string[] = []
    for (const parentPath of dirsToCheck) {
      const visible = visibleChildrenOf(parentPath)
      if (!visible) {
        continue
      }
      const childDirs = visible.filter((child) => child.isDirectory)
      if (childDirs.length === 0 || childDirs.length > 8) {
        continue
      }
      for (const child of childDirs) {
        if (
          !dirCache[child.path] &&
          !loadingDirPaths.has(child.path) &&
          !prePeekedRef.current.has(child.path)
        ) {
          prePeekedRef.current.add(child.path)
          toPeek.push(child.path)
          if (toPeek.length >= 6) {
            break
          }
        }
      }
      if (toPeek.length >= 6) {
        break
      }
    }
    for (const dirPath of toPeek) {
      void loadDir(dirPath, fileExplorerDirDepth(visibleFilesWorktreePath, dirPath))
    }
  }, [
    workspaceKey,
    visibleFilesWorktreePath,
    displayRootPath,
    expanded,
    dirCache,
    loadingDirPaths,
    showDotfiles,
    runtimeEnvironmentId,
    loadDir
  ])
}
