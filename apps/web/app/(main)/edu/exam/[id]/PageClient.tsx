// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowLeft, Clock, Loader2, ChevronLeft, ChevronRight } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Button, Card, CardContent, TapTarget } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { cn } from '@/lib/utils'
import { AiAlert } from '@/components/ai/ai-assist'

interface Question {
  id: string
  title: string
  type: 'single' | 'multiple'
  options: { key: string; value: string }[]
}
interface ExamDetail {
  id: string
  title: string
  duration: number
  totalScore: number
  passScore: number
  questions: Question[]
}

interface ExamQuestionsResponse {
  exam: Omit<ExamDetail, 'questions'>
  questions: Question[]
}

export default function EduExamTakePage() {
  const t = useTranslations('eduExamPage')
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [answers, setAnswers] = React.useState<Record<string, string[]>>({})
  const [current, setCurrent] = React.useState(0)

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['edu', 'exam', id],
    // 答题页要的是"试卷 + 题目"，标准端点是 /api/exam/papers/:id/questions（返回 { exam, questions }）。
    // 旧实现误调 /api/edu/exam/:id，该端点只返回 { paper }，导致 data.exam 恒为 undefined。
    queryFn: () =>
      apiOrThrow<ExamQuestionsResponse>(`/api/exam/papers/${id}/questions`).then((d) => ({
        ...d.exam,
        questions: (d.questions ?? []).map((q) => ({ ...q, options: q.options ?? [] })),
      })),
    enabled: allow,
  })

  const submitMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ record: { id: string } }>(`/api/edu/exam/${id}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          // 后端 submitExamSchema 要的是 **数组** [{questionId, answer}](.min(1)),
          // 原实现发对象 map ⇒ zod 判 answers 不是数组 ⇒ 交卷永远 400。
          answers: Object.entries(answers).map(([questionId, v]) => ({
            questionId,
            answer: v.length === 1 ? v[0] : v,
          })),
        }),
      }),
    onSuccess: (r) =>
      router.push(`/edu/exam/${id}/result?recordId=${encodeURIComponent(r.record.id)}`),
  })

  if (!allow)
    return (
      <div className="space-y-4">
        <Link
          href="/edu/exam"
          className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </Link>
        <AuthGatePrompt message="请先登录后开始考试" />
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
          ctx={{ channel: 'list', errorCode: 'page.exam.[id].error' }}
          variant="danger"
          description={(error as Error)?.message ?? t('notExists')}
        />
      </div>
    )
  }

  const exam = data
  const questions = exam.questions ?? []
  const q = questions[current]
  const answeredCount = Object.keys(answers).length

  const toggle = (qid: string, key: string, isSingle: boolean) => {
    setAnswers((a) => {
      const cur = a[qid] ?? []
      if (isSingle) return { ...a, [qid]: [key] }
      return {
        ...a,
        [qid]: cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key],
      }
    })
  }

  if (!q) {
    return (
      <div className="space-y-4">
        <Link
          href="/edu/exam"
          className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </Link>
        <Alert variant="info" description={t('noQuestions')} />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link
          href="/edu/exam"
          className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </Link>
        <span className="flex items-center gap-1 text-body text-muted-foreground">
          <Clock className="h-4 w-4" />
          {t('duration', { n: exam.duration })}
        </span>
      </div>

      <div className="flex items-center justify-between text-body">
        <h1 className="text-lg font-semibold">{exam.title}</h1>
        <span className="text-muted-foreground">
          {t('answeredProgress', { answered: answeredCount, total: questions.length })}
        </span>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-4 p-3">
          <p className="text-body font-medium">
            {t('questionProgress', { current: current + 1, total: questions.length })}
            <span className="ml-2 text-label text-muted-foreground">
              {q.type === 'single' ? t('single') : t('multiple')}
            </span>
          </p>
          <p className="text-base">{q.title}</p>
          <div className="space-y-2">
            {q.options.map((opt: { key: string; value: string }) => {
              const selected = (answers[q.id] ?? []).includes(opt.key)
              return (
                <TapTarget
                  key={opt.key}
                  type="button"
                  onClick={() => toggle(q.id, opt.key, q.type === 'single')}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left text-body transition-colors',
                    selected ? 'border-brand-accent-deep bg-primary/5' : 'hover:bg-accent',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-label',
                      selected
                        ? 'border-brand-accent-deep bg-cta text-cta-foreground'
                        : 'text-muted-foreground',
                    )}
                  >
                    {opt.key}
                  </span>
                  <span>{opt.value}</span>
                </TapTarget>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          disabled={current === 0}
          onClick={() => setCurrent((c) => c - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
          {t('prevQuestion')}
        </Button>
        {current < questions.length - 1 ? (
          <Button size="sm" onClick={() => setCurrent((c) => c + 1)}>
            {t('nextQuestion')}
            <ChevronRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button size="sm" disabled={submitMut.isPending} onClick={() => submitMut.mutate()}>
            {submitMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('submit')}
          </Button>
        )}
      </div>
      {submitMut.isError && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.exam.[id].error' }}
          variant="danger"
          description={(submitMut.error as Error)?.message}
        />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
