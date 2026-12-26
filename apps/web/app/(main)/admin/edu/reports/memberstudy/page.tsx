// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { eduApi, buildQs, type PageData } from '@/lib/edu'
import { isNotFound } from '@/lib/api-error'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data'
import {
  BarChart3,
  BookOpen,
  Button,
  Card,
  CardContent,
  CheckCircle,
  ChevronLeft,
  Clock,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
interface MemberStudyReport {
  userId: string
  nickname: string | null
  avatar: string | null
  signupCount: number
  completedCount: number
  avgProgress: number
}

type TFn = (key: string, values?: Record<string, string | number>) => string
const PAGE_SIZE = 10

export default function EduReportsMemberStudyPage() {
  const t = useTranslations('admin.memberStudyReportPage') as unknown as TFn
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const debounced = useDebouncedSearch(search, () => setPage(1))
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'reports', 'memberstudy', debounced, page],
    queryFn: () =>
      eduApi<PageData<MemberStudyReport>>(
        `/api/admin/learn/reports/member-study${buildQs({ page, pageSize: PAGE_SIZE, search: debounced })}`,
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

  const columns: Column<MemberStudyReport>[] = [
    {
      key: 'nickname',
      title: t('member'),
      render: (r) => <span className="font-medium">{r.nickname ?? r.userId.slice(0, 8)}</span>,
    },
    { key: 'signupCount', title: t('signupCourses'), render: (r) => r.signupCount },
    {
      key: 'completedCount',
      title: t('completed'),
      render: (r) => <span className="text-emerald-600">{r.completedCount}</span>,
    },
    {
      key: 'avgProgress',
      title: t('avgProgress'),
      render: (r) => <span>{r.avgProgress}%</span>,
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />

      <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-3">
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <BookOpen className="h-5 w-5" />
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
              <div className="text-body text-muted-foreground">{t('completed')}</div>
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
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          size="lg"
          wrapperClassName="max-w-xs"
        />
      </div>

      <DataTable
        columns={columns}
        data={noEndpoint || error ? [] : rows}
        rowKey={(r) => r.userId}
        loading={isLoading}
        emptyState={
          noEndpoint ? (
            <div className="py-3">
              <BarChart3 className="empty-state-icon" />
              {t('noEndpoint')}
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