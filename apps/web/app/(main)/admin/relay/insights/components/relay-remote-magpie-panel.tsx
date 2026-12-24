// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌​​‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍‌​‌‌​‌‌‌‍‍‌​‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​​‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌‌​‌‌‌‌​‍‍​‌​​‌‌‌​‍‍​‌​​‌‌‌​‍‍‌​‌‌​​‌‍‍​‌​​‌‌‌​‍‍​​‌‌‌​​‌​‍‍‌​​‌​‌​‍‌‍​‌‌​‌‌​‍‌⁠
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Loader2, PlugZap, RefreshCw } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Input, Label } from '@ihui/ui-react'
import { libraryRequest } from './agent-library-types'
import { RelayRemoteMagpieCard, type RemoteMagpieView } from './relay-remote-magpie-card'

/** Remote magpie：把另一台 Magpie 网关接成本机 Provider（2026-12-21，第 170 批）。 */
export function RelayRemoteMagpiePanel() {
  const t = useTranslations('admin.relayRemoteMagpiePanel')
  const [url, setUrl] = React.useState('')
  const [key, setKey] = React.useState('')
  const [id, setId] = React.useState('')
  const [name, setName] = React.useState('')
  const [connecting, setConnecting] = React.useState(false)
  const q = useQuery({
    queryKey: ['admin', 'relay', 'magpie-remote'],
    queryFn: () =>
      libraryRequest<{ providers: RemoteMagpieView[] }>('/api/admin/relay/magpie-remote'),
    staleTime: 30000,
  })
  const items = q.data?.providers ?? []

  const connect = async () => {
    if (!url.trim()) {
      toast.error(t('urlRequired'))
      return
    }
    if (!key.trim()) {
      toast.error(t('keyRequired'))
      return
    }
    setConnecting(true)
    try {
      const result = await libraryRequest<{ provider: RemoteMagpieView; discovered: number }>(
        '/api/admin/relay/magpie-remote/connect',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            url: url.trim(),
            key: key.trim(),
            ...(id.trim() ? { id: id.trim() } : {}),
            ...(name.trim() ? { name: name.trim() } : {}),
          }),
        },
      )
      toast.success(t('connected', { name: result.provider.name, discovered: result.discovered }))
      setKey('')
      await q.refetch()
    } catch (e) {
      toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('connectFailed'))
    } finally {
      setConnecting(false)
    }
  }

  return (
    <section
      className="space-y-2 border-t border-line-divider pt-3"
      data-testid="relay-remote-magpie-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-body font-medium">
            {t('title')}
            <span className="ml-2 text-label font-normal text-muted-foreground">
              {t('platformOnly')}
            </span>
          </h3>
          <p className="text-label text-muted-foreground">
            {t('desc')}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => q.refetch()} disabled={q.isFetching}>
          <RefreshCw className={q.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
          {t('refresh')}
        </Button>
      </div>

      <div className="grid gap-2 min-[640px]:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="remote-magpie-url">{t('urlLabel')}</Label>
          <Input
            id="remote-magpie-url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="http://192.168.1.20:3425"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="remote-magpie-key">{t('keyLabel')}</Label>
          <Input
            id="remote-magpie-key"
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="sk-magpie-…"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="remote-magpie-id">{t('idLabel')}</Label>
          <Input
            id="remote-magpie-id"
            value={id}
            onChange={(e) => setId(e.target.value)}
            placeholder="office"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="remote-magpie-name">{t('nameLabel')}</Label>
          <Input
            id="remote-magpie-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('namePlaceholder')}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => void connect()} disabled={connecting}>
          {connecting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <PlugZap className="h-4 w-4" aria-hidden />
          )}
          {t('connect')}
        </Button>
        <span className="text-label text-muted-foreground">
          {t('keyHint')}
        </span>
      </div>

      {q.isLoading ? (
        <p className="flex items-center gap-1.5 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t('loading')}
        </p>
      ) : q.error ? (
        <p className="rounded-md bg-destructive/5 p-3 text-body text-destructive">
          {q.error instanceof Error ? toUserFriendlyMessage(q.error) : t('loadFailed')}
        </p>
      ) : items.length === 0 ? (
        <p className="text-label text-muted-foreground">{t('empty')}</p>
      ) : (
        <div className="grid gap-2 min-[640px]:grid-cols-2">
          {items.map((p) => (
            <RelayRemoteMagpieCard key={p.id} p={p} />
          ))}
        </div>
      )}
    </section>
  )
}