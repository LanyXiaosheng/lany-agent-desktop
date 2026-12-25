// Editorial Porcelain Prism welcome stage for an empty project chat: matches LanyLanding's
// monochrome ink + single cobalt spark brand mark, clean typography, and frameless starter rows.
import { ArrowRight, Compass, GitBranch, GitPullRequest, Sparkles, Wrench } from 'lucide-react'
import { LanyBrandMark } from '@/components/lany/LanyBrandMark'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { useAppStoreFields, useAppStoreKey } from '@/store/use-app-store-keys'
import { formatAgentTypeLabel } from '../../../../../shared/agent-status/presentation/agent-type-label'
import type { NativeChatSession } from '../../../../../shared/native-chat/native-chat-types'

type StarterRow = {
  id: string
  icon: React.ComponentType<{ className?: string }>
  accent?: boolean
  title: string
  detail: string
  prompt: string
}

const ROW_CLASS =
  'group flex h-9 w-full cursor-pointer items-center justify-between gap-3 rounded-[9px] px-2.5 text-left text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

function formatBranchLabel(branch: string | undefined): string | null {
  if (!branch) {
    return null
  }
  const clean = branch.replace(/^refs\/heads\//, '').trim()
  return clean.length > 0 ? clean : null
}

export function NativeChatProjectEmptyHero({
  agent,
  onPickStarter
}: {
  agent?: NativeChatSession['agent']
  onPickStarter?: (prompt: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const activeWorktreeId = useAppStoreKey('activeWorktreeId')
  const worktree = useAppStoreFields(['worktreesByRepo'], (s) =>
    activeWorktreeId
      ? (Object.values(s.worktreesByRepo)
          .flat()
          .find((entry) => entry.id === activeWorktreeId) ?? null)
      : null
  )
  const repoDisplayName = useAppStoreFields(['repos'], (s) =>
    worktree ? (s.repos.find((entry) => entry.id === worktree.repoId)?.displayName ?? null) : null
  )
  const repoName = repoDisplayName ?? worktree?.displayName ?? null
  const branchName = formatBranchLabel(worktree?.branch)
  const agentName = agent ? formatAgentTypeLabel(agent) : 'Agent'

  const starters: readonly StarterRow[] = [
    {
      id: 'architecture',
      icon: Compass,
      accent: true,
      title: t('lany.emptyChat.starter.arch.title', '梳理项目架构'),
      detail: t('lany.emptyChat.starter.arch.desc', '通读目录结构、核心入口与模块边界'),
      prompt: t(
        'lany.emptyChat.starter.arch.prompt',
        '请通读当前项目的目录结构与核心入口，帮我快速梳理整体架构和关键模块。'
      )
    },
    {
      id: 'diagnose',
      icon: Wrench,
      title: t('lany.emptyChat.starter.fix.title', '排查问题与隐患'),
      detail: t('lany.emptyChat.starter.fix.desc', '定位近期改动中的报错与边界缺陷'),
      prompt: t(
        'lany.emptyChat.starter.fix.prompt',
        '请检查当前工作区最近的改动与潜在问题，定位可能的报错或隐患并给出修复方案。'
      )
    },
    {
      id: 'review',
      icon: GitPullRequest,
      title: t('lany.emptyChat.starter.review.title', '代码审查与重构'),
      detail: t('lany.emptyChat.starter.review.desc', '审查未提交变更并提出清理建议'),
      prompt: t(
        'lany.emptyChat.starter.review.prompt',
        '请审查当前分支的未提交变更，指出逻辑风险、边界情况，并给出清晰的重构建议。'
      )
    },
    {
      id: 'optimize',
      icon: Sparkles,
      title: t('lany.emptyChat.starter.opt.title', '规划下一步优化'),
      detail: t('lany.emptyChat.starter.opt.desc', '盘点高价值的体验与工程改进点'),
      prompt: t(
        'lany.emptyChat.starter.opt.prompt',
        '结合当前项目现状，帮我盘点最值得优先推进的架构、性能与交互优化清单。'
      )
    }
  ]

  return (
    <div
      data-lany-project-empty-hero=""
      className="native-chat-empty-state-content mx-auto flex w-full max-w-[540px] shrink-0 flex-col items-center gap-5 px-6 py-8 text-center"
    >
      <div className="native-chat-empty-state-icon">
        <LanyBrandMark active className="size-10 text-foreground" />
      </div>

      <div className="space-y-1.5 text-center">
        <h2 className="text-xl leading-snug font-semibold tracking-[-0.02em] text-foreground">
          {repoName ? (
            <>
              在{' '}
              <span className="inline-block max-w-[300px] truncate align-bottom border-b border-foreground/25 pb-0.5">
                {repoName}
              </span>{' '}
              中推进什么？
            </>
          ) : (
            t('lany.emptyChat.headline', '准备就绪，开始与 {{agent}} 协作', { agent: agentName })
          )}
        </h2>
        <p className="flex flex-wrap items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <span>
            {t('lany.emptyChat.agentReady', '当前由 {{agent}} 协作', { agent: agentName })}
          </span>
          {branchName ? (
            <>
              <span aria-hidden className="opacity-40">
                ·
              </span>
              <span className="inline-flex max-w-[240px] items-center gap-1 truncate font-mono text-2xs text-muted-foreground/90">
                <GitBranch className="size-3 shrink-0 opacity-75" />
                <span className="truncate">{branchName}</span>
              </span>
            </>
          ) : null}
        </p>
      </div>

      {onPickStarter ? (
        <div
          data-lany-empty-starters=""
          className="native-chat-empty-starters flex w-full flex-col gap-0.5 pt-1 text-left"
        >
          <p className="px-2.5 pb-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground/70">
            {t('lany.emptyChat.quickStart', '快速开始')}
          </p>
          {starters.map((row) => {
            const Icon = row.icon
            return (
              <button
                key={row.id}
                type="button"
                onClick={() => onPickStarter(row.prompt)}
                className={ROW_CLASS}
              >
                <span className="inline-flex min-w-0 items-center gap-2.5">
                  <Icon
                    className={cn(
                      'size-4 shrink-0',
                      row.accent
                        ? 'text-[var(--lany-cobalt)]'
                        : 'text-muted-foreground group-hover:text-foreground'
                    )}
                  />
                  <span className="shrink-0 font-medium text-foreground">{row.title}</span>
                  <span className="hidden truncate text-xs text-muted-foreground/80 sm:inline">
                    {row.detail}
                  </span>
                </span>
                <ArrowRight className="size-3.5 shrink-0 opacity-0 transition-[opacity,transform] duration-150 group-hover:translate-x-0.5 group-hover:opacity-70" />
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
