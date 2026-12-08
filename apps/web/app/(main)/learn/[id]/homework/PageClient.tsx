// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import { CourseHomeworkScreen } from '@ihui/rn-app/pilot'

interface HomeworkItem {
  id: string
  title: string
  deadline?: string
  endTime?: string
  description?: string | null
  status?: number | string
  submitted?: boolean
}
interface HomeworkListData {
  list: HomeworkItem[]
}

const messageOf = (e: unknown) => (e instanceof Error ? e.message : e ? String(e) : '')

/**
 * 课程作业承载器:取数 + 提交 + 导航注入,渲染体走共享屏 CourseHomeworkScreen。
 *
 * 2026-12-06 修真相 bug:后端 `POST /learn/:id/homework/:hwId/submit` 的 zod 要求
 * `{ url: 1..3000 字符 }`,旧 Web 页是裸发空 POST ⇒ 恒 400「作业链接不能为空」。
 * 收编后作答链接是显式输入(屏内 answerUrl),提交带 `{url}` 才真能交上。
 */
export default function CourseHomeworkPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const t = useTranslations()
  const qc = useQueryClient()
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [answerUrl, setAnswerUrl] = useState('')
  const [submittingId, setSubmittingId] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState('')

  const { data, isLoading, error } = useQuery({
    queryKey: ['learn', 'homework', id],
    queryFn: () => apiOrThrow<HomeworkListData>(`/api/learn/${id}/homework`),
    enabled: allow,
  })

  const submitMut = useMutation({
    mutationFn: (hwId: string) =>
      apiOrThrow(`/api/learn/${id}/homework/${hwId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ url: answerUrl.trim() }),
      }),
    onSuccess: () => {
      setSubmitError('')
      setAnswerUrl('')
      setSelectedId(null)
      void qc.invalidateQueries({ queryKey: ['learn', 'homework', id] })
    },
    onError: (e: Error) => setSubmitError(e.message),
  })

  const items = useMemo(
    () =>
      (data?.list ?? []).map((item) => {
        const submitted =
          item.submitted ?? (item.status === 'submitted' || item.status === 1) ?? false
        return {
          id: item.id,
          title: item.title,
          description: item.description ?? null,
          dueDate: item.deadline ?? item.endTime ?? null,
          status: typeof item.status === 'number' ? String(item.status) : (item.status ?? null),
          submitted: Boolean(submitted),
        }
      }),
    [data],
  )

  const onSelect = useCallback((itemId: string) => {
    setSelectedId((cur) => (cur === itemId ? null : itemId))
    setSubmitError('')
  }, [])
  const onChangeAnswer = useCallback((v: string) => setAnswerUrl(v), [])
  const onSubmit = useCallback(
    (itemId: string) => {
      setSubmitError('')
      if (!answerUrl.trim()) {
        setSubmitError(t('learnHomework.urlRequired'))
        return
      }
      setSubmittingId(itemId)
      submitMut.mutate(itemId, { onSettled: () => setSubmittingId(null) })
    },
    [answerUrl, submitMut, t],
  )
  const onBack = useCallback(() => router.push(`/learn/${id}`), [router, id])
  const onRetry = useCallback(() => void qc.invalidateQueries({ queryKey: ['learn', 'homework', id] }), [qc, id])

  return (
    <CourseHomeworkScreen
      t={t}
      items={items}
      loading={allow && isLoading}
      error={error ? messageOf(error) : ''}
      selectedId={selectedId}
      answerUrl={answerUrl}
      submittingId={submittingId}
      submitError={submitError}
      onSelect={onSelect}
      onChangeAnswer={onChangeAnswer}
      onSubmit={onSubmit}
      onBack={onBack}
      onRetry={onRetry}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
