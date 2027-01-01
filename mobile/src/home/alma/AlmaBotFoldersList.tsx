import { ChevronDown, ChevronRight, Folder } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { BotSidebarFolder } from '../../../../src/shared/bots/bot-sidebar-view'
import { triggerSelection } from '../../platform/haptics/haptics'
import { feedback, radii, spacing } from '../../theme/mobile-theme'
import { themedStyleSheet, useThemedStyles } from '../../theme/themed-styles'
import { useMobileColors } from '../../theme/use-mobile-color-scheme'
import type { HomeBotRow } from '../bots/home-bot-rows'
import { MobileHomeBotRows } from '../bots/MobileHomeBotRow'
import { partitionRowsByBotFolders } from './alma-bot-folders'

/**
 * Style 1 Desktop-synced Bot Folders view for Lists Hub → 全部智能体:
 * - Ungrouped bots & group chats stay cleanly on top.
 * - Each Desktop folder (`产品开发组`, `产品测试组`) renders as a collapsible header with count +
 *   needs-you indicator, and expands its member bots along a delicate 1.5px left guide rail
 *   matching the Workspaces view.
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
        <View style={styles.topCard}>
          <MobileHomeBotRows rows={ungrouped} grouped onOpen={onOpenBot} />
        </View>
      ) : null}

      {buckets.map((bucket) => {
        const defaultCollapsed = bucket.folder.collapsed
        const collapsed = searching ? false : (overrides.get(bucket.folder.id) ?? defaultCollapsed)
        return (
          <View key={bucket.folder.id} style={styles.folderBlock}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: !collapsed }}
              onPress={() => toggleFolder(bucket.folder.id, collapsed)}
              style={({ pressed }) => [styles.folderHeader, pressed && styles.pressed]}
            >
              <Folder size={16} color={colors.textMuted} strokeWidth={1.6} />
              <Text style={styles.folderName} numberOfLines={1}>
                {bucket.folder.name}
              </Text>
              {bucket.needsYou > 0 ? <View style={styles.needsDot} /> : null}
              <Text style={styles.folderCount}>{bucket.rows.length}</Text>
              {collapsed ? (
                <ChevronRight size={15} color={colors.textMuted} strokeWidth={1.6} />
              ) : (
                <ChevronDown size={15} color={colors.textMuted} strokeWidth={1.6} />
              )}
            </Pressable>

            {!collapsed ? (
              <View style={styles.railWrap}>
                <View style={styles.railCard}>
                  <MobileHomeBotRows rows={bucket.rows} grouped onOpen={onOpenBot} />
                </View>
              </View>
            ) : null}
          </View>
        )
      })}
    </View>
  )
}

const stylesSheet = themedStyleSheet((colors) => ({
  root: {
    paddingTop: spacing.xs,
    gap: 14
  },
  topCard: {
    backgroundColor: colors.bgBase,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    overflow: 'hidden'
  },
  folderBlock: {
    gap: 4
  },
  folderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
    paddingVertical: 6
  },
  folderName: {
    flex: 1,
    minWidth: 0,
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: '600',
    letterSpacing: -0.15,
    color: colors.textPrimary
  },
  needsDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: radii.pill,
    backgroundColor: colors.agentQuestion
  },
  folderCount: {
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '500',
    color: colors.textMuted,
    fontVariant: ['tabular-nums']
  },
  // Folder icon sits at left 4dp with size 16dp → center is 12dp.
  // Align 1.5dp rail center to 12dp: 11.25 + 0.75 = 12dp.
  railWrap: {
    marginLeft: 11.25,
    paddingLeft: 14,
    borderLeftWidth: 1.5,
    borderLeftColor: colors.separator
  },
  railCard: {
    backgroundColor: colors.bgBase,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSubtle,
    overflow: 'hidden'
  },
  pressed: {
    opacity: feedback.pressedOpacity
  }
}))
