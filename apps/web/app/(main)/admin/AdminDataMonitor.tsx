// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye, AlertCircle } from '@/components/icons/lucide-safe'
import { bizDaysAgoKey } from '@/lib/biz-day'
import type { ComponentType } from 'react'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { knownPageNameFromPath } from '@ihui/shared/chat/page-names'
import { Users, BarChart3, Activity, MousePointerClick, TrendingUp, ArrowRight, ShoppingBag, KeyRound, Coins, MessageSquare, ShieldCheck } from 'lucide-react'
import { ADMIN_DASHBOARD_MODULE_SHORTCUTS } from '@/components/layout/admin-workspace-tabs-data'
import { eduApi } from '@/lib/edu'
import { StatCard } from '@/components/data'
import { Loading, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { createNumberFormatter } from '@/lib/format'

interface VisitSummary {
  summary?: { totalPv: number; totalUv: number; ipCount?: number; memberCount?: number }
}
interface HotPage {
  url: string
  pv: number
  uv?: number
}
interface BehaviorSummary {
  summary?: { totalEvents: number; eventTypes: number; uniqueUsers: number }
  todayEvents?: number
}

const QUICK_LINKS = [
  { href: '/admin/visit-tracking', labelKey: 'quickVisitStats', descKey: 'quickVisitStatsDesc', icon: Eye },
  { href: '/admin/visit-trend', labelKey: 'quickVisitTrend', descKey: 'quickVisitTrendDesc', icon: TrendingUp },
  {
    href: '/admin/behavior-analytics',
    labelKey: 'quickBehavior',
    descKey: 'quickBehaviorDesc',
    icon: MousePointerClick,
  },
  { href: '/admin/statistics', labelKey: 'quickSnapshot', descKey: 'quickSnapshotDesc', icon: BarChart3 },
  { href: '/admin/online-users', labelKey: 'quickOnline', descKey: 'quickOnlineDesc', icon: Users },
  {
    href: '/admin/monitor/panels?view=wallboard',
    labelKey: 'quickMonitor',
    descKey: 'quickMonitorDesc',
    icon: Activity,
  },
]

const MODULE_SHORTCUT_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  '/admin/orders': ShoppingBag,
  '/admin/oauth/apps': KeyRound,
  '/admin/point': Coins,
  '/admin/sms': MessageSquare,
  '/admin/security/anomalies': ShieldCheck,
}

function daysAgo(n: number): string {
  // 业务日(Asia/Shanghai):原实现"本地日减 n 再 toISOString"是两层错叠加,
  // 北京时间 0–8 点整体偏一天。统一走 lib/biz-day 单一源。
  return bizDaysAgoKey(n)
}

/** 热门页优先显示业务中文名,没有登记时退回路径;原始 URL 放在 title 里备查。 */
function hotPageLabel(url: string): string {
  const pathname = (url.split(/[?#]/)[0] ?? '').replace(/^https?:\/\/[^/]+/, '') || '/'
  return knownPageNameFromPath(pathname) ?? pathname
}

/**
 * 管理端主页数据监测概览(2026-08-10 立)
 * - 访问概览:近 7 天 PV/UV
 * - 行为概览:埋点事件总数/类型/今日
 * - 热门页面 Top 5
 * - 数据监测快捷入口
 */
export function AdminDataMonitor() {
  const locale = useLocale()
  const t = useTranslations('admin.adminDataMonitor') as unknown as (
    key: string,
    values?: Record<string, string | number>,
  ) => string
  const adminT = useTranslations('adminWorkspace') as unknown as (key: string) => string
  const numFmt = createNumberFormatter(locale)
  const today = daysAgo(0)
  const weekAgo = daysAgo(7)

  const visitQ = useQuery({
    queryKey: ['admin', 'monitor', 'visit', weekAgo, today],
    queryFn: async () => {
      const r = await eduApi<VisitSummary>(
        `/api/admin/visit-tracking/summary?startTime=${weekAgo}&endTime=${today}`,
      )
      return r.summary ?? {}
    },
  })
  const hotPagesQ = useQuery({
    queryKey: ['admin', 'monitor', 'hot-pages', weekAgo, today],
    queryFn: async () => {
      const r = await eduApi<{ list: HotPage[] }>(
        `/api/admin/visit-tracking/stats/page?startTime=${weekAgo}&endTime=${today}&page=1&pageSize=5`,
      )
      return r.list ?? []
    },
  })
  const behaviorQ = useQuery({
    queryKey: ['admin', 'monitor', 'behavior', weekAgo, today],
    queryFn: async () => {
      const r = await eduApi<BehaviorSummary>(
        `/api/admin/analytics/summary?startTime=${weekAgo}&endTime=${today}`,
      )
      return r ?? {}
    },
  })

  const visit = (visitQ.data ?? {}) as Partial<NonNullable<VisitSummary['summary']>>
  const hotPages = (hotPagesQ.data ?? []) as HotPage[]
  const behavior = (behaviorQ.data ?? {}) as Partial<BehaviorSummary>
  const loading = visitQ.isLoading || hotPagesQ.isLoading || behaviorQ.isLoading

  return (
    <div className="space-y-4">
      {(visitQ.isError || behaviorQ.isError) && (
        <p className="flex items-center gap-1.5 text-label text-amber-600 dark:text-amber-500">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {t('partialUnavailable')}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={t('pv7d')}
          value={visitQ.isError ? '—' : numFmt.format(visit.totalPv ?? 0)}
          icon={Eye}
          loading={loading}
        />
        <StatCard
          title={t('uv7d')}
          value={visitQ.isError ? '—' : numFmt.format(visit.totalUv ?? 0)}
          icon={Users}
          loading={loading}
        />
        <StatCard
          title={t('behaviorTotal')}
          value={behaviorQ.isError ? '—' : numFmt.format(behavior.summary?.totalEvents ?? 0)}
          icon={MousePointerClick}
          loading={loading}
        />
        <StatCard
          title={t('behaviorToday')}
          value={behaviorQ.isError ? '—' : numFmt.format(behavior.todayEvents ?? 0)}
          icon={Activity}
          loading={loading}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-body font-medium">{t('hotPagesTop5')}</CardTitle>
            <Link
              href="/admin/visit-trend"
              className="flex items-center gap-1 text-label text-primary hover:underline"
            >
              {t('viewTrend')} <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {loading && (
              <div className="empty-state-center">
                <Loading iconOnly size="md" className="h-4 w-4" />
              </div>
            )}
            {!loading && hotPagesQ.isError && (
              <p className="py-6 text-center text-body text-muted-foreground">
                {t('visitUnavailable')}
              </p>
            )}
            {!loading && !hotPagesQ.isError && hotPages.length === 0 && (
              <p className="py-6 text-center text-body text-muted-foreground">
                {t('noVisitData')}
              </p>
            )}
            {hotPages.map((p, i) => (
              <div
                key={p.url}
                className="flex items-center justify-between rounded-md bg-muted-soft px-3 py-2 text-body"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="text-label font-semibold text-muted-foreground">{i + 1}</span>
                  <Tooltip content={p.url}>
                    <span className="truncate">{hotPageLabel(p.url)}</span>
                  </Tooltip>
                </span>
                <span className="shrink-0 text-muted-foreground">{t('visitsCount', { count: numFmt.format(p.pv) })}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-body font-medium">{t('quickEntries')}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {QUICK_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="group flex items-center gap-3 rounded-lg border border-line-container bg-card p-3 transition-colors hover:bg-primary/5"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted-soft text-primary">
                  <link.icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-body font-medium">{t(link.labelKey)}</div>
                  <div className="truncate text-label text-muted-foreground">{t(link.descKey)}</div>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-body font-medium">{t('moreModules')}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {ADMIN_DASHBOARD_MODULE_SHORTCUTS.map((item) => {
            const Icon = MODULE_SHORTCUT_ICONS[item.href] ?? ArrowRight
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center justify-between gap-2 rounded-lg border border-line-container bg-card p-3 transition-colors hover:bg-primary/5"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted-soft text-primary">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="truncate text-body font-medium">{adminT(item.labelKey)}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠