import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import { useMobileColorScheme, useMobileColors } from '../../theme/use-mobile-color-scheme'

type Props = {
  size?: number
  color?: string
}

/** Official Lany Agent brand mark (`L + ✦`), replacing legacy Orca silhouette. */
export function LanyLogo({ size = 24, color: colorProp }: Props) {
  const colors = useMobileColors()
  const scheme = useMobileColorScheme()
  const lColor = colorProp ?? (scheme === 'dark' ? '#f8fafc' : colors.textPrimary)
  const useDualTone = colorProp === undefined
  const starId = scheme === 'dark' ? 'lanyStarDark' : 'lanyStarLight'

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      {useDualTone ? (
        <Defs>
          <LinearGradient
            id="lanyStarLight"
            x1="30"
            y1="10"
            x2="58"
            y2="38"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor="#3b5bdb" />
            <Stop offset="55%" stopColor="#2563eb" />
            <Stop offset="100%" stopColor="#0284c7" />
          </LinearGradient>
          <LinearGradient
            id="lanyStarDark"
            x1="30"
            y1="10"
            x2="58"
            y2="38"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor="#93c5fd" />
            <Stop offset="55%" stopColor="#60a5fa" />
            <Stop offset="100%" stopColor="#38bdf8" />
          </LinearGradient>
        </Defs>
      ) : null}
      {/* Geometric L stem */}
      <Path
        d="M14 14C14 11.7909 15.7909 10 18 10H23C25.2091 10 27 11.7909 27 14V40H46C48.2091 40 50 41.7909 50 44V49C50 51.2091 48.2091 53 46 53H18C15.7909 53 14 51.2091 14 49V14Z"
        fill={lColor}
      />
      {/* Four-point Lany prism star */}
      <Path
        d="M44 10C45.15 17.75 49.25 21.85 57 23C49.25 24.15 45.15 28.25 44 36C42.85 28.25 38.75 24.15 31 23C38.75 21.85 42.85 17.75 44 10Z"
        fill={useDualTone ? `url(#${starId})` : colorProp}
      />
    </Svg>
  )
}
