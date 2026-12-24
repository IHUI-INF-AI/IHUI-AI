// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { bizDaysAgoKey } from '@/lib/biz-day'
import type { ComponentType } from 'react'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { knownPageNameFromPath } from '@ihui/shared/chat/page-names'
import {
  Eye,
  Users,
  BarChart3,
  Activity,
  MousePointerClick,
  TrendingUp,
  ArrowRight,
  Loader2,
  AlertCircle,
  ShoppingBag,
  KeyRound,
  Coins,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react'
import { ADMIN_DASHBOARD_MODULE_SHORTCUTS } from '@/components/layout/admin-workspace-tabs-data'
import { eduApi } from '@/lib/edu'
import { StatCard } from '@/components/data'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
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
  { href: '/admin/visit-tracking', label: '访问统计', desc: 'PV / UV / IP / 明细', icon: Eye },
  { href: '/admin/visit-trend', label: '访问趋势', desc: '趋势 / 来源 / 热门页', icon: TrendingUp },
  {
    href: '/admin/behavior-analytics',
    label: '行为分析',
    desc: '点击 / 搜索 / 下载 / 事件',
    icon: MousePointerClick,
  },
  { href: '/admin/statistics', label: '统计快照', desc: '运营数据大盘', icon: BarChart3 },
  { href: '/admin/online-users', label: '在线用户', desc: '实时在线会话', icon: Users },
  {
    href: '/admin/monitor/panels?view=wallboard',
    label: '系统监控',
    desc: '服务 / 隧道 / 资源',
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
          部分监测数据暂不可用，已用「—」占位，请稍后刷新
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="近 7 天 PV"
          value={visitQ.isError ? '—' : numFmt.format(visit.totalPv ?? 0)}
          icon={Eye}
          loading={loading}
        />
        <StatCard
          title="近 7 天 UV"
          value={visitQ.isError ? '—' : numFmt.format(visit.totalUv ?? 0)}
          icon={Users}
          loading={loading}
        />
        <StatCard
          title="行为事件总数"
          value={behaviorQ.isError ? '—' : numFmt.format(behavior.summary?.totalEvents ?? 0)}
          icon={MousePointerClick}
          loading={loading}
        />
        <StatCard
          title="今日行为事件"
          value={behaviorQ.isError ? '—' : numFmt.format(behavior.todayEvents ?? 0)}
          icon={Activity}
          loading={loading}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-body font-medium">热门页面 Top 5</CardTitle>
            <Link
              href="/admin/visit-trend"
              className="flex items-center gap-1 text-label text-primary hover:underline"
            >
              查看趋势 <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {loading && (
              <div className="empty-state-center">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
            )}
            {!loading && hotPagesQ.isError && (
              <p className="py-6 text-center text-body text-muted-foreground">
                访问数据暂不可用，请稍后刷新
              </p>
            )}
            {!loading && !hotPagesQ.isError && hotPages.length === 0 && (
              <p className="py-6 text-center text-body text-muted-foreground">
                暂无访问数据(埋点自 08-10 起采集)
              </p>
            )}
            {hotPages.map((p, i) => (
              <div
                key={p.url}
                className="flex items-center justify-between rounded-md bg-muted/40 px-3 py-2 text-body"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="text-label font-semibold text-muted-foreground">{i + 1}</span>
                  <Tooltip content={p.url}>
                    <span className="truncate">{hotPageLabel(p.url)}</span>
                  </Tooltip>
                </span>
                <span className="shrink-0 text-muted-foreground">{numFmt.format(p.pv)} 次</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-body font-medium">数据监测快捷入口</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {QUICK_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="group flex items-center gap-3 rounded-lg border border-line-container bg-card p-3 transition-colors hover:bg-primary/5"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <link.icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-body font-medium">{link.label}</div>
                  <div className="truncate text-label text-muted-foreground">{link.desc}</div>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-body font-medium">更多管理模块</CardTitle>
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
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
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
