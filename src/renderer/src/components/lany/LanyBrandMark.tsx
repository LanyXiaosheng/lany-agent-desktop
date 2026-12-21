import React from 'react'
import { cn } from '@/lib/class-names'

type LanyBrandMarkProps = {
  className?: string
  /** Highlights the 4-point star with a subtle living pulse when agents are active. */
  active?: boolean
  /** Keeps the 4-point star restrained in monochrome ink for chrome/footer placements. */
  monochrome?: boolean
}

/**
 * Pure vector geometric L + curved 4-point star emblem derived from `resources/logo.svg`.
 * The L stays grounded in foreground ink while the star carries the active Obsidian Prism accent.
 */
export function LanyBrandMark({
  className,
  active = false,
  monochrome = false
}: LanyBrandMarkProps): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn('size-3.5 shrink-0', className)}
    >
      <path
        fill="currentColor"
        d="M14 13C14 11.343 15.343 10 17 10H24C25.657 10 27 11.343 27 13V39H47C48.657 39 50 40.343 50 42V49C50 50.657 48.657 52 47 52H17C15.343 52 14 50.657 14 49V13Z"
      />
      <path
        className={cn(
          'transition-[fill,opacity] duration-200',
          active && 'lany-star-pulse',
          monochrome && 'opacity-70 group-hover:opacity-100'
        )}
        style={{
          fill: monochrome ? 'currentColor' : 'var(--lany-accent, var(--ai-action-accent))'
        }}
        d="M41.5 9C42.2 17.4 45.6 20.8 54 21.5C45.6 22.2 42.2 25.6 41.5 34C40.8 25.6 37.4 22.2 29 21.5C37.4 20.8 40.8 17.4 41.5 9Z"
      />
    </svg>
  )
}
