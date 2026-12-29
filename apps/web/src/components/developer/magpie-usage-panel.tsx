// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用量账本 › 请求明细面板（2026-12-22 第 242 批，对标 Magpie Requests）。
 * 2026-12-27 P14：改为开发者自助面板，直接消费当前登录用户自己的
 * `/api/developer/relay/magpie/usage*`（同一账本实现，后端严格按用户归属过滤），
 * 展示汇总、筛选、分页加载与每行逐次候选尝试。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { ListChecks, RefreshCw } from 'lucide-react'
import { Loading, Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import type { UsageRequestsPage, UsageSummary } from './magpie-usage-types'
import { MagpieUsageRequestRow } from './magpie-usage-request-row'
import { MagpieUsageSummaryCards } from './magpie-usage-summary'
import { MagpieUsageFilters } from './magpie-usage-filters'

type TFn = (key: string, values?: Record<string, string | number>) => string
const PAGE_SIZE = 50

export function MagpieUsagePanel() {
  const t = useTranslations('admin.magpieUsagePanel') as unknown as TFn
  const [period, setPeriod] = React.useState('7d')
  const [qInput, setQInput] = React.useState('')
  const [q, setQ] = React.useState('')
  const [failedOnly, setFailedOnly] = React.useState(false)
  const [retriedOnly, setRetriedOnly] = React.useState(false)

  const summaryQuery = useQuery({
    queryKey: ['developer', 'relay', 'magpie-usage', 'summary', period],
    queryFn: async () => {
      const r = await fetchApi<UsageSummary>(
        `/api/developer/relay/magpie/usage?period=${encodeURIComponent(period)}`,
      )
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  const requestsQuery = useInfiniteQuery({
    queryKey: [
      'developer',
      'relay',
      'magpie-usage',
      'requests',
      period,
      q,
      failedOnly,
      retriedOnly,
    ],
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
        `/api/developer/relay/magpie/usage/requests?${params.toString()}`,
      )
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
    initialPageParam: 0,
    getNextPageParam: (last) => (last.has_more ? last.offset + last.rows.length : undefined),
  })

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
            {t('title')}
          </h2>
          <p className="text-label text-muted-foreground">{t('desc')}</p>
        </div>
        <Button size="sm" variant="outline" onClick={refresh} disabled={refreshing}>
          <RefreshCw className={refreshing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
          {t('refreshLedger')}
        </Button>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          <MagpieUsageSummaryCards
            summary={summaryQuery.data}
            loading={summaryQuery.isLoading}
            error={summaryQuery.error}
          />
          <MagpieUsageFilters
            period={period}
            onPeriodChange={setPeriod}
            qInput={qInput}
            onQInputChange={setQInput}
            onApplyQ={() => setQ(qInput.trim())}
            failedOnly={failedOnly}
            onFailedOnlyChange={setFailedOnly}
            retriedOnly={retriedOnly}
            onRetriedOnlyChange={setRetriedOnly}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-2 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-label">
            <span className="text-body font-medium">{t('requestsTitle')}</span>
            <span className="text-muted-foreground">
              {t('loadedSummary', { loaded: rows.length, total })}
            </span>
          </div>

          {requestsQuery.isLoading ? (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loading iconOnly size="md" className="h-4 w-4" />
              {t('loadingRequests')}
            </div>
          ) : requestsQuery.error ? (
            <p className="text-label text-destructive">
              {t('loadFailed', { reason: toUserFriendlyMessage(requestsQuery.error) })}
            </p>
          ) : rows.length === 0 ? (
            <p className="text-label text-muted-foreground">{t('emptyFiltered')}</p>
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
                  <Loading iconOnly size="md" className="h-4 w-4" />
                ) : null}
                {t('loadMore')}
              </Button>
            </div>
          ) : null}
          {requestsQuery.isFetchNextPageError ? (
            <p className="text-label text-destructive">{t('loadNextFailed')}</p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
