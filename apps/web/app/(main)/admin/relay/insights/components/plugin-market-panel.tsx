// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Store } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import { PluginInstalledRow, type InstalledPluginItem } from './plugin-installed-row'

interface MarketItem {
  id: string
  name: string
  description: string
  url: string
  source: 'github' | 'npm'
  installSpec: string
  stars?: number
  version?: string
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
  'rounded-md border border-line-container bg-surface-inputBg px-2 py-1 text-label text-foreground outline-none focus:outline-none focus:ring-2 focus:ring-line-focus'

export function PluginMarketPanel() {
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
      setErr(errorMessageOr(e, String(e)))
      return false
    } finally {
      setBusy('')
    }
  }

  const install = async (target: string) => {
    const ok = await post(`install:${target}`, 'install', { spec: target })
    if (ok) {
      setNotice(`已安装 ${target}`)
      setSpec('')
      await installed.refetch()
    }
  }

  const uninstall = async (name: string) => {
    const ok = await post(`uninstall:${name}`, 'uninstall', { name })
    if (ok) {
      setNotice(`已卸载 ${name}`)
      await installed.refetch()
    }
  }

  const toggle = async (name: string, enabled: boolean) => {
    if (!(await post(`toggle:${name}`, 'toggle', { name, enabled }))) return
    setNotice(`${enabled ? '已启用' : '已停用'} ${name}`)
    await installed.refetch()
  }

  const saveOptions = async (name: string, options: Record<string, unknown>): Promise<boolean> => {
    const ok = await post(`options:${name}`, 'options', { name, options })
    if (!ok) return false
    setNotice(`已保存 ${name} 配置`)
    await installed.refetch()
    return true
  }

  const refresh = async () => {
    setErr('')
    setNotice('')
    setBusy('refresh')
    try {
      const r = await fetchApi<MarketSearchData>(`${BASE}/refresh`, { method: 'POST', body: '{}' })
      if (!r.success) throw apiFailureToError(r)
      setNotice(`已刷新社区插件列表（${r.data.items.length} 个）`)
      await market.refetch()
    } catch (e) {
      setErr(errorMessageOr(e, String(e)))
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
            插件市场
            <span className="rounded bg-muted px-2 py-0.5 text-label text-muted-foreground">
              {market.isLoading ? '加载中' : `${items.length} 个社区插件`}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void refresh()}
            disabled={busy === 'refresh'}
          >
            刷新社区列表
          </Button>
        </div>
        {err ? <p className="text-label text-destructive">{err}</p> : null}
        {notice ? <p className="text-label text-muted-foreground">{notice}</p> : null}
        {market.error ? (
          <p className="text-label text-destructive">{toUserFriendlyMessage(market.error)}</p>
        ) : null}
        {sources && (!sources.github.ok || !sources.npm.ok) ? (
          <p className="text-label text-muted-foreground">
            部分来源暂不可用：GitHub {sources.github.ok ? '正常' : (sources.github.error ?? '失败')}
            ，npm {sources.npm.ok ? '正常' : (sources.npm.error ?? '失败')}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            placeholder="按名称、描述或关键词筛选社区插件"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setSubmitted(query.trim())
            }}
            className={`min-w-[220px] flex-1 ${FIELD_CLASS}`}
          />
          <Button size="sm" variant="outline" onClick={() => setSubmitted(query.trim())}>
            搜索
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            placeholder="github:owner/repo 或 npm:包名"
            value={spec}
            onChange={(e) => setSpec(e.target.value)}
            className={`min-w-[220px] flex-1 ${FIELD_CLASS}`}
          />
          <Button
            size="sm"
            onClick={() => void install(spec.trim())}
            disabled={!spec.trim() || busy.startsWith('install:')}
          >
            {busy.startsWith('install:') ? '安装中…' : '从地址安装'}
          </Button>
        </div>
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-surface-muted p-2"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-label font-medium">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline-offset-2 hover:underline"
                  >
                    {item.name}
                  </a>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">
                    {item.source === 'github' ? 'GitHub' : 'npm'}
                  </span>
                  {item.stars !== undefined ? (
                    <span className="text-muted-foreground">★ {item.stars}</span>
                  ) : null}
                  {item.version ? (
                    <span className="text-muted-foreground">v{item.version}</span>
                  ) : null}
                </div>
                {item.description ? (
                  <p className="text-label text-muted-foreground">{item.description}</p>
                ) : null}
                <code className="text-caption text-muted-foreground">{item.installSpec}</code>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void install(item.installSpec)}
                disabled={busy.startsWith('install:')}
              >
                {busy === `install:${item.installSpec}` ? '安装中…' : '安装'}
              </Button>
            </div>
          ))}
          {!market.isLoading && items.length === 0 ? (
            <p className="text-label text-muted-foreground">
              {submitted
                ? '没有匹配的社区插件。'
                : '社区目前还没有主题标注为 magpie-plugin 的插件。'}
            </p>
          ) : null}
        </div>

        <div className="space-y-2 border-t border-line-divider pt-3">
          <div className="text-label font-medium text-muted-foreground">
            已安装插件（{installed.isLoading ? '加载中' : installedList.length}）
          </div>
          {installed.error ? (
            <p className="text-label text-destructive">{toUserFriendlyMessage(installed.error)}</p>
          ) : null}
          {installedList.map((item) => (
            <PluginInstalledRow
              key={item.path}
              item={item}
              busy={busy}
              onToggle={toggle}
              onSaveOptions={saveOptions}
              onUpdate={async (name) => {
                if (!(await post(`update:${name}`, 'update', { name }))) return
                setNotice(`已更新 ${name}`)
                await installed.refetch()
              }}
              onUninstall={uninstall}
            />
          ))}
          {!installed.isLoading && installedList.length === 0 ? (
            <p className="text-label text-muted-foreground">插件目录里还没有已安装的插件。</p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
