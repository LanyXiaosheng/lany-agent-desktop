import React, { useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  FolderOpen,
  GitBranch,
  LayoutGrid,
  Plus,
  Sparkles,
  Zap
} from 'lucide-react'
import { ImeTextarea } from '@/lib/text-input/ime/ime-text-field'
import { LanyBrandMark } from './LanyBrandMark'
import { NewWorkspaceComposerModal } from '@/components/new-workspace/composer/new-workspace-composer-modal-preload'
import { LazyBotCreationDialog } from '@/components/bots/lazy-bot-dialogs'
import { useBotsEnabled } from '@/lib/bot-catalog'
import { listAutomationsForTarget } from '@/components/automations/hosts/automation-host-client'
import {
  GLOBAL_AGENT_SKILL_SOURCE_KINDS,
  useInstalledAgentSkillNames
} from '@/hooks/skills/discovery/useInstalledAgentSkills'

export type LanyLandingProps = {
  hasProjects: boolean
  primaryRepoName: string | null
  projectScoped: boolean
  quickPrompt: string
  onQuickPromptChange: (value: string) => void
  onSubmit: (event: React.FormEvent) => void
  preflightBanner: React.ReactNode
  onAddRepo: () => void
  onOpenAutomations: () => void
  onOpenSkills: () => void
}

const ROW_CLASS =
  'group flex h-9 w-full items-center justify-between gap-3 rounded-[9px] px-2.5 text-left text-[13.5px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer'

const PROMPT_SUGGESTIONS = [
  { label: '整理这个项目的下一步任务', value: '分析当前项目，整理出下一步任务和优先级' },
  { label: '检查最近的代码改动', value: '检查最近的代码改动，指出风险并给出最小修复方案' }
] as const

function useLanyLandingCounts(): { automations: number | null; skills: number | null } {
  const { skills: discoveredSkills, settled } = useInstalledAgentSkillNames([], {
    sourceKinds: GLOBAL_AGENT_SKILL_SOURCE_KINDS
  })
  const [automations, setAutomations] = useState<number | null>(null)
  useEffect(() => {
    let cancelled = false
    listAutomationsForTarget({ kind: 'local' })
      .then((list) => {
        if (!cancelled) {
          setAutomations(list.filter((automation) => automation.enabled).length)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])
  const skills = settled
    ? discoveredSkills.filter((skill) => skill.installed && skill.sourceKind === 'home').length
    : null
  return { automations, skills }
}

/** Agent-First clean-mode landing: quick-prompt stage instead of the classic Lany landing. */
export function LanyLanding(props: LanyLandingProps): React.JSX.Element {
  const {
    hasProjects,
    primaryRepoName,
    projectScoped,
    quickPrompt,
    onQuickPromptChange,
    onSubmit,
    preflightBanner,
    onAddRepo,
    onOpenAutomations,
    onOpenSkills
  } = props
  const botsEnabled = useBotsEnabled()
  const [botDialog, setBotDialog] = useState<'new' | 'import' | null>(null)
  const { automations, skills } = useLanyLandingCounts()

  const automationsSubtitle =
    automations === null
      ? '后台静默巡检与同步任务'
      : automations > 0
        ? `${automations} 条后台巡检运行中`
        : '暂无后台巡检运行中'
  const skillsSubtitle =
    skills !== null && skills > 0 ? `已挂载 ${skills} 个个人 Skills` : '装配自定义 Skills 与 MCP'

  return (
    <div
      data-lany-prism-stage="true"
      className="absolute inset-0 flex items-center justify-center bg-background px-6 pb-8"
    >
      <div className="w-full max-w-[620px]">
        <div className="flex flex-col items-center gap-5">
          <LanyBrandMark active className="size-10 text-foreground" />

          <div className="space-y-1.5 text-center">
            <h1 className="text-[22px] leading-[1.35] font-semibold tracking-[-0.02em] text-foreground">
              {primaryRepoName ? (
                <>
                  你想在{' '}
                  <span className="inline-block max-w-[340px] truncate align-bottom border-b border-foreground/25 pb-0.5">
                    {primaryRepoName}
                  </span>{' '}
                  中构建什么？
                </>
              ) : (
                '今天想让智能体帮你构建什么？'
              )}
            </h1>
            {!hasProjects ? (
              <p className="text-[13px] text-muted-foreground">
                先添加一个本地项目目录，即可并行编排多个智能体
              </p>
            ) : null}
          </div>

          <div className="flex w-full items-center justify-between gap-3 rounded-xl border border-border/70 bg-card/70 px-3 py-2 text-left shadow-xs">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-accent text-muted-foreground">
                <FolderOpen className="size-3.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-foreground">
                  {primaryRepoName ?? '尚未选择项目'}
                </p>
                <p className="truncate text-2xs text-muted-foreground">
                  {hasProjects ? '本机项目 · 新任务将使用隔离工作树' : '添加项目后即可开始编排任务'}
                </p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 text-2xs text-muted-foreground">
              <CheckCircle2 className="size-3 text-emerald-500/80" />
              {hasProjects ? '已就绪' : '待配置'}
            </span>
          </div>

          {preflightBanner}

          <form
            onSubmit={onSubmit}
            className="flex min-h-[116px] w-full flex-col justify-between rounded-[18px] border border-input bg-background px-4 pt-3.5 pb-3 shadow-[0_4px_20px_-6px_rgb(15_23_42/0.08),0_1px_2px_rgb(15_23_42/0.03)] transition-[border-color,box-shadow] duration-150 focus-within:border-[color-mix(in_srgb,var(--lany-cobalt)_42%,transparent)] focus-within:shadow-[0_0_0_3px_var(--lany-cobalt-soft),0_6px_22px_-8px_rgb(15_23_42/0.1)] dark:bg-card"
          >
            <ImeTextarea
              rows={2}
              value={quickPrompt}
              onChange={(event) => onQuickPromptChange(event.target.value)}
              onFocus={NewWorkspaceComposerModal.preload}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && (event.metaKey || event.ctrlKey || !event.shiftKey)) {
                  event.preventDefault()
                  event.currentTarget.form?.requestSubmit()
                }
              }}
              placeholder={
                hasProjects
                  ? '描述任务目标、修复的问题或研究课题，按 ⌘↵ 开始...'
                  : '输入想法，或点击下方添加第一个项目...'
              }
              className="min-h-[52px] w-full resize-none border-0 bg-transparent p-0 text-[14px] leading-relaxed text-foreground placeholder:text-muted-foreground/55 outline-none ring-0 focus:outline-none focus:ring-0"
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2 text-[12px] text-muted-foreground">
                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-[6px] text-muted-foreground/75">
                  <Plus className="size-3.5" />
                </span>
                <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                  <GitBranch className="size-3.5 shrink-0 opacity-75" />
                  <span className="truncate">
                    {primaryRepoName ? `隔离工作树 · ${primaryRepoName}` : '新建隔离工作树'}
                  </span>
                </span>
              </div>
              <button
                type="submit"
                aria-label={hasProjects ? '开始执行' : '添加项目'}
                title={hasProjects ? '开始执行' : '添加项目'}
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-opacity hover:opacity-90 cursor-pointer"
              >
                <ArrowUp className="size-3.5" strokeWidth={2.2} />
              </button>
            </div>
          </form>

          {hasProjects ? (
            <div className="w-full space-y-1 text-left">
              <p className="px-2 text-2xs font-semibold uppercase tracking-wider text-muted-foreground/70">
                快速开始
              </p>
              {PROMPT_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion.value}
                  type="button"
                  onClick={() => onQuickPromptChange(suggestion.value)}
                  className="group flex h-8 w-full items-center justify-between gap-3 rounded-lg px-2 text-left text-[13px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <span className="truncate">{suggestion.label}</span>
                  <ArrowRight className="size-3.5 shrink-0 opacity-0 transition-[opacity,transform] duration-150 group-hover:translate-x-0.5 group-hover:opacity-70" />
                </button>
              ))}
            </div>
          ) : null}

          <div className="flex w-full flex-col gap-0.5 text-left">
            {botsEnabled ? (
              <button type="button" onClick={() => setBotDialog('new')} className={ROW_CLASS}>
                <span className="inline-flex min-w-0 items-center gap-2.5">
                  <Sparkles className="size-4 shrink-0 text-[var(--lany-cobalt)]" />
                  <span className="truncate font-medium text-foreground">新建专属智能体</span>
                  <span className="hidden truncate text-[12px] text-muted-foreground/80 sm:inline">
                    独立记忆、巡检与外部消息渠道
                  </span>
                </span>
                <ArrowRight className="size-3.5 shrink-0 opacity-0 transition-[opacity,transform] duration-150 group-hover:translate-x-0.5 group-hover:opacity-70" />
              </button>
            ) : !projectScoped ? (
              <button type="button" onClick={onAddRepo} className={ROW_CLASS}>
                <span className="inline-flex min-w-0 items-center gap-2.5">
                  <Plus className="size-4 shrink-0 text-[var(--lany-cobalt)]" />
                  <span className="truncate font-medium text-foreground">添加本地项目</span>
                  <span className="hidden truncate text-[12px] text-muted-foreground/80 sm:inline">
                    接入 Git 仓库或文件夹
                  </span>
                </span>
                <ArrowRight className="size-3.5 shrink-0 opacity-0 transition-[opacity,transform] duration-150 group-hover:translate-x-0.5 group-hover:opacity-70" />
              </button>
            ) : null}
            <button type="button" onClick={onOpenAutomations} className={ROW_CLASS}>
              <span className="inline-flex min-w-0 items-center gap-2.5">
                <Zap className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
                <span className="truncate font-medium text-foreground">定时自动化</span>
                <span className="hidden truncate text-[12px] text-muted-foreground/80 sm:inline">
                  {automationsSubtitle}
                </span>
              </span>
              <ArrowRight className="size-3.5 shrink-0 opacity-0 transition-[opacity,transform] duration-150 group-hover:translate-x-0.5 group-hover:opacity-70" />
            </button>
            <button type="button" onClick={onOpenSkills} className={ROW_CLASS}>
              <span className="inline-flex min-w-0 items-center gap-2.5">
                <LayoutGrid className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
                <span className="truncate font-medium text-foreground">管理技能与插件</span>
                <span className="hidden truncate text-[12px] text-muted-foreground/80 sm:inline">
                  {skillsSubtitle}
                </span>
              </span>
              <ArrowRight className="size-3.5 shrink-0 opacity-0 transition-[opacity,transform] duration-150 group-hover:translate-x-0.5 group-hover:opacity-70" />
            </button>
          </div>
        </div>
      </div>
      {botDialog ? (
        <LazyBotCreationDialog
          mode={botDialog}
          onClose={() => setBotDialog(null)}
          onCreated={() => setBotDialog(null)}
          onImport={() => setBotDialog('import')}
        />
      ) : null}
    </div>
  )
}
