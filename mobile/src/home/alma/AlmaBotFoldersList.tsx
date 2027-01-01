import { ChevronDown, ChevronRight, Folder, FolderOpen } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { BotSidebarFolder } from '../../../../src/shared/bots/bot-sidebar-view'
import { triggerSelection } from '../../platform/haptics/haptics'
import { radii } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { HomeBotRow } from '../bots/home-bot-rows'
import { MobileHomeBotRows } from '../bots/MobileHomeBotRow'
import { partitionRowsByBotFolders } from './alma-bot-folders'

/**
 * Unified pure-white grouped folder cards for Lists Hub → 全部智能体:
 * - Full-width edge-to-edge alignment across ungrouped bots and Desktop-synced folders
 *   (no indented zig-zag tree rail).
 * - Each Desktop folder renders as a self-contained collapsible white card with a soft
 *   icon badge, folder name, count pill, optional needs-you dot, and hairline header divider.
 */
export function AlmaBotFoldersList({
  rows,
  folders,
  query,
  onOpenBot
}: {
  rows: readonly HomeBotRow[]
  folders: readonly BotSidebarFolder[]
  query: string
  onOpenBot: (row: HomeBotRow, paneKey?: string) => void
}) {
  const styles = useThemedStyles(stylesSheet)
  const colors = useMobileColors()
  const [overrides, setOverrides] = useState<ReadonlyMap<string, boolean>>(() => new Map())

  const { ungrouped, folders: buckets } = useMemo(
    () => partitionRowsByBotFolders(rows, folders),
    [rows, folders]
  )

  const toggleFolder = (folderId: string, currentlyCollapsed: boolean) => {
    triggerSelection()
    setOverrides((prev) => {
      const next = new Map(prev)
      next.set(folderId, !currentlyCollapsed)
      return next
    })
  }

  const searching = query.trim().length > 0

  return (
    <View style={styles.root}>
      {ungrouped.length > 0 ? (
        <View style={styles.card}>
          <MobileHomeBotRows rows={ungrouped} grouped onOpen={onOpenBot} />
        </View>
      ) : null}

      {buckets.map((bucket) => {
        const defaultCollapsed = bucket.folder.collapsed
        const collapsed = searching ? false : (overrides.get(bucket.folder.id) ?? defaultCollapsed)
        const FolderGlyph = collapsed ? Folder : FolderOpen
        return (
          <View key={bucket.folder.id} style={styles.card}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: !collapsed }}
              onPress={() => toggleFolder(bucket.folder.id, collapsed)}
              style={({ pressed }) => [styles.folderHeader, pressed && styles.folderHeaderPressed]}
            >
              <View style={styles.folderIconBadge}>
                <FolderGlyph
                  size={14.5}
                  color={collapsed ? colors.textMuted : colors.textSecondary}
                  strokeWidth={1.7}
                />
              </View>
              <Text style={styles.folderName} numberOfLines={1}>
                {bucket.folder.name}
              </Text>
              {bucket.needsYou > 0 ? <View style={styles.needsDot} /> : null}
              <View style={styles.countPill}>
                <Text style={styles.folderCount}>{bucket.rows.length}</Text>
              </View>
              {collapsed ? (
                <ChevronRight size={15} color={colors.textMuted} strokeWidth={1.7} />
              ) : (
                <ChevronDown size={15} color={colors.textMuted} strokeWidth={1.7} />
              )}
            </Pressable>

            {!collapsed ? (
              <>
                <View style={styles.headerDivider} />
                <MobileHomeBotRows rows={bucket.rows} grouped onOpen={onOpenBot} />
              </>
            ) : null}
          </View>
        )
      })}
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors, scheme) => {
  const isDark = scheme === 'dark'
  return {
    root: {
      paddingTop: 12,
      gap: 12
    },
    card: {
      backgroundColor: colors.bgBase,
      borderRadius: 18,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.borderSubtle,
      overflow: 'hidden'
    },
    folderHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 48,
      paddingHorizontal: 14,
      paddingVertical: 11
    },
    folderHeaderPressed: {
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.03)'
    },
    folderIconBadge: {
      width: 26,
      height: 26,
      borderRadius: 8,
      backgroundColor: colors.bgRaised,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0
    },
    folderName: {
      flex: 1,
      minWidth: 0,
      fontSize: 15,
      lineHeight: 20,
      fontWeight: '600',
      letterSpacing: -0.2,
      color: colors.textPrimary
    },
    needsDot: {
      width: 6.5,
      height: 6.5,
      borderRadius: radii.pill,
      backgroundColor: colors.agentQuestion
    },
    countPill: {
      minWidth: 22,
      height: 20,
      paddingHorizontal: 7,
      borderRadius: radii.pill,
      backgroundColor: colors.bgRaised,
      alignItems: 'center',
      justifyContent: 'center'
    },
    folderCount: {
      fontSize: 12,
      lineHeight: 15,
      fontWeight: '600',
      color: colors.textSecondary,
      fontVariant: ['tabular-nums']
    },
    headerDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.separator
    }
  }
})
