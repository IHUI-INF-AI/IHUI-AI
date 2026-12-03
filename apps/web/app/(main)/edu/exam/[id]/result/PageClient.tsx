// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, Check, X, Loader2, Award, RotateCcw } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { cn } from '@/lib/utils'
import { AiAlert } from '@/components/ai/ai-assist'

interface QuestionResult {
  questionId: string
  title: string
  correct: boolean
  score: number
  myAnswer?: string
  correctAnswer?: string
}
interface ExamResult {
  score: number
  totalScore: number
  passed: boolean
  duration: number
  submittedAt: string
  results: QuestionResult[]
}

interface ApiExamResult {
  score: number
  totalScore: number
  isPassed: boolean
  duration: number
  submittedAt: string
  details: Array<{
    questionId: string
    title: string
    userAnswer: string | string[] | null
    correctAnswer: string | string[] | null
    isCorrect: boolean
    score: number
    analysis?: string | null
  }>
}

const answerText = (v: string | string[] | null) =>
  Array.isArray(v) ? v.join('、') : (v ?? undefined)

export default function EduExamResultPage() {
  const t = useTranslations('eduExamResultPage')
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const searchParams = useSearchParams()
  const recordId = searchParams.get('recordId')
  const locale = useLocale()

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['edu', 'exam', id, 'result', recordId],
    // 结果按答题记录取，标准端点是 /api/exam/records/:recordId；
    // 旧实现误调 /api/edu/exam/:id/result（后端不存在该路由），且把试卷 ID 当成记录 ID。
    queryFn: () =>
      apiOrThrow<ApiExamResult>(`/api/exam/records/${recordId}`).then((d): ExamResult => ({
        score: d.score,
        totalScore: d.totalScore,
        passed: d.isPassed,
        duration: d.duration,
        submittedAt: d.submittedAt,
        results: (d.details ?? []).map((item) => ({
          questionId: item.questionId,
          title: item.title,
          correct: item.isCorrect,
          score: item.score,
          myAnswer: answerText(item.userAnswer),
          correctAnswer: answerText(item.correctAnswer),
        })),
      })),
    enabled: allow && !!recordId,
  })

  const dateFmt = new Intl.DateTimeFormat(locale, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const fmt = (v: string) => {
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? '-' : dateFmt.format(d)
  }

  if (!allow)
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => router.push('/edu/exam')}
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </button>
        <AuthGatePrompt message="请先登录后查看考试成绩" />
      </div>
    )

  if (!recordId)
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => router.push('/edu/exam')}
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </button>
        <Alert variant="info" description="缺少答题记录参数，请从考试列表重新进入" />
      </div>
    )

  if (isLoading)
    return (
      <div className="flex items-center justify-center py-8 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t('loading')}
      </div>
    )

  if (error || !data) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => router.push('/edu/exam')}
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </button>
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.[id].result.error' }}
          variant="danger"
          description={(error as Error)?.message ?? t('notExists')}
        />
      </div>
    )
  }

  const result = data
  const correctCount = result.results.filter((r: QuestionResult) => r.correct).length

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <Link
        href="/edu/exam"
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      <Card>
        <CardHeader className="text-center">
          <div
            className={cn(
              'mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl',
              result.passed
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                : 'bg-destructive/10 text-destructive',
            )}
          >
            {result.passed ? <Check className="h-7 w-7" /> : <X className="h-7 w-7" />}
          </div>
          <CardTitle className="text-display">
            {t('totalScore', { score: result.score, total: result.totalScore })}
          </CardTitle>
          <p
            className={cn(
              'text-body font-medium',
              result.passed ? 'text-emerald-600 dark:text-emerald-500' : 'text-destructive',
            )}
          >
            {result.passed ? t('passed') : t('failed')}
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 min-[640px]:grid-cols-3 gap-4 text-center text-body">
            <div>
              <p className="text-muted-foreground">{t('correct')}</p>
              <p className="text-lg font-bold text-emerald-600 dark:text-emerald-500">
                {correctCount}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">{t('wrong')}</p>
              <p className="text-lg font-bold text-destructive">
                {result.results.length - correctCount}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">{t('duration')}</p>
              <p className="text-lg font-bold">{t('minutes', { n: result.duration })}</p>
            </div>
          </div>
          <p className="text-center text-label text-muted-foreground">
            {t('submittedAt', { time: fmt(result.submittedAt) })}
          </p>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Award className="h-5 w-5 text-primary" />
          {t('detail')}
        </h2>
        <div className="space-y-2">
          {result.results.map((r: QuestionResult, i: number) => (
            <div key={r.questionId} className="rounded-md border p-3 text-body">
              <div className="flex items-start justify-between gap-2">
                <span className="flex items-center gap-2">
                  {r.correct ? (
                    <Check className="h-4 w-4 shrink-0 text-emerald-500" />
                  ) : (
                    <X className="h-4 w-4 shrink-0 text-destructive" />
                  )}
                  <span className="text-muted-foreground">
                    {i + 1}. {r.title}
                  </span>
                </span>
                <span className="shrink-0 text-label text-muted-foreground">
                  {t('score', { n: r.score })}
                </span>
              </div>
              {!r.correct && (
                <div className="mt-2 space-y-1 pl-6 text-label">
                  {r.myAnswer && (
                    <p className="text-destructive">{t('yourAnswer', { answer: r.myAnswer })}</p>
                  )}
                  {r.correctAnswer && (
                    <p className="text-emerald-600 dark:text-emerald-500">
                      {t('correctAnswer', { answer: r.correctAnswer })}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="flex justify-center gap-3">
        <Button asChild variant="outline">
          <Link href="/edu/exam">
            <RotateCcw className="h-4 w-4" />
            {t('backList')}
          </Link>
        </Button>
        <Button asChild>
          <Link href={`/edu/exam/${id}`}>{t('retry')}</Link>
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
