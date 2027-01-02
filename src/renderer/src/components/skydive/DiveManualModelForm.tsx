import { useState } from 'react'
import { ArrowLeft, Copy } from 'lucide-react'
import type {
  DiveFastModelConfig,
  DiveFastModelStatus
} from '../../../../shared/skydive/skydive-types'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

const MAGPIE_URL = 'http://127.0.0.1:3425/v1'
const OLLAMA_URL = 'http://127.0.0.1:11434/v1'

type Props = {
  status: DiveFastModelStatus
  saving: boolean
  error: boolean
  onSave: (config: DiveFastModelConfig) => Promise<void>
  onBack: () => void
}

export function DiveManualModelForm({
  status,
  saving,
  error,
  onSave,
  onBack
}: Props): React.JSX.Element {
  const [baseUrl, setBaseUrl] = useState(status.baseUrl ?? MAGPIE_URL)
  const [model, setModel] = useState(status.model ?? '')
  const [apiKey, setApiKey] = useState('')
  const [copied, setCopied] = useState(false)

  return (
    <form
      className="dive-pane-enter space-y-3 px-3.5 pt-2.5 pb-3 text-xs"
      onSubmit={(event) => {
        event.preventDefault()
        void onSave({ baseUrl, model, apiKey })
      }}
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setBaseUrl(MAGPIE_URL)
            setApiKey('')
          }}
          className={`dive-pressable rounded-full border px-2.5 py-1 text-[11px] font-medium ${
            baseUrl === MAGPIE_URL
              ? 'border-blue-500/35 bg-blue-500/10 text-blue-600 dark:text-blue-400'
              : 'border-border/60 text-muted-foreground hover:text-foreground'
          }`}
        >
          Magpie (:3425)
        </button>
        <button
          type="button"
          onClick={() => {
            setBaseUrl(OLLAMA_URL)
            setApiKey('')
          }}
          className={`dive-pressable rounded-full border px-2.5 py-1 text-[11px] font-medium ${
            baseUrl === OLLAMA_URL
              ? 'border-blue-500/35 bg-blue-500/10 text-blue-600 dark:text-blue-400'
              : 'border-border/60 text-muted-foreground hover:text-foreground'
          }`}
        >
          Ollama (:11434)
        </button>
      </div>

      {baseUrl === OLLAMA_URL && (
        <Button
          type="button"
          variant="ghost-muted"
          size="sm"
          className="text-xs"
          onClick={async () => {
            await navigator.clipboard.writeText('ollama run qwen3-vl:4b')
            setCopied(true)
          }}
        >
          <Copy className="size-3.5" />
          {copied ? '已复制' : '复制启动命令'} · qwen3-vl:4b
        </Button>
      )}
      <label className="block space-y-1 text-muted-foreground">
        <span className="text-[11px] font-medium">OpenAI 兼容接口地址</span>
        <Input
          autoFocus
          required
          type="url"
          className="h-8 rounded-lg text-xs text-foreground"
          value={baseUrl}
          onChange={(e) => {
            setBaseUrl(e.target.value)
            setApiKey('')
          }}
        />
      </label>
      <label className="block space-y-1 text-muted-foreground">
        <span className="text-[11px] font-medium">模型 ID</span>
        <Input
          required
          placeholder="例如 auto/deepseek-v4.1-flash-1214 或 qwen3-vl:4b"
          className="h-8 rounded-lg text-xs text-foreground"
          value={model}
          onChange={(e) => setModel(e.target.value)}
        />
      </label>
      <label className="block space-y-1 text-muted-foreground">
        <span className="text-[11px] font-medium">API Key</span>
        <Input
          type="password"
          autoComplete="off"
          className="h-8 rounded-lg text-xs text-foreground"
          placeholder={baseUrl === status.baseUrl ? '留空沿用当前密钥' : '本机服务可留空'}
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
        />
      </label>

      <div className="flex items-center justify-between pt-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 rounded-lg px-2 text-xs"
          onClick={onBack}
        >
          <ArrowLeft className="size-3.5" />
          返回列表
        </Button>
        <Button
          size="sm"
          className="h-7 rounded-lg px-3.5 text-xs"
          disabled={saving || !model.trim() || !baseUrl.trim()}
        >
          保存并使用
        </Button>
      </div>
      {error && (
        <p className="text-xs text-destructive" role="alert">
          保存失败，请检查接口地址与模型名称
        </p>
      )}
    </form>
  )
}
