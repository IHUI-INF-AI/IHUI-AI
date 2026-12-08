// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 2026-11-28 恢复:复盘改回 overview.topContent 直取,避免 monitor 逐篇超时

/**
 * 数据分析页 — period 切换 + 组合 AnalyticsDashboard 组件。
 * 调用 /api/publish/analytics/* 端点获取聚合数据。
 *
 * AGENTS.md §4:< 200 行 / rounded-md / 无分割线
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { BackButton } from '@/components/common'
import {
  AnalyticsDashboard,
  type AnalyticsPeriod,
  type AnalyticsOverview,
  type AnalyticsMetricsSummary,
  type AccountHealth,
} from '@/components/publish/AnalyticsDashboard'
import { DouyinOfficialCard, type DouyinAnalytics } from '@/components/publish/DouyinOfficialCard'
import { dedupeContent, rankTopContent, type ContentPerformance } from '@/lib/publish/top-content'

interface OverviewResponse {
  totalPublished: number
  successRate: number
  avgDurationMs: number
  activeAccounts: number
  trend: ReadonlyArray<{ date: string; count: number }>
  platformDistribution: ReadonlyArray<{ platform: string; count: number; color: string }>
  failureReasons: ReadonlyArray<{ reason: string; count: number }>
  metrics?: AnalyticsMetricsSummary | null
  topContent?: ReadonlyArray<ContentPerformance>
}

export default function AnalyticsPage() {
  const t = useTranslations('publish')
  const toast = useToast()
  const [period, setPeriod] = React.useState<AnalyticsPeriod>('30d')
  const [overview, setOverview] = React.useState<AnalyticsOverview | null>(null)
  const [accounts, setAccounts] = React.useState<AccountHealth[]>([])
  const [topContent, setTopContent] = React.useState<ContentPerformance[]>([])
  const [douyin, setDouyin] = React.useState<DouyinAnalytics | null>(null)
  const [douyinLoading, setDouyinLoading] = React.useState(true)
  const [douyinRefreshing, setDouyinRefreshing] = React.useState(false)
  const lastDouyinRefreshRef = React.useRef(0)
  const [loading, setLoading] = React.useState(true)

  const load = React.useCallback(
    async (p: AnalyticsPeriod) => {
      setLoading(true)
      setDouyinLoading(true)
      const days = p === '7d' ? 7 : p === '30d' ? 30 : 90
      try {
        const [ovRes, acRes, dyRes] = await Promise.all([
          apiOrThrow<OverviewResponse>(`/api/publish/analytics/overview?period=${p}`).catch(
            () => null,
          ),
          apiOrThrow<AccountHealth[]>(`/api/publish/analytics/accounts?period=${p}`).catch(
            () => [],
          ),
          apiOrThrow<DouyinAnalytics>(`/api/douyin-workspace/analytics?days=${days}`).catch(
            () => null,
          ),
        ])
        if (ovRes) {
          setOverview({
            totalPublished: ovRes.totalPublished,
            successRate: ovRes.successRate,
            avgDurationMs: ovRes.avgDurationMs,
            activeAccounts: ovRes.activeAccounts,
            trend: ovRes.trend,
            platformDistribution: ovRes.platformDistribution,
            failureReasons: ovRes.failureReasons,
            metrics: ovRes.metrics ?? null,
          })
          setTopContent(rankTopContent(dedupeContent(ovRes.topContent ?? []), 5))
        } else {
          setOverview(null)
          setTopContent([])
        }
        setAccounts(acRes)
        setDouyin(dyRes)
      } catch (e) {
        toast.error((e as Error).message)
      } finally {
        setLoading(false)
        setDouyinLoading(false)
      }
    },
    [toast],
  )

  React.useEffect(() => {
    void load(period)
  }, [load, period])

  const refreshDouyin = React.useCallback(async (): Promise<void> => {
    if (Date.now() - lastDouyinRefreshRef.current < 60_000) {
      toast.error(t('analytics.douyin.refreshTooSoon'))
      return
    }
    setDouyinRefreshing(true)
    try {
      const days = period === '7d' ? 7 : period === '30d' ? 30 : 90
      await apiOrThrow<unknown>('/api/douyin-workspace/snapshot', { method: 'POST' })
      lastDouyinRefreshRef.current = Date.now()
      const next = await apiOrThrow<DouyinAnalytics>(`/api/douyin-workspace/analytics?days=${days}`)
      setDouyin(next)
      toast.success(t('analytics.douyin.refreshed'))
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setDouyinRefreshing(false)
    }
  }, [period, t, toast])

  return (
    <div className="px-4 space-y-3">
      <BackButton />
      <div>
        <h2 className="text-base font-semibold">{t('analytics.title')}</h2>
        <p className="text-label text-muted-foreground">{t('analytics.subtitle')}</p>
      </div>
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-3">
          <DouyinOfficialCard
            data={douyin}
            loading={douyinLoading}
            refreshing={douyinRefreshing}
            onRefresh={() => void refreshDouyin()}
          />
          <AnalyticsDashboard
            period={period}
            onPeriodChange={setPeriod}
            overview={overview}
            accounts={accounts}
            topContent={topContent}
          />
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
