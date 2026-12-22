// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Globe2, Loader2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Input } from '@ihui/ui-react'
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

const KIND_LABEL: Record<string, string> = {
  instructions: '指令',
  mcp: 'MCP',
  skills: '技能',
  subagents: '子代理',
}

/** 远程市场：HTTPS 目录下载、逐条安全预检、确认后安装（2026-12-21 第 173 批）。 */
export function AgentLibraryRemoteMarket() {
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
      toast.success(`已从远程市场下载并安装：${item.name}（${item.kind}）`)
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '远程安装失败'),
  })

  const submitUrl = (e: React.FormEvent) => {
    e.preventDefault()
    const target = urlInput.trim()
    if (!target) {
      toast.error('请填写远程市场目录地址')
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
          远程市场（下载安装）
          <span className="rounded-md bg-muted px-1.5 py-0.5 text-label font-normal text-muted-foreground">
            平台独占：Web 管理端
          </span>
        </h3>
        <p className="text-label text-muted-foreground">
          填写远程市场目录 JSON 的 HTTPS 地址，下载条目并先做本地安全预检，确认后才写入 Library；MCP
          凭据字段一律剥离，重定向逐跳校验。
        </p>
        <ScanLegend off={listQ.data?.off} hasWarnings={hasWarnings} />
      </div>
      <form className="flex flex-wrap items-center gap-2" onSubmit={submitUrl}>
        <Input
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="https://example.com/library-market.json"
          aria-label="远程市场目录地址"
          className="h-8 min-w-60 flex-1 text-label"
        />
        <Button type="submit" size="sm" disabled={listQ.isFetching}>
          {listQ.isFetching ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
          加载远程市场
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
            清空
          </Button>
        ) : null}
      </form>

      {activeUrl ? (
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className="h-8 rounded-lg border border-line-container bg-background px-2 text-label"
            aria-label="筛选远程条目类型"
          >
            <option value="">全部类型</option>
            {Object.entries(KIND_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="在远程条目中搜索"
            aria-label="搜索远程条目"
            className="h-8 w-48 text-label"
          />
          <span className="text-label text-muted-foreground">
            {listQ.data ? `共 ${items.length} / ${listQ.data.items.length} 条` : ''}
          </span>
        </div>
      ) : null}

      {listQ.isError ? (
        <p className="rounded-md bg-muted/40 p-2 text-label text-destructive">
          加载失败：{listQ.error instanceof Error ? toUserFriendlyMessage(listQ.error) : '未知错误'}
        </p>
      ) : listQ.isLoading ? (
        <p className="flex items-center gap-2 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          正在下载远程市场目录并做安全预检…
        </p>
      ) : activeUrl && items.length === 0 ? (
        <p className="text-label text-muted-foreground">远程市场没有匹配的条目。</p>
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
          目录来源：{listQ.data.url} · 获取于 {new Date(listQ.data.fetchedAt).toLocaleString()}
        </p>
      ) : null}
      <AgentLibraryScanSheet report={viewReport} onClose={() => setViewReport(null)} />
      <AgentLibraryScanSheet
        report={pendingInstall?.report ?? null}
        title={pendingInstall ? `${pendingInstall.item.name}（确认安装前先看安全提醒）` : undefined}
        onClose={() => setPendingInstall(null)}
        actionLabel="仍然安装"
        actionPending={installMut.isPending}
        onAction={() =>
          pendingInstall && installMut.mutate({ item: pendingInstall.item, force: true })
        }
      />
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
