import {
  useCallback,
  useContext,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode
} from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { MobileEdgeFade } from '../../../components/list/MobileEdgeFade'
import { spacing } from '../../../theme/mobile-theme'
import { useMobileColors } from '../../../theme/use-mobile-color-scheme'
import { AlmaSessionWorkspaceContext } from '../../alma-session-workspace-context'
import { MobileNativeChatInputLockStatus } from '../composer/field/MobileNativeChatInputLockStatus'
import { MobileNativeChatPromptCard } from '../input/prompts/MobileNativeChatPromptCard'
import { MobileNativeChatPromptStrip } from '../input/prompts/MobileNativeChatPromptStrip'
import { MobileNativeChatOfflineQueue } from '../input/queued-messages/MobileNativeChatOfflineQueue'
import { MobileNativeChatSendErrorBanner } from '../status/MobileNativeChatSendErrorBanner'
import { AlmaChatFloatingStatusStrip } from './AlmaChatFloatingStatusStrip'
import { MobileNativeChatQueueAbovePromptContext } from './mobile-native-chat-lower-region-context'
import { MobileNativeChatLowerRegion } from './MobileNativeChatLowerRegion'

export function useAlmaFloatingLowerLayout(
  baseListContent: StyleProp<ViewStyle>,
  keyboardInset: number,
  insetsBottom: number
) {
  const bottomPad = keyboardInset > 0 ? keyboardInset + insetsBottom : Math.max(insetsBottom, 6)
  const [lowerHeight, setLowerHeight] = useState(132)
  const onLowerLayout = useCallback((height: number) => {
    const rounded = Math.round(height)
    if (rounded > 0) {
      setLowerHeight((current) => (Math.abs(current - rounded) >= 4 ? rounded : current))
    }
  }, [])
  const workspaceInfo = useContext(AlmaSessionWorkspaceContext)
  const headerInset = workspaceInfo?.headerInset ?? 0
  const listBottomClearance = lowerHeight + (keyboardInset > 0 ? 24 : bottomPad + 28)
  const listContentStyle = useMemo(
    () => [
      baseListContent,
      { paddingBottom: 0 },
      headerInset > 0 && { paddingTop: spacing.lg + headerInset }
    ],
    [baseListContent, headerInset]
  )
  return {
    bottomPad,
    rootPaddingBottom: keyboardInset > 0 ? bottomPad : 0,
    listContentStyle,
    listBottomClearance,
    floatingBottomOffset: lowerHeight + (keyboardInset > 0 ? 10 : bottomPad + 10),
    bottomFadeHeight: 0,
    onLowerLayout
  }
}

export function AlmaFloatingLowerOverlay({
  style,
  bottomPad,
  onLayoutHeight,
  scopeKey,
  composerPresent,
  statusStrip,
  promptStrip,
  lockStatus,
  sendError,
  promptShown,
  trayContent,
  offlineQueue,
  workerApprovalCard,
  promptCardKey,
  promptCardProps,
  composer
}: {
  style: StyleProp<ViewStyle>
  bottomPad: number
  onLayoutHeight: (height: number) => void
  scopeKey?: string
  composerPresent?: boolean
  statusStrip: ComponentProps<typeof AlmaChatFloatingStatusStrip>
  promptStrip: ComponentProps<typeof MobileNativeChatPromptStrip>['prompt']
  lockStatus: ComponentProps<typeof MobileNativeChatInputLockStatus>
  sendError: ComponentProps<typeof MobileNativeChatSendErrorBanner>
  promptShown: boolean
  trayContent: ReactNode
  offlineQueue: ComponentProps<typeof MobileNativeChatOfflineQueue>
  workerApprovalCard: ReactNode
  promptCardKey?: string
  promptCardProps: ComponentProps<typeof MobileNativeChatPromptCard>
  composer: ReactNode
}) {
  const colors = useMobileColors()
  return (
    <>
      <MobileEdgeFade
        edge="bottom"
        size={Math.max(28, bottomPad + 16)}
        color={colors.chatCanvas}
        soft
      />
      <View
        pointerEvents="box-none"
        style={[style, { bottom: bottomPad }]}
        onLayout={(event) => onLayoutHeight(event.nativeEvent.layout.height)}
      >
        <MobileNativeChatLowerRegion scopeKey={scopeKey} composerPresent={composerPresent}>
          <AlmaChatFloatingStatusStrip {...statusStrip} />
          <MobileNativeChatPromptStrip prompt={promptStrip} />
          <MobileNativeChatInputLockStatus {...lockStatus} />
          <MobileNativeChatSendErrorBanner {...sendError} />
          <MobileNativeChatQueueAbovePromptContext value={promptShown}>
            {trayContent}
            <MobileNativeChatOfflineQueue {...offlineQueue} />
          </MobileNativeChatQueueAbovePromptContext>
          {workerApprovalCard}
          <MobileNativeChatPromptCard key={promptCardKey} {...promptCardProps} />
          {composer}
        </MobileNativeChatLowerRegion>
      </View>
    </>
  )
}
