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
        d="M12 12C12 10.343 13.343 9 15 9H23C24.657 9 26 10.343 26 12V40H48C49.657 40 51 41.343 51 43V51C51 52.657 49.657 54 48 54H15C13.343 54 12 52.657 12 51V12Z"
      />
      <path
        className={cn('transition-colors duration-200', active && 'lany-star-pulse')}
        style={{ fill: 'var(--lany-cobalt, #2563eb)' }}
        d="M42.5 9L45.9 18.6L55.5 22L45.9 25.4L42.5 35L39.1 25.4L29.5 22L39.1 18.6L42.5 9Z"
      />
    </svg>
  )
}
