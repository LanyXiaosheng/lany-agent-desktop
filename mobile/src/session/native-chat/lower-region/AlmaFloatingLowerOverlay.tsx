import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { MobileNativeChatLowerRegion } from './MobileNativeChatLowerRegion'

export function useAlmaFloatingLowerLayout(
  baseListContent: StyleProp<ViewStyle>,
  keyboardInset: number,
  insetsBottom: number
) {
  const bottomPad = keyboardInset > 0 ? keyboardInset + insetsBottom : Math.max(insetsBottom, 6)
  const [lowerHeight, setLowerHeight] = useState(96)
  const onLowerLayout = useCallback((height: number) => {
    const rounded = Math.round(height)
    if (rounded > 0) {
      setLowerHeight((current) => (Math.abs(current - rounded) >= 2 ? rounded : current))
    }
  }, [])
  const listBottomClearance = lowerHeight + (keyboardInset > 0 ? 16 : bottomPad + 16)
  const listContentStyle = useMemo(
    () => [baseListContent, { paddingBottom: listBottomClearance }],
    [baseListContent, listBottomClearance]
  )
  return {
    bottomPad,
    rootPaddingBottom: keyboardInset > 0 ? bottomPad : 0,
    listContentStyle,
    floatingBottomOffset: lowerHeight + (keyboardInset > 0 ? 10 : bottomPad + 10),
    bottomFadeHeight: Math.min(Math.max(lowerHeight + bottomPad + 12, 84), 176),
    onLowerLayout
  }
}

export function AlmaFloatingLowerOverlay({
  style,
  bottomPad,
  onLayoutHeight,
  scopeKey,
  composerPresent,
  children
}: {
  style: StyleProp<ViewStyle>
  bottomPad: number
  onLayoutHeight: (height: number) => void
  scopeKey?: string
  composerPresent?: boolean
  children: ReactNode
}) {
  return (
    <View
      pointerEvents="box-none"
      style={[style, { bottom: bottomPad }]}
      onLayout={(event) => onLayoutHeight(event.nativeEvent.layout.height)}
    >
      <MobileNativeChatLowerRegion scopeKey={scopeKey} composerPresent={composerPresent}>
        {children}
      </MobileNativeChatLowerRegion>
    </View>
  )
}
