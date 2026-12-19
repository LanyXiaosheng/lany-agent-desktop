import type React from 'react'

export function SidebarToggleIcon({
  side,
  size = 16,
  className
}: {
  side: 'left' | 'right'
  size?: number
  className?: string
}): React.JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      aria-hidden
      className={className}
    >
      <rect width="18" height="18" x="3" y="3" rx="2.5" />
      <path d={side === 'left' ? 'M9 3v18' : 'M15 3v18'} />
    </svg>
  )
}
