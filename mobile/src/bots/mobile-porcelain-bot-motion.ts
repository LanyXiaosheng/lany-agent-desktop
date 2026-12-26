import { useEffect, useMemo, useRef } from 'react'
import { Animated, Easing } from 'react-native'
import type { BotCharacterKind } from './mobile-porcelain-bot-look'

export {
  PIXEL_THEMES,
  resolveMobileBotLook,
  type BotCharacterKind,
  type PixelTheme
} from './mobile-porcelain-bot-look'

export type BotMotionLayer = {
  ref: (node: unknown) => void
  style: Animated.WithAnimatedValue<object> | undefined
}

export type BotCompanionMotion = {
  body: BotMotionLayer
  blink: BotMotionLayer
  fx: BotMotionLayer
  spark: BotMotionLayer
}

function noRef(): void {}

const EASE_IN_OUT = Easing.bezier(0.42, 0, 0.58, 1)
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)

function startStaggeredLoop(anim: Animated.CompositeAnimation, delayMs: number): () => void {
  if (delayMs <= 0) {
    anim.start()
    return () => anim.stop()
  }
  const timer = setTimeout(() => anim.start(), delayMs)
  return () => {
    clearTimeout(timer)
    anim.stop()
  }
}

function loopTiming(value: Animated.Value, duration: number, easing = Easing.linear) {
  return Animated.loop(
    Animated.timing(value, {
      toValue: 1,
      duration,
      easing,
      isInteraction: false,
      useNativeDriver: true
    })
  )
}

function interpNum(value: Animated.Value, inputRange: number[], outputRange: number[]) {
  return value.interpolate({ inputRange, outputRange })
}

function interpDeg(value: Animated.Value, inputRange: number[], outputRange: string[]) {
  return value.interpolate({ inputRange, outputRange })
}

function bodyDurationFor(kind: BotCharacterKind): number {
  if (kind === 'compass') {
    return 1800
  }
  if (kind === 'pulse') {
    return 4600
  }
  if (kind === 'orbit' || kind === 'prism') {
    return 3200
  }
  return kind === 'shield' ? 2600 : 1900
}

/**
 * Native UI-thread (useNativeDriver: true) animation loops for the 20x20 Living Pixel Companion Suite.
 * Matches the web compositor implementation in mobile-porcelain-bot-motion.web.ts.
 */
export function useMobileBotCompanionMotion(
  kind: BotCharacterKind,
  phaseDelayMs: number,
  size: number,
  active: boolean
): BotCompanionMotion {
  const bodyProgress = useRef(new Animated.Value(0)).current
  const blinkProgress = useRef(new Animated.Value(0)).current
  const fxProgress = useRef(new Animated.Value(0)).current
  const sparkProgress = useRef(new Animated.Value(0)).current

  const hasFx = kind === 'compass' || kind === 'star' || kind === 'prism'
  const hasSpark = kind === 'orbit' || kind === 'layers' || kind === 'shield'
  const hasBlink = kind !== 'shield'
  const staggerMs = phaseDelayMs % 900

  useEffect(() => {
    if (!active) {
      bodyProgress.setValue(0)
      blinkProgress.setValue(0)
      fxProgress.setValue(0)
      sparkProgress.setValue(0)
      return undefined
    }
    const cleanups: (() => void)[] = [
      startStaggeredLoop(loopTiming(bodyProgress, bodyDurationFor(kind)), staggerMs)
    ]
    if (hasBlink) {
      cleanups.push(startStaggeredLoop(loopTiming(blinkProgress, 4000), (staggerMs + 350) % 1400))
    }
    if (hasFx) {
      const fxDuration = kind === 'star' ? 3000 : 2100
      cleanups.push(
        startStaggeredLoop(loopTiming(fxProgress, fxDuration, EASE_OUT), (staggerMs + 200) % 1100)
      )
    }
    if (hasSpark) {
      const to = (toValue: number) =>
        Animated.timing(sparkProgress, {
          toValue,
          duration: 1050,
          easing: EASE_IN_OUT,
          isInteraction: false,
          useNativeDriver: true
        })
      cleanups.push(startStaggeredLoop(Animated.loop(Animated.sequence([to(1), to(0)])), staggerMs))
    }
    return () => {
      for (const cleanup of cleanups) {
        cleanup()
      }
    }
  }, [
    active,
    kind,
    staggerMs,
    hasBlink,
    hasFx,
    hasSpark,
    bodyProgress,
    blinkProgress,
    fxProgress,
    sparkProgress
  ])

  const unit = Math.max(1.2, Math.min(3.2, size / 12))

  const bodyStyle = useMemo(() => {
    if (!active) {
      return undefined
    }
    if (kind === 'compass') {
      return {
        transform: [
          { translateY: interpNum(bodyProgress, [0, 0.25, 0.5, 0.75, 1], [0, -unit, 0, -unit, 0]) },
          {
            rotate: interpDeg(
              bodyProgress,
              [0, 0.25, 0.5, 0.75, 1],
              ['0deg', '-7deg', '0deg', '7deg', '0deg']
            )
          }
        ]
      }
    }
    if (kind === 'pulse') {
      const r = [0, 0.18, 0.3, 0.46, 0.62, 0.78, 1]
      return {
        transform: [
          {
            translateX: interpNum(bodyProgress, r, [
              0,
              0,
              -unit * 1.4,
              -unit * 1.4,
              unit * 1.4,
              unit * 1.4,
              0
            ])
          },
          {
            rotate: interpDeg(bodyProgress, r, [
              '0deg',
              '0deg',
              '-5deg',
              '-5deg',
              '5deg',
              '5deg',
              '0deg'
            ])
          }
        ]
      }
    }
    if (kind === 'orbit' || kind === 'prism') {
      return {
        transform: [
          {
            translateY: interpNum(
              bodyProgress,
              [0, 0.33, 0.66, 1],
              [0, -unit * 0.65, -unit * 0.65, 0]
            )
          },
          {
            rotate: interpDeg(
              bodyProgress,
              [0, 0.33, 0.66, 1],
              ['0deg', '-5.5deg', '5.5deg', '0deg']
            )
          }
        ]
      }
    }
    if (kind === 'shield') {
      return {
        transform: [
          {
            translateY: interpNum(
              bodyProgress,
              [0, 0.68, 0.8, 0.9, 1],
              [0, 0, unit * 1.1, -unit * 0.6, 0]
            )
          }
        ]
      }
    }
    return {
      transform: [
        {
          translateY: interpNum(
            bodyProgress,
            [0, 0.42, 0.5, 0.92, 1],
            [0, 0, -unit * 1.25, -unit * 1.25, 0]
          )
        }
      ]
    }
  }, [active, bodyProgress, kind, unit])

  const blinkStyle = useMemo(
    () =>
      active && hasBlink
        ? {
            transform: [
              {
                scaleY: interpNum(
                  blinkProgress,
                  [0, 0.88, 0.92, 0.96, 0.99, 1],
                  [1, 1, 0.12, 0.12, 1, 1]
                )
              }
            ]
          }
        : undefined,
    [active, blinkProgress, hasBlink]
  )

  const fxStyle = useMemo(
    () =>
      active && hasFx
        ? {
            opacity: interpNum(fxProgress, [0, 0.22, 0.8, 1], [0, 1, 0.9, 0]),
            transform: [
              { translateX: interpNum(fxProgress, [0, 1], [0, unit * 1.5]) },
              { translateY: interpNum(fxProgress, [0, 1], [unit * 0.7, -unit * 2.2]) }
            ]
          }
        : undefined,
    [active, fxProgress, hasFx, unit]
  )

  const sparkStyle = useMemo(
    () =>
      active && hasSpark
        ? {
            opacity: interpNum(sparkProgress, [0, 1], [0.76, 1]),
            transform: [{ scale: interpNum(sparkProgress, [0, 1], [1, 1.1]) }]
          }
        : undefined,
    [active, sparkProgress, hasSpark]
  )

  return useMemo(
    () => ({
      body: { ref: noRef, style: bodyStyle },
      blink: { ref: noRef, style: blinkStyle },
      fx: { ref: noRef, style: fxStyle },
      spark: { ref: noRef, style: sparkStyle }
    }),
    [bodyStyle, blinkStyle, fxStyle, sparkStyle]
  )
}
