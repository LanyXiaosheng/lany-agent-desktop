// Minimalist Porcelain Prism file & folder icons: crisp 1.6px thin-stroke Lucide silhouettes
// with restrained, desaturated semantic tints that harmonize seamlessly with Lany Agent's chrome.
import type { CSSProperties } from 'react'
import {
  Coffee,
  Database,
  File,
  FileCode2,
  FileCog,
  FileImage,
  FileJson,
  FileLock2,
  FileSpreadsheet,
  FileTerminal,
  FileText,
  Folder,
  FolderOpen
} from 'lucide-react'
import { cn } from '@/lib/class-names'

type GlyphProps = { className?: string; style?: CSSProperties }

function basenameLower(path: string | null | undefined): string {
  if (!path) {
    return ''
  }
  const slash = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
  return (slash >= 0 ? path.slice(slash + 1) : path).toLowerCase()
}

/** Refined minimalist folder silhouette matching the app's quiet monochrome-porcelain chrome. */
export function LanyFolderGlyph({
  open,
  className,
  style
}: GlyphProps & { folderPath?: string; open: boolean }): React.JSX.Element {
  const Icon = open ? FolderOpen : Folder
  return (
    <Icon
      aria-hidden="true"
      strokeWidth={1.65}
      className={cn(
        'shrink-0 transition-colors',
        open
          ? 'fill-foreground/[0.06] text-foreground/75'
          : 'fill-foreground/[0.04] text-muted-foreground/85',
        className
      )}
      style={style}
    />
  )
}

/** Crisp thin-stroke semantic file icon with restrained, desaturated architectural tints. */
export function LanyFileGlyph({
  filePath,
  className,
  style
}: GlyphProps & { filePath: string | null | undefined }): React.JSX.Element {
  const name = basenameLower(filePath)
  const dot = name.lastIndexOf('.')
  const ext = dot > 0 ? name.slice(dot + 1) : ''
  const common = { 'aria-hidden': true as const, strokeWidth: 1.65, style }

  if (
    name === 'package-lock.json' ||
    name === 'pnpm-lock.yaml' ||
    name === 'yarn.lock' ||
    name === '.env' ||
    name.startsWith('.env.')
  ) {
    return <FileLock2 {...common} className={cn('text-muted-foreground/65', className)} />
  }
  if (
    name === 'pom.xml' ||
    name === 'dockerfile' ||
    name.startsWith('dockerfile.') ||
    name.startsWith('vite.config') ||
    name.startsWith('wrangler.') ||
    name === '.gitignore'
  ) {
    return <FileCog {...common} className={cn('text-slate-500 dark:text-slate-400', className)} />
  }
  if (name === 'package.json' || (name.startsWith('tsconfig') && ext === 'json')) {
    return (
      <FileJson {...common} className={cn('text-blue-600/70 dark:text-blue-400/75', className)} />
    )
  }

  switch (ext) {
    case 'java':
      return (
        <Coffee {...common} className={cn('text-amber-700/75 dark:text-amber-400/75', className)} />
      )
    case 'ts':
    case 'tsx':
    case 'mts':
    case 'cts':
    case 'go':
    case 'py':
      return (
        <FileCode2
          {...common}
          className={cn('text-blue-600/70 dark:text-blue-400/75', className)}
        />
      )
    case 'js':
    case 'jsx':
    case 'mjs':
    case 'cjs':
    case 'rs':
    case 'swift':
      return (
        <FileCode2
          {...common}
          className={cn('text-amber-700/70 dark:text-amber-400/75', className)}
        />
      )
    case 'kt':
    case 'kts':
    case 'css':
    case 'scss':
    case 'less':
      return (
        <FileCode2
          {...common}
          className={cn('text-violet-600/70 dark:text-violet-400/75', className)}
        />
      )
    case 'html':
    case 'htm':
    case 'vue':
    case 'svelte':
    case 'c':
    case 'cpp':
    case 'h':
    case 'hpp':
    case 'cs':
    case 'rb':
    case 'php':
      return (
        <FileCode2
          {...common}
          className={cn('text-slate-600/80 dark:text-slate-300/80', className)}
        />
      )
    case 'json':
    case 'jsonc':
      return (
        <FileJson
          {...common}
          className={cn('text-amber-700/65 dark:text-amber-400/70', className)}
        />
      )
    case 'md':
    case 'mdx':
    case 'txt':
      return (
        <FileText {...common} className={cn('text-sky-700/70 dark:text-sky-400/75', className)} />
      )
    case 'yml':
    case 'yaml':
    case 'toml':
    case 'xml':
    case 'ini':
    case 'gradle':
    case 'properties':
      return (
        <FileCog
          {...common}
          className={cn('text-slate-500/85 dark:text-slate-400/85', className)}
        />
      )
    case 'png':
    case 'jpg':
    case 'jpeg':
    case 'gif':
    case 'webp':
    case 'svg':
    case 'ico':
      return (
        <FileImage
          {...common}
          className={cn('text-emerald-700/70 dark:text-emerald-400/75', className)}
        />
      )
    case 'sh':
    case 'zsh':
    case 'bash':
      return (
        <FileTerminal
          {...common}
          className={cn('text-emerald-700/70 dark:text-emerald-400/75', className)}
        />
      )
    case 'sql':
    case 'db':
    case 'sqlite':
      return (
        <Database {...common} className={cn('text-blue-600/70 dark:text-blue-400/75', className)} />
      )
    case 'csv':
    case 'xlsx':
    case 'xls':
      return (
        <FileSpreadsheet
          {...common}
          className={cn('text-emerald-700/70 dark:text-emerald-400/75', className)}
        />
      )
    default:
      return <File {...common} className={cn('text-muted-foreground/70', className)} />
  }
}
