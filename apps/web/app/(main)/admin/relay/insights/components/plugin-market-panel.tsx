// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Star, Store } from 'lucide-react'
import { Input, Button, Card, CardContent } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { SearchInput } from '@ihui/ui-react/search-input'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import { PluginInstalledRow, type InstalledPluginItem } from './plugin-installed-row'
import { PluginAvatar, pluginAvatarUrlFromSource } from './plugin-avatar'

interface MarketItem {
  id: string
  name: string
  description: string
  url: string
  source: 'github' | 'npm'
  installSpec: string
  stars?: number
  version?: string
  owner?: string
  avatarUrl?: string
  keywords: string[]
}

interface MarketSearchData {
  items: MarketItem[]
  sources: {
    github: { ok: boolean; count: number; error?: string }
    npm: { ok: boolean; count: number; error?: string }
  }
  cached: boolean
  fetchedAt: string
}

const BASE = '/api/admin/relay/plugin-market'
const FIELD_CLASS =
  'rounded-md border border-line-container bg-surface-inputBg px-2 py-1 text-label text-foreground shadow-none outline-none focus:outline-none focus:ring-2 focus:ring-line-focus'

export function PluginMarketPanel() {
  const t = useTranslations('admin.relayPluginMarket')
  const queryClient = useQueryClient()
  const [query, setQuery] = React.useState('')
  const [submitted, setSubmitted] = React.useState('')
  const [spec, setSpec] = React.useState('')
  const [busy, setBusy] = React.useState('')
  const [err, setErr] = React.useState('')
  const [notice, setNotice] = React.useState('')

  const installed = useQuery({
    queryKey: ['admin', 'relay', 'plugin-market-installed'],
    queryFn: async () => {
      const r = await fetchApi<{ items: InstalledPluginItem[] }>(`${BASE}/installed`)
      if (!r.success) throw apiFailureToError(r)
      return r.data.items
    },
  })

  const market = useQuery({
    queryKey: ['admin', 'relay', 'plugin-market-search', submitted],
    queryFn: async () => {
      const qs = submitted ? `?q=${encodeURIComponent(submitted)}` : ''
      const r = await fetchApi<MarketSearchData>(`${BASE}/search${qs}`)
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  const post = async (
    action: string,
    path: string,
    body: Record<string, unknown>,
  ): Promise<boolean> => {
    setBusy(action)
    setErr('')
    setNotice('')
    try {
      const r = await fetchApi<unknown>(`${BASE}/${path}`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
      if (!r.success) throw apiFailureToError(r)
      return true
    } catch (e) {
      setErr(toFriendlyOr(e, t('actionFailed')))
      return false
    } finally {
      setBusy('')
    }
  }

  const install = async (target: string) => {
    const ok = await post(`install:${target}`, 'install', { spec: target })
    if (ok) {
      setNotice(t('installedNotice', { target }))
      setSpec('')
      await installed.refetch()
    }
  }

  const uninstall = async (name: string) => {
    const ok = await post(`uninstall:${name}`, 'uninstall', { name })
    if (ok) {
      setNotice(t('uninstalledNotice', { name }))
      await installed.refetch()
    }
  }

  const toggle = async (name: string, enabled: boolean) => {
    if (!(await post(`toggle:${name}`, 'toggle', { name, enabled }))) return
    setNotice(t(enabled ? 'toggleOn' : 'toggleOff', { name }))
    await installed.refetch()
  }

  const saveOptions = async (name: string, options: Record<string, unknown>): Promise<boolean> => {
    const ok = await post(`options:${name}`, 'options?light=1', { name, options })
    if (!ok) return false
    queryClient.setQueryData<InstalledPluginItem[]>(
      ['admin', 'relay', 'plugin-market-installed'],
      (prev) => prev?.map((it) => (it.name === name ? { ...it, options } : it)),
    )
    setNotice(t('optionsSaved', { name }))
    void installed.refetch()
    return true
  }

  const refresh = async () => {
    setErr('')
    setNotice('')
    setBusy('refresh')
    try {
      const r = await fetchApi<MarketSearchData>(`${BASE}/refresh`, { method: 'POST', body: '{}' })
      if (!r.success) throw apiFailureToError(r)
      setNotice(t('refreshNotice', { count: r.data.items.length }))
      await market.refetch()
    } catch (e) {
      setErr(toFriendlyOr(e, t('actionFailed')))
    } finally {
      setBusy('')
    }
  }

  const items = market.data?.items ?? []
  const sources = market.data?.sources
  const installedList = installed.data ?? []
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-body font-medium">
            <Store className="h-4 w-4 text-muted-foreground" aria-hidden />
            {t('title')}
            <span className="rounded bg-muted px-2 py-0.5 text-label text-muted-foreground">
              {market.isLoading ? t('loading') : t('communityCount', { count: items.length })}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void refresh()}
            disabled={busy === 'refresh'}
          >
            {t('refresh')}
          </Button>
        </div>
        {err ? <p className="text-label text-destructive">{err}</p> : null}
        {notice ? <p className="text-label text-muted-foreground">{notice}</p> : null}
        {market.error ? (
          <p className="text-label text-destructive">{toUserFriendlyMessage(market.error)}</p>
        ) : null}
        {sources && (!sources.github.ok || !sources.npm.ok) ? (
          <p className="text-label text-muted-foreground">
            {t('sourceUnavailable', {
              github: sources.github.ok ? t('ok') : (sources.github.error ?? t('failed')),
              npm: sources.npm.ok ? t('ok') : (sources.npm.error ?? t('failed')),
            })}
          </p>
        ) : null}

        <div className="space-y-2">
          <div className="text-label font-medium text-muted-foreground">
            {t('installedTitle', {
              count: installed.isLoading ? t('loading') : installedList.length,
            })}
          </div>
          {installed.error ? (
            <p className="text-label text-destructive">{toUserFriendlyMessage(installed.error)}</p>
          ) : null}
          {installedList.map((item) => (
            <PluginInstalledRow
              key={item.path}
              item={item}
              busy={busy}
              actionError={err}
              onToggle={toggle}
              onSaveOptions={saveOptions}
              onUpdate={async (name) => {
                if (!(await post(`update:${name}`, 'update', { name }))) return
                setNotice(t('updatedNotice', { name }))
                await installed.refetch()
              }}
              onUninstall={uninstall}
            />
          ))}
          {!installed.isLoading && installedList.length === 0 ? (
            <p className="text-label text-muted-foreground">{t('emptyInstalled')}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-line-container pt-3">
          <SearchInput
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setSubmitted(query.trim())
            }}
            wrapperClassName="min-w-[220px] flex-1"
          />
          <Button size="sm" variant="outline" onClick={() => setSubmitted(query.trim())}>
            {t('search')}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="text"
            placeholder={t('specPlaceholder')}
            value={spec}
            onChange={(e) => setSpec(e.target.value)}
            className={`min-w-[220px] flex-1 ${FIELD_CLASS}`}
          />
          <Button
            size="sm"
            onClick={() => void install(spec.trim())}
            disabled={!spec.trim() || busy.startsWith('install:')}
          >
            {busy.startsWith('install:') ? t('installing') : t('installFromUrl')}
          </Button>
        </div>
        <div className="grid gap-2 md:grid-cols-2">
          {items.map((item) => {
            const avatarUrl = item.avatarUrl ?? pluginAvatarUrlFromSource(item.installSpec)
            return (
              <div
                key={item.id}
                className="group flex min-w-0 flex-col gap-2.5 rounded-lg border border-line-container bg-surface-muted p-3 transition-colors hover:bg-accent/30"
              >
                <div className="flex items-start gap-2.5">
                  <PluginAvatar name={item.name} avatarUrl={avatarUrl} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Tooltip content={item.name}>
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="block truncate text-label font-medium underline-offset-2 hover:underline"
                          >
                            {item.name}
                          </a>
                        </Tooltip>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption text-muted-foreground">
                          <span className="rounded bg-muted px-1.5 py-0.5">
                            {item.source === 'github' ? 'GitHub' : 'npm'}
                          </span>
                          {item.stars !== undefined ? (
                            <span className="inline-flex items-center gap-0.5">
                              <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                              {item.stars}
                            </span>
                          ) : null}
                          {item.version ? <span>v{item.version}</span> : null}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void install(item.installSpec)}
                        disabled={busy.startsWith('install:')}
                      >
                        {busy === `install:${item.installSpec}` ? t('installing') : t('install')}
                      </Button>
                    </div>
                  </div>
                </div>
                {item.description ? (
                  <p className="line-clamp-2 min-h-9 text-label text-muted-foreground">
                    {item.description}
                  </p>
                ) : (
                  <div className="min-h-9" />
                )}
                <Tooltip content={item.installSpec}>
                  <code className="block truncate rounded bg-muted-soft px-1.5 py-0.5 text-caption text-muted-foreground">
                    {item.installSpec}
                  </code>
                </Tooltip>
              </div>
            )
          })}
          {!market.isLoading && items.length === 0 ? (
            <p className="text-label text-muted-foreground md:col-span-2">
              {submitted ? t('noMatch') : t('noPlugins')}
            </p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
