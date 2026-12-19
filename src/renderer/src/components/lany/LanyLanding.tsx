import React, { useEffect, useState } from 'react'
import { ArrowUp } from 'lucide-react'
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
  'flex flex-col items-start gap-1 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:bg-accent cursor-pointer'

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

/** Agent-First clean-mode landing: quick-prompt stage instead of the classic Orca landing. */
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
    <div className="absolute inset-0 flex items-center justify-center bg-background">
      <div className="w-full max-w-[640px] px-6">
        <div className="flex flex-col items-center gap-6 py-8">
          <div className="flex size-12 items-center justify-center rounded-2xl border border-border bg-card shadow-2xs">
            <LanyBrandMark active className="size-6" />
          </div>

          <div className="space-y-1.5 text-center">
            <h1 className="text-[24px] font-semibold tracking-tight text-foreground">
              {primaryRepoName ? (
                <>
                  你想在{' '}
                  <span className="underline decoration-dotted underline-offset-4">
                    {primaryRepoName}
                  </span>{' '}
                  中构建什么？
                </>
              ) : (
                '今天想让智能体帮你构建什么？'
              )}
            </h1>
            <p className="text-[13px] text-muted-foreground">
              {hasProjects
                ? '直接描述目标，自动创建隔离工作区并调度智能体开工'
                : '先添加一个本地项目目录，即可并行编排多个智能体'}
            </p>
          </div>

          {preflightBanner}

          <form
            onSubmit={onSubmit}
            className="w-full rounded-2xl border border-border/90 bg-card p-3.5 shadow-xs transition-colors focus-within:border-ring/60"
          >
            <input
              type="text"
              value={quickPrompt}
              onChange={(event) => onQuickPromptChange(event.target.value)}
              onFocus={NewWorkspaceComposerModal.preload}
              placeholder={
                hasProjects
                  ? '描述你想完成的功能、修复的 Bug 或研究课题...'
                  : '输入想法，或点击下方添加第一个项目...'
              }
              className="w-full bg-transparent px-1 py-1 text-[14px] text-foreground placeholder:text-muted-foreground/65 outline-none"
            />
            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                {primaryRepoName ? (
                  <span className="rounded-lg bg-muted/70 px-2 py-1 font-medium text-foreground/80">
                    {primaryRepoName}
                  </span>
                ) : null}
                <span className="rounded-lg bg-muted/50 px-2 py-1">新建隔离分支</span>
              </div>
              <button
                type="submit"
                className="inline-flex h-7 items-center gap-1 rounded-lg bg-foreground px-3 text-xs font-medium text-background transition-opacity hover:opacity-90 cursor-pointer"
              >
                <span>{hasProjects ? '开始执行' : '添加项目'}</span>
                <ArrowUp className="size-3.5" />
              </button>
            </div>
          </form>

          <div className="grid w-full grid-cols-1 gap-2.5 pt-1 text-left sm:grid-cols-3">
            {botsEnabled ? (
              <button type="button" onClick={() => setBotDialog('new')} className={CARD_CLASS}>
                <span className="text-[13px] font-medium text-foreground">新建专属智能体</span>
                <span className="text-[11.5px] text-muted-foreground">
                  定制角色、图标与飞书渠道
                </span>
              </button>
            ) : !projectScoped ? (
              <button type="button" onClick={onAddRepo} className={CARD_CLASS}>
                <span className="text-[13px] font-medium text-foreground">添加项目</span>
                <span className="text-[11.5px] text-muted-foreground">
                  接入本地 Git 仓库或文件夹
                </span>
              </button>
            ) : null}
            <button type="button" onClick={onOpenAutomations} className={CARD_CLASS}>
              <span className="text-[13px] font-medium text-foreground">定时自动化</span>
              <span className="text-[11.5px] text-muted-foreground">{automationsSubtitle}</span>
            </button>
            <button type="button" onClick={onOpenSkills} className={CARD_CLASS}>
              <span className="text-[13px] font-medium text-foreground">管理技能库</span>
              <span className="text-[11.5px] text-muted-foreground">{skillsSubtitle}</span>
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
