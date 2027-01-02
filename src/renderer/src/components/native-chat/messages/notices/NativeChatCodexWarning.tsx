import { AlertTriangle, ChevronRight } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import type { NativeChatTextBlock } from '../../../../../../shared/native-chat/native-chat-types'
import { NativeChatCopyButton } from '../actions/NativeChatCopyButton'
import { ProviderFrameRow } from '../diagnostics/NativeChatProviderDetails'
import type { CodexStartupWarning } from './codex-startup-warning'

export function NativeChatCodexWarning({
  block,
  warning,
  occurrences = 1
}: {
  block: NativeChatTextBlock
  warning: CodexStartupWarning
  occurrences?: number
}): React.JSX.Element {
  const t = useTranslate()
  const summary =
    warning.kind === 'ignored'
      ? t(
          'components.native-chat.notices.codexIgnored',
          'Codex ignored {{count}} unrecognized settings',
          {
            count: warning.count,
            defaultValue_one: 'Codex ignored {{count}} unrecognized setting'
          }
        )
      : t(
          'components.native-chat.notices.codexExperimental',
          'Experimental features enabled in Codex: {{features}}',
          { features: warning.features }
        )
  const settings =
    warning.kind === 'ignored'
      ? Array.from(block.text.matchAll(/\(([^\r\n]+?config\.toml)\):\s*`([^`\r\n]+)` is ignored/g))
      : []
  const paths = [...new Set(settings.map((match) => match[1]))]
  const keys = [...new Set(settings.map((match) => match[2]))]
  return (
    <details className="group/warning min-w-0 text-sm text-chat-foreground">
      <summary className="flex min-h-7 cursor-pointer list-none items-center gap-2 rounded-md text-chat-foreground-faint hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <AlertTriangle aria-hidden className="size-4 shrink-0 text-chat-warning" />
        <span className="min-w-0 truncate group-open/warning:whitespace-normal group-open/warning:[overflow-wrap:anywhere]">
          {summary}
        </span>
        {occurrences > 1 ? (
          <span className="shrink-0 text-xs tabular-nums">×{occurrences}</span>
        ) : null}
        <ChevronRight aria-hidden className="size-3.5 shrink-0 group-open/warning:rotate-90" />
      </summary>
      <div className="ms-6 space-y-1.5 py-1.5 [overflow-wrap:anywhere]">
        <p>
          {warning.kind === 'ignored'
            ? t(
                'components.native-chat.notices.codexCheckSettings',
                'Check the spelling of the settings and whether this version of Codex supports them.'
              )
            : t(
                'components.native-chat.notices.codexUnstable',
                'These features are still in development and may behave unexpectedly.'
              )}
        </p>
        {keys.map((key) => (
          <div key={key} className="select-text font-mono text-chat-code">
            {key}
          </div>
        ))}
        {paths.map((path) => (
          <div
            key={path}
            className="select-text font-mono text-chat-code text-chat-foreground-faint"
          >
            {path}
          </div>
        ))}
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <ProviderFrameRow
              block={block}
              showProvider={false}
              detail={block.text}
              summary={t('components.native-chat.notices.original', 'View original')}
              summaryClassName="px-0 font-sans"
              bodyClassName="[overflow-wrap:anywhere]"
            />
          </div>
          <NativeChatCopyButton
            text={block.text}
            label={t('components.native-chat.notices.copyDetails', 'Copy details')}
          />
        </div>
      </div>
    </details>
  )
}
