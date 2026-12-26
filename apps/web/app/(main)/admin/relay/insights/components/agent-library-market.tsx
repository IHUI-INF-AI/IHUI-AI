// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { SearchInput } from '@ihui/ui-react/search-input'
import { LIBRARY_QUERY_KEY, libraryRequest, type LibraryMarketItem } from './agent-library-types'
import type { LibraryScanList, LibraryScanReport } from './agent-library-scan-types'
import { AgentLibraryMarketCard } from './agent-library-market-card'
import { AgentLibraryScanSheet } from './agent-library-scan-sheet'
import { ScanLegend } from './agent-library-scan-ui'
import { NativeSelect, ShareGlyph, Button } from '@ihui/ui-react'
import { useDebounce } from '@/hooks/use-debounce'

const KINDS: Array<{
  value: string
  labelKey: 'kindAll' | 'kindInstructions' | 'kindMcp' | 'kindSkills' | 'kindSubagents'
}> = [
  { value: '', labelKey: 'kindAll' },
  { value: 'instructions', labelKey: 'kindInstructions' },
  { value: 'mcp', labelKey: 'kindMcp' },
  { value: 'skills', labelKey: 'kindSkills' },
  { value: 'subagents', labelKey: 'kindSubagents' },
]

const SORTS: Array<{
  value: string
  labelKey: 'sortPopular' | 'sortMostUsed' | 'sortLiked' | 'sortNewest'
}> = [
  { value: 'popular', labelKey: 'sortPopular' },
  { value: 'most-used', labelKey: 'sortMostUsed' },
  { value: 'liked', labelKey: 'sortLiked' },
  { value: 'newest', labelKey: 'sortNewest' },
]

export function AgentLibraryMarket() {
  const t = useTranslations('admin.agentLibraryMarket')
  const qc = useQueryClient()
  const [tab, setTab] = React.useState<'market' | 'shared'>('market')
  const [kind, setKind] = React.useState('')
  const [sort, setSort] = React.useState('popular')
  const [q, setQ] = React.useState('')
  const debouncedQ = useDebounce(q, 300)
  const [viewReport, setViewReport] = React.useState<LibraryScanReport | null>(null)
  const [pendingInstall, setPendingInstall] = React.useState<{
    item: LibraryMarketItem
    report: LibraryScanReport
  } | null>(null)

  const scanQ = useQuery({
    queryKey: ['admin', 'relay', 'library', 'scan', 'market'],
    queryFn: () =>
      libraryRequest<LibraryScanList>('/api/admin/relay/library/check/market', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
    staleTime: 30000,
  })
  const reportById = new Map((scanQ.data?.items ?? []).map((r) => [r.id ?? r.name, r]))
  const hasWarnings = (scanQ.data?.items ?? []).some((r) => r.summary.warnings > 0)

  const listQ = useQuery({
    queryKey: ['admin', 'relay', 'library', 'market', tab, kind, sort, debouncedQ],
    queryFn: () => {
      const params = new URLSearchParams()
      if (kind) params.set('kind', kind)
      if (sort) params.set('sort', sort)
      if (debouncedQ.trim()) params.set('q', debouncedQ.trim())
      const base =
        tab === 'market' ? '/api/admin/relay/library/market' : '/api/admin/relay/library/shares'
      return libraryRequest<{ items: LibraryMarketItem[] }>(`${base}?${params.toString()}`)
    },
  })

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'library', 'market'] })
  }

  const installMut = useMutation({
    mutationFn: async (item: LibraryMarketItem) => {
      const path =
        tab === 'shared'
          ? `/api/admin/relay/library/shares/${encodeURIComponent(item.id)}/import`
          : `/api/admin/relay/library/market/${encodeURIComponent(item.id)}/install`
      await libraryRequest(path, { method: 'POST' })
      return item
    },
    onSuccess: (item) => {
      setPendingInstall(null)
      toast.success(t('installed', { name: item.name, kind: item.kind }))
      refresh()
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('installFailed')),
  })

  const handleInstall = (item: LibraryMarketItem) => {
    const report = reportById.get(item.id)
    if (report && !report.off && report.summary.warnings > 0) {
      setPendingInstall({ item, report })
      return
    }
    installMut.mutate(item)
  }

  const shareMut = useMutation({
    mutationFn: async (item: LibraryMarketItem) =>
      libraryRequest('/api/admin/relay/library/shares', {
        method: 'POST',
        body: JSON.stringify({
          kind: item.kind,
          name: item.name,
          description: item.description,
          payload: item.payload ?? {},
        }),
      }),
    onSuccess: () => {
      toast.success(t('sharedToast'))
      refresh()
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('shareFailed')),
  })

  const likeMut = useMutation({
    mutationFn: async (id: string) =>
      libraryRequest(`/api/admin/relay/library/shares/${encodeURIComponent(id)}/like`, {
        method: 'POST',
      }),
    onSuccess: refresh,
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('likeFailed')),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) =>
      libraryRequest(`/api/admin/relay/library/shares/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success(t('deletedToast'))
      refresh()
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('deleteFailed')),
  })

  const items = listQ.data?.items ?? []

  return (
    <section className="space-y-3" data-testid="agent-library-market">
      <div>
        <h3 className="flex items-center gap-1.5 text-body font-medium">
          <ShareGlyph className="h-4 w-4" />
          {t('title')}
        </h3>
        <p className="text-label text-muted-foreground">{t('desc')}</p>
        <ScanLegend off={scanQ.data?.off} hasWarnings={hasWarnings} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex overflow-hidden rounded-lg bg-muted p-0.5">
          {(['market', 'shared'] as const).map((v) => (
            <Button
              variant="bare"
              key={v}
              type="button"
              onClick={() => setTab(v)}
              className={`rounded-md px-3 py-1 text-label ${tab === v ? 'bg-background font-medium shadow-elevation-sm' : 'text-muted-foreground'}`}
            >
              {v === 'market' ? t('tabMarket') : t('tabShared')}
            </Button>
          ))}
        </div>
        <NativeSelect
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          className="h-8 rounded-md border border-line-container bg-background px-2 text-label"
          aria-label={t('filterAria')}
        >
          {KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {t(k.labelKey)}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="h-8 rounded-md border border-line-container bg-background px-2 text-label"
          aria-label={t('sortAria')}
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {t(s.labelKey)}
            </option>
          ))}
        </NativeSelect>
        <SearchInput
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('searchPlaceholder')}
          aria-label={t('searchPlaceholder')}
          wrapperClassName="min-w-40 flex-1"
        />
      </div>

      {listQ.isLoading ? (
        <p className="flex items-center gap-2 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t('loading')}
        </p>
      ) : items.length === 0 ? (
        <p className="text-label text-muted-foreground">
          {tab === 'shared' ? t('emptyShared') : t('emptyNoMatch')}
        </p>
      ) : (
        <div className="grid gap-2 min-[900px]:grid-cols-2">
          {items.map((item) => (
            <AgentLibraryMarketCard
              key={item.id}
              item={item}
              tab={tab}
              scanReport={reportById.get(item.id)}
              busy={
                installMut.isPending ||
                shareMut.isPending ||
                likeMut.isPending ||
                deleteMut.isPending
              }
              onInstall={handleInstall}
              onShare={(it) => shareMut.mutate(it)}
              onLike={(id) => likeMut.mutate(id)}
              onDelete={(id) => deleteMut.mutate(id)}
              onViewScan={setViewReport}
            />
          ))}
        </div>
      )}
      <AgentLibraryScanSheet report={viewReport} onClose={() => setViewReport(null)} />
      <AgentLibraryScanSheet
        report={pendingInstall?.report ?? null}
        title={
          pendingInstall ? t('confirmInstallTitle', { name: pendingInstall.item.name }) : undefined
        }
        onClose={() => setPendingInstall(null)}
        actionLabel={t('installAnyway')}
        actionPending={installMut.isPending}
        onAction={() => pendingInstall && installMut.mutate(pendingInstall.item)}
      />
    </section>
  )
}
