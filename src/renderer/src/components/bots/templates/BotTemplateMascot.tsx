import type { BotTemplate } from '../../../../../shared/bots/bot-templates'
import { LanySigilAvatar } from '../LanySigilAvatar'

/** The living pixel companion a bot made from the template starts with. Decorative: the name sits beside it. */
export function BotTemplateMascot({
  template,
  className = 'size-8'
}: {
  template: Pick<BotTemplate, 'mascot'>
  className?: string
}): React.JSX.Element {
  return <LanySigilAvatar mascotId={template.mascot} seed={template.mascot} className={className} />
}
