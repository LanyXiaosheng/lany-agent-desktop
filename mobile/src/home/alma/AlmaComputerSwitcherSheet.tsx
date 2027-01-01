import { Check, Globe, Layers, Monitor, Plus, Wifi } from 'lucide-react-native'
import { Fragment } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { BottomDrawer } from '../../components/bottom-drawer/BottomDrawer'
import { SheetHeader } from '../../components/nav-bar/SheetHeader'
import type { HostProfile } from '../../host-catalog/host-profile'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { ConnectionState } from '../../transport/connection/connection-state'
import type { HomeHostConnections } from '../home-host-connection-projection'
import { hostConnectionSubtitle } from './alma-active-host-store'

type Props = {
  visible: boolean
  hosts: readonly HostProfile[]
  hostStates: Record<string, ConnectionState>
  hostConnections: HomeHostConnections
  selectedHostId: string | null
  onSelectHost: (hostId: string | null) => void
  onPairDesktop: () => void
  onReconnectHost?: (hostId: string) => void
  onClose: () => void
}

/**
 * Real Alma Image 8 & 9 Computer Switcher sheet:
 * - Lists "全部电脑" (when multiple hosts exist) + every paired computer with live status & route
 * - Checkmark for active computer, plus "+ 添加设备" at the bottom of the rounded white card
 */
export function AlmaComputerSwitcherSheet({
  visible,
  hosts,
  hostStates,
  hostConnections,
  selectedHostId,
  onSelectHost,
  onPairDesktop,
  onReconnectHost,
  onClose
}: Props) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const connectedCount = hosts.filter((host) => hostStates[host.id] === 'connected').length

  return (
    <BottomDrawer visible={visible} onClose={onClose}>
      <View style={styles.sheet}>
        <SheetHeader
          title={t('alma.hosts.switchTitle', '切换电脑')}
          trailing={{ label: t('common.done', '完成'), onPress: onClose }}
        />

        <View style={styles.card}>
          {hosts.length > 1 ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: selectedHostId === null }}
                onPress={() => {
                  triggerSelection()
                  onSelectHost(null)
                  onClose()
                }}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <View style={styles.iconSlot}>
                  <Layers size={20} color={colors.textSecondary} strokeWidth={1.8} />
                </View>
                <View style={styles.rowBody}>
                  <Text style={styles.rowTitle}>{t('alma.hosts.allComputers', '全部电脑')}</Text>
                  <View style={styles.statusLine}>
                    <View
                      style={[
                        styles.dot,
                        {
                          backgroundColor: connectedCount > 0 ? colors.agentDone : colors.textMuted
                        }
                      ]}
                    />
                    <Text style={styles.rowSub}>
                      {t('alma.hosts.onlineRatio', '在线 {{online}} / 共 {{total}} 台', {
                        online: connectedCount,
                        total: hosts.length
                      })}
                    </Text>
                  </View>
                </View>
                {selectedHostId === null ? (
                  <Check size={19} color={colors.textPrimary} strokeWidth={2.2} />
                ) : null}
              </Pressable>
              <View style={styles.separator} />
            </>
          ) : null}

          {hosts.map((host, index) => {
            const state = hostStates[host.id]
            const connected = state === 'connected'
            const path = hostConnections[host.id]?.path
            const selected =
              selectedHostId === host.id || (hosts.length === 1 && selectedHostId === null)
            const PathIcon = path === 'lan' ? Wifi : Globe
            return (
              <Fragment key={host.id}>
                {index > 0 ? <View style={styles.separator} /> : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    triggerSelection()
                    onSelectHost(host.id)
                    if (!connected && onReconnectHost) {
                      onReconnectHost(host.id)
                    }
                    onClose()
                  }}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <View style={styles.iconSlot}>
                    <Monitor size={20} color={colors.textSecondary} strokeWidth={1.8} />
                  </View>
                  <View style={styles.rowBody}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {host.name}
                    </Text>
                    <View style={styles.statusLine}>
                      <View
                        style={[
                          styles.dot,
                          {
                            backgroundColor: connected
                              ? colors.agentDone
                              : state === 'connecting' || state === 'reconnecting'
                                ? colors.agentWorking
                                : colors.textMuted
                          }
                        ]}
                      />
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {hostConnectionSubtitle(state, path, t)}
                      </Text>
                      {connected ? (
                        <PathIcon size={12} color={colors.textMuted} strokeWidth={1.8} />
                      ) : null}
                    </View>
                  </View>
                  {selected ? (
                    <Check size={19} color={colors.textPrimary} strokeWidth={2.2} />
                  ) : null}
                </Pressable>
              </Fragment>
            )
          })}

          <View style={styles.separator} />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerSelection()
              onClose()
              onPairDesktop()
            }}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.iconSlot}>
              <Plus size={20} color={colors.textPrimary} strokeWidth={2} />
            </View>
            <Text style={styles.rowTitle}>{t('alma.hosts.addDevice', '添加设备')}</Text>
          </Pressable>
        </View>
      </View>
    </BottomDrawer>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  sheet: {
    paddingBottom: spacing.md,
    gap: spacing.sm
  },
  card: {
    backgroundColor: colors.bgBase,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    overflow: 'hidden'
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    minHeight: 58
  },
  iconSlot: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center'
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  rowTitle: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '500',
    color: colors.textPrimary
  },
  statusLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill
  },
  rowSub: {
    fontSize: 13,
    lineHeight: 17,
    color: colors.textSecondary
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 58,
    backgroundColor: colors.separator
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
