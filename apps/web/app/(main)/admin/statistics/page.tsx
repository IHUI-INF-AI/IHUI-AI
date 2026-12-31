// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Save } from 'lucide-react'
import { Loading, Card, CardContent, CardHeader, CardTitle, Button } from '@ihui/ui-react'
import {
  CHART_BLUE,
  CHART_GREEN,
  CHART_AMBER,
  CHART_VIOLET,
  CHART_TEXT_LIGHT,
  CHART_INDIGO,
} from '@ihui/design-tokens'
import type { EChartsOption } from 'echarts'
import { fetchApi } from '@/lib/api'
import { EChart } from '@/components/charts/EChart'

import { StatisticsFilter } from './StatisticsFilter'
import { StatisticsTable } from './StatisticsTable'
import { api, buildOverviewCards } from './helpers'
import type { OverviewStatistics, SnapshotListData, SnapshotType } from './types'
import { formatNumber } from '@/lib/date-utils'
import { PageShell } from '@/components/common'

interface UserGrowthPoint {
  date: string
  total: number
  newCount: number
}
interface SourceItem {
  name: string
  value: number
}
interface StatisticsData {
  overview: OverviewStatistics
  userGrowth: UserGrowthPoint[]
  sources: SourceItem[]
}

export default function StatisticsPage() {
  const t = useTranslations('statistics')
  const queryClient = useQueryClient()

  const { data, error } = useQuery<StatisticsData>({
    queryKey: ['statistics', 'admin'],
    queryFn: async () => {
      const r = await fetchApi<StatisticsData>('/api/admin/statistics')
      return unwrapApiResult(r)
    },
    staleTime: 60_000,
  })

  const { data: snapshotsData } = useQuery({
    queryKey: ['statistics', 'snapshots'],
    queryFn: () => api<SnapshotListData>(`/api/admin/statistics/snapshots?pageSize=10`),
  })

  const createSnapshot = useMutation({
    mutationFn: (type: SnapshotType) =>
      api(`/api/admin/statistics/snapshots`, {
        method: 'POST',
        body: JSON.stringify({ type }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['statistics', 'snapshots'] }),
  })

  // 取数未完成时 data 必为 undefined(`useQuery` 首帧如此),渲染期不得解引用;
  // 曾经写成 `const d = data!` 的编译期断言 ⇒ 首屏必抛 TypeError 被 admin 错误边界接住。
  const d = data
  const overviewCards = buildOverviewCards(t, d?.overview)

  const growthOption: EChartsOption = {
    tooltip: { trigger: 'axis' },
    legend: { data: [t('legendTotal'), t('legendNew')], top: 0 },
    grid: { left: 50, right: 20, top: 40, bottom: 30 },
    xAxis: { type: 'category', data: (d?.userGrowth ?? []).map((g) => g.date) },
    yAxis: { type: 'value' },
    series: [
      {
        name: t('legendTotal'),
        type: 'line',
        smooth: true,
        data: (d?.userGrowth ?? []).map((g) => g.total),
        itemStyle: { color: CHART_BLUE },
        areaStyle: { opacity: 0.1 },
      },
      {
        name: t('legendNew'),
        type: 'line',
        smooth: true,
        data: (d?.userGrowth ?? []).map((g) => g.newCount),
        itemStyle: { color: CHART_GREEN },
      },
    ],
  }

  const moduleOption: EChartsOption = {
    tooltip: { trigger: 'axis' },
    grid: { left: 50, right: 20, top: 20, bottom: 40 },
    xAxis: {
      type: 'category',
      data: overviewCards.map((c) => c.label),
      axisLabel: { interval: 0, rotate: 30 },
    },
    yAxis: { type: 'value' },
    series: [
      {
        type: 'bar',
        data: overviewCards.map((c) => c.value),
        itemStyle: { color: CHART_INDIGO, borderRadius: [4, 4, 0, 0] },
        barWidth: '50%',
      },
    ],
  }

  const sourceOption: EChartsOption = {
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { bottom: 0 },
    series: [
      {
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['50%', '45%'],
        avoidLabelOverlap: true,
        label: { show: false },
        data: (d?.sources ?? []).map((s) => ({ name: s.name, value: s.value })),
        color: [CHART_BLUE, CHART_GREEN, CHART_AMBER, CHART_VIOLET, CHART_TEXT_LIGHT],
      },
    ],
  }

  return (
    <PageShell className="space-y-sm">
      <StatisticsFilter />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="section-title">{t('overview')}</h2>
          <Button
            variant="outline"
            size="sm"
            disabled={createSnapshot.isPending}
            onClick={() => createSnapshot.mutate('overview')}
          >
            <Save className="mr-1 h-4 w-4" />
            {t('saveSnapshot')}
          </Button>
        </div>
        {error ? (
          <div className="rounded-md bg-destructive-soft p-3 text-body text-destructive">
            {t('loadFailed', { message: toUserFriendlyMessage(error) })}
          </div>
        ) : !d ? (
          <div className="empty-state-center">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('loading')}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
            {overviewCards.map((c) => {
              const Icon = c.icon
              return (
                <Card key={c.label}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-body font-medium text-muted-foreground">
                      {c.label}
                    </CardTitle>
                    <Icon className={`h-4 w-4 ${c.color}`} />
                  </CardHeader>
                  <CardContent>
                    <div className="text-display font-bold">{formatNumber(c.value)}</div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </section>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{t('growthTitle')}</CardTitle>
          <p className="text-label text-muted-foreground">{t('growthDesc')}</p>
        </CardHeader>
        <CardContent>
          <EChart option={growthOption} loading={!d} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t('moduleTitle')}</CardTitle>
            <p className="text-label text-muted-foreground">{t('moduleDesc')}</p>
          </CardHeader>
          <CardContent>
            <EChart option={moduleOption} loading={!d} height={280} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t('sourceTitle')}</CardTitle>
            <p className="text-label text-muted-foreground">{t('sourceDesc')}</p>
          </CardHeader>
          <CardContent>
            <EChart option={sourceOption} loading={!d} height={280} />
          </CardContent>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="section-title">{t('snapshots')}</h2>
        <StatisticsTable list={snapshotsData?.list ?? []} />
      </section>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠