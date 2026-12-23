// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
'use client'

/**
 * 网关 Key MCP 白名单面板（2026-12-23 第 340 批，对标 Magpie mcp-key）。
 * 平台独占：Web 管理端（桌面运维后台）。
 */
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Loader2, Save } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Card, CardContent, Input, Label } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'

interface GatewayKeyView {
  id: string
  name: string
  keyMasked: string
  enabled: boolean
  modelsUnrestricted: boolean
  modelCount: number
  mcp: string[]
  mcpAll: boolean
}

interface McpServerOption {
  name: string
  title: string
  tools: string[]
  own: boolean
}

interface KeysView {
  keys: GatewayKeyView[]
  servers: McpServerOption[]
}

const KEYS_KEY = ['admin', 'relay', 'magpie-gateway-keys'] as const

function parseMcpText(text: string): string[] {
  return text
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function MagpieMcpWhitelistPanel() {
  const qc = useQueryClient()
  const [drafts, setDrafts] = React.useState<Record<string, string>>({})
  const q = useQuery({
    queryKey: KEYS_KEY,
    queryFn: async () => {
      const r = await fetchApi<KeysView>('/api/admin/relay/magpie-gateway-keys')
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  const save = useMutation({
    mutationFn: async (input: { id: string; mcp: string[] | null }) => {
      const r = await fetchApi<{ key: GatewayKeyView; servers: McpServerOption[] }>(
        `/api/admin/relay/magpie-gateway-keys/${encodeURIComponent(input.id)}/mcp`,
        { method: 'POST', body: JSON.stringify({ mcp: input.mcp }) },
      )
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
    onSuccess: (data, input) => {
      qc.setQueryData<KeysView>(KEYS_KEY, (prev) =>
        prev
          ? {
              ...prev,
              keys: prev.keys.map((k) => (k.id === input.id ? data.key : k)),
              servers: data.servers,
            }
          : prev,
      )
      setDrafts((prev) => {
        const next = { ...prev }
        delete next[input.id]
        return next
      })
      toast.success(input.mcp === null ? '已允许该 Key 调用全部 MCP' : 'MCP 白名单已保存')
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '保存失败'),
  })

  const keys = q.data?.keys ?? []
  const servers = q.data?.servers ?? []

  return (
    <div className="space-y-3" data-testid="magpie-mcp-whitelist-panel">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-body font-medium">
            <KeyRound className="h-4 w-4" aria-hidden />
            网关 Key MCP 白名单
          </h2>
          <p className="text-label text-muted-foreground">
            每个网关 Key 可单独限制可调用的 MCP 服务器/工具；留空表示允许全部。支持
            <code className="mx-1">服务器名</code>或<code className="mx-1">服务器名/工具名</code>。
          </p>
        </div>
        <span className="rounded bg-muted px-2 py-0.5 text-label text-muted-foreground">
          平台独占：Web 管理端
        </span>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          {q.isLoading ? (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              加载网关 Key 中…
            </div>
          ) : q.error ? (
            <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
          ) : keys.length === 0 ? (
            <p className="text-label text-muted-foreground">
              当前管理员还没有网关 Key，请先在 API Key 管理中创建。
            </p>
          ) : (
            keys.map((k) => {
              const draft = drafts[k.id] ?? k.mcp.join(', ')
              const parsedDraft = parseMcpText(draft)
              const dirty = draft !== k.mcp.join(', ')
              return (
                <div key={k.id} className="space-y-2 rounded-md bg-muted/40 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-body font-medium">
                        <span>{k.name}</span>
                        <code className="text-label font-normal text-muted-foreground">
                          {k.keyMasked}
                        </code>
                        {!k.enabled && (
                          <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-label font-normal text-amber-600">
                            已停用
                          </span>
                        )}
                      </div>
                      <p className="text-label text-muted-foreground">
                        模型：{k.modelsUnrestricted ? '全部' : `${k.modelCount} 个`} · MCP：
                        {k.mcpAll ? '全部（未限制）' : `${k.mcp.length} 项白名单`}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-56 flex-1 space-y-1">
                      <Label htmlFor={`mcp-${k.id}`}>MCP 白名单（逗号或空格分隔，留空=全部）</Label>
                      <Input
                        id={`mcp-${k.id}`}
                        value={draft}
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [k.id]: e.target.value }))}
                        placeholder="例如 ihui-magpie-search, ihui-magpie-artifacts/publish_artifact"
                      />
                    </div>
                    <Button
                      size="sm"
                      disabled={save.isPending || !dirty}
                      onClick={() =>
                        save.mutate({
                          id: k.id,
                          mcp: parsedDraft.length > 0 ? parsedDraft : null,
                        })
                      }
                    >
                      {save.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      ) : (
                        <Save className="h-4 w-4" aria-hidden />
                      )}
                      保存
                    </Button>
                  </div>
                  {servers.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-label">
                      <span className="text-muted-foreground">已配置 MCP：</span>
                      {servers.map((s) => (
                        <button
                          key={s.name}
                          type="button"
                          className="rounded bg-background px-2 py-0.5 text-label text-muted-foreground hover:text-foreground"
                          onClick={() =>
                            setDrafts((prev) => ({
                              ...prev,
                              [k.id]: Array.from(new Set([...parsedDraft, s.name])).join(', '),
                            }))
                          }
                        >
                          + {s.title || s.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </CardContent>
      </Card>
    </div>
  )
}
