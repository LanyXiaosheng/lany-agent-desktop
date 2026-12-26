import { Animated, StyleSheet, View } from 'react-native'
import Svg, { G, Rect } from 'react-native-svg'
import type { BotMascotId } from '../../../src/shared/bot-avatar'
import { useReduceMotion } from '../platform/accessibility/use-reduced-motion'
import {
  PIXEL_THEMES,
  resolveMobileBotLook,
  useMobileBotCompanionMotion,
  type BotCharacterKind,
  type PixelTheme
} from './mobile-porcelain-bot-motion'

/**
 * 20x20 Living Pixel Companion Suite for React Native & mobile-web (matching desktop PorcelainBotGlyph.tsx 1:1).
 * Native runs on the UI thread via Animated (useNativeDriver: true); mobile-web runs on the browser compositor
 * via Web Animations API so bots animate smoothly inside Android's WebView and native screens alike.
 */
export function MobilePorcelainBotGlyph({
  mascotId,
  seed,
  color,
  size
}: {
  mascotId?: BotMascotId | null
  seed?: string
  color?: string | null
  size: number
}) {
  const reduceMotion = useReduceMotion()
  const { kind, accent, phaseDelayMs } = resolveMobileBotLook(mascotId, seed, color)
  const motion = useMobileBotCompanionMotion(kind, phaseDelayMs, size, !reduceMotion)
  const pal = PIXEL_THEMES[kind]
  const hasFloatingFx = kind === 'compass' || kind === 'star' || kind === 'prism'
  const hasSparkLayer = kind === 'orbit' || kind === 'layers' || kind === 'shield'

  return (
    <View style={[styles.root, { width: size, height: size }]}>
      {/* Ground pixel shadow */}
      <Svg
        viewBox="0 0 20 20"
        width={size}
        height={size}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Rect x="5" y="17" width="10" height="1" fill="#0f172a" opacity={0.12} />
      </Svg>

      {/* Floating ambient FX (music note / sleepy z / water splash) */}
      {hasFloatingFx ? (
        <Animated.View
          ref={motion.fx.ref}
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, motion.fx.style]}
        >
          <Svg viewBox="0 0 20 20" width={size} height={size}>
            <AmbientFxLayer kind={kind} accent={accent} pal={pal} />
          </Svg>
        </Animated.View>
      ) : null}

      {/* Main animated character body */}
      <Animated.View
        ref={motion.body.ref}
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, motion.body.style]}
      >
        <Svg viewBox="0 0 20 20" width={size} height={size} style={StyleSheet.absoluteFill}>
          <TopAccessories kind={kind} pal={pal} />

          {/* Rounded 3-tone shaded pixel chassis */}
          <Rect x="5" y="6" width="10" height="1" fill={pal.light} />
          <Rect x="4" y="7" width="12" height="7" fill={pal.body} />
          <Rect x="3" y="8" width="14" height="5" fill={pal.body} />
          <Rect x="5" y="7" width="4" height="1" fill={pal.light} />
          <Rect x="4" y="13" width="12" height="1" fill={pal.shade} />
          <Rect x="5" y="14" width="10" height="1" fill={pal.shade} />

          {/* Little pixel feet */}
          <Rect x="5" y="15" width="3" height="1" fill={pal.shade} />
          <Rect x="12" y="15" width="3" height="1" fill={pal.shade} />

          <StaticFaceBase kind={kind} pal={pal} />
        </Svg>

        {/* Natural blinking pixel eyes (y=9..11 sits dead-center on the 0..20 canvas) */}
        {kind !== 'shield' ? (
          <Animated.View
            ref={motion.blink.ref}
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, motion.blink.style]}
          >
            <Svg viewBox="0 0 20 20" width={size} height={size}>
              <BlinkingEyes kind={kind} />
            </Svg>
          </Animated.View>
        ) : null}

        {/* Glowing antenna / twin sprout / reflective sunglasses highlight */}
        {hasSparkLayer ? (
          <Animated.View
            ref={motion.spark.ref}
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, motion.spark.style]}
          >
            <Svg viewBox="0 0 20 20" width={size} height={size}>
              <SparkLayer kind={kind} pal={pal} />
            </Svg>
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
  )
}

function AmbientFxLayer({
  kind,
  accent,
  pal
}: {
  kind: BotCharacterKind
  accent: string
  pal: PixelTheme
}) {
  if (kind === 'compass') {
    const fill = accent || pal.extra
    return (
      <G fill={fill}>
        <Rect x="15" y="2" width="1" height="4" />
        <Rect x="16" y="2" width="2" height="1" />
        <Rect x="14" y="5" width="2" height="1" />
      </G>
    )
  }
  if (kind === 'star') {
    return (
      <G fill={pal.extra}>
        <Rect x="14" y="2" width="3" height="1" />
        <Rect x="15" y="3" width="1" height="1" />
        <Rect x="14" y="4" width="3" height="1" />
      </G>
    )
  }
  if (kind === 'prism') {
    return (
      <G fill={pal.extra}>
        <Rect x="9" y="2" width="2" height="1" />
        <Rect x="7" y="3" width="1" height="1" />
        <Rect x="12" y="3" width="1" height="1" />
      </G>
    )
  }
  return null
}

function TopAccessories({ kind, pal }: { kind: BotCharacterKind; pal: PixelTheme }) {
  if (kind === 'orbit') {
    return <Rect x="9" y="4" width="2" height="2" fill="#94a3b8" />
  }
  if (kind === 'compass') {
    return (
      <G>
        <Rect x="5" y="4" width="10" height="1" fill="#334155" />
        <Rect x="4" y="5" width="1" height="3" fill="#334155" />
        <Rect x="15" y="5" width="1" height="3" fill="#334155" />
        <Rect x="2" y="8" width="2" height="4" fill="#1e293b" />
        <Rect x="16" y="8" width="2" height="4" fill="#1e293b" />
        <Rect x="2" y="9" width="1" height="2" fill={pal.extra} />
        <Rect x="17" y="9" width="1" height="2" fill={pal.extra} />
      </G>
    )
  }
  if (kind === 'pulse') {
    return (
      <G>
        <Rect x="4" y="4" width="2" height="3" fill={pal.body} />
        <Rect x="5" y="5" width="1" height="2" fill={pal.cheek} />
        <Rect x="14" y="4" width="2" height="3" fill={pal.body} />
        <Rect x="14" y="5" width="1" height="2" fill={pal.cheek} />
      </G>
    )
  }
  if (kind === 'star') {
    return (
      <G fill="#facc15">
        <Rect x="7" y="4" width="1" height="2" />
        <Rect x="9" y="3" width="2" height="3" />
        <Rect x="12" y="4" width="1" height="2" />
        <Rect x="7" y="5" width="6" height="1" />
      </G>
    )
  }
  if (kind === 'shield') {
    return (
      <G>
        <Rect x="4" y="4" width="3" height="3" fill={pal.body} />
        <Rect x="5" y="5" width="1" height="1" fill={pal.light} />
        <Rect x="13" y="4" width="3" height="3" fill={pal.body} />
        <Rect x="14" y="5" width="1" height="1" fill={pal.light} />
      </G>
    )
  }
  if (kind === 'rings') {
    return (
      <G>
        <Rect x="5" y="2" width="2" height="5" fill={pal.body} />
        <Rect x="6" y="3" width="1" height="3" fill="#ffffff" opacity={0.6} />
        <Rect x="13" y="2" width="2" height="5" fill={pal.body} />
        <Rect x="13" y="3" width="1" height="3" fill="#ffffff" opacity={0.6} />
      </G>
    )
  }
  return null
}

function StaticFaceBase({ kind, pal }: { kind: BotCharacterKind; pal: PixelTheme }) {
  if (kind === 'orbit') {
    return <Rect x="5" y="8" width="10" height="4" fill="#0f172a" />
  }
  if (kind === 'shield') {
    return (
      <G>
        <Rect x="4" y="9" width="5" height="3" fill="#0f172a" />
        <Rect x="11" y="9" width="5" height="3" fill="#0f172a" />
        <Rect x="9" y="9" width="2" height="1" fill="#0f172a" />
        <Rect x="9" y="12" width="2" height="1" fill="#0f172a" opacity={0.65} />
      </G>
    )
  }
  return (
    <G>
      <Rect x="4" y="11" width="2" height="1" fill={pal.cheek} opacity={0.85} />
      <Rect x="14" y="11" width="2" height="1" fill={pal.cheek} opacity={0.85} />
      <Rect x="9" y="11" width="2" height="1" fill="#0f172a" opacity={0.7} />
    </G>
  )
}

function BlinkingEyes({ kind }: { kind: BotCharacterKind }) {
  const eyeFill = kind === 'orbit' ? '#7dd3fc' : '#0f172a'
  return (
    <G>
      <Rect x="6" y="9" width="2" height="2" fill={eyeFill} />
      <Rect x="12" y="9" width="2" height="2" fill={eyeFill} />
      <Rect x="6" y="9" width="1" height="1" fill="#ffffff" />
      <Rect x="12" y="9" width="1" height="1" fill="#ffffff" />
    </G>
  )
}

function SparkLayer({ kind, pal }: { kind: BotCharacterKind; pal: PixelTheme }) {
  if (kind === 'orbit') {
    return (
      <G>
        <Rect x="9" y="2" width="2" height="2" fill={pal.extra} />
        <Rect x="8" y="3" width="4" height="1" fill="#ffffff" opacity={0.7} />
      </G>
    )
  }
  if (kind === 'layers') {
    return (
      <G>
        <Rect x="9" y="4" width="2" height="3" fill="#059669" />
        <Rect x="6" y="3" width="3" height="2" fill="#34d399" />
        <Rect x="11" y="3" width="3" height="2" fill="#6ee7b7" />
      </G>
    )
  }
  if (kind === 'shield') {
    return (
      <G>
        <Rect x="5" y="9" width="2" height="1" fill="#38bdf8" />
        <Rect x="12" y="9" width="2" height="1" fill="#38bdf8" />
      </G>
    )
  }
  return null
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible'
  }
})
