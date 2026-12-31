// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Save } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Loading, Button, Input, Label, NativeSelect, Textarea } from '@ihui/ui-react'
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

type TFn = (key: string, values?: Record<string, string | number>) => string

export function AgentLibraryMcp({
  status,
  onSaved,
}: {
  status: LibraryStatus
  onSaved: () => void
}) {
  const t = useTranslations('admin.agentLibraryMcp') as unknown as TFn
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
      if (!name.trim()) throw new Error(t('nameRequired'))
      const payload: LibraryMcpServer = {
        name: name.trim(),
        transport,
        enabled: editing?.enabled ?? true,
        agents: editing?.agents ?? [],
        ...(transport === 'http'
          ? { url: url.trim(), headers: parseKeyValueLines(headersText, t) }
          : {
              command: command.trim(),
              args: parseArgsLines(argsText, t),
              env: parseKeyValueLines(envText, t),
            }),
      }
      return libraryRequest('/api/admin/relay/library/mcp', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
    },
    onSuccess: () => {
      toast.success(editing ? t('updated') : t('added'))
      resetForm()
      onSaved()
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('saveFailed')),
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
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('toggleFailed')),
  })
  const removeMut = useMutation({
    mutationFn: async (serverName: string) =>
      libraryRequest(`/api/admin/relay/library/mcp/${encodeURIComponent(serverName)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success(t('deleted'))
      if (editing) resetForm()
      onSaved()
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('deleteFailed')),
  })
  return (
    <section className="space-y-3" data-testid="agent-library-mcp">
      <div>
        <h3 className="text-body font-medium">{t('title')}</h3>
        <p className="text-label text-muted-foreground">{t('desc')}</p>
      </div>
      {status.mcpServers.length === 0 ? (
        <p className="text-label text-muted-foreground">{t('empty')}</p>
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
      <div className="space-y-2 rounded-lg bg-muted-soft p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-body font-medium">
            {editing ? t('editTitle', { name: editing.name }) : t('addTitle')}
          </p>
          {editing && (
            <Button size="sm" variant="ghost" onClick={resetForm}>
              {t('cancelEdit')}
            </Button>
          )}
        </div>
        <div className="grid gap-2 min-[640px]:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="lib-mcp-name">{t('nameLabel')}</Label>
            <Input
              id="lib-mcp-name"
              value={name}
              readOnly={Boolean(editing)}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('namePlaceholder')}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="lib-mcp-transport">{t('transportLabel')}</Label>
            <NativeSelect
              id="lib-mcp-transport"
              value={transport}
              onChange={(e) => setTransport(e.target.value as Transport)}
              className="h-9 w-full rounded-md border border-line-container bg-background px-3 text-label"
            >
              <option value="stdio">{t('stdioOption')}</option>
              <option value="http">{t('httpOption')}</option>
            </NativeSelect>
          </div>
        </div>
        {transport === 'stdio' ? (
          <>
            <div className="space-y-1">
              <Label htmlFor="lib-mcp-command">{t('commandLabel')}</Label>
              <Input
                id="lib-mcp-command"
                value={command}
                onChange={(e) => setCommand(e.target.value)}
                placeholder="npx"
              />
            </div>
            <div className="grid gap-2 min-[640px]:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="lib-mcp-args">{t('argsLabel')}</Label>
                <Textarea
                  id="lib-mcp-args"
                  value={argsText}
                  onChange={(e) => setArgsText(e.target.value)}
                  className="min-h-20 w-full rounded-md border border-line-container bg-background px-3 py-2 text-label focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  placeholder={'-y\n@modelcontextprotocol/server-github'}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="lib-mcp-env">{t('envLabel')}</Label>
                <Textarea
                  id="lib-mcp-env"
                  value={envText}
                  onChange={(e) => setEnvText(e.target.value)}
                  className="min-h-20 w-full rounded-md border border-line-container bg-background px-3 py-2 text-label focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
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
              <Label htmlFor="lib-mcp-headers">{t('headersLabel')}</Label>
              <Textarea
                id="lib-mcp-headers"
                value={headersText}
                onChange={(e) => setHeadersText(e.target.value)}
                className="min-h-16 w-full rounded-md border border-line-container bg-background px-3 py-2 text-label focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                placeholder="Authorization=Bearer ••••••"
              />
            </div>
          </>
        )}
        <Button size="sm" onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
          {saveMut.isPending ? (
            <Loading iconOnly size="md" className="h-4 w-4" />
          ) : editing ? (
            <Save className="h-4 w-4" aria-hidden />
          ) : (
            <Plus className="h-4 w-4" aria-hidden />
          )}
          {editing ? t('saveChanges') : t('addMcp')}
        </Button>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
