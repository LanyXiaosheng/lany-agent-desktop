import { Check, Monitor, Plus } from 'lucide-react-native'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { loadHostCatalog } from '../host-catalog/host-store'
import { selectConnectableHostProfiles } from '../host-catalog/host-catalog-selection'
import type { HostCatalogEntry } from '../host-catalog/host-profile'
import { useMobileTranslation } from '../i18n/use-mobile-translation'
import { triggerSelection } from '../platform/haptics/haptics'
import { hostConnectionSubtitle, useAlmaActiveHost } from '../home/alma/alma-active-host-store'
import { useFocusedSettingsHostClients } from './settings-host-client-connections'
import { feedback, radii, spacing } from '../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../theme/themed-styles'
import { useMobileColors } from '../theme/use-mobile-color-scheme'

/**
 * Real Alma Image 8 top Settings card: shows paired computers with live connection route,
 * lets the user switch the active computer in one tap, and offers "+ 添加设备".
 */
export function SettingsDevicesCard({ onPairDesktop }: { onPairDesktop: () => void }) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()
  const [catalog, setCatalog] = useState<HostCatalogEntry[]>([])

  useEffect(() => {
    let active = true
    void loadHostCatalog()
      .then((entries) => {
        if (active) {
          setCatalog(entries)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const hosts = useMemo(() => selectConnectableHostProfiles(catalog), [catalog])
  const hostIds = useMemo(() => hosts.map((host) => host.id), [hosts])
  const { clients } = useFocusedSettingsHostClients(hostIds)
  const { selectedHostId, setSelectedHostId } = useAlmaActiveHost(hosts)

  const clientByHost = useMemo(
    () => new Map(clients.map((entry) => [entry.hostId, entry])),
    [clients]
  )

  return (
    <View style={styles.card}>
      {hosts.map((host, index) => {
        const entry = clientByHost.get(host.id)
        const state = entry?.state
        const connected = state === 'connected'
        const selected = selectedHostId === host.id || (selectedHostId === null && index === 0)
        return (
          <Fragment key={host.id}>
            {index > 0 ? <View style={styles.separator} /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                triggerSelection()
                setSelectedHostId(host.id)
              }}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={styles.iconSlot}>
                <Monitor size={20} color={colors.textSecondary} strokeWidth={1.8} />
              </View>
              <View style={styles.body}>
                <Text style={styles.title} numberOfLines={1}>
                  {host.name}
                </Text>
                <View style={styles.statusRow}>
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
                  <Text style={styles.subtitle} numberOfLines={1}>
                    {hostConnectionSubtitle(state, entry?.path, t)}
                  </Text>
                </View>
              </View>
              {selected ? <Check size={19} color={colors.textPrimary} strokeWidth={2.2} /> : null}
            </Pressable>
          </Fragment>
        )
      })}
      {hosts.length > 0 ? <View style={styles.separator} /> : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          triggerSelection()
          onPairDesktop()
        }}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <View style={styles.iconSlot}>
          <Plus size={20} color={colors.textPrimary} strokeWidth={2} />
        </View>
        <Text style={styles.title}>{t('alma.hosts.addDevice', '添加设备')}</Text>
      </Pressable>
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  card: {
    backgroundColor: colors.sheetGroup,
    borderRadius: 20,
    overflow: 'hidden'
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    minHeight: 56
  },
  iconSlot: {
    width: 26,
    alignItems: 'center',
    justifyContent: 'center'
  },
  body: {
    flex: 1,
    minWidth: 0,
    gap: 2
  },
  title: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '500',
    color: colors.textPrimary
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 17,
    color: colors.textSecondary
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 56,
    backgroundColor: colors.separator
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
