// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Search, Share2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Input } from '@ihui/ui-react'
import { LIBRARY_QUERY_KEY, libraryRequest, type LibraryMarketItem } from './agent-library-types'
import type { LibraryScanList, LibraryScanReport } from './agent-library-scan-types'
import { AgentLibraryMarketCard } from './agent-library-market-card'
import { AgentLibraryScanSheet } from './agent-library-scan-sheet'
import { ScanLegend } from './agent-library-scan-ui'

const KINDS: Array<{ value: string; label: string }> = [
  { value: '', label: '全部类型' },
  { value: 'instructions', label: '指令' },
  { value: 'mcp', label: 'MCP' },
  { value: 'skills', label: '技能' },
  { value: 'subagents', label: '子代理' },
]

const SORTS: Array<{ value: string; label: string }> = [
  { value: 'popular', label: '最热（综合）' },
  { value: 'most-used', label: '使用最多' },
  { value: 'liked', label: '点赞最多' },
  { value: 'newest', label: '最新' },
]

export function AgentLibraryMarket() {
  const qc = useQueryClient()
  const [tab, setTab] = React.useState<'market' | 'shared'>('market')
  const [kind, setKind] = React.useState('')
  const [sort, setSort] = React.useState('popular')
  const [q, setQ] = React.useState('')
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
    queryKey: ['admin', 'relay', 'library', 'market', tab, kind, sort, q],
    queryFn: () => {
      const params = new URLSearchParams()
      if (kind) params.set('kind', kind)
      if (sort) params.set('sort', sort)
      if (q.trim()) params.set('q', q.trim())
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
      toast.success(`已安装到 Library：${item.name}（${item.kind}）`)
      refresh()
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '安装失败'),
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
      toast.success('已登记到本地分享')
      refresh()
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '分享失败'),
  })

  const likeMut = useMutation({
    mutationFn: async (id: string) =>
      libraryRequest(`/api/admin/relay/library/shares/${encodeURIComponent(id)}/like`, {
        method: 'POST',
      }),
    onSuccess: refresh,
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '点赞失败'),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) =>
      libraryRequest(`/api/admin/relay/library/shares/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success('已删除本地分享')
      refresh()
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '删除失败'),
  })

  const items = listQ.data?.items ?? []

  return (
    <section className="space-y-3" data-testid="agent-library-market">
      <div>
        <h3 className="flex items-center gap-1.5 text-body font-medium">
          <Share2 className="h-4 w-4" aria-hidden />
          Library 市场与分享
        </h3>
        <p className="text-label text-muted-foreground">
          内置零付费目录（指令 / MCP / 技能 / 子代理）可一键安装；也可把条目登记到本地分享，再导入到
          Library。MCP 分享不会写入密钥或认证头。
        </p>
        <ScanLegend off={scanQ.data?.off} hasWarnings={hasWarnings} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg bg-muted p-0.5">
          {(['market', 'shared'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setTab(v)}
              className={`rounded-md px-3 py-1 text-label ${tab === v ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground'}`}
            >
              {v === 'market' ? '内置市场' : '本地分享'}
            </button>
          ))}
        </div>
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          className="h-8 rounded-lg border border-line-container bg-background px-2 text-label"
          aria-label="筛选类型"
        >
          {KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="h-8 rounded-lg border border-line-container bg-background px-2 text-label"
          aria-label="排序方式"
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <div className="relative min-w-40 flex-1">
          <Search
            className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="搜索市场或分享"
            className="h-8 pl-7 text-label"
          />
        </div>
      </div>

      {listQ.isLoading ? (
        <p className="flex items-center gap-2 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          读取中…
        </p>
      ) : items.length === 0 ? (
        <p className="text-label text-muted-foreground">
          {tab === 'shared' ? '暂无本地分享，可从内置市场条目点“分享到本地”。' : '没有匹配的条目。'}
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
        title={pendingInstall ? `${pendingInstall.item.name}（确认安装前先看安全提醒）` : undefined}
        onClose={() => setPendingInstall(null)}
        actionLabel="仍然安装"
        actionPending={installMut.isPending}
        onAction={() => pendingInstall && installMut.mutate(pendingInstall.item)}
      />
    </section>
  )
}
