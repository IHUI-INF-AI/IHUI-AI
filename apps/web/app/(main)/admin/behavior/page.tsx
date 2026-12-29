// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Users } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent, CardHeader, CardTitle, StatusPill } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data'
import { PageShell, AdminPageTitle } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { createDateFormatter } from '@/lib/date-format'

interface BehaviorStatistics {
  watchTotal: number
  userTotal: number
}
interface WatchRecord {
  id: string
  userId: string
  topicId: string
  topicType: string
  topicTitle: string | null
  watchDuration: number
  lastPosition: number
  createdAt: string
}

export default function BehaviorPage() {
  const t = useTranslations('behavior')
  const locale = useLocale()
  const [page, setPage] = React.useState(1)
  const pageSize = 20

  const {
    data: statistics,
    isLoading: loadingStats,
    error: statsError,
    refetch: refetchStats,
  } = useQuery({
    queryKey: ['behavior', 'statistics'],
    queryFn: () =>
      apiOrThrow<{ statistics: BehaviorStatistics }>(`/api/admin/behavior/statistics`).then(
        (d) => d.statistics,
      ),
  })
  const {
    data: watchData,
    isLoading: loadingList,
    error: listError,
    refetch: refetchList,
  } = useQuery({
    queryKey: ['behavior', 'watch-list', page],
    queryFn: () =>
      apiOrThrow<{ list: WatchRecord[]; total: number }>(
        `/api/admin/behavior/watch/list?page=${page}&pageSize=${pageSize}`,
      ),
  })

  const cards = [
    {
      label: t('watchTotal'),
      value: statistics?.watchTotal ?? 0,
      icon: Eye,
      color: 'text-primary',
    },
    {
      label: t('userTotal'),
      value: statistics?.userTotal ?? 0,
      icon: Users,
      color: 'text-primary',
    },
  ]

  const total = watchData?.total ?? 0
  const dateFmt = createDateFormatter(locale, 'default')

  const columns: Column<WatchRecord>[] = [
    {
      key: 'topicType',
      title: t('topicType'),
      render: (w) => (
        <StatusPill className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-label text-primary">
          {w.topicType}
        </StatusPill>
      ),
    },
    {
      key: 'topicTitle',
      title: t('topicTitle'),
      render: (w) => <span className="text-muted-foreground">{w.topicTitle ?? w.topicId}</span>,
    },
    { key: 'watchDuration', title: t('watchDuration'), render: (w) => `${w.watchDuration}s` },
    {
      key: 'createdAt',
      title: t('createdAt'),
      render: (w) => (
        <span className="text-muted-foreground">{dateFmt.format(new Date(w.createdAt))}</span>
      ),
    },
  ]

  return (
    <PageShell className="space-y-sm">
      <header className="space-y-1">
        <AdminPageTitle className="flex items-center gap-2">
          <Eye className="h-7 w-7 text-primary" />
          {t('title')}
        </AdminPageTitle>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      {/* 统计卡片 */}
      <section className="space-y-3">
        <h2 className="section-title">{t('overview')}</h2>
        {loadingStats ? (
          <div className="empty-state-center">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('loading')}
          </div>
        ) : statsError ? (
          <ErrorState
            dense
            message={t('statsLoadFailed')}
            hint={toUserFriendlyMessage(statsError)}
            onRetry={() => void refetchStats()}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
            {cards.map((c) => (
              <Card key={c.label}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-body font-medium text-muted-foreground">
                    {c.label}
                  </CardTitle>
                  <c.icon className={`h-4 w-4 ${c.color}`} />
                </CardHeader>
                <CardContent>
                  <div className="text-display font-bold">{c.value}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* 浏览记录列表 */}
      <section className="space-y-3">
        <h2 className="section-title">{t('watchList')}</h2>
        <DataTable
          columns={columns}
          data={watchData?.list ?? []}
          rowKey={(w) => w.id}
          loading={loadingList}
          errorState={
            listError ? (
              <ErrorState
                dense
                message={t('listLoadFailed')}
                hint={toUserFriendlyMessage(listError)}
                onRetry={() => void refetchList()}
              />
            ) : undefined
          }
          emptyState={
            <div className="flex flex-col items-center justify-center gap-2 py-3">
              <Eye className="h-8 w-8 text-muted-foreground" />
              <p className="text-body text-muted-foreground">{t('noRecords')}</p>
            </div>
          }
          pagination={{ page, pageSize, total }}
          onPageChange={setPage}
        />
      </section>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
