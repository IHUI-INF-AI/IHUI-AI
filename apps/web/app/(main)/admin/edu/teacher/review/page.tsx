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
import { isNotFound } from '@/lib/api-error'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Button } from '@ihui/ui-react'

interface Applicant {
  id: string
  nickname: string
  phone: string | null
  title: string
  intro: string | null
  appliedAt: string
  status: string
  reviewNote: string | null
}

const PAGE_SIZE = 10

export default function EduTeacherReviewPage() {
  const t = useTranslations('admin.edu.teacher.review')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)

  const { data, isLoading, error } = useQuery({
    queryKey: ['edu', 'teacher', 'review', page],
    queryFn: () =>
      eduApi<PageData<Applicant>>(
        `/api/admin/users${buildQs({ page, pageSize: PAGE_SIZE, role: 'teacher', status: 'pending' })}`,
      ),
    retry: false,
  })

  const reviewMut = useMutation({
    mutationFn: ({ id, approved }: { id: string; approved: boolean }) =>
      eduApi(`/api/admin/users/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ approved }),
      }),
    onSuccess: (_d, vars) => {
      toast.success(vars.approved ? t('approveSuccess') : t('rejectSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'teacher', 'review'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const total = data?.total ?? 0
  const rows = data?.list ?? []
  const noEndpoint = isNotFound(error)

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
    { key: 'title', title: t('colTitle'), render: (a) => a.title },
    {
      key: 'intro',
      title: t('colIntro'),
      render: (a) => (
        <div className="max-w-xs break-words text-label text-muted-foreground">
          {a.intro ?? '-'}
        </div>
      ),
    },
    {
      key: 'appliedAt',
      title: t('colAppliedAt'),
      render: (a) => <span className="text-label text-muted-foreground">{a.appliedAt}</span>,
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
            onClick={() => reviewMut.mutate({ id: a.id, approved: false })}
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
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/teacher">
            <ChevronLeft className="h-4 w-4" />
            {t('backToTeacher')}
          </Link>
        </Button>
      </div>
      <DataTable
        columns={columns}
        data={rows}
        rowKey={(a) => a.id}
        loading={isLoading}
        // 404 与“暂无申请人”含义不同：前者是接口未部署，不能让人以为没人报名。
        emptyState={
          <span className="inline-flex flex-col items-center gap-1 text-muted-foreground">
            <ShieldCheck className="empty-state-icon" />
            {noEndpoint ? t('endpointNotConfigured') : t('noApplicants')}
          </span>
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
