import { useMemo, useState, type FormEvent } from 'react'
import { CornerDownLeft, Search } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { useRepoById } from '@/store/repos/use-repository-catalog'
import { useWorktreeById } from '@/store/workspaces/selection/use-selected-worktree'
import {
  prepareBrowserHistoryEntries,
  rankBrowserTopSites
} from '@/lib/browser/history/browser-history-match'
import { BrowserFavicon } from '@/components/browser-pane/describe-page/browser-favicon'
import { resolveBrowserAddressBarSubmission } from '../navigate/browser-address-bar-navigation'
import type { BrowserHistoryEntry } from '../../../../../shared/browser/workspaces/browser-workspace-types'
import type { Repo } from '../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../shared/worktree/types'
import type { WorkspaceLinkedItemRow } from '../../sidebar/workspace-card/review/workspace-hover-attachments'
import { BrowserNewTabTile } from './browser-new-tab-tile'
import { useBrowserNewTabLinkedItems } from './use-browser-new-tab-linked-items'
import { useBrowserNewTabServers, type BrowserNewTabServers } from './use-browser-new-tab-servers'
import { BrowserNewTabWorkspaceCard } from './browser-new-tab-workspace-card'
import { BrowserImportHintButton } from '../assemble-chrome/profile-routing/BrowserImportHintButton'
import type { BrowserClientHostedCookieImportPage } from '../assemble-chrome/profile-routing/use-browser-page-cookie-import'
import { resolveWorktreeDisplayName } from '@/lib/workspace/display/worktree-default-display-name'
import { useWorktreeRuntimeTarget } from '@/runtime/rpc/targets/use-worktree-runtime-target'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { appStoreActions } from '@/store/actions'

const SUGGESTED_TILE_LIMIT = 8
const NO_LINKED_ITEMS: WorkspaceLinkedItemRow[] = []

type BrowserNewTabServerContext = {
  servers: BrowserNewTabServers
  runtimeTarget: RuntimeClientTarget | null
  /** False when this tab's page runs on another machine than the workspace's ports. */
  openInPlace: boolean
}

export function BrowserNewTabPage({
  worktreeId,
  onOpenUrl,
  serversElsewhere = false,
  importProfileId,
  importClientHostedPage = null
}: {
  worktreeId: string
  onOpenUrl: (url: string) => void
  /** This tab's page runs on another machine than the workspace's ports, so they open on theirs. */
  serversElsewhere?: boolean
  /** Session profile to import logins into; omitted where the page has no import. */
  importProfileId?: string | null
  /** Set on a server's page this desktop hosts, whose own jar the import fills. */
  importClientHostedPage?: BrowserClientHostedCookieImportPage | null
}): React.JSX.Element {
  const worktree = useWorktreeById(worktreeId)
  const repo = useRepoById(worktree?.repoId ?? null) ?? undefined
  const runtimeTarget = useWorktreeRuntimeTarget(worktreeId)
  const servers: BrowserNewTabServerContext = {
    servers: useBrowserNewTabServers(worktreeId, runtimeTarget),
    runtimeTarget,
    openInPlace: !serversElsewhere
  }
  const importTarget =
    importProfileId === undefined
      ? undefined
      : { profileId: importProfileId, worktreeId, clientHostedPage: importClientHostedPage }
  return worktree ? (
    <BrowserNewTabWorktreePage
      worktree={worktree}
      repo={repo}
      servers={servers}
      onOpenUrl={onOpenUrl}
      importTarget={importTarget}
    />
  ) : (
    <BrowserNewTabPageLayout
      linkedItems={NO_LINKED_ITEMS}
      servers={servers}
      onOpenUrl={onOpenUrl}
      importTarget={importTarget}
    />
  )
}

type BrowserNewTabImportTarget = {
  profileId: string | null
  worktreeId: string
  clientHostedPage: BrowserClientHostedCookieImportPage | null
}

function BrowserNewTabWorktreePage({
  worktree,
  repo,
  servers,
  onOpenUrl,
  importTarget
}: {
  worktree: Worktree
  repo: Repo | undefined
  servers: BrowserNewTabServerContext
  onOpenUrl: (url: string) => void
  importTarget?: BrowserNewTabImportTarget
}): React.JSX.Element {
  const linkedItems = useBrowserNewTabLinkedItems(worktree, repo)
  return (
    <BrowserNewTabPageLayout
      workspaceName={resolveWorktreeDisplayName(worktree)}
      linkedItems={linkedItems}
      servers={servers}
      onOpenUrl={onOpenUrl}
      importTarget={importTarget}
    />
  )
}

function BrowserNewTabPageLayout({
  workspaceName,
  linkedItems,
  servers: { servers, runtimeTarget, openInPlace },
  onOpenUrl,
  importTarget
}: {
  workspaceName?: string
  linkedItems: WorkspaceLinkedItemRow[]
  servers: BrowserNewTabServerContext
  onOpenUrl: (url: string) => void
  importTarget?: BrowserNewTabImportTarget
}): React.JSX.Element {
  const t = useTranslate()
  const browserUrlHistory = useAppStoreKey('browserUrlHistory')
  const removeBrowserHistoryEntry = appStoreActions.removeBrowserHistoryEntry
  const restoreBrowserHistory = appStoreActions.restoreBrowserHistory
  const suggested = useMemo(
    () =>
      rankBrowserTopSites({
        prepared: prepareBrowserHistoryEntries(browserUrlHistory),
        limit: SUGGESTED_TILE_LIMIT
      }),
    [browserUrlHistory]
  )
  const openableLinkedItems = linkedItems.filter((row) => row.url)
  const hasWorkspaceRows =
    Boolean(runtimeTarget && (servers.own.length > 0 || servers.others.length > 0)) ||
    openableLinkedItems.length > 0

  const removeSuggestion = (entry: BrowserHistoryEntry): void => {
    const removed = removeBrowserHistoryEntry(entry.normalizedUrl)
    if (!removed) {
      return
    }
    toast(
      t('browser.newTab.removedFromHistory', 'Removed “{{title}}” from history', {
        title: suggestionLabel(removed)
      }),
      {
        action: {
          label: t('browser.newTab.undo', 'Undo'),
          onClick: () =>
            restoreBrowserHistory({ browserUrlHistory: [removed], workspaceDocHistory: [] })
        }
      }
    )
  }

  const ownServerCount = runtimeTarget ? servers.own.length : 0
  const workspaceItemCount = ownServerCount + openableLinkedItems.length

  // empty:hidden drops the row (and its flex gap) once the hint is hidden.
  const importRow =
    importTarget === undefined ? null : (
      <div className="flex justify-center pt-2 empty:hidden">
        <BrowserImportHintButton
          profileId={importTarget.profileId}
          worktreeId={importTarget.worktreeId}
          clientHostedPage={importTarget.clientHostedPage}
        />
      </div>
    )

  return (
    <BrowserNewTabScroller>
      <BrowserNewTabHero onOpenUrl={onOpenUrl} />
      {hasWorkspaceRows ? (
        <BrowserNewTabSection
          label={t('browser.newTab.thisWorkspace', 'This workspace')}
          detail={workspaceName}
          meta={workspaceItemCount > 0 ? String(workspaceItemCount) : undefined}
        >
          <BrowserNewTabWorkspaceCard
            servers={servers}
            linkedItems={openableLinkedItems}
            runtimeTarget={runtimeTarget}
            openServersInPlace={openInPlace}
            onOpenUrl={onOpenUrl}
          />
        </BrowserNewTabSection>
      ) : null}
      {suggested.length > 0 ? (
        <BrowserNewTabSection label={t('browser.newTab.suggested', 'Suggested')}>
          <BrowserNewTabTileGrid>
            {suggested.map((entry) => (
              <BrowserNewTabTile
                key={entry.normalizedUrl}
                icon={
                  <BrowserFavicon
                    faviconUrl={entry.faviconUrl}
                    className="size-4.5 rounded-sm"
                    fallbackClassName="text-muted-foreground"
                  />
                }
                label={suggestionLabel(entry)}
                subtitle={suggestionHost(entry)}
                tooltip={entry.title.trim() ? `${entry.title} · ${entry.url}` : entry.url}
                onOpen={() => onOpenUrl(entry.url)}
                onRemove={() => removeSuggestion(entry)}
                removeLabel={t('browser.newTab.removeSuggestion', 'Remove from history')}
              />
            ))}
          </BrowserNewTabTileGrid>
        </BrowserNewTabSection>
      ) : null}
      {!hasWorkspaceRows && suggested.length === 0 ? (
        <p className="mx-auto max-w-sm text-center text-xs leading-relaxed text-muted-foreground">
          {t(
            'browser.newTab.emptyHint',
            'Search or enter an address above. Sites you visit, dev servers running in this workspace, and its PR and issue will show up here.'
          )}
        </p>
      ) : null}
      {importRow}
    </BrowserNewTabScroller>
  )
}

function BrowserNewTabHero({ onOpenUrl }: { onOpenUrl: (url: string) => void }): React.JSX.Element {
  const t = useTranslate()
  const [query, setQuery] = useState('')

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    const trimmed = query.trim()
    if (!trimmed) {
      return
    }
    const resolved = resolveBrowserAddressBarSubmission(trimmed, { allowExtensionPages: true })
    if (resolved.status === 'navigate') {
      onOpenUrl(resolved.url)
    } else {
      toast.error(resolved.loadError.description)
    }
  }

  return (
    <div className="flex flex-col items-center gap-4 pt-2">
      <div className="flex items-center gap-2 text-foreground">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="text-primary"
        >
          <path
            d="M12 2.5C12.8 7.9 16.1 11.2 21.5 12C16.1 12.8 12.8 16.1 12 21.5C11.2 16.1 7.9 12.8 2.5 12C7.9 11.2 11.2 7.9 12 2.5Z"
            fill="currentColor"
          />
        </svg>
        <span className="text-[17px] font-semibold tracking-[-0.02em]">
          {t('auto.components.browser.pane.BrowserPane.366bf5d62c', 'New Tab')}
        </span>
      </div>
      <form onSubmit={handleSubmit} className="w-full">
        <label className="group/search flex h-11 w-full items-center gap-2.5 rounded-full border border-border/80 bg-muted/45 px-4 transition-[background-color,border-color,box-shadow] duration-150 focus-within:border-ring/60 focus-within:bg-background focus-within:shadow-xs hover:border-border hover:bg-muted/65">
          <Search
            className="size-4 shrink-0 text-muted-foreground/75 transition-colors group-focus-within/search:text-foreground"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t(
              'auto.components.browser.pane.browser.address.bar.placeholder',
              'Search or enter URL'
            )}
            className="min-w-0 flex-1 bg-transparent text-[13.5px] text-foreground outline-none placeholder:text-muted-foreground/75"
          />
          {query.trim() ? (
            <button
              type="submit"
              aria-label={t('browser.newTab.go', 'Go')}
              className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-full bg-foreground text-background transition-transform duration-150 active:scale-95"
            >
              <CornerDownLeft className="size-3.5" />
            </button>
          ) : null}
        </label>
      </form>
    </div>
  )
}

function BrowserNewTabScroller({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="scrollbar-sleek @container absolute inset-0 z-10 overflow-y-auto bg-background">
      <div className="mx-auto flex max-w-[600px] flex-col gap-7 px-5 pt-10 pb-12 @xs:px-7">
        {children}
      </div>
    </div>
  )
}

function BrowserNewTabSection({
  label,
  detail,
  meta,
  children
}: {
  label: string
  detail?: string
  meta?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex min-w-0 items-center justify-between gap-2 border-b border-border/55 pb-2">
        <h2 className="flex min-w-0 items-center gap-2 text-[11px] text-muted-foreground">
          <span className="shrink-0 font-semibold tracking-[0.04em]">{label}</span>
          {detail ? (
            <span className="truncate font-mono text-[11px] text-muted-foreground/75">
              {detail}
            </span>
          ) : null}
        </h2>
        {meta ? (
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground/65">
            {meta}
          </span>
        ) : null}
      </div>
      {children}
    </section>
  )
}

function BrowserNewTabTileGrid({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="-mx-2 grid grid-cols-1 gap-x-2 gap-y-0.5 @xs:grid-cols-2 @2xl:grid-cols-3">
      {children}
    </div>
  )
}

function suggestionLabel(entry: BrowserHistoryEntry): string {
  if (entry.title.trim()) {
    return entry.title
  }
  return suggestionHost(entry)
}

function suggestionHost(entry: BrowserHistoryEntry): string {
  try {
    return new URL(entry.url).host.replace(/^www\./, '')
  } catch {
    return entry.url
  }
}
