import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { WorktreeGroupBy } from '../../../../../../shared/sidebar-list/row-types'
import { GROUP_BY_OPTIONS } from './sidebar-workspace-option-items'

type SidebarGroupByToggleProps = {
  groupBy: WorktreeGroupBy
  setGroupBy: (groupBy: WorktreeGroupBy) => void
}

export function SidebarGroupByToggle({ groupBy, setGroupBy }: SidebarGroupByToggleProps) {
  return (
    <ToggleGroup
      type="single"
      value={groupBy}
      onValueChange={(value) => {
        if (value) {
          setGroupBy(value as WorktreeGroupBy)
        }
      }}
      size="sm"
      className="grid h-7 w-full grid-cols-4 gap-0.5 rounded-[var(--lany-control-radius,9px)] bg-[var(--lany-control-bg,var(--muted))] p-[3px]"
    >
      {GROUP_BY_OPTIONS.map((option) => (
        <ToggleGroupItem
          key={option.id}
          value={option.id}
          // Capture pointer intent before Radix roving focus can consume the click without changing ToggleGroup value.
          onPointerDownCapture={() => setGroupBy(option.id)}
          className="h-full min-w-0 rounded-[6px] border-0 bg-transparent px-1 text-[11px] font-medium text-muted-foreground shadow-none transition-[background-color,color,box-shadow] duration-150 hover:bg-transparent hover:text-foreground data-[state=on]:bg-background data-[state=on]:font-semibold data-[state=on]:text-foreground data-[state=on]:shadow-[0_1px_2px_rgb(15_23_42/0.08),inset_0_0_0_1px_var(--lany-control-border,var(--border))]"
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
