// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import Link from 'next/link'
import { useQuery, useMutation } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'
import { ChevronLeft } from 'lucide-react'
import { eduApi, fetchAllExams } from '@/lib/edu'
import { getExamById, startExam, submitExamRecord } from '@ihui/api-client'
import { Loading, Button } from '@ihui/ui-react'

import type { Paper, Question } from './types'
import { ProgrammingSelector } from './ProgrammingSelector'
import { ProgrammingQuestion } from './ProgrammingQuestion'
import { ProgrammingEditor } from './ProgrammingEditor'
import { PageShell } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ErrorState } from '@/components/common/ErrorState'

function ProgrammingContent() {
  const t = useTranslations('admin.edu.answer.programming')
  const [paperId, setPaperId] = React.useState('')
  const [qIdx, setQIdx] = React.useState(0)
  const [lang, setLang] = React.useState('javascript')
  const [code, setCode] = React.useState('')
  const [recordId, setRecordId] = React.useState<string | null>(null)
  const [runResult, setRunResult] = React.useState<{ pass: boolean; output: string } | null>(null)

  const { data: papersData, error: papersError, refetch: refetchPapers } = useQuery({
    queryKey: ['edu', 'answer', 'prog', 'papers'],
    queryFn: () => fetchAllExams<Paper>().then((list) => ({ list })),
    retry: false,
  })
  const papers = (papersData?.list ?? []).filter((p) => p.isPublished)

  const { data: questionsData, isLoading, error: questionsError, refetch: refetchQuestions } = useQuery({
    queryKey: ['edu', 'answer', 'prog', 'questions', paperId],
    queryFn: async () => {
      const r = await getExamById(paperId)
      if (!r.success) throw new Error(r.error)
      return ((r.data.questions ?? []) as unknown as Question[]).filter(
        (q) => q.type === 'programming',
      )
    },
    enabled: !!paperId,
    retry: false,
  })
  const questions = questionsData ?? []
  const current = questions[qIdx]
  const loadError = papersError ?? questionsError

  const startMut = useMutation({
    mutationFn: async () => {
      const r = await startExam<{ record: { id: string } }>(paperId)
      return unwrapApiResult(r)
    },
    onSuccess: (d) => {
      setRecordId(d.record.id)
      toast.success(t('started'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const runMut = useMutation({
    mutationFn: () =>
      eduApi<{ pass: boolean; output: string; expected?: string }>(
        `/api/admin/edu/answer/run-code`,
        { method: 'POST', body: JSON.stringify({ language: lang, code, questionId: current?.id }) },
      ),
    onSuccess: (d) => {
      setRunResult({ pass: d.pass, output: d.output ?? '' })
      toast[d.pass ? 'success' : 'error'](d.pass ? t('passedTest') : t('notPassed'))
    },
    onError: (e: Error) => {
      setRunResult({ pass: false, output: toUserFriendlyMessage(e) })
      toast.error(toUserFriendlyMessage(e))
    },
  })

  const submitMut = useMutation({
    mutationFn: async () => {
      const answer = { language: lang, code }
      const r = await submitExamRecord(recordId ?? '', {
        answers: [{ questionId: current?.id ?? '', answer }],
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(t('submitted'))
      if (qIdx < questions.length - 1) {
        setQIdx(qIdx + 1)
        setCode('')
        setRunResult(null)
      }
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  return (
    <PageShell className="space-y-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu">
            <ChevronLeft className="h-4 w-4" />
            {t('back')}
          </Link>
        </Button>
      </div>

      <ProgrammingSelector
        papers={papers}
        paperId={paperId}
        lang={lang}
        questions={questions}
        recordId={recordId}
        onPaperChange={(v) => {
          setPaperId(v)
          setQIdx(0)
          setRecordId(null)
          setCode('')
          setRunResult(null)
        }}
        onLangChange={setLang}
        onStart={() => startMut.mutate()}
        startPending={startMut.isPending}
      />

      {loadError ? (
        <ErrorState
          dense
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(loadError)}
          onRetry={() => {
            if (papersError) void refetchPapers()
            if (questionsError) void refetchQuestions()
          }}
          retryLabel={t('retry')}
        />
      ) : null}

      {recordId && !loadError && (
        <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-2">
          <ProgrammingQuestion
            current={current}
            qIdx={qIdx}
            questions={questions}
            isLoading={isLoading}
            onPrev={() => {
              setQIdx(qIdx - 1)
              setCode('')
              setRunResult(null)
            }}
            onNext={() => {
              setQIdx(qIdx + 1)
              setCode('')
              setRunResult(null)
            }}
          />
          <ProgrammingEditor
            code={code}
            onCodeChange={setCode}
            lang={lang}
            current={current}
            onRun={() => runMut.mutate()}
            onSubmit={() => {
              void confirmDialog({ title: t('confirmSubmit') }).then((ok) => {
                if (ok) submitMut.mutate()
              })
            }}
            runPending={runMut.isPending}
            submitPending={submitMut.isPending}
            runResult={runResult}
          />
        </div>
      )}
    </PageShell>
  )
}

export default function EduAnswerProgrammingPage() {
  const t = useTranslations('admin.edu.answer.programming')
  return (
    <React.Suspense
      fallback={
        <div role="status" className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      }
    >
      <ProgrammingContent />
    </React.Suspense>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
