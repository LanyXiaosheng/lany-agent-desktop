import { useCallback, useEffect, useMemo, useState } from 'react'
import type { BotCharacterKind } from './mobile-porcelain-bot-look'
import type { BotCompanionMotion } from './mobile-porcelain-bot-motion'

export {
  PIXEL_THEMES,
  resolveMobileBotLook,
  type BotCharacterKind,
  type PixelTheme
} from './mobile-porcelain-bot-look'

// Compositor-thread Web Animations API loops (matching use-working-motion.web.ts).
// Running directly on HTMLElement guarantees smooth 60/120fps inside Android's mobile-web WebView
// without depending on Reanimated web CSS wrappers.
function useElementMotion(
  active: boolean,
  keyframes: Keyframe[] | null,
  duration: number,
  phaseDelayMs: number,
  easing: string,
  origin: string
): (node: unknown) => void {
  const [element, setElement] = useState<HTMLElement | null>(null)
  const ref = useCallback(
    (node: unknown) => setElement(node instanceof HTMLElement ? node : null),
    []
  )
  useEffect(() => {
    if (!active || !keyframes || element === null || typeof element.animate !== 'function') {
      return undefined
    }
    element.style.transformOrigin = origin
    const animation = element.animate(keyframes, {
      duration,
      delay: -phaseDelayMs,
      easing,
      iterations: Infinity
    })
    return () => animation.cancel()
  }, [active, element, keyframes, duration, phaseDelayMs, easing, origin])
  return ref
}

const EASE_IN_OUT = 'cubic-bezier(0.42, 0, 0.58, 1)'
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'

const BLINK_KEYFRAMES: Keyframe[] = [
  { offset: 0, transform: 'scaleY(1)' },
  { offset: 0.88, transform: 'scaleY(1)' },
  { offset: 0.92, transform: 'scaleY(0.12)' },
  { offset: 0.96, transform: 'scaleY(0.12)' },
  { offset: 0.99, transform: 'scaleY(1)' },
  { offset: 1, transform: 'scaleY(1)' }
]

const SPARK_KEYFRAMES: Keyframe[] = [
  { offset: 0, opacity: 0.76, transform: 'scale(1)' },
  { offset: 0.5, opacity: 1, transform: 'scale(1.1)' },
  { offset: 1, opacity: 0.76, transform: 'scale(1)' }
]

function bodyKeyframesFor(
  kind: BotCharacterKind,
  unit: number
): { keyframes: Keyframe[]; duration: number; easing: string } {
  if (kind === 'compass') {
    return {
      duration: 1800,
      easing: EASE_IN_OUT,
      keyframes: [
        { offset: 0, transform: 'translateY(0px) rotate(0deg)' },
        { offset: 0.25, transform: `translateY(${-unit}px) rotate(-7deg)` },
        { offset: 0.5, transform: 'translateY(0px) rotate(0deg)' },
        { offset: 0.75, transform: `translateY(${-unit}px) rotate(7deg)` },
        { offset: 1, transform: 'translateY(0px) rotate(0deg)' }
      ]
    }
  }
  if (kind === 'pulse') {
    const dx = Number((unit * 1.4).toFixed(2))
    return {
      duration: 4600,
      easing: EASE_IN_OUT,
      keyframes: [
        { offset: 0, transform: 'translateX(0px) rotate(0deg)' },
        { offset: 0.18, transform: 'translateX(0px) rotate(0deg)' },
        { offset: 0.3, transform: `translateX(${-dx}px) rotate(-5deg)` },
        { offset: 0.46, transform: `translateX(${-dx}px) rotate(-5deg)` },
        { offset: 0.62, transform: `translateX(${dx}px) rotate(5deg)` },
        { offset: 0.78, transform: `translateX(${dx}px) rotate(5deg)` },
        { offset: 1, transform: 'translateX(0px) rotate(0deg)' }
      ]
    }
  }
  if (kind === 'orbit' || kind === 'prism') {
    const dy = Number((-unit * 0.65).toFixed(2))
    return {
      duration: 3200,
      easing: EASE_IN_OUT,
      keyframes: [
        { offset: 0, transform: 'translateY(0px) rotate(0deg)' },
        { offset: 0.33, transform: `translateY(${dy}px) rotate(-5.5deg)` },
        { offset: 0.66, transform: `translateY(${dy}px) rotate(5.5deg)` },
        { offset: 1, transform: 'translateY(0px) rotate(0deg)' }
      ]
    }
  }
  if (kind === 'shield') {
    const down = Number((unit * 1.1).toFixed(2))
    const up = Number((-unit * 0.6).toFixed(2))
    return {
      duration: 2600,
      easing: EASE_IN_OUT,
      keyframes: [
        { offset: 0, transform: 'translateY(0px)' },
        { offset: 0.68, transform: 'translateY(0px)' },
        { offset: 0.8, transform: `translateY(${down}px)` },
        { offset: 0.9, transform: `translateY(${up}px)` },
        { offset: 1, transform: 'translateY(0px)' }
      ]
    }
  }
  const hop = Number((-unit * 1.25).toFixed(2))
  return {
    duration: 1900,
    easing: 'linear',
    keyframes: [
      { offset: 0, transform: 'translateY(0px)' },
      { offset: 0.42, transform: 'translateY(0px)' },
      { offset: 0.5, transform: `translateY(${hop}px)` },
      { offset: 0.92, transform: `translateY(${hop}px)` },
      { offset: 1, transform: 'translateY(0px)' }
    ]
  }
}

export function useMobileBotCompanionMotion(
  kind: BotCharacterKind,
  phaseDelayMs: number,
  size: number,
  active: boolean
): BotCompanionMotion {
  const unit = Number(Math.max(1.2, Math.min(3.2, size / 12)).toFixed(2))
  const hasFx = kind === 'compass' || kind === 'star' || kind === 'prism'
  const hasSpark = kind === 'orbit' || kind === 'layers' || kind === 'shield'
  const hasBlink = kind !== 'shield'

  const bodySpec = useMemo(() => bodyKeyframesFor(kind, unit), [kind, unit])
  const fxKeyframes = useMemo<Keyframe[] | null>(() => {
    if (!hasFx) {
      return null
    }
    const dx = Number((unit * 1.5).toFixed(2))
    const startY = Number((unit * 0.7).toFixed(2))
    const endY = Number((-unit * 2.2).toFixed(2))
    return [
      { offset: 0, opacity: 0, transform: `translate(0px, ${startY}px)` },
      {
        offset: 0.22,
        opacity: 1,
        transform: `translate(${Number((dx * 0.25).toFixed(2))}px, 0px)`
      },
      {
        offset: 0.8,
        opacity: 0.9,
        transform: `translate(${Number((dx * 0.8).toFixed(2))}px, ${Number((endY * 0.8).toFixed(2))}px)`
      },
      { offset: 1, opacity: 0, transform: `translate(${dx}px, ${endY}px)` }
    ]
  }, [hasFx, unit])

  const bodyRef = useElementMotion(
    active,
    bodySpec.keyframes,
    bodySpec.duration,
    phaseDelayMs,
    bodySpec.easing,
    '50% 75%'
  )
  const blinkRef = useElementMotion(
    active && hasBlink,
    BLINK_KEYFRAMES,
    4000,
    phaseDelayMs,
    'linear',
    '50% 50%'
  )
  const fxRef = useElementMotion(
    active && hasFx,
    fxKeyframes,
    kind === 'star' ? 3000 : 2100,
    phaseDelayMs,
    EASE_OUT,
    '50% 50%'
  )
  const sparkRef = useElementMotion(
    active && hasSpark,
    SPARK_KEYFRAMES,
    2100,
    phaseDelayMs,
    EASE_IN_OUT,
    '50% 50%'
  )

  return useMemo(
    () => ({
      body: { ref: bodyRef, style: undefined },
      blink: { ref: blinkRef, style: undefined },
      fx: { ref: fxRef, style: undefined },
      spark: { ref: sparkRef, style: undefined }
    }),
    [bodyRef, blinkRef, fxRef, sparkRef]
  )
}
