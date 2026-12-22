// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus, Save } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Input, Label } from '@ihui/ui-react'
import { AgentLibraryMcpRow } from './agent-library-mcp-row'
import {
  LIBRARY_QUERY_KEY,
  formatKeyValueLines,
  libraryRequest,
  parseArgsLines,
  parseKeyValueLines,
  type LibraryMcpServer,
  type LibraryStatus,
} from './agent-library-types'

type Transport = 'stdio' | 'http'

export function AgentLibraryMcp({
  status,
  onSaved,
}: {
  status: LibraryStatus
  onSaved: () => void
}) {
  const qc = useQueryClient()
  const [editing, setEditing] = React.useState<LibraryMcpServer | null>(null)
  const [name, setName] = React.useState('')
  const [transport, setTransport] = React.useState<Transport>('stdio')
  const [command, setCommand] = React.useState('')
  const [argsText, setArgsText] = React.useState('')
  const [envText, setEnvText] = React.useState('')
  const [url, setUrl] = React.useState('')
  const [headersText, setHeadersText] = React.useState('')

  const resetForm = () => {
    setEditing(null)
    setName('')
    setTransport('stdio')
    setCommand('')
    setArgsText('')
    setEnvText('')
    setUrl('')
    setHeadersText('')
  }

  const startEdit = (s: LibraryMcpServer) => {
    setEditing(s)
    setName(s.name)
    setTransport(s.transport === 'http' || s.url ? 'http' : 'stdio')
    setCommand(s.command ?? '')
    setArgsText(s.args?.join('\n') ?? '')
    setEnvText(formatKeyValueLines(s.env))
    setUrl(s.url ?? '')
    setHeadersText(formatKeyValueLines(s.headers))
  }

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error('请填写 MCP 名称')
      const payload: LibraryMcpServer = {
        name: name.trim(),
        transport,
        enabled: editing?.enabled ?? true,
        agents: editing?.agents ?? [],
        ...(transport === 'http'
          ? { url: url.trim(), headers: parseKeyValueLines(headersText) }
          : {
              command: command.trim(),
              args: parseArgsLines(argsText),
              env: parseKeyValueLines(envText),
            }),
      }
      return libraryRequest('/api/admin/relay/library/mcp', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
    },
    onSuccess: () => {
      toast.success(editing ? 'MCP 服务器已更新' : 'MCP 服务器已添加')
      resetForm()
      onSaved()
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '保存失败'),
  })

  const toggleMut = useMutation({
    mutationFn: async (server: LibraryMcpServer) =>
      libraryRequest('/api/admin/relay/library/mcp', {
        method: 'POST',
        body: JSON.stringify({ ...server, enabled: server.enabled === false }),
      }),
    onSuccess: () => {
      onSaved()
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '切换失败'),
  })
  const removeMut = useMutation({
    mutationFn: async (serverName: string) =>
      libraryRequest(`/api/admin/relay/library/mcp/${encodeURIComponent(serverName)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success('MCP 服务器已删除')
      if (editing) resetForm()
      onSaved()
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '删除失败'),
  })
  return (
    <section className="space-y-3" data-testid="agent-library-mcp">
      <div>
        <h3 className="text-body font-medium">MCP 服务器</h3>
        <p className="text-label text-muted-foreground">
          统一维护 stdio 与 HTTP MCP，应用时自动写入 Claude Code / Codex / Gemini CLI / OpenCode /
          Qwen Code 的原生配置。
        </p>
      </div>
      {status.mcpServers.length === 0 ? (
        <p className="text-label text-muted-foreground">还没有 MCP 服务器。</p>
      ) : (
        <div className="space-y-2">
          {status.mcpServers.map((s) => (
            <AgentLibraryMcpRow
              key={s.name}
              server={s}
              onToggle={(server) => toggleMut.mutate(server)}
              onEdit={startEdit}
              onRemove={(serverName) => removeMut.mutate(serverName)}
            />
          ))}
        </div>
      )}
      <div className="space-y-2 rounded-lg bg-muted/30 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-body font-medium">
            {editing ? `编辑 ${editing.name}` : '添加 MCP 服务器'}
          </p>
          {editing && (
            <Button size="sm" variant="ghost" onClick={resetForm}>
              取消编辑
            </Button>
          )}
        </div>
        <div className="grid gap-2 min-[640px]:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="lib-mcp-name">名称</Label>
            <Input
              id="lib-mcp-name"
              value={name}
              readOnly={Boolean(editing)}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如 github"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="lib-mcp-transport">传输方式</Label>
            <select
              id="lib-mcp-transport"
              value={transport}
              onChange={(e) => setTransport(e.target.value as Transport)}
              className="h-9 w-full rounded-lg border border-line-container bg-background px-3 text-label"
            >
              <option value="stdio">stdio（本地命令）</option>
              <option value="http">HTTP（远程地址）</option>
            </select>
          </div>
        </div>
        {transport === 'stdio' ? (
          <>
            <div className="space-y-1">
              <Label htmlFor="lib-mcp-command">命令</Label>
              <Input
                id="lib-mcp-command"
                value={command}
                onChange={(e) => setCommand(e.target.value)}
                placeholder="npx"
              />
            </div>
            <div className="grid gap-2 min-[640px]:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="lib-mcp-args">参数（每行一个，或 JSON 数组）</Label>
                <textarea
                  id="lib-mcp-args"
                  value={argsText}
                  onChange={(e) => setArgsText(e.target.value)}
                  className="min-h-20 w-full rounded-lg border border-line-container bg-background px-3 py-2 text-label"
                  placeholder={'-y\n@modelcontextprotocol/server-github'}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="lib-mcp-env">环境变量（每行 KEY=VALUE）</Label>
                <textarea
                  id="lib-mcp-env"
                  value={envText}
                  onChange={(e) => setEnvText(e.target.value)}
                  className="min-h-20 w-full rounded-lg border border-line-container bg-background px-3 py-2 text-label"
                  placeholder="GITHUB_TOKEN=••••••"
                />
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-1">
              <Label htmlFor="lib-mcp-url">URL</Label>
              <Input
                id="lib-mcp-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/mcp"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="lib-mcp-headers">请求头（每行 KEY=VALUE）</Label>
              <textarea
                id="lib-mcp-headers"
                value={headersText}
                onChange={(e) => setHeadersText(e.target.value)}
                className="min-h-16 w-full rounded-lg border border-line-container bg-background px-3 py-2 text-label"
                placeholder="Authorization=Bearer ••••••"
              />
            </div>
          </>
        )}
        <Button size="sm" onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
          {saveMut.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : editing ? (
            <Save className="h-4 w-4" aria-hidden />
          ) : (
            <Plus className="h-4 w-4" aria-hidden />
          )}
          {editing ? '保存修改' : '添加 MCP'}
        </Button>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
