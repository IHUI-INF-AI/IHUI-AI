// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { eduApi, buildQs, type PageData } from '@/lib/edu'
import { isNotFound } from '@/lib/api-error'
import { cn } from '@/lib/utils'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data'
import {
  BarChart3,
  Button,
  Card,
  CardContent,
  CheckCircle,
  ChevronLeft,
  Clock,
  Users,
} from '@ihui/ui-react'

interface LessonStudyReport {
  id: string
  title: string
  categoryName: string | null
  signupCount: number
  viewCount: number
  avgProgress: number
  completedCount: number
}

const PAGE_SIZE = 10

export default function EduReportsLessonStudyPage() {
  const t = useTranslations('admin.lessonStudyReportPage')
  const [page, setPage] = React.useState(1)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'reports', 'lessonstudy', page],
    queryFn: () =>
      eduApi<PageData<LessonStudyReport>>(
        `/api/admin/learn/reports/lesson-study${buildQs({ page, pageSize: PAGE_SIZE })}`,
      ),
    retry: false,
  })

  const rows = data?.list ?? []
  const total = data?.total ?? 0
  const totalSignups = rows.reduce((a, r) => a + r.signupCount, 0)
  const totalCompleted = rows.reduce((a, r) => a + r.completedCount, 0)
  const avgProgress =
    rows.length > 0 ? Math.round(rows.reduce((a, r) => a + r.avgProgress, 0) / rows.length) : 0
  const noEndpoint = isNotFound(error)

  const columns: Column<LessonStudyReport>[] = [
    {
      key: 'title',
      title: t('course'),
      render: (r) => <span className="font-medium">{r.title}</span>,
    },
    {
      key: 'categoryName',
      title: t('category'),
      render: (r) => <span className="text-muted-foreground">{r.categoryName ?? '-'}</span>,
    },
    { key: 'signupCount', title: t('signups'), render: (r) => r.signupCount },
    { key: 'viewCount', title: t('views'), render: (r) => r.viewCount },
    {
      key: 'completedCount',
      title: t('completed'),
      render: (r) => <span className="text-emerald-600">{r.completedCount}</span>,
    },
    {
      key: 'avgProgress',
      title: t('avgProgress'),
      render: (r) => (
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-20 overflow-hidden rounded-xs bg-muted">
            <div
              className={cn(
                'h-full rounded-md',
                r.avgProgress >= 100
                  ? 'bg-emerald-500'
                  : r.avgProgress >= 50
                    ? 'bg-sky-500'
                    : 'bg-amber-500',
              )}
              style={{ width: `${Math.min(100, r.avgProgress)}%` }}
            />
          </div>
          <span className="text-label text-muted-foreground">{r.avgProgress}%</span>
        </div>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />

      <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-3">
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="text-body text-muted-foreground">{t('pageSignups')}</div>
              <div className="mt-0.5 text-heading font-semibold">{totalSignups}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
              <CheckCircle className="h-5 w-5" />
            </div>
            <div>
              <div className="text-body text-muted-foreground">{t('pageCompleted')}</div>
              <div className="mt-0.5 text-heading font-semibold">{totalCompleted}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <div className="text-body text-muted-foreground">{t('pageAvgProgress')}</div>
              <div className="mt-0.5 text-heading font-semibold">{avgProgress}%</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu">
            <ChevronLeft className="h-4 w-4" />
            {t('back')}
          </Link>
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={noEndpoint || error ? [] : rows}
        rowKey={(r) => r.id}
        loading={isLoading}
        emptyState={
          noEndpoint ? (
            <div className="py-3">
              <BarChart3 className="empty-state-icon" />
              {t('endpointMissing')}
            </div>
          ) : error ? (
            <ErrorState
              dense
              message={t('loadFailed')}
              hint={toUserFriendlyMessage(error)}
              onRetry={() => void refetch()}
                          retryLabel={t('retry')}
            />
          ) : (
            <div className="py-3">
              <BarChart3 className="empty-state-icon" />
              {t('noData')}
            </div>
          )
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠