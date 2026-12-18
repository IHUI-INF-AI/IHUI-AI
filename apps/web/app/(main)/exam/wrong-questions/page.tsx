// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  WrongQuestionsScreen,
  type WrongQuestionExplanation,
  type WrongQuestionFilter,
  type WrongQuestionItem,
  type WrongQuestionStats,
} from '@ihui/rn-app/pilot'
import {
  explainWrongQuestion,
  getWrongQuestionStats,
  listWrongQuestions,
  resolveWrongQuestion,
} from '@ihui/api-client'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'

const PAGE_SIZE = 10

interface RawWrongQuestion {
  id: string
  questionId: string
  questionTitle: string | null
  paperTitle: string | null
  wrongCount: number
  isMastered: boolean
  createdAt: string
}

interface WrongQuestionListData {
  list: RawWrongQuestion[]
  total: number
  page: number
  pageSize: number
}

/**
 * 错题本：共享屏 WrongQuestionsScreen 的 Web 承载器。
 * 2026-12-07 收编：原 366 行表格版改为共享屏，补了 examId 输入槽
 * （屏此前只有三档筛选），统计/筛选/AI 讲解/标记已掌握全部由屏渲染。
 */
export default function WrongQuestionsPage() {
  const t = useTranslations()
  const router = useRouter()
  const locale = useLocale()
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()
  const qc = useQueryClient()

  const [examId, setExamId] = React.useState('')
  const [filter, setFilter] = React.useState<WrongQuestionFilter>('all')
  const [page, setPage] = React.useState(1)
  const [explanation, setExplanation] = React.useState<WrongQuestionExplanation | null>(null)

  const dateFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    [locale],
  )

  const statsQ = useQuery({
    queryKey: ['exam', 'wrong-questions', 'stats'],
    queryFn: async () => {
      const r = await getWrongQuestionStats<{ stats: WrongQuestionStats }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  const listQ = useQuery({
    queryKey: ['exam', 'wrong-questions', 'list', examId, filter, page],
    queryFn: async (): Promise<WrongQuestionListData> => {
      const r = await listWrongQuestions<WrongQuestionListData>({
        page,
        pageSize: PAGE_SIZE,
        ...(examId.trim() ? { examId: examId.trim() } : {}),
        ...(filter === 'unresolved' ? { isResolved: 'false' } : {}),
        ...(filter === 'resolved' ? { isResolved: 'true' } : {}),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  const resolveMut = useMutation({
    mutationFn: async (questionId: string) => {
      const r = await resolveWrongQuestion(questionId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success(t('exam.wrongQuestions.markSuccess'))
      qc.invalidateQueries({ queryKey: ['exam', 'wrong-questions'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const explainMut = useMutation({
    mutationFn: async (item: WrongQuestionItem) => {
      const r = await explainWrongQuestion<{ explanation: string; cached: boolean }>(
        item.questionId,
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (d, item) => {
      setExplanation({
        title: item.questionTitle || item.paperTitle || item.questionId,
        text: d.explanation,
      })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const items: WrongQuestionItem[] = (listQ.data?.list ?? []).map((row) => ({
    id: row.id,
    questionId: row.questionId,
    questionTitle: row.questionTitle,
    paperTitle: row.paperTitle,
    wrongCount: row.wrongCount,
    isMastered: row.isMastered,
    createdAtText: (() => {
      const d = new Date(row.createdAt)
      return Number.isNaN(d.getTime()) ? row.createdAt : dateFmt.format(d)
    })(),
  }))

  return (
    <WrongQuestionsScreen
      t={t}
      stats={statsQ.data?.stats ?? null}
      filter={filter}
      items={items}
      total={listQ.data?.total ?? 0}
      loading={!allow ? false : listQ.isLoading}
      failed={!!listQ.error && !listQ.isLoading}
      resolvingId={resolveMut.isPending ? (resolveMut.variables ?? null) : null}
      explainingId={explainMut.isPending ? (explainMut.variables?.questionId ?? null) : null}
      explanation={explanation}
      onFilterChange={(next) => {
        setFilter(next)
        setPage(1)
      }}
      onRetry={() => void listQ.refetch()}
      onLoadMore={() => setPage((p) => p + 1)}
      onResolve={(item) => resolveMut.mutate(item.questionId)}
      onExplain={(item) => explainMut.mutate(item)}
      onCloseExplanation={() => setExplanation(null)}
      onBack={() => router.push('/exam')}
      examId={examId}
      examIdPlaceholder={t('wrongQuestions.examIdPlaceholder')}
      onExamIdChange={(v) => {
        setExamId(v)
        setPage(1)
      }}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
