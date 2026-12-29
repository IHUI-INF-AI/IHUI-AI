// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import Link from 'next/link'
import { createDateFormatter, formatWithDateFormatter } from '@/lib/date-format'
import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { ArrowLeft, Check, X, Award } from 'lucide-react'

import { getMyRecords } from '@ihui/api-client'
import { Loading, Card, CardContent, CardHeader, CardTitle, StatusPill } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface ResultDetail {
  questionId: string
  title: string
  userAnswer: string | string[]
  correctAnswer: string | string[]
  isCorrect: boolean
  score: number
  analysis: string | null
}

interface ExamResult {
  examId: string
  score: number
  totalScore: number
  isPassed: boolean
  correctCount: number
  wrongCount: number
  unansweredCount: number
  duration: number
  submittedAt: string
  details: ResultDetail[]
}

interface RecordsData {
  list: ExamResult[]
  total: number
}

function formatAnswer(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value.join('、') || '—'
  return value || '—'
}

/** 试卷成绩与解析（Web 原生版，2026-12-20 收口）。 */
export default function ExamResultPage() {
  const { id } = useParams<{ id: string }>()
  const t = useTranslations('exam')
  const tc = useTranslations('common')
  const locale = useLocale()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['exam', 'records', 'by-paper', id],
    queryFn: async (): Promise<RecordsData> => {
      const r = await getMyRecords({ examId: id, page: 1, pageSize: 1 })
      if (!r.success) throw new Error(r.error)
      return r.data as unknown as RecordsData
    },
    enabled: !!id,
  })

  const result = data?.list?.[0] ?? null
  const details = result?.details ?? []

  const dateFmt = createDateFormatter(locale, 'yearMonthDayTime')

  const backLink = (
    <Link
      href={`/exam/${id}`}
      className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" />
      {t('back')}
    </Link>
  )

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        {backLink}
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      </div>
    )
  }

  if (error || !result) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
        {backLink}
        {error ? (
          <ErrorState
            message={toFriendlyOr(error, tc('loadFailed'))}
            onRetry={() => void refetch()}
            retryLabel={tc('retry')}
          />
        ) : (
          <Empty icon={Award} title={t('empty')} />
        )}
      </div>
    )
  }

  const statItems = [
    {
      label: t('result.correct'),
      value: result.correctCount,
      className: 'text-emerald-600',
    },
    { label: t('result.wrong'), value: result.wrongCount, className: 'text-destructive' },
    {
      label: t('result.unanswered'),
      value: result.unansweredCount,
      className: 'text-muted-foreground',
    },
    {
      label: t('result.duration'),
      value: t('result.minutes', { n: result.duration }),
      className: '',
    },
  ]

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
      {backLink}

      <Card>
        <CardHeader className="text-center">
          <div
            className={cn(
              'mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl',
              result.isPassed
                ? 'bg-emerald-500/10 text-emerald-600'
                : 'bg-destructive/10 text-destructive',
            )}
          >
            {result.isPassed ? <Check className="h-7 w-7" /> : <X className="h-7 w-7" />}
          </div>
          <CardTitle className="text-display">
            {t('score', { score: result.score, total: result.totalScore })}
          </CardTitle>
          <p
            className={cn(
              'text-body font-medium',
              result.isPassed ? 'text-emerald-600' : 'text-destructive',
            )}
          >
            {result.isPassed ? t('passed') : t('failed')}
          </p>
        </CardHeader>
        <CardContent className="space-y-4 pt-0">
          <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-4">
            {statItems.map((item) => (
              <div key={item.label} className="rounded-xl bg-muted/50 p-3 text-center">
                <p className={cn('text-title font-semibold', item.className)}>{item.value}</p>
                <p className="text-label text-muted-foreground">{item.label}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 text-label text-muted-foreground">
            <Award className="h-3.5 w-3.5" />
            {t('result.submittedAt', {
              time: formatWithDateFormatter(result.submittedAt, dateFmt),
            })}
          </div>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="text-title font-semibold">{t('result.detailsTitle')}</h2>
        {details.length === 0 ? (
          <div className="rounded-xl bg-muted/40 p-6 text-center text-body text-muted-foreground">
            {t('result.detailsEmpty')}
          </div>
        ) : (
          details.map((d, index) => (
            <Card key={`${d.questionId}-${index}`}>
              <CardContent className="space-y-3 p-4 min-[640px]:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="min-w-0 flex-1 text-body font-medium">
                    {index + 1}. {d.title}
                  </h3>
                  <div className="flex items-center gap-2">
                    <StatusPill
                      className={cn(
                        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label',
                        d.isCorrect
                          ? 'bg-emerald-500/10 text-emerald-600'
                          : 'bg-destructive/10 text-destructive',
                      )}
                    >
                      {d.isCorrect ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {d.isCorrect ? t('result.reviewCorrect') : t('result.reviewWrong')}
                    </StatusPill>
                    <span className="text-label text-muted-foreground">
                      {t('result.points', { n: d.score })}
                    </span>
                  </div>
                </div>

                <div className="space-y-1 text-body">
                  <p>
                    <span className="text-muted-foreground">{t('result.yourAnswer')}</span>
                    <span className={d.isCorrect ? '' : 'text-destructive'}>
                      {formatAnswer(d.userAnswer)}
                    </span>
                  </p>
                  <p>
                    <span className="text-muted-foreground">{t('result.correctAnswer')}</span>
                    <span className="text-emerald-600">{formatAnswer(d.correctAnswer)}</span>
                  </p>
                </div>

                {d.analysis ? (
                  <div className="rounded-xl bg-muted/50 p-3 text-body leading-relaxed">
                    <span className="font-medium">{t('result.analysis')}</span>
                    {d.analysis}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
