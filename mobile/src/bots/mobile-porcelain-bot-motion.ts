import { css, cubicBezier, type CSSAnimationProperties } from 'react-native-reanimated'
import type { BotCharacterKind } from './mobile-porcelain-bot-look'

export {
  PIXEL_THEMES,
  resolveMobileBotLook,
  type BotCharacterKind,
  type PixelTheme
} from './mobile-porcelain-bot-look'

const EASE_IN_OUT = cubicBezier(0.42, 0, 0.58, 1)
const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1)

const HOP_KEYFRAMES = css.keyframes({
  '0%': { transform: [{ translateY: 0 }] },
  '45%': { transform: [{ translateY: 0 }] },
  '50%': { transform: [{ translateY: -2 }] },
  '95%': { transform: [{ translateY: -2 }] },
  '100%': { transform: [{ translateY: 0 }] }
})

const GROOVE_KEYFRAMES = css.keyframes({
  '0%': { transform: [{ translateY: 0 }, { rotate: '0deg' }] },
  '25%': { transform: [{ translateY: -1.8 }, { rotate: '-6deg' }] },
  '50%': { transform: [{ translateY: 0 }, { rotate: '0deg' }] },
  '75%': { transform: [{ translateY: -1.8 }, { rotate: '6deg' }] },
  '100%': { transform: [{ translateY: 0 }, { rotate: '0deg' }] }
})

const EDGE_PEEK_KEYFRAMES = css.keyframes({
  '0%': { transform: [{ translateX: 0 }, { rotate: '0deg' }] },
  '18%': { transform: [{ translateX: 0 }, { rotate: '0deg' }] },
  '30%': { transform: [{ translateX: -2.5 }, { rotate: '-4deg' }] },
  '46%': { transform: [{ translateX: -2.5 }, { rotate: '-4deg' }] },
  '62%': { transform: [{ translateX: 2.5 }, { rotate: '4deg' }] },
  '78%': { transform: [{ translateX: 2.5 }, { rotate: '4deg' }] },
  '100%': { transform: [{ translateX: 0 }, { rotate: '0deg' }] }
})

const HEAD_SWAY_KEYFRAMES = css.keyframes({
  '0%': { transform: [{ translateY: 0 }, { rotate: '0deg' }] },
  '33%': { transform: [{ translateY: -1 }, { rotate: '-4.5deg' }] },
  '66%': { transform: [{ translateY: -1 }, { rotate: '4.5deg' }] },
  '100%': { transform: [{ translateY: 0 }, { rotate: '0deg' }] }
})

const NOD_KEYFRAMES = css.keyframes({
  '0%': { transform: [{ translateY: 0 }] },
  '70%': { transform: [{ translateY: 0 }] },
  '80%': { transform: [{ translateY: 1.8 }] },
  '90%': { transform: [{ translateY: -1 }] },
  '100%': { transform: [{ translateY: 0 }] }
})

const BLINK_KEYFRAMES = css.keyframes({
  '0%': { transform: [{ scaleY: 1 }] },
  '89%': { transform: [{ scaleY: 1 }] },
  '92%': { transform: [{ scaleY: 0.15 }] },
  '96%': { transform: [{ scaleY: 0.15 }] },
  '99%': { transform: [{ scaleY: 1 }] },
  '100%': { transform: [{ scaleY: 1 }] }
})

const NOTE_FLOAT_KEYFRAMES = css.keyframes({
  '0%': { opacity: 0, transform: [{ translateX: 0 }, { translateY: 1.5 }] },
  '25%': { opacity: 1, transform: [{ translateX: 0.5 }, { translateY: 0 }] },
  '80%': { opacity: 0.9, transform: [{ translateX: 1.8 }, { translateY: -3 }] },
  '100%': { opacity: 0, transform: [{ translateX: 2.5 }, { translateY: -4.2 }] }
})

const SPARK_KEYFRAMES = css.keyframes({
  '0%': { opacity: 0.78, transform: [{ scale: 1 }] },
  '50%': { opacity: 1, transform: [{ scale: 1.1 }] },
  '100%': { opacity: 0.78, transform: [{ scale: 1 }] }
})

export function bodyMotionForKind(
  kind: BotCharacterKind,
  phaseDelayMs: number
): CSSAnimationProperties {
  if (kind === 'compass') {
    return {
      animationName: GROOVE_KEYFRAMES,
      animationDuration: 1900,
      animationDelay: -phaseDelayMs,
      animationIterationCount: 'infinite',
      animationTimingFunction: EASE_IN_OUT
    }
  }
  if (kind === 'pulse') {
    return {
      animationName: EDGE_PEEK_KEYFRAMES,
      animationDuration: 5200,
      animationDelay: -phaseDelayMs,
      animationIterationCount: 'infinite',
      animationTimingFunction: EASE_IN_OUT
    }
  }
  if (kind === 'orbit' || kind === 'prism') {
    return {
      animationName: HEAD_SWAY_KEYFRAMES,
      animationDuration: 3600,
      animationDelay: -phaseDelayMs,
      animationIterationCount: 'infinite',
      animationTimingFunction: EASE_IN_OUT
    }
  }
  if (kind === 'shield') {
    return {
      animationName: NOD_KEYFRAMES,
      animationDuration: 2800,
      animationDelay: -phaseDelayMs,
      animationIterationCount: 'infinite',
      animationTimingFunction: EASE_IN_OUT
    }
  }
  return {
    animationName: HOP_KEYFRAMES,
    animationDuration: 2200,
    animationDelay: -phaseDelayMs,
    animationIterationCount: 'infinite',
    animationTimingFunction: 'linear'
  }
}

export function blinkMotion(phaseDelayMs: number): CSSAnimationProperties {
  return {
    animationName: BLINK_KEYFRAMES,
    animationDuration: 4400,
    animationDelay: -phaseDelayMs,
    animationIterationCount: 'infinite',
    animationTimingFunction: 'linear'
  }
}

export function fxFloatMotion(
  kind: BotCharacterKind,
  phaseDelayMs: number
): CSSAnimationProperties {
  return {
    animationName: NOTE_FLOAT_KEYFRAMES,
    animationDuration: kind === 'star' ? 3200 : 2200,
    animationDelay: -phaseDelayMs,
    animationIterationCount: 'infinite',
    animationTimingFunction: EASE_OUT
  }
}

export function sparkMotion(phaseDelayMs: number): CSSAnimationProperties {
  return {
    animationName: SPARK_KEYFRAMES,
    animationDuration: 2200,
    animationDelay: -phaseDelayMs,
    animationIterationCount: 'infinite',
    animationTimingFunction: EASE_IN_OUT
  }
}
