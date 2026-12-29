// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'


import { PageHeader } from '@/components/layout'
import { Button } from '@ihui/ui-react'
import { EMPTY_STATS, fetchDetailedStats } from './helpers'
import { AdminStatCards } from './AdminStatCards'
import { AdminOverviewCharts } from './AdminOverviewCharts'
import { AdminDistributionCharts } from './AdminDistributionCharts'
import { AdminExtraCharts } from './AdminExtraCharts'
import { AdminDataMonitor } from './AdminDataMonitor'
import { AdminPageContainer } from '@/components/common'
import { createNumberFormatter } from '@/lib/format'

export default function AdminDashboardPage() {
  const t = useTranslations('dashboard.admin')
  const locale = useLocale()
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['admin', 'stats', 'detailed'],
    queryFn: fetchDetailedStats,
    retry: false,
  })

  const stats = data ?? EMPTY_STATS
  const numFmt = createNumberFormatter(locale)
  const curFmt = createNumberFormatter(locale, {
    style: 'currency',
    currency: 'CNY',
    maximumFractionDigits: 0,
  })

  if (isError) {
    return (
      <AdminPageContainer>
        <PageHeader title={t('title')} subtitle={t('subtitle')} />
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg py-12 text-center">
          <AlertCircle className="h-8 w-8 text-amber-600 dark:text-amber-500" />
          <p className="text-body text-muted-foreground">{t('loadFailed')}</p>
          <Button size="sm" variant="outline" onClick={() => refetch()} disabled={isFetching}>
            {t('retry')}
          </Button>
        </div>
      </AdminPageContainer>
    )
  }

  return (
    <AdminPageContainer>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />

      <AdminStatCards stats={stats} isLoading={isLoading} numFmt={numFmt} />

      {/* 数据监测概览 + 快捷入口(2026-08-10 立) */}
      <AdminDataMonitor />

      <AdminOverviewCharts stats={stats} numFmt={numFmt} />

      <AdminDistributionCharts stats={stats} numFmt={numFmt} curFmt={curFmt} />

      <AdminExtraCharts stats={stats} />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
