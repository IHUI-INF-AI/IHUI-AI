// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useQuery } from '@tanstack/react-query'
import { Boxes, Loader2, RefreshCw } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'

interface ModelView {
  id: string
  name?: string
  contextLimit?: number
  outputLimit?: number
  reasoning?: boolean
  toolCall?: boolean
  free?: boolean
  rate?: string | number
  tag?: string
}

interface ModelsRow {
  provider: string
  plugin: string
  signedIn: boolean
  supported: boolean
  models: ModelView[]
  error?: string
}

interface RuntimeRow {
  provider: string
  loads: Record<string, { value: number | null; reportedAt: string }>
  tags: Record<string, string | null>
}

interface PluginToolRow {
  name: string
  description: string
  inputSchema?: Record<string, unknown>
}

function compactNumber(n: number): string {
  if (n >= 1_000_000) return `${Math.round(n / 100_000) / 10}M`
  if (n >= 1000) return `${Math.round(n / 100) / 10}K`
  return String(n)
}

function modelMeta(m: ModelView): string {
  const parts: string[] = []
  if (m.contextLimit) parts.push(`上下文 ${compactNumber(m.contextLimit)}`)
  if (m.outputLimit) parts.push(`输出 ${compactNumber(m.outputLimit)}`)
  if (m.reasoning) parts.push('推理')
  if (m.toolCall) parts.push('工具调用')
  if (m.free) parts.push('免费')
  if (m.rate !== undefined) parts.push(`倍率 ${m.rate}`)
  return parts.join(' · ')
}

export function PluginRuntimePanel() {
  const q = useQuery({
    queryKey: ['admin', 'relay', 'plugin-runtime-overview'],
    queryFn: async () => {
      const [mr, rr, tr] = await Promise.all([
        fetchApi<{ list: ModelsRow[] }>('/api/admin/relay/plugin-auth-models'),
        fetchApi<{ list: RuntimeRow[] }>('/api/admin/relay/plugin-runtime-state'),
        fetchApi<{ endpoint: string; tools: PluginToolRow[] }>('/api/admin/relay/plugin-tools'),
      ])
      if (!mr.success) throw apiFailureToError(mr)
      if (!rr.success) throw apiFailureToError(rr)
      if (!tr.success) throw apiFailureToError(tr)
      return {
        models: mr.data.list,
        runtime: rr.data.list,
        tools: tr.data.tools,
        endpoint: tr.data.endpoint,
      }
    },
    retry: false,
  })
  const models = q.data?.models ?? []
  const runtime = q.data?.runtime ?? []
  const tools = q.data?.tools ?? []
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-body font-medium">
            <Boxes className="h-4 w-4 text-muted-foreground" aria-hidden />
            插件模型与运行时状态
            <span className="rounded bg-muted px-2 py-0.5 text-label text-muted-foreground">
              {q.isLoading
                ? '加载中'
                : `${models.length} 个提供方 · ${runtime.length} 份负载 · ${tools.length} 个工具`}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void q.refetch()}
            disabled={q.isFetching}
          >
            {q.isFetching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            )}
            刷新模型
          </Button>
        </div>

        {q.error ? (
          <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
        ) : null}
        {!q.isLoading && !q.error && models.length === 0 && runtime.length === 0 ? (
          <p className="text-label text-muted-foreground">
            暂无已登录插件提供模型列表，也没有插件上报负载或标签。
          </p>
        ) : null}

        {models.map((row) => (
          <div key={`${row.provider}::${row.plugin}`} className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{row.provider}</span>
              <span className="text-muted-foreground">plugin: {row.plugin}</span>
              <span className="text-muted-foreground">
                {row.supported ? `${row.models.length} 个模型` : '未提供 provider.models'}
              </span>
            </div>
            {row.error ? <p className="text-destructive">模型列表读取失败：{row.error}</p> : null}
            {row.models.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {row.models.slice(0, 24).map((m) => (
                  <span
                    key={m.id}
                    title={modelMeta(m)}
                    className="rounded-xs bg-background px-2 py-1 text-label"
                  >
                    <span className="font-medium">{m.name ?? m.id}</span>
                    {m.tag ? <span className="text-muted-foreground"> · {m.tag}</span> : null}
                    {modelMeta(m) ? (
                      <span className="text-muted-foreground"> · {modelMeta(m)}</span>
                    ) : null}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ))}

        <div className="space-y-1 rounded-xs bg-background p-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">插件工具 MCP</span>
            <span className="text-muted-foreground">{q.data?.endpoint ?? '/mcp/magpie/tools'}</span>
            <span className="text-muted-foreground">
              {tools.length > 0 ? `${tools.length} 个工具` : '暂无已启用插件工具'}
            </span>
          </div>
          {tools.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {tools.slice(0, 24).map((t) => (
                <span key={t.name} title={t.description} className="rounded bg-muted px-1.5 py-0.5">
                  {t.name}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        {runtime.map((row) => {
          const loads = Object.entries(row.loads)
          const tags = Object.entries(row.tags).filter(([, v]) => v !== null && v !== '')
          return (
            <div key={row.provider} className="space-y-1 rounded-xs bg-background p-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{row.provider}</span>
                <span className="text-muted-foreground">实时负载</span>
                {loads.length === 0 ? (
                  <span className="text-muted-foreground">暂无上报</span>
                ) : (
                  loads.slice(0, 12).map(([model, info]) => (
                    <span key={model} className="rounded bg-muted px-1.5 py-0.5">
                      {model} · {info.value === null ? '未知' : `${Math.round(info.value)}%`}
                    </span>
                  ))
                )}
              </div>
              {tags.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-muted-foreground">模型标签</span>
                  {tags.slice(0, 12).map(([model, tag]) => (
                    <span key={model} className="rounded bg-muted px-1.5 py-0.5">
                      {model} · {tag}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
