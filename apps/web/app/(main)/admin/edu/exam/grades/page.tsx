// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { ChevronLeft } from 'lucide-react'
import { eduApi } from '@/lib/edu'
import { listPendingMarks } from '@ihui/api-client'
import { Button } from '@ihui/ui-react'

import { GradesTable } from './GradesTable'
import { GradesDialog } from './GradesDialog'
import { PAGE_SIZE, buildInitialGrades } from './helpers'
import type { MarkRecord, PageData, RecordDetail } from './types'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

export default function EduExamGradesPage() {
  const t = useTranslations('admin.edu.exam.grades')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [gradeId, setGradeId] = React.useState<string | null>(null)
  const [grades, setGrades] = React.useState<Record<string, string>>({})
  const [gradeErr, setGradeErr] = React.useState<string | null>(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'exam', 'pending-marks', page],
    queryFn: async (): Promise<PageData<MarkRecord>> => {
      const r = await listPendingMarks<PageData<MarkRecord>>({ page, pageSize: PAGE_SIZE })
      return unwrapApiResult(r)
    },
    retry: false,
  })

  const {
    data: detail,
    isLoading: detailLoading,
    error: detailError,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ['edu', 'exam', 'record', gradeId],
    queryFn: () => eduApi<RecordDetail>(`/api/admin/exam/records/${encodeURIComponent(gradeId ?? '')}`),
    enabled: !!gradeId,
    retry: false,
  })

  const gradeMut = useMutation({
    mutationFn: (arr: Array<{ questionId: string; score: number }>) =>
      eduApi(`/api/admin/exam/records/${encodeURIComponent(gradeId ?? '')}/grade`, {
        method: 'POST',
        body: JSON.stringify({ grades: arr }),
      }),
    onSuccess: () => {
      toast.success(t('gradeSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'exam', 'pending-marks'] })
      setGradeId(null)
      setGrades({})
      setGradeErr(null)
    },
    onError: (e: Error) => setGradeErr(toUserFriendlyMessage(e)),
  })

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const records = data?.list ?? []
  const subjectiveQs = React.useMemo(
    () => (detail?.questions ?? []).filter((q) => q.type === 'subjective'),
    [detail],
  )

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  React.useEffect(() => {
    if (gradeId && detail) {
      setGrades(buildInitialGrades(subjectiveQs, detail.record.answers))
    }
  }, [gradeId, detail, subjectiveQs])

  function openGrade(id: string) {
    setGradeErr(null)
    setGrades({})
    setGradeId(id)
  }

  function closeDialog() {
    setGradeId(null)
    setGrades({})
    setGradeErr(null)
  }

  function submitGrades() {
    setGradeErr(null)
    if (subjectiveQs.length === 0) {
      setGradeErr(t('noSubjective'))
      return
    }
    const arr: Array<{ questionId: string; score: number }> = []
    for (let i = 0; i < subjectiveQs.length; i++) {
      const q = subjectiveQs[i]!
      const raw = (grades[q.id] ?? '').trim()
      if (!raw) {
        setGradeErr(t('scoreRequired', { index: i + 1 }))
        return
      }
      const score = Number(raw)
      const max = Number(q.score)
      if (!Number.isFinite(score) || score < 0 || score > max) {
        setGradeErr(t('scoreInvalid', { index: i + 1, max }))
        return
      }
      arr.push({ questionId: q.id, score })
    }
    gradeMut.mutate(arr)
  }

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/exam">
            <ChevronLeft className="h-4 w-4" />
            {t('backToExam')}
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/edu/exam/records">{t('records')}</Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/edu/exam/ranking">{t('ranking')}</Link>
        </Button>
      </div>

      <GradesTable
        records={records}
        isLoading={isLoading}
        error={error}
        onGrade={openGrade}
        onRetry={() => void refetch()}
      />

      <ListPager
        summary={t('totalItems', { total })}
        page={page}
        totalPages={totalPages}
        pageLabel={t('pageOf', { page, totalPages })}
        prevLabel={t('prev')}
        nextLabel={t('next')}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
      />

      <GradesDialog
        open={!!gradeId}
        subjectiveQs={subjectiveQs}
        answers={detail?.record.answers ?? []}
        grades={grades}
        setGrades={setGrades}
        err={gradeErr}
        onClearErr={() => setGradeErr(null)}
        loading={detailLoading}
        error={detailError}
        onRetry={() => void refetchDetail()}
        pending={gradeMut.isPending}
        onClose={closeDialog}
        onSubmit={submitGrades}
      />
    </AdminPageContainer>
  )
}