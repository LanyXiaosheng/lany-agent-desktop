import { ChevronRight, FolderGit2, Globe, Plus, RefreshCw, Wifi } from 'lucide-react-native'
import { Fragment } from 'react'
import { Pressable, Text, View } from 'react-native'
import { agentStatusGroup, everyRow, hostAgents } from '../../agents/agent-list-rows'
import { MobileEmptyIllustration } from '../../components/feedback/MobileEmptyIllustration'
import { AlmaDesktopPillarIcon } from '../../components/icons/MobileAlmaIcons'
import type { HostCatalogEntry, HostProfile } from '../../host-catalog/host-profile'
import { useMobileTranslation } from '../../i18n/use-mobile-translation'
import { triggerSelection } from '../../platform/haptics/haptics'
import { useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import { MobileHomeUsageTab } from '../tabs/MobileHomeUsageTab'
import type { MobileHomeData } from '../use-mobile-home-data'
import { hostConnectionSubtitle } from './alma-active-host-store'
import { almaDesktopHubStylesSheet as stylesSheet } from './alma-desktop-hub-styles'

type Props = {
  active: boolean
  data: MobileHomeData
  allHosts: readonly HostProfile[]
  allHostCatalog: readonly HostCatalogEntry[]
  selectedHostId: string | null
  bottomInset: number
  onSelectHostWorkspaces: (hostId: string) => void
  onOpenHost: (host: HostCatalogEntry) => void
  onOpenAccounts: (hostId: string) => void
  onPairDesktop: () => void
  onReconnectHost?: (hostId: string) => void
}

/**
 * Unified Desktop Hub (`桌面` pillar):
 * Top section shows paired computers with live status, LAN/Relay route, worktree counts, and 1-tap actions;
 * Bottom section seamlessly streams account usage totals & quotas inside the same ScrollView.
 */
export function AlmaDesktopHubView({
  active,
  data,
  allHosts,
  allHostCatalog,
  selectedHostId,
  bottomInset,
  onSelectHostWorkspaces,
  onOpenHost,
  onOpenAccounts,
  onPairDesktop,
  onReconnectHost
}: Props) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const t = useMobileTranslation()

  const catalogById = new Map(allHostCatalog.map((entry) => [entry.id, entry]))
  const connectedCount = allHosts.filter((host) => data.hostStates[host.id] === 'connected').length

  const desktopHeader = (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionLeft}>
          <Text style={styles.sectionTitle}>{t('alma.desktop.pairedTitle', '已配对电脑')}</Text>
          {allHosts.length > 0 ? (
            <View style={styles.ratioPill}>
              <View
                style={[
                  styles.ratioDot,
                  { backgroundColor: connectedCount > 0 ? colors.agentDone : colors.textMuted }
                ]}
              />
              <Text style={styles.ratioText}>{`${connectedCount}/${allHosts.length}`}</Text>
            </View>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            triggerSelection()
            onPairDesktop()
          }}
          style={({ pressed }) => [styles.pairChip, pressed && styles.pressed]}
        >
          <Plus size={13} color={colors.textPrimary} strokeWidth={2.1} />
          <Text style={styles.pairChipText}>{t('alma.desktop.pairNew', '配对电脑')}</Text>
        </Pressable>
      </View>

      {allHosts.length === 0 ? (
        <View style={styles.emptyCard}>
          <MobileEmptyIllustration kind="pair" size={104} />
          <Text style={styles.emptyTitle}>{t('alma.desktop.emptyTitle', '尚未配对桌面设备')}</Text>
          <Text style={styles.emptySub}>
            {t('alma.desktop.emptySub', '在电脑端 Lany Agent 打开「设置 → 移动端」扫码连接')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              triggerSelection()
              onPairDesktop()
            }}
            style={({ pressed }) => [styles.emptyCta, pressed && styles.pressed]}
          >
            <Plus size={14} color={colors.bgBase} strokeWidth={2.2} />
            <Text style={styles.emptyCtaText}>{t('alma.desktop.pairNow', '立即配对')}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.hostCardGroup}>
          {allHosts.map((host, index) => {
            const state = data.hostStates[host.id]
            const connected = state === 'connected'
            const connecting = state === 'connecting' || state === 'reconnecting'
            const routePath = data.hostConnections[host.id]?.path
            const RouteIcon = routePath === 'lan' ? Wifi : Globe
            const info = data.worktreeInfo[host.id]
            const rows = everyRow(hostAgents(data.agentList, host.id).roots)
            const activeCount = rows.filter((row) => {
              const g = agentStatusGroup(row.dotState)
              return g === 'working' || g === 'needs-you'
            }).length
            const worktreeCount = info?.totalWorktrees ?? rows.length
            const catalogEntry = catalogById.get(host.id)
            const isSelected = selectedHostId === host.id

            return (
              <Fragment key={host.id}>
                {index > 0 ? <View style={styles.separator} /> : null}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    triggerSelection()
                    if (catalogEntry) {
                      onOpenHost(catalogEntry)
                    } else {
                      onSelectHostWorkspaces(host.id)
                    }
                  }}
                  style={({ pressed }) => [styles.hostRow, pressed && styles.pressed]}
                >
                  <View style={[styles.hostIconTile, isSelected && styles.hostIconTileSelected]}>
                    <AlmaDesktopPillarIcon
                      size={18}
                      color={connected ? colors.textPrimary : colors.textMuted}
                      accent={connected ? colors.accentBlue : colors.textMuted}
                    />
                  </View>

                  <View style={styles.hostBody}>
                    <View style={styles.hostTitleRow}>
                      <Text style={styles.hostName} numberOfLines={1}>
                        {host.name}
                      </Text>
                      {connected ? (
                        <View style={styles.routeBadge}>
                          <RouteIcon size={11} color={colors.textSecondary} strokeWidth={1.9} />
                          <Text style={styles.routeText}>
                            {routePath === 'lan'
                              ? t('alma.desktop.lanShort', '局域网')
                              : t('alma.desktop.relayShort', '中继')}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.hostMetaRow}>
                      <View
                        style={[
                          styles.statusDot,
                          {
                            backgroundColor: connected
                              ? colors.agentDone
                              : connecting
                                ? colors.agentWorking
                                : colors.textMuted
                          }
                        ]}
                      />
                      <Text style={styles.hostMetaText} numberOfLines={1}>
                        {connected
                          ? t(
                              'alma.desktop.telemetry',
                              '{{worktrees}} 个工作区 · {{active}} 个活跃',
                              {
                                worktrees: worktreeCount,
                                active: activeCount
                              }
                            )
                          : hostConnectionSubtitle(state, routePath, t)}
                      </Text>
                    </View>
                  </View>

                  {connected ? (
                    <Pressable
                      accessibilityRole="button"
                      hitSlop={6}
                      onPress={(event) => {
                        event.stopPropagation()
                        triggerSelection()
                        onSelectHostWorkspaces(host.id)
                      }}
                      style={({ pressed }) => [styles.actionPill, pressed && styles.pressed]}
                    >
                      <FolderGit2 size={12.5} color={colors.textPrimary} strokeWidth={1.8} />
                      <Text style={styles.actionPillText}>
                        {t('alma.lists.pillarWorkspaces', '工作区')}
                      </Text>
                    </Pressable>
                  ) : onReconnectHost ? (
                    <Pressable
                      accessibilityRole="button"
                      hitSlop={6}
                      onPress={(event) => {
                        event.stopPropagation()
                        triggerSelection()
                        onReconnectHost(host.id)
                      }}
                      style={({ pressed }) => [styles.actionPill, pressed && styles.pressed]}
                    >
                      <RefreshCw size={12} color={colors.textPrimary} strokeWidth={1.9} />
                      <Text style={styles.actionPillText}>{t('common.reconnect', '重连')}</Text>
                    </Pressable>
                  ) : (
                    <ChevronRight size={15} color={colors.textMuted} strokeWidth={1.7} />
                  )}
                </Pressable>
              </Fragment>
            )
          })}
        </View>
      )}
    </View>
  )

  return (
    <MobileHomeUsageTab
      active={active}
      hosts={data.sortedHosts}
      connectedHosts={data.connectedHosts}
      hostCatalog={data.sortedHostCatalog}
      hostCatalogLoaded={data.hostCatalogLoaded}
      hostCatalogAuthoritative={data.hostCatalogAuthoritative}
      hostStates={data.hostStates}
      accountsByHost={data.accountsByHost}
      stats={data.stats}
      bottomInset={bottomInset}
      onOpenAccounts={onOpenAccounts}
      hideHeader
      header={desktopHeader}
    />
  )
}
