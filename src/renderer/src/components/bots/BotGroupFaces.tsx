import React from 'react'
import { cn } from '@/lib/class-names'
import type { Bot } from '../../../../shared/bot-types'
import {
  BOT_GROUP_FACE_SLOT,
  type BotGroupFace
} from '../../../../shared/bots/bot-group-face-layout'
import { BotAvatar, BotAvatarTile } from './BotAvatar'

/** A group's member mosaic inside a single crisp 2x2 tile, scaling cleanly at any slot size without overflow. */
export function BotGroupFaces({
  faces: layout,
  className,
  slot = BOT_GROUP_FACE_SLOT
}: {
  faces: readonly BotGroupFace<Bot>[]
  /** Sizes the slot the faces fill. */
  className: string
  /** Kept for caller compatibility; grid cells scale smoothly to the container. */
  slot?: number
}): React.JSX.Element {
  const cells = layout.slice(0, 4)
  const isCompact = slot <= 24
  const cellFontPx = Math.max(7, Math.round(slot * 0.28))
  return (
    <span
      className={cn(
        'relative grid shrink-0 grid-cols-2 grid-rows-2 place-items-center overflow-visible bg-transparent',
        isCompact ? 'gap-[1px] p-0' : 'gap-[2px] p-0',
        className
      )}
      data-testid="bot-group-faces"
    >
      {cells.map((face, index) =>
        'member' in face.face ? (
          <BotAvatar
            key={face.key}
            bot={face.face.member}
            className={cn(
              'size-full border-0 bg-transparent [&_svg]:size-[85%]',
              cells.length === 1 && 'col-span-2 row-span-2',
              cells.length === 2 && 'row-span-2',
              cells.length === 3 && index === 2 && 'col-span-2 w-1/2'
            )}
            style={{ fontSize: cellFontPx }}
          />
        ) : (
          <BotAvatarTile
            key={face.key}
            src={null}
            fallback={`+${face.face.more}`}
            className="col-start-2 row-start-2 size-full rounded-full border-0 bg-muted/75 font-semibold text-muted-foreground tabular-nums"
            style={{ fontSize: cellFontPx }}
          />
        )
      )}
    </span>
  )
}
