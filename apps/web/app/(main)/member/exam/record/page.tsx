// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { formatLocalDateTime } from '@/lib/date-utils'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Award, FileText, CheckCircle, XCircle } from 'lucide-react'

import { getMyRecords, getResult, type ExamResult, type ExamResultDetail } from '@ihui/api-client'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Loading, Badge, Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '@ihui/ui-react'
import { AuthGatePrompt, ListPager, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

import { cn } from '@/lib/utils'

interface RecordRow {
  id: string
  examId: string
  score: number
  totalScore: number
  isPassed: boolean
  submittedAt: string
  examTitle?: string | null
}

interface RecordsData {
  list: RecordRow[]
  total: number
}

const PAGE_SIZE = 10

export default function MemberExamRecordPage() {
  const locale = useLocale()
  const t = useTranslations('memberExamRecordPage')
  const tc = useTranslations('common')
  // 登录态门：确认中先显加载，确未登录显登录引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()
  const [page, setPage] = React.useState(1)
  const [detailId, setDetailId] = React.useState<string | null>(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['member', 'exam', 'records', page],
    queryFn: async () => {
      const r = await getMyRecords({ page, pageSize: PAGE_SIZE })
      if (!r.success) throw new Error(r.error)
      return r.data as unknown as RecordsData
    },
    enabled: allow,
  })

  const {
    data: detail,
    isLoading: detailLoading,
    error: detailError,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ['member', 'exam', 'result', detailId],
    queryFn: async () => {
      const r = await getResult(detailId!)
      if (!r.success) throw new Error(r.error)
      return r.data as ExamResult
    },
    enabled: allow && !!detailId,
  })

  const rows = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <PageShell className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
          <Award className="h-5 w-5 text-primary" />
          {t('title')}
        </h1>
        <p className="mt-0.5 text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('checkingAuth')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : error ? (
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8 text-center">
          <Award className="h-8 w-8 text-muted-foreground opacity-40" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-line-container">
          <table className="w-full text-body">
            <thead className="bg-muted/50 text-left text-label text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">{t('table.examName')}</th>
                <th className="px-3 py-2 font-medium">{t('table.examTime')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('table.score')}</th>
                <th className="px-3 py-2 font-medium">{t('table.result')}</th>
                <th className="px-3 py-2 text-right font-medium">{t('table.action')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const passed = !!r.isPassed
                return (
                  <tr key={r.id} className="transition-colors hover:bg-muted/30">
                    <td className="px-3 py-2 font-medium">{r.examTitle ?? r.examId.slice(0, 8)}</td>
                    <td className="px-3 py-2 text-label text-muted-foreground">
                      {r.submittedAt ? formatLocalDateTime(r.submittedAt, locale) : '-'}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold">
                      {r.score}
                      <span className="text-label font-normal text-muted-foreground">
                        {' '}
                        / {r.totalScore}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <Badge
                        variant="outline"
                        className={cn(
                          'h-auto border-transparent hover:bg-transparent',
                          cn(
                            'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                            passed
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                              : 'bg-red-500/10 text-red-600 dark:text-red-500',
                          ),
                        )}
                      >
                        {passed ? (
                          <CheckCircle className="h-3 w-3" />
                        ) : (
                          <XCircle className="h-3 w-3" />
                        )}
                        {passed ? t('passed') : t('failed')}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button variant="ghost" size="sm" onClick={() => setDetailId(r.id)}>
                        {t('viewDetail')}
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {allow && total > PAGE_SIZE && (
        <ListPager
          summary={t('total', { n: total })}
          page={page}
          totalPages={totalPages}
          pageLabel={`${page} / ${totalPages}`}
          prevLabel={t('prevPage')}
          nextLabel={t('nextPage')}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => p + 1)}
        />
      )}

      <Dialog open={!!detailId} onOpenChange={(o) => !o && setDetailId(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              {t('detail.title')}
            </DialogTitle>
          </DialogHeader>
          {detailLoading ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
              {t('loading')}
            </div>
          ) : detailError ? (
            <ErrorState
              message={t('detail.loadFailed')}
              hint={toUserFriendlyMessage(detailError)}
              onRetry={() => void refetchDetail()}
              retryLabel={tc('retry')}
              dense
            />
          ) : detail ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 min-[640px]:grid-cols-3 min-[1024px]:grid-cols-4 gap-3">
                <div className="rounded-md bg-muted/40 px-3 py-2">
                  <div className="text-label text-muted-foreground">{t('detail.score')}</div>
                  <div className="mt-0.5 section-title">
                    {detail.score}
                    <span className="text-label font-normal text-muted-foreground">
                      {' '}
                      / {detail.totalScore}
                    </span>
                  </div>
                </div>
                <div className="rounded-md bg-muted/40 px-3 py-2">
                  <div className="text-label text-muted-foreground">{t('detail.correct')}</div>
                  <div className="mt-0.5 section-title text-emerald-600">{detail.correctCount}</div>
                </div>
                <div className="rounded-md bg-muted/40 px-3 py-2">
                  <div className="text-label text-muted-foreground">{t('detail.wrong')}</div>
                  <div className="mt-0.5 section-title text-red-600">{detail.wrongCount}</div>
                </div>
                <div className="rounded-md bg-muted/40 px-3 py-2">
                  <div className="text-label text-muted-foreground">{t('detail.unanswered')}</div>
                  <div className="mt-0.5 section-title">{detail.unansweredCount}</div>
                </div>
              </div>
              <div className="max-h-[40vh] overflow-y-auto rounded-lg border border-line-container">
                <table className="w-full text-body">
                  <thead className="sticky top-0 z-10 bg-muted/50 text-left text-label text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">{t('detail.question')}</th>
                      <th className="px-3 py-2 font-medium">{t('detail.score')}</th>
                      <th className="px-3 py-2 font-medium">{t('detail.resultCol')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.details.map((d: ExamResultDetail) => (
                      <tr key={d.questionId} className="hover:bg-muted/30">
                        <td className="px-3 py-2">{d.title}</td>
                        <td className="px-3 py-2">{d.score}</td>
                        <td className="px-3 py-2">
                          <Badge
                            variant="outline"
                            className={cn(
                              'h-auto border-transparent hover:bg-transparent',
                              cn(
                                'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
                                d.isCorrect
                                  ? 'bg-emerald-500/10 text-emerald-600'
                                  : 'bg-red-500/10 text-red-600',
                              ),
                            )}
                          >
                            {d.isCorrect ? t('detail.correctLabel') : t('detail.wrongLabel')}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
