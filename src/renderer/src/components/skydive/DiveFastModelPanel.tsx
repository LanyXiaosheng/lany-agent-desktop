import { useState } from 'react'
import { Check, Eye, RefreshCw, Settings2, Type, WandSparkles } from 'lucide-react'
import type {
  DiveFastModelConfig,
  DiveFastModelStatus,
  DiveMagpieModel,
  DiveProvidersDiscovery
} from '../../../../shared/skydive/skydive-types'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '../ui/command'
import { Button } from '../ui/button'
import { DiveManualModelForm } from './DiveManualModelForm'

const MAGPIE_URL = 'http://127.0.0.1:3425/v1'
const OLLAMA_URL = 'http://127.0.0.1:11434/v1'

type Props = {
  status: DiveFastModelStatus
  providers: DiveProvidersDiscovery | null
  probing: boolean
  refresh: () => void
  onClose: () => void
}

function cleanDisplayName(model: DiveMagpieModel): string {
  return model.displayName.replace(/^auto\//iu, '').trim() || model.id
}

export function modelTitle(
  status: DiveFastModelStatus,
  providers: DiveProvidersDiscovery | null
): string {
  const selected = status.model ?? providers?.recommended?.id
  const all = [
    ...(providers?.lany ?? []),
    ...(providers?.magpie.models ?? []),
    ...(providers?.ollama.models ?? [])
  ]
  const match = all.find((item) => item.id === selected)
  const name = match ? cleanDisplayName(match) : selected?.split('/').pop()
  if (!name) {
    return '自动选择'
  }
  return [status.source !== 'saved' && '自动', name].filter(Boolean).join(' · ')
}

export function modelSource(
  status: DiveFastModelStatus,
  providers: DiveProvidersDiscovery | null
): string {
  if (status.providerLabel) {
    return status.providerLabel
  }
  const url = status.baseUrl ?? providers?.recommended?.baseUrl
  if (url === OLLAMA_URL) {
    return 'Ollama'
  }
  if (url === MAGPIE_URL) {
    return 'Magpie'
  }
  return providers?.recommended?.providerLabel ?? '自定义接口'
}

function modelRow(model: DiveMagpieModel, baseUrl: string, sourceLabel: string) {
  return {
    key: `${baseUrl}/${model.id}`,
    name: cleanDisplayName(model),
    source: sourceLabel,
    keywords: [model.displayName, model.id, sourceLabel, model.supportsVision ? '视觉' : '文本'],
    vision: model.supportsVision,
    config: { baseUrl, model: model.id, apiKey: '', supportsVision: model.supportsVision }
  }
}

export function DiveFastModelPanel({
  status,
  providers,
  probing,
  refresh,
  onClose
}: Props): React.JSX.Element {
  const [manual, setManual] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  const current = status.source === 'saved' ? `${status.baseUrl}/${status.model}` : 'automatic'
  const rows = [
    ...(providers?.lany ?? []).map((m) =>
      modelRow(m, m.baseUrl, m.providerLabel ?? m.ownedBy ?? 'Lany')
    ),
    ...(providers?.magpie.models ?? []).map((m) => modelRow(m, MAGPIE_URL, 'Magpie')),
    ...(providers?.ollama.models ?? []).map((m) => modelRow(m, OLLAMA_URL, 'Ollama'))
  ]
  const selected = rows.find((row) => row.key === current)
  const lanyCount = providers?.lany.length ?? 0
  const magpieCount = providers?.magpie.models.length ?? 0
  const ollamaCount = providers?.ollama.models.length ?? 0
  const connection = probing
    ? '正在检测可用模型…'
    : `Lany ${lanyCount} · Magpie ${magpieCount} · Ollama ${ollamaCount}`

  const save = async (config?: DiveFastModelConfig): Promise<void> => {
    if (saving || !window.api?.skydive) {
      return
    }
    setError(false)
    setSaving(true)
    try {
      await (config
        ? window.api.skydive.saveFastModel(config)
        : window.api.skydive.clearFastModel())
      onClose()
    } catch {
      setError(true)
    } finally {
      setSaving(false)
    }
  }

  if (manual) {
    return (
      <DiveManualModelForm
        status={status}
        saving={saving}
        error={error}
        onSave={save}
        onBack={() => setManual(false)}
      />
    )
  }

  return (
    <div className="dive-pane-enter px-2 pt-1 pb-2">
      <Command
        surface="inline"
        density="model"
        label="选择模型"
        loop
        defaultValue={selected?.key ?? 'automatic'}
      >
        <CommandInput autoFocus variant="pill" placeholder="搜索模型或来源" />
        <CommandList className="my-1 max-h-64 overscroll-contain">
          <CommandEmpty className="text-xs">没有匹配的模型，可点右下角手动配置</CommandEmpty>
          <CommandItem
            value="automatic"
            keywords={['自动选择']}
            selection="palette"
            disabled={saving}
            data-current={current === 'automatic'}
            onSelect={() => void save()}
          >
            <WandSparkles className="size-3.5" />
            自动选择
            <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
              Magpie → Lany 已配密钥 → Ollama
            </span>
            {current === 'automatic' && <Check className="size-4" />}
          </CommandItem>
          {rows.map((row) => (
            <CommandItem
              key={row.key}
              value={row.key}
              keywords={row.keywords}
              selection="palette"
              title={row.config.model}
              disabled={saving}
              data-current={row.key === current}
              onSelect={() => void save(row.config)}
            >
              <span
                title={row.vision ? '支持视觉' : '仅文本'}
                className="shrink-0 text-muted-foreground"
              >
                {row.vision ? (
                  <Eye aria-label="支持视觉" className="size-3.5" />
                ) : (
                  <Type aria-label="仅文本" className="size-3.5" />
                )}
              </span>
              <span className="min-w-0 truncate">{row.name}</span>
              <span className="max-w-28 shrink-0 truncate text-xs text-muted-foreground">
                {row.source}
              </span>
              {row.key === current && <Check className="ml-auto size-4" />}
            </CommandItem>
          ))}
        </CommandList>
      </Command>
      <div className="flex items-center justify-between gap-1 border-t border-border/60 pt-1">
        <Button
          type="button"
          size="sm"
          variant="ghost-muted"
          disabled={probing}
          onClick={refresh}
          title="刷新模型"
          className="min-w-0 shrink px-2 text-xs"
        >
          <RefreshCw className={probing ? 'size-3.5 animate-spin' : 'size-3.5'} />
          <span className="truncate">{connection}</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost-muted"
          onClick={() => setManual(true)}
          className="shrink-0 px-2 text-xs"
        >
          <Settings2 className="size-3.5" />
          手动配置
        </Button>
      </div>
      {error && (
        <p role="alert" className="px-2 text-xs text-destructive">
          保存失败，请重试
        </p>
      )}
    </div>
  )
}
