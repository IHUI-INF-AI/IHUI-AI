// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'
import { ChevronLeft, ShieldCheck, Check, X } from 'lucide-react'
import { eduApi, buildQs, type PageData } from '@/lib/edu'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { confirmDialog } from '@/components/feedback'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'
import { formatDateOnly } from '@/lib/date-utils'
import { Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'

interface Applicant {
  id: string
  nickname: string
  phone: string | null
  email: string | null
  bio: string | null
  createdAt: string
  status: number
}

const PAGE_SIZE = 10

export default function EduTeacherReviewPage() {
  const t = useTranslations('admin.edu.teacher.review')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const debounced = useDebouncedSearch(search, () => setPage(1))

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'teacher', 'review', debounced, page],
    queryFn: () =>
      eduApi<PageData<Applicant>>(
        `/api/admin/edu/teachers${buildQs({
          page,
          pageSize: PAGE_SIZE,
          status: 0,
          search: debounced || undefined,
        })}`,
      ),
    retry: false,
  })

  const reviewMut = useMutation({
    mutationFn: ({ id, approved }: { id: string; approved: boolean }) =>
      eduApi(`/api/admin/edu/teachers/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({ status: approved ? 1 : 2 }),
      }),
    onSuccess: (_d, vars) => {
      toast.success(vars.approved ? t('approveSuccess') : t('rejectSuccess'))
      void qc.invalidateQueries({ queryKey: ['edu', 'teacher', 'review'] })
      void qc.invalidateQueries({ queryKey: ['edu', 'teacher'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const total = data?.total ?? 0
  const rows = data?.list ?? []
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const columns: Column<Applicant>[] = [
    {
      key: 'applicant',
      title: t('colApplicant'),
      render: (a) => (
        <div>
          <div className="font-medium">{a.nickname}</div>
          {a.phone && <div className="text-label text-muted-foreground">{a.phone}</div>}
        </div>
      ),
    },
    { key: 'email', title: t('colTitle'), render: (a) => a.email ?? '-' },
    {
      key: 'bio',
      title: t('colIntro'),
      render: (a) => (
        <div className="max-w-xs break-words text-label text-muted-foreground">
          {a.bio ?? '-'}
        </div>
      ),
    },
    {
      key: 'createdAt',
      title: t('colAppliedAt'),
      render: (a) => (
        <span className="text-label text-muted-foreground">{formatDateOnly(a.createdAt)}</span>
      ),
    },
    {
      key: 'action',
      title: t('colAction'),
      align: 'right',
      render: (a) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => reviewMut.mutate({ id: a.id, approved: true })}
            disabled={reviewMut.isPending}
            className="text-emerald-600 hover:text-emerald-700"
          >
            <Check className="h-4 w-4" />
            {t('approve')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void confirmDialog({
                title: t('rejectConfirm', { name: a.nickname }),
              }).then((ok) => {
                if (ok) reviewMut.mutate({ id: a.id, approved: false })
              })
            }}
            disabled={reviewMut.isPending}
            className="text-destructive hover:text-destructive"
          >
            <X className="h-4 w-4" />
            {t('reject')}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/teacher">
            <ChevronLeft className="h-4 w-4" />
            {t('backToTeacher')}
          </Link>
        </Button>
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          wrapperClassName="w-full max-w-xs"
        />
      </div>
      {error ? (
        <ErrorState
          dense
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={t('retry')}
        />
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          rowKey={(a) => a.id}
          loading={isLoading}
          emptyState={
            <span className="inline-flex flex-col items-center gap-1 text-muted-foreground">
              <ShieldCheck className="empty-state-icon" />
              {t('noApplicants')}
            </span>
          }
          pagination={{ page, pageSize: PAGE_SIZE, total }}
          onPageChange={(p) => setPage(Math.min(totalPages, Math.max(1, p)))}
        />
      )}
    </AdminPageContainer>
  )
}