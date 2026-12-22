import React, { useEffect, useState } from 'react'
import { ArrowUp, GitBranch, LayoutGrid, Plus, Sparkles, Zap } from 'lucide-react'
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

const CARD_CLASS =
  'flex flex-col items-start gap-1.5 rounded-[10px] border border-border bg-background px-3.5 py-3 text-left transition-colors hover:border-foreground/15 hover:bg-muted/35 cursor-pointer'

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

          {preflightBanner}

          <form
            onSubmit={onSubmit}
            className="flex min-h-[112px] w-full flex-col justify-between rounded-[14px] border border-border bg-background px-4 pt-3.5 pb-3 shadow-[0_2px_10px_-4px_rgb(0_0_0/0.06)] transition-colors focus-within:border-foreground/20 dark:bg-card"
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

          <div className="grid w-full grid-cols-1 gap-2.5 text-left sm:grid-cols-3">
            {botsEnabled ? (
              <button type="button" onClick={() => setBotDialog('new')} className={CARD_CLASS}>
                <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                  <Sparkles className="size-3.5 shrink-0 text-muted-foreground" />
                  新建专属 Bot
                </span>
                <span className="text-[11.5px] leading-snug text-muted-foreground">
                  独立记忆、巡检与外部消息渠道
                </span>
              </button>
            ) : !projectScoped ? (
              <button type="button" onClick={onAddRepo} className={CARD_CLASS}>
                <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                  <Plus className="size-3.5 shrink-0 text-muted-foreground" />
                  添加项目
                </span>
                <span className="text-[11.5px] leading-snug text-muted-foreground">
                  接入本地 Git 仓库或文件夹
                </span>
              </button>
            ) : null}
            <button type="button" onClick={onOpenAutomations} className={CARD_CLASS}>
              <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                <Zap className="size-3.5 shrink-0 text-muted-foreground" />
                定时自动化
              </span>
              <span className="text-[11.5px] leading-snug text-muted-foreground">
                {automationsSubtitle}
              </span>
            </button>
            <button type="button" onClick={onOpenSkills} className={CARD_CLASS}>
              <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                <LayoutGrid className="size-3.5 shrink-0 text-muted-foreground" />
                管理技能库
              </span>
              <span className="text-[11.5px] leading-snug text-muted-foreground">
                {skillsSubtitle}
              </span>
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
