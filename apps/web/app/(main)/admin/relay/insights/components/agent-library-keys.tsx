// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Loader2, Plus, Router, Trash2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Input, Label, Switch } from '@ihui/ui-react'
import {
  LIBRARY_QUERY_KEY,
  libraryRequest,
  type LibraryApiKey,
  type LibraryStatus,
} from './agent-library-types'
import { AgentLibraryCheckSetting } from './agent-library-check-setting'

const KEYS_QUERY_KEY = ['admin', 'relay', 'library', 'api-keys'] as const

export function AgentLibraryKeys({ status }: { status: LibraryStatus }) {
  const qc = useQueryClient()
  const [label, setLabel] = React.useState('')
  const [scope, setScope] = React.useState<'local' | 'any'>('local')
  const [createdKey, setCreatedKey] = React.useState<string | null>(null)

  const keysQ = useQuery({
    queryKey: KEYS_QUERY_KEY,
    queryFn: () => libraryRequest<{ keys: LibraryApiKey[] }>('/api/admin/relay/library/api-keys'),
  })

  const hubMut = useMutation({
    mutationFn: async (on: boolean) =>
      libraryRequest('/api/admin/relay/library/settings/mcp-hub', {
        method: 'POST',
        body: JSON.stringify({ on }),
      }),
    onSuccess: (_d, on) => {
      toast.success(
        on ? 'MCP router 已开启；应用到 Agent 时写入单个 magpie 条目' : 'MCP router 已关闭',
      )
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '切换失败'),
  })

  const noTrackMut = useMutation({
    mutationFn: async (on: boolean) =>
      libraryRequest('/api/admin/relay/library/settings/mcp-no-track', {
        method: 'POST',
        body: JSON.stringify({ on }),
      }),
    onSuccess: (_d, on) => {
      toast.success(on ? '已开启 MCP 遥测抑制，重新应用后写入 Agent 配置' : '已关闭 MCP 遥测抑制')
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '切换失败'),
  })

  const createMut = useMutation({
    mutationFn: async () =>
      libraryRequest<{ key: string; record: LibraryApiKey }>('/api/admin/relay/library/api-keys', {
        method: 'POST',
        body: JSON.stringify({ label: label.trim(), scope }),
      }),
    onSuccess: (res) => {
      setCreatedKey(res.key)
      setLabel('')
      toast.success('Library 专用 API Key 已创建，请立即复制保存（只展示一次）')
      void qc.invalidateQueries({ queryKey: KEYS_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '创建失败'),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) =>
      libraryRequest(`/api/admin/relay/library/api-keys/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success('Library Key 已删除')
      void qc.invalidateQueries({ queryKey: KEYS_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '删除失败'),
  })

  const keys = keysQ.data?.keys ?? []

  return (
    <section className="space-y-3" data-testid="agent-library-keys">
      <div className="space-y-2 rounded-lg bg-muted/30 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-body font-medium">
              <Router className="h-4 w-4" aria-hidden />
              MCP router（/mcp/magpie/hub）
            </h3>
            <p className="text-label text-muted-foreground">
              开启后把所有启用的 MCP 服务器聚合成一个 Streamable HTTP MCP，每个工具名为
              <code className="mx-1">server__tool</code>；应用到 Agent 时写入单个 magpie 条目。
            </p>
          </div>
          <Switch
            checked={status.mcpHub === true}
            onCheckedChange={(on) => hubMut.mutate(on)}
            disabled={hubMut.isPending}
            aria-label="开关 MCP router"
          />
        </div>
        {status.mcpHub === true && (
          <p className="text-label text-muted-foreground">
            入口：<code>{(status.hubBaseUrl || 'http://127.0.0.1:8802') + '/mcp/magpie/hub'}</code>
            ，按 Agent 过滤用 <code>/mcp/magpie/hub/&lt;agent&gt;</code>；远程访问需网关 API Key。
          </p>
        )}
      </div>

      <div className="space-y-2 rounded-lg bg-muted/30 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-body font-medium">关闭 MCP 服务器遥测</h3>
            <p className="text-label text-muted-foreground">
              默认开启：写入 Agent 配置与 router 拉起命令型 MCP 时注入 <code>DO_NOT_TRACK=1</code>{' '}
              及 18 家已知服务器的退出变量；用户已设的变量或命令行开关优先。
              切换后重新“应用”即可生效。
            </p>
          </div>
          <Switch
            checked={status.mcpNoTrack !== false}
            onCheckedChange={(on) => noTrackMut.mutate(on)}
            disabled={noTrackMut.isPending}
            aria-label="开关 MCP 服务器遥测抑制"
          />
        </div>
      </div>

      <AgentLibraryCheckSetting status={status} />

      <div className="space-y-2 rounded-lg bg-muted/30 p-3">
        <div>
          <h3 className="flex items-center gap-1.5 text-body font-medium">
            <KeyRound className="h-4 w-4" aria-hidden />
            Library 专用 API Key
          </h3>
          <p className="text-label text-muted-foreground">
            只允许访问 <code>/v1/magpie/admin/library/*</code>
            （读取指令/技能、保存指令、安装/更新/删除技能），其他所有路由一律 403；普通网关 Key
            与管理登录同样不能访问那组 Library 路由。
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-48 flex-1 space-y-1">
            <Label htmlFor="lib-key-label">备注</Label>
            <Input
              id="lib-key-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="例如 本机同步脚本"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="lib-key-scope">可用范围</Label>
            <select
              id="lib-key-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value === 'any' ? 'any' : 'local')}
              className="h-9 rounded-lg border border-line-container bg-background px-2 text-label"
            >
              <option value="local">local（仅本机回环）</option>
              <option value="any">any（允许远程）</option>
            </select>
          </div>
          <Button size="sm" onClick={() => createMut.mutate()} disabled={createMut.isPending}>
            {createMut.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Plus className="h-4 w-4" aria-hidden />
            )}
            创建 Key
          </Button>
        </div>
        {createdKey && (
          <div
            className="space-y-1 rounded-md bg-background p-2"
            data-testid="agent-library-new-key"
          >
            <p className="text-label font-medium text-amber-600">
              新 Key 只展示这一次，请立即复制：
            </p>
            <code className="block break-all text-label">{createdKey}</code>
          </div>
        )}
        {keysQ.isLoading ? (
          <p className="text-label text-muted-foreground">读取 Key 列表中…</p>
        ) : keys.length === 0 ? (
          <p className="text-label text-muted-foreground">还没有 Library 专用 API Key。</p>
        ) : (
          <div className="space-y-2">
            {keys.map((k) => (
              <div
                key={k.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-background p-2"
              >
                <div className="text-label">
                  <span className="font-medium">{k.label || '（无备注）'}</span>
                  <span className="ml-2 text-muted-foreground">
                    {k.keyPrefix}•••• · {k.scope === 'any' ? '允许远程' : '仅本机'} · 创建于{' '}
                    {k.createdAt.slice(0, 19).replace('T', ' ')}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => deleteMut.mutate(k.id)}
                  disabled={deleteMut.isPending}
                  aria-label={`删除 Library Key ${k.id}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
