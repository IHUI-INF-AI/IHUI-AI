// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用量账本 › 请求明细面板（2026-12-22 第 242 批，对标 Magpie Requests）。
 * 直接消费管理端 `/api/admin/relay/magpie/usage*`（与远端 `/v1/magpie/usage*` 同一账本实现），
 * 展示汇总、筛选、分页加载与每行逐次候选尝试。
 */
import * as React from 'react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { ListChecks, Loader2, RefreshCw, Search } from 'lucide-react'
import { Button, Card, CardContent, Input, Label } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError } from '@ihui/shared/utils'
import type { UsageRequestsPage, UsageSummary } from './magpie-usage-types'
import { MagpieUsageRequestRow } from './magpie-usage-request-row'

const PERIODS = [
  { value: 'today', label: '今天' },
  { value: '7d', label: '近 7 天' },
  { value: '30d', label: '近 30 天' },
  { value: 'all', label: '全部' },
] as const

const PAGE_SIZE = 50

function fmtTokens(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n)
}

export function MagpieUsagePanel() {
  const [period, setPeriod] = React.useState<string>('7d')
  const [qInput, setQInput] = React.useState('')
  const [q, setQ] = React.useState('')
  const [failedOnly, setFailedOnly] = React.useState(false)
  const [retriedOnly, setRetriedOnly] = React.useState(false)

  const summaryQuery = useQuery({
    queryKey: ['admin', 'relay', 'magpie-usage', 'summary', period],
    queryFn: async () => {
      const r = await fetchApi<UsageSummary>(
        `/api/admin/relay/magpie/usage?period=${encodeURIComponent(period)}`,
      )
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  const requestsQuery = useInfiniteQuery({
    queryKey: ['admin', 'relay', 'magpie-usage', 'requests', period, q, failedOnly, retriedOnly],
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams({
        period,
        limit: String(PAGE_SIZE),
        offset: String(pageParam),
      })
      if (q) params.set('q', q)
      if (failedOnly) params.set('failed', '1')
      if (retriedOnly) params.set('retried', '1')
      const r = await fetchApi<UsageRequestsPage>(
        `/api/admin/relay/magpie/usage/requests?${params.toString()}`,
      )
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
    initialPageParam: 0,
    getNextPageParam: (last) => (last.has_more ? last.offset + last.rows.length : undefined),
  })

  const summary = summaryQuery.data
  const pages = requestsQuery.data?.pages ?? []
  const rows = pages.flatMap((p) => p.rows)
  const total = pages[0]?.total ?? rows.length
  const refreshing = summaryQuery.isFetching || requestsQuery.isFetching
  const refresh = () => {
    void summaryQuery.refetch()
    void requestsQuery.refetch()
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-body font-medium">
            <ListChecks className="h-4 w-4" aria-hidden />
            用量账本 › 请求明细
          </h2>
          <p className="text-label text-muted-foreground">
            网关调用与上报/会话直读账本（只读脱敏，不含对话原文）：按时间展示每次请求，并列出重试时的逐次候选尝试（来源、匿名账号、模型、状态、耗时、错误摘要）。
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={refresh} disabled={refreshing}>
          <RefreshCw className={refreshing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
          刷新账本
        </Button>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          {summaryQuery.error ? (
            <p className="text-label text-destructive">
              读取用量汇总失败：{(summaryQuery.error as Error).message}
            </p>
          ) : summary ? (
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <div className="rounded-md bg-muted/40 p-2">
                <div className="text-label text-muted-foreground">请求数</div>
                <div className="text-body font-medium tabular-nums">{summary.total.requests}</div>
                <div className="text-label text-muted-foreground">
                  失败 {summary.total.failed} · 会话 {summary.sessionCount}
                </div>
              </div>
              <div className="rounded-md bg-muted/40 p-2">
                <div className="text-label text-muted-foreground">Token 总量</div>
                <div className="text-body font-medium tabular-nums">
                  {fmtTokens(summary.total.tokens)}
                </div>
                <div className="text-label text-muted-foreground tabular-nums">
                  入 {fmtTokens(summary.total.in)} / 出 {fmtTokens(summary.total.out)}
                </div>
              </div>
              <div className="rounded-md bg-muted/40 p-2">
                <div className="text-label text-muted-foreground">网关经过</div>
                <div className="text-body font-medium tabular-nums">{summary.through.requests}</div>
                <div className="text-label text-muted-foreground tabular-nums">
                  {fmtTokens(summary.through.tokens)} token
                </div>
              </div>
              <div className="rounded-md bg-muted/40 p-2">
                <div className="text-label text-muted-foreground">直读 + 上报</div>
                <div className="text-body font-medium tabular-nums">{summary.direct.requests}</div>
                <div className="text-label text-muted-foreground tabular-nums">
                  {fmtTokens(summary.direct.tokens)} token
                </div>
              </div>
            </div>
          ) : summaryQuery.isLoading ? (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              加载用量汇总...
            </div>
          ) : null}

          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label htmlFor="magpie-usage-period" className="text-label text-muted-foreground">
                统计周期
              </Label>
              <select
                id="magpie-usage-period"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="h-9 rounded-md bg-background px-2 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus"
              >
                {PERIODS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <form
              className="flex min-w-[220px] flex-1 flex-wrap items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                setQ(qInput.trim())
              }}
            >
              <div className="min-w-[180px] flex-1 space-y-1">
                <Label htmlFor="magpie-usage-q" className="text-label text-muted-foreground">
                  关键词（模型 / 来源 / Agent / 账号 / 用途）
                </Label>
                <Input
                  id="magpie-usage-q"
                  value={qInput}
                  onChange={(e) => setQInput(e.target.value)}
                  placeholder="例如 claude / codex / pool"
                  aria-label="搜索用量请求"
                />
              </div>
              <Button size="sm" variant="outline" type="submit">
                <Search className="h-4 w-4" aria-hidden />
                搜索
              </Button>
            </form>
            <label className="flex h-9 items-center gap-1.5 text-label">
              <input
                type="checkbox"
                checked={failedOnly}
                onChange={(e) => setFailedOnly(e.target.checked)}
              />
              仅失败
            </label>
            <label className="flex h-9 items-center gap-1.5 text-label">
              <input
                type="checkbox"
                checked={retriedOnly}
                onChange={(e) => setRetriedOnly(e.target.checked)}
              />
              仅重试
            </label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-2 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-label">
            <span className="text-body font-medium">请求列表</span>
            <span className="text-muted-foreground">
              已加载 {rows.length} / 共 {total} 条
            </span>
          </div>

          {requestsQuery.isLoading ? (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              加载请求账本...
            </div>
          ) : requestsQuery.error ? (
            <p className="text-label text-destructive">
              读取请求账本失败：{(requestsQuery.error as Error).message}
            </p>
          ) : rows.length === 0 ? (
            <p className="text-label text-muted-foreground">
              当前筛选条件下没有请求记录，换个周期或清空关键词再试。
            </p>
          ) : (
            <div className="space-y-2">
              {rows.map((row) => (
                <MagpieUsageRequestRow key={row.id} row={row} />
              ))}
            </div>
          )}

          {requestsQuery.hasNextPage ? (
            <div className="flex justify-center pt-1">
              <Button
                size="sm"
                variant="outline"
                disabled={requestsQuery.isFetchingNextPage}
                onClick={() => void requestsQuery.fetchNextPage()}
              >
                {requestsQuery.isFetchingNextPage ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : null}
                加载更多
              </Button>
            </div>
          ) : null}
          {requestsQuery.isFetchNextPageError ? (
            <p className="text-label text-destructive">加载下一页失败，请重试。</p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
