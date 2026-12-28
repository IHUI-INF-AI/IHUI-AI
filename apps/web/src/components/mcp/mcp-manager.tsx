// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Plug, PlugZap, Plus, Server } from 'lucide-react'
import { toast } from '@/components/common'

import {
  Loading,
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { fetchApi } from '@/lib/api'
import { useConfirm } from '@/hooks/use-confirm'
import { McpViewFailure } from './mcp-view-failure'
import { RowDeleteButton } from '@/components/common/row-delete-button'

export interface McpServer {
  id: string
  name: string
  url: string
  transport: 'stdio' | 'sse' | 'http'
  status: 'connected' | 'disconnected'
}

interface CreateServerInput {
  name: string
  url: string
  transport: 'stdio' | 'sse' | 'http'
}

interface AddServerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (input: CreateServerInput) => void
  submitting: boolean
}

function AddServerDialog({ open, onOpenChange, onSubmit, submitting }: AddServerDialogProps) {
  const t = useTranslations('mcp')
  const [name, setName] = React.useState('')
  const [url, setUrl] = React.useState('')
  const [transport, setTransport] = React.useState<'stdio' | 'sse' | 'http'>('sse')

  React.useEffect(() => {
    if (!open) {
      setName('')
      setUrl('')
      setTransport('sse')
    }
  }, [open])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({ name, url, transport })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('addServer')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="mcp-server-name">{t('serverName')}</Label>
            <Input
              id="mcp-server-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('namePlaceholder')}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mcp-server-url">{t('serverUrl')}</Label>
            <Input
              id="mcp-server-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={t('urlPlaceholder')}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mcp-server-transport">{t('transport')}</Label>
            <Select
              value={transport}
              onValueChange={(v) => setTransport(v as 'stdio' | 'sse' | 'http')}
            >
              <SelectTrigger id="mcp-server-transport">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="stdio">{t('transportLocal')}</SelectItem>
                <SelectItem value="sse">{t('transportSse')}</SelectItem>
                <SelectItem value="http">{t('transportHttp')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              className="bg-muted"
              onClick={() => onOpenChange(false)}
            >
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loading iconOnly size="md" className="h-4 w-4" />}
              {t('create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function McpManager() {
  const t = useTranslations('mcp')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = React.useState(false)

  const {
    data: servers,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['mcp', 'servers'],
    queryFn: async () => {
      const res = await fetchApi<McpServer[]>('/api/ai/mcp/servers')
      return unwrapApiResult(res)
    },
  })

  const createMutation = useMutation({
    mutationFn: async (input: CreateServerInput) => {
      const res = await fetchApi<McpServer>('/api/ai/mcp/servers', {
        method: 'POST',
        body: JSON.stringify(input),
      })
      return unwrapApiResult(res)
    },
    onSuccess: () => {
      toast.success(t('createSuccess'))
      queryClient.invalidateQueries({ queryKey: ['mcp', 'servers'] })
      setDialogOpen(false)
    },
    onError: (err: Error) => toast.error(toUserFriendlyMessage(err)),
  })

  const toggleMutation = useMutation({
    mutationFn: async (server: McpServer) => {
      const action = server.status === 'connected' ? 'disconnect' : 'connect'
      const res = await fetchApi<McpServer>(`/api/ai/mcp/servers/${server.id}/${action}`, {
        method: 'POST',
      })
      return unwrapApiResult(res)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['mcp', 'servers'] }),
    onError: (err: Error) => toast.error(toUserFriendlyMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetchApi<void>(`/api/ai/mcp/servers/${id}`, {
        method: 'DELETE',
      })
      if (!res.success) throw new Error(res.error)
    },
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      queryClient.invalidateQueries({ queryKey: ['mcp', 'servers'] })
    },
    onError: (err: Error) => toast.error(toUserFriendlyMessage(err)),
  })

  const handleDelete = async (server: McpServer) => {
    if (await confirm({ title: t('deleteConfirm'), variant: 'destructive' })) {
      deleteMutation.mutate(server.id)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="section-title">{t('managerTitle')}</h2>
        <Button size="sm" onClick={() => setDialogOpen(true)}>
          <Plus className="h-4 w-4" />
          {t('addServer')}
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loading iconOnly size="md" className="h-6 w-6 text-muted-foreground" />
        </div>
      ) : isError ? (
        // D92:加载失败必须走分类学面板。此前无 isError 分支,查询失败时 servers 为
        // undefined,直接落进下面的 empty 态 —— 把故障误报成"暂无 MCP 服务器"。
        <McpViewFailure error={error} onReload={() => void refetch()} reloading={isFetching} />
      ) : !servers || servers.length === 0 ? (
        <div className="rounded-lg p-12 text-center text-body text-muted-foreground">
          <Server className="mx-auto mb-2 h-8 w-8 opacity-50" />
          {t('empty')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 tablet-lg:grid-cols-3">
          {servers.map((server) => {
            const connected = server.status === 'connected'
            const toggling = toggleMutation.isPending && toggleMutation.variables?.id === server.id
            return (
              <Card key={server.id} className="transition-colors hover:bg-accent">
                <CardContent className="min-[640px]:p-3 p-3">
                  <div className="mb-2 flex items-start justify-between">
                    <div className="min-w-0">
                      <div className="break-words font-medium">{server.name}</div>
                      <div className="break-words text-label text-muted-foreground">
                        {server.url}
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        'h-auto border-transparent hover:bg-transparent',
                        cn(
                          'shrink-0 rounded-md px-2 py-0.5 text-label font-medium',
                          connected
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-muted text-muted-foreground',
                        ),
                      )}
                    >
                      {connected ? t('connected') : t('disconnected')}
                    </Badge>
                  </div>
                  <div className="mb-3 text-label text-muted-foreground">
                    {t('transport')}:{' '}
                    {server.transport === 'stdio'
                      ? t('transportLocal')
                      : server.transport === 'sse'
                        ? t('transportSse')
                        : t('transportHttp')}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant={connected ? 'outline' : 'default'}
                      className="flex-1"
                      disabled={toggleMutation.isPending}
                      onClick={() => toggleMutation.mutate(server)}
                    >
                      {toggling ? (
                        <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                      ) : connected ? (
                        <PlugZap className="h-3.5 w-3.5" />
                      ) : (
                        <Plug className="h-3.5 w-3.5" />
                      )}
                      {connected ? t('disconnect') : t('connect')}
                    </Button>
                    <RowDeleteButton
                      aria-label={t('delete')}
                      size="icon-sm"
                      disabled={deleteMutation.isPending}
                      onClick={() => handleDelete(server)}
                      iconClassName="h-3.5 w-3.5"
                    />
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <AddServerDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={(v) => createMutation.mutate(v)}
        submitting={createMutation.isPending}
      />
      <ConfirmDialogRenderer />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
