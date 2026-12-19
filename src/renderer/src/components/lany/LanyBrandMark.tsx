import React from 'react'
import { cn } from '@/lib/class-names'

type LanyBrandMarkProps = {
  className?: string
  /** Highlights the 4-point star with a subtle living pulse when agents are active. */
  active?: boolean
}

/**
 * Geometric L + 4-point star emblem derived from `resources/logo.svg`.
 * The L stays grounded in foreground ink while the star carries the active Lany accent.
 */
export function LanyBrandMark({
  className,
  active = false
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
        className={cn('transition-colors duration-200', active && 'lany-star-pulse')}
        style={{ fill: 'var(--lany-accent, var(--ai-action-accent))' }}
        d="M41.5 10.5L44.6 19.4L53.5 22.5L44.6 25.6L41.5 34.5L38.4 25.6L29.5 22.5L38.4 19.4L41.5 10.5Z"
      />
    </svg>
  )
}
