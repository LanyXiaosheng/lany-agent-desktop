export type LanyThemePreset = 'cobalt' | 'iris' | 'borealis' | 'amber' | 'mono' | 'acid'
export type LanyPrismSurface = 'minimal' | 'crystal' | 'alabaster' | 'obsidian' | 'charcoal'

export const LANY_PRISM_ACCENTS: readonly {
  id: Exclude<LanyThemePreset, 'acid'>
  title: string
  swatch: string
}[] = [
  { id: 'cobalt', title: '钴蓝', swatch: '#2563eb' },
  { id: 'iris', title: '鸢尾', swatch: '#6366f1' },
  { id: 'borealis', title: '极光', swatch: '#0ea5e9' },
  { id: 'amber', title: '琥珀', swatch: '#d97706' },
  { id: 'mono', title: '单色', swatch: '#3f3f46' }
]

export const LANY_PRISM_SURFACES: readonly {
  id: Exclude<LanyPrismSurface, 'minimal'>
  mode: 'light' | 'dark'
  title: string
  subtitle: string
  sidebarBg: string
  canvasBg: string
  glowColor: string
}[] = [
  {
    id: 'crystal',
    mode: 'light',
    title: 'Daylight Crystal',
    subtitle: '日光水晶 · 冷白棱镜',
    sidebarBg: '#f3f6fb',
    canvasBg: '#ffffff',
    glowColor: 'rgba(96, 165, 250, 0.42)'
  },
  {
    id: 'alabaster',
    mode: 'light',
    title: 'Warm Alabaster',
    subtitle: '温润雪花石 · 暖纸面',
    sidebarBg: '#f4f1ea',
    canvasBg: '#fcfbf9',
    glowColor: 'rgba(251, 191, 36, 0.36)'
  },
  {
    id: 'obsidian',
    mode: 'dark',
    title: 'Obsidian Dark',
    subtitle: '熏黑曜石 · 深邃极光',
    sidebarBg: '#0f131b',
    canvasBg: '#0b0e14',
    glowColor: 'rgba(59, 130, 246, 0.48)'
  },
  {
    id: 'charcoal',
    mode: 'dark',
    title: 'Warm Charcoal',
    subtitle: '暖炭石墨 · 护眼低蓝光',
    sidebarBg: '#161619',
    canvasBg: '#111113',
    glowColor: 'rgba(245, 158, 11, 0.34)'
  }
]
