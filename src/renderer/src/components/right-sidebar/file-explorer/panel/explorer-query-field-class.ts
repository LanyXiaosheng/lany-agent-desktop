/** Shared shell for the explorer's Files and Search query fields, so switching modes never restyles the row. */
export const EXPLORER_QUERY_FIELD_CLASS =
  'flex h-7.5 items-center gap-1.5 rounded-[8px] border border-border/75 bg-background/95 pr-1 pl-2 transition-[border-color,background-color,box-shadow] duration-150 hover:border-border focus-within:border-[color-mix(in_srgb,var(--lany-cobalt,var(--ring))_45%,transparent)] focus-within:bg-background focus-within:shadow-[0_0_0_2px_var(--lany-cobalt-soft)] dark:border-input/70 dark:bg-input/30 dark:hover:border-input'

export const EXPLORER_QUERY_INPUT_CLASS =
  'min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/70'
