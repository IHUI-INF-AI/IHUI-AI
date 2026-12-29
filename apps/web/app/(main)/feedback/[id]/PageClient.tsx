// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr, toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowLeft, FileText } from 'lucide-react'
import { Loading } from '@ihui/ui-react'

import { useAuthStore } from '@/stores/auth'
import { api } from '@/lib/feedback'
import type { FeedbackItem, FeedbackStatus, Priority } from './types'
import { FeedbackDetailHeader } from './FeedbackDetailHeader'
import { FeedbackDetailBody } from './FeedbackDetailBody'
import { FeedbackReplyForm } from './FeedbackReplyForm'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

export default function FeedbackDetailPage() {
  const { id } = useParams<{ id: string }>()
  const t = useTranslations('feedback')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const isAdmin = (user?.roleId ?? 0) >= 1

  const {
    data: fb,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['feedbacks', id],
    queryFn: () => api<{ feedback: FeedbackItem }>(`/api/feedbacks/${id}`).then((d) => d.feedback),
  })

  const [status, setStatus] = React.useState<FeedbackStatus>('pending')
  const [priority, setPriority] = React.useState<Priority>('medium')
  const [reply, setReply] = React.useState('')
  const [formError, setFormError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (fb) {
      setStatus(fb.status)
      setPriority(fb.priority)
      setReply(fb.adminReply ?? '')
    }
  }, [fb])

  const replyMut = useMutation({
    mutationFn: () =>
      api<{ feedback: FeedbackItem }>(`/api/admin/feedbacks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, priority, adminReply: reply }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['feedbacks', id] })
      setFormError(null)
    },
    onError: (e: Error) => setFormError(toUserFriendlyMessage(e)),
  })

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  }

  if (error || !fb) {
    return (
      <div className="space-y-4 px-4 py-4">
        <Link
          href="/feedback"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </Link>
        {error ? (
          <ErrorState
            message={toFriendlyOr(error, tc('loadFailed'))}
            onRetry={() => void refetch()}
            retryLabel={tc('retry')}
          />
        ) : (
          <Empty icon={FileText} title={t('notFound')} />
        )}
      </div>
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    replyMut.mutate()
  }

  return (
    <div className="py-4 mx-auto w-full max-w-4xl space-y-4 px-4">
      <FeedbackDetailHeader fb={fb} />
      <FeedbackDetailBody fb={fb} />
      {isAdmin && (
        <FeedbackReplyForm
          status={status}
          setStatus={setStatus}
          priority={priority}
          setPriority={setPriority}
          reply={reply}
          setReply={setReply}
          formError={formError}
          isPending={replyMut.isPending}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
