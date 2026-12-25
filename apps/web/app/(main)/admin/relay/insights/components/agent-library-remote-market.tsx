// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Globe2, Loader2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Input, NativeSelect } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { LIBRARY_QUERY_KEY, libraryRequest, type LibraryMarketItem } from './agent-library-types'
import type { LibraryScanReport } from './agent-library-scan-types'
import { AgentLibraryScanSheet } from './agent-library-scan-sheet'
import { AgentLibraryRemoteItem } from './agent-library-remote-item'
import { ScanLegend } from './agent-library-scan-ui'

interface RemoteMarketResponse {
  url: string
  fetchedAt: string
  items: LibraryMarketItem[]
  scans: LibraryScanReport[]
  off?: boolean
  scanErrors?: Record<string, string>
}

const KIND_KEYS: Record<string, 'kindInstructions' | 'kindMcp' | 'kindSkills' | 'kindSubagents'> = {
  instructions: 'kindInstructions',
  mcp: 'kindMcp',
  skills: 'kindSkills',
  subagents: 'kindSubagents',
}

/** 远程市场：HTTPS 目录下载、逐条安全预检、确认后安装（2026-12-21 第 173 批）。 */
export function AgentLibraryRemoteMarket() {
  const t = useTranslations('admin.agentLibraryRemoteMarket')
  const qc = useQueryClient()
  const [urlInput, setUrlInput] = React.useState('')
  const [activeUrl, setActiveUrl] = React.useState('')
  const [q, setQ] = React.useState('')
  const [kind, setKind] = React.useState('')
  const [viewReport, setViewReport] = React.useState<LibraryScanReport | null>(null)
  const [pendingInstall, setPendingInstall] = React.useState<{
    item: LibraryMarketItem
    report: LibraryScanReport
  } | null>(null)

  const listQ = useQuery({
    queryKey: ['admin', 'relay', 'library', 'market', 'remote', activeUrl],
    enabled: Boolean(activeUrl),
    retry: false,
    queryFn: () =>
      libraryRequest<RemoteMarketResponse>(
        `/api/admin/relay/library/market/remote?url=${encodeURIComponent(activeUrl)}`,
      ),
  })

  const reportById = new Map((listQ.data?.scans ?? []).map((r) => [r.id ?? r.name, r]))
  const hasWarnings = (listQ.data?.scans ?? []).some((r) => r.summary.warnings > 0)

  const installMut = useMutation({
    mutationFn: async ({ item, force }: { item: LibraryMarketItem; force: boolean }) => {
      await libraryRequest('/api/admin/relay/library/market/remote/install', {
        method: 'POST',
        body: JSON.stringify({ url: activeUrl, id: item.id, force }),
      })
      return item
    },
    onSuccess: (item) => {
      setPendingInstall(null)
      toast.success(t('installed', { name: item.name, kind: item.kind }))
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('installFailed')),
  })

  const submitUrl = (e: React.FormEvent) => {
    e.preventDefault()
    const target = urlInput.trim()
    if (!target) {
      toast.error(t('urlRequired'))
      return
    }
    setActiveUrl(target)
  }

  const handleInstall = (item: LibraryMarketItem) => {
    const report = reportById.get(item.id)
    if (report && !report.off && report.summary.warnings > 0) {
      setPendingInstall({ item, report })
      return
    }
    installMut.mutate({ item, force: false })
  }

  const keyword = q.trim().toLowerCase()
  const items = (listQ.data?.items ?? []).filter((item) => {
    if (kind && item.kind !== kind) return false
    if (!keyword) return true
    return [item.name, item.description, item.id, item.author ?? '', ...(item.tags ?? [])]
      .join(' ')
      .toLowerCase()
      .includes(keyword)
  })

  return (
    <section className="space-y-3" data-testid="agent-library-remote-market">
      <div>
        <h3 className="flex items-center gap-1.5 text-body font-medium">
          <Globe2 className="h-4 w-4" aria-hidden />
          {t('title')}
          <span className="rounded-md bg-muted px-1.5 py-0.5 text-label font-normal text-muted-foreground">
            {t('exclusive')}
          </span>
        </h3>
        <p className="text-label text-muted-foreground">{t('desc')}</p>
        <ScanLegend off={listQ.data?.off} hasWarnings={hasWarnings} />
      </div>
      <form className="flex flex-wrap items-center gap-2" onSubmit={submitUrl}>
        <Input
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="https://example.com/library-market.json"
          aria-label={t('urlAria')}
          className="h-8 min-w-60 flex-1 text-label"
        />
        <Button type="submit" size="sm" disabled={listQ.isFetching}>
          {listQ.isFetching ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
          {t('loadButton')}
        </Button>
        {activeUrl ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setActiveUrl('')
              setViewReport(null)
              setPendingInstall(null)
            }}
          >
            {t('clear')}
          </Button>
        ) : null}
      </form>

      {activeUrl ? (
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className="h-8 rounded-lg border border-line-container bg-background px-2 text-label"
            aria-label={t('filterAria')}
          >
            <option value="">{t('allTypes')}</option>
            {Object.entries(KIND_KEYS).map(([value, labelKey]) => (
              <option key={value} value={value}>
                {t(labelKey)}
              </option>
            ))}
          </NativeSelect>
          <SearchInput
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchAria')}
            wrapperClassName="w-48 shrink-0"
          />
          <span className="text-label text-muted-foreground">
            {listQ.data ? t('count', { shown: items.length, total: listQ.data.items.length }) : ''}
          </span>
        </div>
      ) : null}

      {listQ.isError ? (
        <p className="rounded-md bg-muted/40 p-2 text-label text-destructive">
          {t('loadFailed', {
            error:
              listQ.error instanceof Error ? toUserFriendlyMessage(listQ.error) : t('unknownError'),
          })}
        </p>
      ) : listQ.isLoading ? (
        <p className="flex items-center gap-2 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t('loading')}
        </p>
      ) : activeUrl && items.length === 0 ? (
        <p className="text-label text-muted-foreground">{t('empty')}</p>
      ) : items.length > 0 ? (
        <div className="grid gap-2 min-[900px]:grid-cols-2">
          {items.map((item) => {
            const report = reportById.get(item.id)
            return (
              <AgentLibraryRemoteItem
                key={item.id}
                item={item}
                report={report}
                scanError={listQ.data?.scanErrors?.[item.id]}
                busy={installMut.isPending}
                onInstall={() => handleInstall(item)}
                onViewScan={() => report && setViewReport(report)}
              />
            )
          })}
        </div>
      ) : null}

      {listQ.data?.url ? (
        <p className="text-label text-muted-foreground">
          {t('sourceLine', {
            url: listQ.data.url,
            time: new Date(listQ.data.fetchedAt).toLocaleString(),
          })}
        </p>
      ) : null}
      <AgentLibraryScanSheet report={viewReport} onClose={() => setViewReport(null)} />
      <AgentLibraryScanSheet
        report={pendingInstall?.report ?? null}
        title={pendingInstall ? t('confirmTitle', { name: pendingInstall.item.name }) : undefined}
        onClose={() => setPendingInstall(null)}
        actionLabel={t('installAnyway')}
        actionPending={installMut.isPending}
        onAction={() =>
          pendingInstall && installMut.mutate({ item: pendingInstall.item, force: true })
        }
      />
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
