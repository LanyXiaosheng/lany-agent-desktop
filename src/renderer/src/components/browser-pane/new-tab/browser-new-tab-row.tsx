import { ArrowUpRight } from 'lucide-react'

export function BrowserNewTabRow({
  icon,
  title,
  detail,
  trailing,
  onOpen
}: {
  icon: React.ReactNode
  title: string
  detail?: React.ReactNode
  trailing?: React.ReactNode
  onOpen: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group/row flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left outline-none transition-[background-color,transform] duration-150 ease-out hover:bg-accent/75 active:scale-[0.995] focus-visible:bg-accent/75 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted/65 transition-colors duration-150 group-hover/row:bg-background group-focus-visible/row:bg-background">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium leading-snug text-foreground">
          {title}
        </span>
        {detail ? (
          <span className="block truncate text-[11.5px] text-muted-foreground">{detail}</span>
        ) : null}
      </span>
      {trailing ? (
        <span className="shrink-0">{trailing}</span>
      ) : (
        <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground/70 opacity-0 transition-opacity duration-150 ease-out group-hover/row:opacity-100 group-focus-visible/row:opacity-100" />
      )}
    </button>
  )
}
