/** Keep Project and Run on type-ahead styling in sync. */

/** Input-shaped shell without being an `<Input>` — the field wraps a bare input. */
export const COMBOBOX_FIELD_SHELL =
  'flex h-9 w-full min-w-0 items-center gap-2 rounded-[var(--lany-control-radius,9px)] border border-input bg-[var(--lany-control-bg,transparent)] px-2.5 shadow-none transition-[border-color,background-color,box-shadow] focus-within:border-[var(--lany-control-focus-border,var(--ring))] focus-within:bg-[var(--lany-control-bg-focus,var(--background))] focus-within:shadow-[var(--lany-control-focus-ring,0_0_0_3px_color-mix(in_srgb,var(--ring)_20%,transparent))] dark:bg-[var(--lany-control-bg,var(--input)/0.3)]'

/** Opaque unfaded popovers prevent the composer form showing through mid-animation as a double flash. */
export const COMBOBOX_POPOVER_SURFACE =
  'bg-[var(--lany-overlay-bg,var(--popover))] data-[state=closed]:fade-out-100 data-[state=open]:fade-in-100 dark:bg-[var(--lany-overlay-bg,var(--popover))]'

/** Compact combobox row aligned with the unified menu rhythm. */
export const COMBOBOX_MENU_ROW =
  'flex min-h-[var(--lany-menu-item-height,29px)] cursor-default items-center gap-2 rounded-[var(--lany-menu-item-radius,8px)] px-2 py-1.5 text-[12.5px] leading-4 font-normal select-none'

/** Advanced section pickers (Nest under, Checkout): title + subtitle lines of a 40px row. */
export const PICKER_ROW_TITLE_CLASS = 'truncate text-[13px] leading-4'
export const PICKER_ROW_SUBTITLE_CLASS =
  'mt-0.5 truncate text-[11px] leading-[14px] text-muted-foreground'
