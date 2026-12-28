// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { UserCheck, UserPlus, Activity, Users, MapPin, Shield } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { StatCard } from '@/components/data'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import type { UserStatResponse } from './types'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { createNumberFormatter } from '@/lib/format'

const FALLBACK: UserStatResponse = {
  overview: {
    totalUsers: 0,
    todayNew: 0,
    weekNew: 0,
    monthNew: 0,
    dau: 0,
    mau: 0,
    retention7d: 0,
    retention30d: 0,
  },
  growth: [],
  byRole: [],
  byRegion: [],
}

export default function UserStatPage() {
  const t = useTranslations('admin.userStatPage')
  const locale = useLocale()
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'stats', 'users'],
    queryFn: async () => {
      const r = await fetchApi<UserStatResponse>('/api/admin/stats/users')
      return unwrapApiResult(r)
    },
    retry: false,
  })
  const numFmt = createNumberFormatter(locale)
  const stats = data ?? FALLBACK
  const peak = Math.max(1, ...stats.growth.map((p) => p.newUsers))
  const totalRegion = stats.byRegion.reduce((s, r) => s + r.count, 0) || 1

  return (
    <AdminPageContainer>
      <AdminPageHeading
        icon={Users}
        titleClassName="flex items-center gap-2"
        title={t('title')}
        subtitle={t('subtitle')}
      />

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
        <StatCard
          title={t('totalUsers')}
          value={numFmt.format(stats.overview.totalUsers)}
          icon={Users}
          loading={isLoading}
        />
        <StatCard
          title={t('todayNew')}
          value={numFmt.format(stats.overview.todayNew)}
          icon={UserPlus}
          loading={isLoading}
        />
        <StatCard
          title={t('weekNew')}
          value={numFmt.format(stats.overview.weekNew)}
          icon={UserPlus}
          loading={isLoading}
        />
        <StatCard
          title={t('monthNew')}
          value={numFmt.format(stats.overview.monthNew)}
          icon={UserPlus}
          loading={isLoading}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
        <StatCard
          title={t('dau')}
          value={numFmt.format(stats.overview.dau)}
          icon={Activity}
          loading={isLoading}
        />
        <StatCard
          title={t('mau')}
          value={numFmt.format(stats.overview.mau)}
          icon={Activity}
          loading={isLoading}
        />
        <StatCard
          title={t('retention7d')}
          value={`${stats.overview.retention7d}%`}
          icon={UserCheck}
          loading={isLoading}
        />
        <StatCard
          title={t('retention30d')}
          value={`${stats.overview.retention30d}%`}
          icon={UserCheck}
          loading={isLoading}
        />
      </div>

      <section className="space-y-3 rounded-lg p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">{t('growthTrend')}</h2>
        </div>
        {isLoading ? (
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={`sk-${i}`} className="flex flex-col items-center gap-1.5">
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-3 w-10" />
                <Skeleton className="h-3 w-8" />
              </div>
            ))}
          </div>
        ) : stats.growth.length === 0 ? (
          <div className="rounded-md py-10 text-center text-body text-muted-foreground">
            {t('noData')}
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-2">
            {stats.growth.map((p) => (
              <div key={p.date} className="flex flex-col items-center gap-1.5">
                <div className="flex h-28 w-full items-end rounded-md bg-muted/30 px-1">
                  <div
                    className={cn('w-full rounded-md bg-emerald-500/70 transition-all')}
                    style={{ height: `${(p.newUsers / peak) * 100}%` }}
                  />
                </div>
                <span className="text-label text-muted-foreground tabular-nums">
                  {p.date.slice(5)}
                </span>
                <span className="text-label font-semibold tabular-nums">
                  {numFmt.format(p.newUsers)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-2">
        <section className="space-y-3 rounded-lg p-3">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Shield className="h-4 w-4 text-primary" />
            {t('roleDist')}
          </h2>
          {stats.byRole.length === 0 ? (
            <div className="rounded-md py-8 text-center text-body text-muted-foreground">
              {t('noData')}
            </div>
          ) : (
            <div className="space-y-2">
              {stats.byRole.map((r) => {
                const total = stats.byRole.reduce((s, x) => s + x.count, 0) || 1
                return (
                  <div key={r.role} className="flex items-center gap-2 text-body">
                    <span className="w-20 shrink-0 truncate text-muted-foreground">{r.role}</span>
                    <div className="relative h-4 flex-1 overflow-hidden rounded-xs bg-muted/40">
                      <div
                        className="h-full rounded-md bg-primary/70"
                        style={{ width: `${(r.count / total) * 100}%` }}
                      />
                    </div>
                    <span className="w-16 shrink-0 text-right tabular-nums">
                      {numFmt.format(r.count)}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-lg p-3">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <MapPin className="h-4 w-4 text-primary" />
            {t('regionTop')}
          </h2>
          {stats.byRegion.length === 0 ? (
            <div className="rounded-md py-8 text-center text-body text-muted-foreground">
              {t('noData')}
            </div>
          ) : (
            <div className="space-y-2">
              {stats.byRegion.slice(0, 8).map((r) => (
                <div key={r.region} className="flex items-center gap-2 text-body">
                  <span className="w-24 shrink-0 truncate text-muted-foreground">{r.region}</span>
                  <div className="relative h-4 flex-1 overflow-hidden rounded-xs bg-muted/40">
                    <div
                      className="h-full rounded-md bg-amber-500/70"
                      style={{ width: `${(r.count / totalRegion) * 100}%` }}
                    />
                  </div>
                  <span className="w-16 shrink-0 text-right tabular-nums">
                    {numFmt.format(r.count)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠