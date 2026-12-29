// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, ClipboardList, Clock, Upload } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Button, Card, CardContent, Input, Label } from '@ihui/ui-react'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { createDateFormatter } from '@/lib/date-format'

interface HomeworkItem {
  id: string
  title: string
  deadline?: string
  endTime?: string
  status?: number | string
  submitted?: boolean
}
interface HomeworkListData {
  list: HomeworkItem[]
}

/** i18n 静态映射表 — 用于消除 `t(`status.${var}`)` 动态拼接 */
const STATUS_KEY: Record<string, string> = {
  notSubmitted: 'status.notSubmitted',
  submitted: 'status.submitted',
  passApproval: 'status.passApproval',
  failApproval: 'status.failApproval',
}

export default function CourseHomeworkPage() {
  const t = useTranslations('learnHomeworkPage')
  const tHomework = useTranslations('learnHomework')
  const tCommon = useTranslations('common')
  const locale = useLocale()
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const qc = useQueryClient()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [answerUrl, setAnswerUrl] = useState('')
  const [submitError, setSubmitError] = useState<string | null>(null)

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['learn', 'homework', id],
    queryFn: () => apiOrThrow<HomeworkListData>(`/api/learn/${id}/homework`),
    enabled: allow,
  })

  const submitMut = useMutation({
    mutationFn: ({ hwId, url }: { hwId: string; url: string }) =>
      apiOrThrow(`/api/learn/${id}/homework/${hwId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ url }),
      }),
    onSuccess: () => {
      setSelectedId(null)
      setAnswerUrl('')
      setSubmitError(null)
      qc.invalidateQueries({ queryKey: ['learn', 'homework', id] })
    },
    onError: (e: Error) => setSubmitError(toUserFriendlyMessage(e) || tHomework('submitFailed')),
  })

  const startAnswer = (hwId: string) => {
    setSelectedId(hwId)
    setAnswerUrl('')
    setSubmitError(null)
  }

  const cancelAnswer = () => {
    setSelectedId(null)
    setAnswerUrl('')
    setSubmitError(null)
  }

  const handleSubmit = (hwId: string) => {
    const url = answerUrl.trim()
    if (!url) {
      setSubmitError(tHomework('urlRequired'))
      return
    }
    setSubmitError(null)
    submitMut.mutate({ hwId, url })
  }

  const deadlineFmt = createDateFormatter(locale, 'yearMonthDayTime24')

  const formatDeadline = (t?: string) => {
    if (!t) return ''
    const d = new Date(t)
    if (isNaN(d.getTime())) return t
    return deadlineFmt.format(d)
  }

  const statusText = (status?: number | string) => {
    if (status === undefined || status === null) return t('status.notSubmitted')
    if (typeof status === 'number') {
      const numKey = ['notSubmitted', 'submitted', 'passApproval', 'failApproval'][status] as
        'notSubmitted' | 'submitted' | 'passApproval' | 'failApproval'
      return numKey ? t(STATUS_KEY[numKey] ?? 'status.unknown') : t('status.unknown')
    }
    return t(STATUS_KEY[status] ?? 'status.unknown')
  }

  const list = data?.list ?? []

  if (!allow)
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4">
        <Link
          href={`/learn/${id}`}
          className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToCourse')}
        </Link>
        <AuthGatePrompt />
      </div>
    )

  if (isLoading)
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )

  if (error)
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4">
        <Button
          variant="bare"
          size="auto"
          type="button"
          onClick={() => router.push(`/learn/${id}`)}
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToCourse')}
        </Button>
        <div className="form-error-box">{toUserFriendlyMessage(error) ?? t('errorFallback')}</div>
      </div>
    )

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-4xl space-y-4">
      <Link
        href={`/learn/${id}`}
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToCourse')}
      </Link>

      <h1 className="flex items-center gap-2 page-title">
        <ClipboardList className="h-6 w-6 text-primary" />
        {t('title')}
      </h1>

      {list.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
          <ClipboardList className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((item: HomeworkItem) => {
            const deadline = formatDeadline(item.deadline ?? item.endTime)
            const submitted = item.submitted ?? (item.status === 'submitted' || item.status === 1)
            const selected = selectedId === item.id
            const submitting = submitMut.isPending && submitMut.variables?.hwId === item.id
            return (
              <Card key={item.id}>
                <CardContent className="min-[640px]:p-3 flex flex-col gap-3 p-3 min-[640px]:flex-row min-[640px]:items-center min-[640px]:justify-between">
                  <div className="space-y-1.5">
                    <h3 className="text-base font-medium">{item.title}</h3>
                    <div className="flex flex-wrap items-center gap-3 text-label text-muted-foreground">
                      {deadline && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {t('deadlineLabel', { deadline })}
                        </span>
                      )}
                      <span className="rounded px-1.5 py-0.5 bg-muted">
                        {statusText(item.status)}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {submitted ? (
                      <Button size="sm" variant="outline" disabled>
                        {t('submitBtn.submitted')}
                      </Button>
                    ) : selected ? null : (
                      <Button size="sm" onClick={() => startAnswer(item.id)}>
                        <Upload className="h-4 w-4" />
                        {tHomework('answerAction')}
                      </Button>
                    )}
                  </div>
                </CardContent>
                {selected && !submitted ? (
                  <div className="space-y-2 px-3 pb-3 pt-3">
                    <Label htmlFor={`homework-answer-${item.id}`}>{tHomework('answerLabel')}</Label>
                    <Input
                      id={`homework-answer-${item.id}`}
                      value={answerUrl}
                      onChange={(e) => setAnswerUrl(e.target.value)}
                      placeholder={tHomework('answerPlaceholder')}
                      disabled={submitting}
                      aria-invalid={Boolean(submitError)}
                    />
                    {submitError && (
                      <p role="alert" className="text-label text-destructive">
                        {submitError}
                      </p>
                    )}
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={cancelAnswer}
                        disabled={submitting}
                      >
                        {tCommon('cancel')}
                      </Button>
                      <Button size="sm" onClick={() => handleSubmit(item.id)} disabled={submitting}>
                        {submitting ? (
                          <Loading iconOnly size="md" className="h-4 w-4" />
                        ) : (
                          <Upload className="h-4 w-4" />
                        )}
                        {tHomework('submit')}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
