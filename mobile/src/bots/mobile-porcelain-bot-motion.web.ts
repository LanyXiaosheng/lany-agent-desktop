import { StyleSheet } from 'react-native'
import type { CSSAnimationProperties } from 'react-native-reanimated'
import type { BotCharacterKind } from './mobile-porcelain-bot-look'

export {
  PIXEL_THEMES,
  resolveMobileBotLook,
  type BotCharacterKind,
  type PixelTheme
} from './mobile-porcelain-bot-look'

// Web-only CSS keyframes matching mobile-porcelain-bot-motion.ts (react-native-web compiles
// animationKeyframes from StyleSheet.create; web-entry/reanimated-page.mjs omits Reanimated's css helper).
type Registered = Record<'loop', CSSAnimationProperties>
function registered(style: object): CSSAnimationProperties {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: RNW-only style keys, absent from React Native's style types; callers share the native file's type and only place these in an Animated.View style array.
  const sheet = StyleSheet.create({ loop: style } as never) as unknown as Registered
  return sheet.loop
}

const HOP_LOOP = registered({
  animationKeyframes: [
    {
      '0%': { transform: 'translateY(0px)' },
      '45%': { transform: 'translateY(0px)' },
      '50%': { transform: 'translateY(-2px)' },
      '95%': { transform: 'translateY(-2px)' },
      '100%': { transform: 'translateY(0px)' }
    }
  ],
  animationDuration: '2200ms',
  animationIterationCount: 'infinite',
  animationTimingFunction: 'linear'
})

const GROOVE_LOOP = registered({
  animationKeyframes: [
    {
      '0%': { transform: 'translateY(0px) rotate(0deg)' },
      '25%': { transform: 'translateY(-1.8px) rotate(-6deg)' },
      '50%': { transform: 'translateY(0px) rotate(0deg)' },
      '75%': { transform: 'translateY(-1.8px) rotate(6deg)' },
      '100%': { transform: 'translateY(0px) rotate(0deg)' }
    }
  ],
  animationDuration: '1900ms',
  animationIterationCount: 'infinite',
  animationTimingFunction: 'cubic-bezier(0.42, 0, 0.58, 1)'
})

const EDGE_PEEK_LOOP = registered({
  animationKeyframes: [
    {
      '0%': { transform: 'translateX(0px) rotate(0deg)' },
      '18%': { transform: 'translateX(0px) rotate(0deg)' },
      '30%': { transform: 'translateX(-2.5px) rotate(-4deg)' },
      '46%': { transform: 'translateX(-2.5px) rotate(-4deg)' },
      '62%': { transform: 'translateX(2.5px) rotate(4deg)' },
      '78%': { transform: 'translateX(2.5px) rotate(4deg)' },
      '100%': { transform: 'translateX(0px) rotate(0deg)' }
    }
  ],
  animationDuration: '5200ms',
  animationIterationCount: 'infinite',
  animationTimingFunction: 'cubic-bezier(0.42, 0, 0.58, 1)'
})

const HEAD_SWAY_LOOP = registered({
  animationKeyframes: [
    {
      '0%': { transform: 'translateY(0px) rotate(0deg)' },
      '33%': { transform: 'translateY(-1px) rotate(-4.5deg)' },
      '66%': { transform: 'translateY(-1px) rotate(4.5deg)' },
      '100%': { transform: 'translateY(0px) rotate(0deg)' }
    }
  ],
  animationDuration: '3600ms',
  animationIterationCount: 'infinite',
  animationTimingFunction: 'cubic-bezier(0.42, 0, 0.58, 1)'
})

const NOD_LOOP = registered({
  animationKeyframes: [
    {
      '0%': { transform: 'translateY(0px)' },
      '70%': { transform: 'translateY(0px)' },
      '80%': { transform: 'translateY(1.8px)' },
      '90%': { transform: 'translateY(-1px)' },
      '100%': { transform: 'translateY(0px)' }
    }
  ],
  animationDuration: '2800ms',
  animationIterationCount: 'infinite',
  animationTimingFunction: 'cubic-bezier(0.42, 0, 0.58, 1)'
})

const BLINK_LOOP = registered({
  animationKeyframes: [
    {
      '0%': { transform: 'scaleY(1)' },
      '89%': { transform: 'scaleY(1)' },
      '92%': { transform: 'scaleY(0.15)' },
      '96%': { transform: 'scaleY(0.15)' },
      '99%': { transform: 'scaleY(1)' },
      '100%': { transform: 'scaleY(1)' }
    }
  ],
  animationDuration: '4400ms',
  animationIterationCount: 'infinite',
  animationTimingFunction: 'linear'
})

const NOTE_FLOAT_LOOP = registered({
  animationKeyframes: [
    {
      '0%': { opacity: 0, transform: 'translate(0px, 1.5px)' },
      '25%': { opacity: 1, transform: 'translate(0.5px, 0px)' },
      '80%': { opacity: 0.9, transform: 'translate(1.8px, -3px)' },
      '100%': { opacity: 0, transform: 'translate(2.5px, -4.2px)' }
    }
  ],
  animationDuration: '2200ms',
  animationIterationCount: 'infinite',
  animationTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)'
})

const ZZZ_FLOAT_LOOP = registered({
  animationKeyframes: [
    {
      '0%': { opacity: 0, transform: 'translate(0px, 1.5px)' },
      '25%': { opacity: 1, transform: 'translate(0.5px, 0px)' },
      '80%': { opacity: 0.9, transform: 'translate(1.8px, -3px)' },
      '100%': { opacity: 0, transform: 'translate(2.5px, -4.2px)' }
    }
  ],
  animationDuration: '3200ms',
  animationIterationCount: 'infinite',
  animationTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)'
})

const SPARK_LOOP = registered({
  animationKeyframes: [
    {
      '0%': { opacity: 0.78, transform: 'scale(1)' },
      '50%': { opacity: 1, transform: 'scale(1.1)' },
      '100%': { opacity: 0.78, transform: 'scale(1)' }
    }
  ],
  animationDuration: '2200ms',
  animationIterationCount: 'infinite',
  animationTimingFunction: 'cubic-bezier(0.42, 0, 0.58, 1)'
})

export function bodyMotionForKind(
  kind: BotCharacterKind,
  _phaseDelayMs: number
): CSSAnimationProperties {
  if (kind === 'compass') {
    return GROOVE_LOOP
  }
  if (kind === 'pulse') {
    return EDGE_PEEK_LOOP
  }
  if (kind === 'orbit' || kind === 'prism') {
    return HEAD_SWAY_LOOP
  }
  if (kind === 'shield') {
    return NOD_LOOP
  }
  return HOP_LOOP
}

export function blinkMotion(_phaseDelayMs: number): CSSAnimationProperties {
  return BLINK_LOOP
}

export function fxFloatMotion(
  kind: BotCharacterKind,
  _phaseDelayMs: number
): CSSAnimationProperties {
  return kind === 'star' ? ZZZ_FLOAT_LOOP : NOTE_FLOAT_LOOP
}

export function sparkMotion(_phaseDelayMs: number): CSSAnimationProperties {
  return SPARK_LOOP
}
