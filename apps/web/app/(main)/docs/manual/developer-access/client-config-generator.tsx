// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMemo, useState } from 'react'
import { Button, NativeSelect , Input } from '@ihui/ui-react'
import { copyTextToClipboard } from '@/lib/clipboard'

const BASE_URL = 'https://www.aizhs.top/v1'
const DEFAULT_MODEL = 'deepseek-v4.1-flash-1017'

type ClientId = 'cursor' | 'cline' | 'windsurf' | 'codex' | 'other'

const CLIENTS: { id: ClientId; name: string }[] = [
  { id: 'cursor', name: 'Cursor（编辑器）' },
  { id: 'cline', name: 'Cline / Roo Code（VS Code 插件）' },
  { id: 'windsurf', name: 'Windsurf（编辑器）' },
  { id: 'codex', name: 'Codex CLI（终端）' },
  { id: 'other', name: '其他 OpenAI 兼容工具' },
]

function buildSnippet(client: ClientId, key: string, model: string): string {
  const k = key.trim() || '<你的完整接入凭证>'
  switch (client) {
    case 'cursor':
      return [
        'Cursor → Settings → Models：',
        `1) OpenAI API Key = ${k}`,
        '2) 勾选 Override OpenAI Base URL',
        `3) Base URL = ${BASE_URL}`,
        `4) + Add model → 填 ${model}`,
      ].join('\n')
    case 'cline':
      return [
        'Cline / Roo Code → Settings：',
        'API Provider = OpenAI Compatible',
        `Base URL = ${BASE_URL}`,
        `API Key = ${k}`,
        `Model ID = ${model}`,
      ].join('\n')
    case 'windsurf':
      return [
        'Windsurf → Settings → Models → 自定义 OpenAI：',
        `Base URL = ${BASE_URL}`,
        `API Key = ${k}`,
        `Model = ${model}`,
      ].join('\n')
    case 'codex':
      return [
        '# ~/.codex/config.toml',
        `model = "${model}"`,
        'model_provider = "ihui"',
        'preferred_auth_method = "apikey"',
        '',
        '[model_providers.ihui]',
        'name = "IHUI"',
        `base_url = "${BASE_URL}"`,
        'env_key = "IHUI_API_KEY"',
        'wire_api = "responses"',
        '',
        `# 环境变量：export IHUI_API_KEY="${k}"`,
      ].join('\n')
    default:
      return [
        `Base URL = ${BASE_URL}`,
        `API Key = ${k}`,
        `Model = ${model}`,
        '协议：OpenAI 兼容（/v1/chat/completions 或 /v1/responses）',
      ].join('\n')
  }
}

export function ClientConfigGenerator() {
  const [client, setClient] = useState<ClientId>('cursor')
  const [key, setKey] = useState('')
  const [model, setModel] = useState(DEFAULT_MODEL)
  const [copied, setCopied] = useState(false)

  const snippet = useMemo(() => buildSnippet(client, key, model), [client, key, model])

  async function copy() {
    if (await copyTextToClipboard(snippet)) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } else {
      setCopied(false)
    }
  }

  return (
    <div className="space-y-3 rounded-lg bg-primary/5 p-3">
      <div className="text-label font-medium">一键生成配置（选客户端 → 出配置 → 复制）</div>
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          value={client}
          onChange={(e) => setClient(e.target.value as ClientId)}
          className="rounded-md border border-line-container bg-background px-2 py-1.5 text-label"
          aria-label="选择客户端"
        >
          {CLIENTS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </NativeSelect>
        <Input
          value={model}
          onChange={(e) => setModel(e.target.value)}
          placeholder="模型名"
          className="w-56 rounded-md border border-line-container bg-background px-2 py-1.5 text-label h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
          aria-label="模型名"
        />
      </div>
      <Input
        value={key}
        onChange={(e) => setKey(e.target.value)}
        placeholder="粘贴完整接入凭证（可留空，生成占位符）"
        className="w-full rounded-md border border-line-container bg-background px-2 py-1.5 text-label h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
        aria-label="完整接入凭证"
      />
      <pre className="overflow-x-auto rounded-md bg-muted p-3 text-label">
        <code>{snippet}</code>
      </pre>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          onClick={copy}
          className="rounded-md bg-cta px-3 py-1.5 text-label font-medium text-cta-foreground"
        >
          {copied ? '已复制' : '复制配置'}
        </Button>
        <span className="text-label text-muted-foreground">
          凭证只在本页拼装，不会上传；请勿把含密钥的配置发到公开仓库。
        </span>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
