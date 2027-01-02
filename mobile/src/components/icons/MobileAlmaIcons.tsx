import Svg, { Circle, Path, Rect } from 'react-native-svg'

type IconProps = {
  size?: number
  color?: string
  accent?: string
}

/**
 * Custom Duotone workspace/thread node glyph (replaces generic Hexagon in chat status strip).
 * Combines a crisp rounded diamond-hex shell with a glowing inner node.
 */
export function AlmaWorkspaceNodeIcon({
  size = 16,
  color = '#52525B',
  accent = '#2563EB'
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M10 2.4L16.4 6.1V13.9L10 17.6L3.6 13.9V6.1L10 2.4Z"
        fill={accent}
        fillOpacity={0.14}
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Circle cx={10} cy={10} r={2.3} fill={accent} />
    </Svg>
  )
}

/** Duotone companion / AI agent pillar glyph. */
export function AlmaAgentPillarIcon({
  size = 16,
  color = '#52525B',
  accent = '#2563EB'
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect
        x={3.2}
        y={4.6}
        width={13.6}
        height={10.8}
        rx={4.4}
        fill={accent}
        fillOpacity={0.14}
        stroke={color}
        strokeWidth={1.55}
      />
      <Circle cx={7.8} cy={10} r={1.25} fill={accent} />
      <Circle cx={12.2} cy={10} r={1.25} fill={accent} />
      <Path d="M10 2.4V4.5" stroke={color} strokeWidth={1.55} strokeLinecap="round" />
    </Svg>
  )
}

/** Duotone workspace / git directory pillar glyph. */
export function AlmaWorkspacePillarIcon({
  size = 16,
  color = '#52525B',
  accent = '#2563EB'
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M2.8 6.4C2.8 5.295 3.695 4.4 4.8 4.4H8.1L9.7 6.2H15.2C16.305 6.2 17.2 7.095 17.2 8.2V14.4C17.2 15.505 16.305 16.4 15.2 16.4H4.8C3.695 16.4 2.8 15.505 2.8 14.4V6.4Z"
        fill={accent}
        fillOpacity={0.13}
        stroke={color}
        strokeWidth={1.55}
        strokeLinejoin="round"
      />
      <Path d="M7.5 11.4H12.5" stroke={accent} strokeWidth={1.65} strokeLinecap="round" />
    </Svg>
  )
}

/** Duotone paired desktop hub glyph. */
export function AlmaDesktopPillarIcon({
  size = 16,
  color = '#52525B',
  accent = '#2563EB'
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect
        x={2.8}
        y={3.6}
        width={14.4}
        height={10.2}
        rx={2.4}
        fill={accent}
        fillOpacity={0.13}
        stroke={color}
        strokeWidth={1.55}
      />
      <Path d="M7.2 16.6H12.8" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      <Circle cx={14.4} cy={11.1} r={1.2} fill={accent} />
    </Svg>
  )
}
