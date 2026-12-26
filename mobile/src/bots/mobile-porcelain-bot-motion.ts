import { css, cubicBezier, type CSSAnimationProperties } from 'react-native-reanimated'
import type { BotMascotId } from '../../../src/shared/bot-avatar'

export type BotCharacterKind =
  | 'orbit'
  | 'layers'
  | 'compass'
  | 'star'
  | 'shield'
  | 'pulse'
  | 'prism'
  | 'rings'

export type PixelTheme = {
  body: string
  light: string
  shade: string
  cheek: string
  extra: string
}

export const PIXEL_THEMES: Record<BotCharacterKind, PixelTheme> = {
  orbit: {
    body: '#3b82f6',
    light: '#93c5fd',
    shade: '#1d4ed8',
    cheek: '#f472b6',
    extra: '#38bdf8'
  },
  compass: {
    body: '#f97316',
    light: '#fdba74',
    shade: '#c2410c',
    cheek: '#fb7185',
    extra: '#38bdf8'
  },
  pulse: {
    body: '#8b5cf6',
    light: '#c4b5fd',
    shade: '#6d28d9',
    cheek: '#f9a8d4',
    extra: '#fde047'
  },
  layers: {
    body: '#10b981',
    light: '#6ee7b7',
    shade: '#047857',
    cheek: '#fda4af',
    extra: '#34d399'
  },
  star: {
    body: '#f59e0b',
    light: '#fde68a',
    shade: '#b45309',
    cheek: '#fb7185',
    extra: '#60a5fa'
  },
  prism: {
    body: '#0ea5e9',
    light: '#7dd3fc',
    shade: '#0369a1',
    cheek: '#f9a8d4',
    extra: '#bae6fd'
  },
  shield: {
    body: '#64748b',
    light: '#cbd5e1',
    shade: '#334155',
    cheek: '#f472b6',
    extra: '#38bdf8'
  },
  rings: {
    body: '#f43f5e',
    light: '#fda4af',
    shade: '#be123c',
    cheek: '#fecdd3',
    extra: '#fef08a'
  }
}

type BotLookStyle = {
  kind: BotCharacterKind
  accent: string
}

const PALETTE: readonly { accent: string }[] = [
  { accent: '#3b82f6' },
  { accent: '#06b6d4' },
  { accent: '#10b981' },
  { accent: '#8b5cf6' },
  { accent: '#f59e0b' },
  { accent: '#f43f5e' }
]

const CHARACTER_KINDS: readonly BotCharacterKind[] = [
  'orbit',
  'layers',
  'compass',
  'star',
  'shield',
  'pulse',
  'prism',
  'rings'
]

// Matches desktop LanySigilAvatar.tsx 1:1 so every bot shows the exact same companion across PC and phone.
const MASCOT_CHARACTER_MAP: Record<BotMascotId, BotLookStyle> = {
  A1: { kind: 'orbit', ...PALETTE[0] },
  B1: { kind: 'layers', ...PALETTE[1] },
  D1: { kind: 'compass', ...PALETTE[2] },
  E1: { kind: 'star', ...PALETTE[3] },
  F1: { kind: 'shield', ...PALETTE[4] },
  G1: { kind: 'pulse', ...PALETTE[5] },
  H1: { kind: 'prism', ...PALETTE[0] },
  H2: { kind: 'rings', ...PALETTE[1] },
  I1: { kind: 'orbit', ...PALETTE[2] },
  J1: { kind: 'layers', ...PALETTE[3] },
  K2: { kind: 'compass', ...PALETTE[4] },
  L2: { kind: 'star', ...PALETTE[0] },
  M1: { kind: 'shield', ...PALETTE[1] },
  N1: { kind: 'pulse', ...PALETTE[2] },
  O1: { kind: 'prism', ...PALETTE[3] },
  P3: { kind: 'rings', ...PALETTE[4] },
  Q1: { kind: 'orbit', ...PALETTE[5] },
  R3: { kind: 'layers', ...PALETTE[0] },
  S2: { kind: 'compass', ...PALETTE[1] },
  T1: { kind: 'star', ...PALETTE[2] }
}

function hashSeed(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0
  }
  return hash
}

function relativeLuminance(r: number, g: number, b: number): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255
}

export function resolveMobileBotLook(
  mascotId?: BotMascotId | null,
  seed?: string,
  customColor?: string | null
): BotLookStyle & { phaseDelayMs: number } {
  const base =
    mascotId && mascotId in MASCOT_CHARACTER_MAP
      ? MASCOT_CHARACTER_MAP[mascotId]
      : {
          kind: CHARACTER_KINDS[hashSeed(seed ?? 'lany') % CHARACTER_KINDS.length],
          ...PALETTE[hashSeed(seed ?? 'lany') % PALETTE.length]
        }

  const phaseDelayMs = (hashSeed(`${mascotId ?? ''}:${seed ?? base.kind}`) % 42) * 100

  if (customColor && /^#[0-9a-fA-F]{6}$/.test(customColor)) {
    const r = Number.parseInt(customColor.slice(1, 3), 16)
    const g = Number.parseInt(customColor.slice(3, 5), 16)
    const b = Number.parseInt(customColor.slice(5, 7), 16)
    const lum = relativeLuminance(r, g, b)
    const accent = lum > 0.85 || lum < 0.25 ? base.accent : customColor
    return { kind: base.kind, accent, phaseDelayMs }
  }
  return { ...base, phaseDelayMs }
}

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
