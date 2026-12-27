// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Loading } from '@ihui/ui-react'
import { toast } from '@/components/common/Toaster'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { jsonLdHtml } from '@/lib/seo/json-ld'
import { apiOrThrow } from '@/lib/api'
import { navigateBackOr } from '@/lib/browser-back'
import { useAuth } from '@/hooks/use-auth'
import { useConfirm } from '@/hooks/use-confirm'
import { fetchAsk, fetchAskAnswers } from '../../_shared/api'
import { totalPagesOf } from '../../_shared/format'
import { LoginRequiredCard } from '../../_shared/ui'
import type { CommunityAnswer } from '../../_shared/types'
import { AskQuestionCard } from './AskQuestionCard'
import { AskAnswersPanel } from './AskAnswersPanel'
import { AskAnswerForm } from './AskAnswerForm'
import { AskDetailErrorView, AskDetailHeader, buildAskJsonLd } from './AskDetailChrome'

const ANSWERS_PAGE_SIZE = 20

export default function AskDetailPage() {
  const t = useTranslations('askDetail')
  const tc = useTranslations('common')
  const locale = useLocale()
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const qc = useQueryClient()
  const { user, isAuthenticated } = useAuth()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const askId = params.id

  const [page, setPage] = React.useState(1)
  const [content, setContent] = React.useState('')
  const [formError, setFormError] = React.useState<string | null>(null)

  const {
    data: askData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['ask', askId],
    queryFn: () => fetchAsk(askId),
    enabled: !!askId,
  })

  const {
    data: answersData,
    isLoading: answersLoading,
    error: answersError,
    refetch: refetchAnswers,
  } = useQuery({
    queryKey: ['ask-answers', askId, page],
    queryFn: () => fetchAskAnswers(askId, { page, pageSize: ANSWERS_PAGE_SIZE }),
    enabled: !!askId,
    placeholderData: (prev) => prev,
  })

  const refreshAnswers = React.useCallback(() => {
    void qc.invalidateQueries({ queryKey: ['ask-answers', askId] })
    void qc.invalidateQueries({ queryKey: ['ask', askId] })
  }, [qc, askId])

  const answerMut = useMutation({
    mutationFn: (payload: { content: string }) =>
      apiOrThrow<{ answer: CommunityAnswer }>(`/api/asks/${encodeURIComponent(askId)}/answers`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setContent('')
      setFormError(null)
      refreshAnswers()
    },
    onError: (e: Error) => setFormError(toUserFriendlyMessage(e)),
  })

  const acceptMut = useMutation({
    mutationFn: (answerId: string) =>
      apiOrThrow<{ answer: unknown }>(`/api/asks/answers/${encodeURIComponent(answerId)}/accept`, {
        method: 'POST',
      }),
    onSuccess: () => {
      toast.success(t('acceptSuccess'))
      refreshAnswers()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const removeAnswerMut = useMutation({
    mutationFn: (answerId: string) =>
      apiOrThrow<{ id: string; deleted: boolean }>(
        `/api/asks/answers/${encodeURIComponent(answerId)}`,
        { method: 'DELETE' },
      ),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      refreshAnswers()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const removeAskMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ id: string; deleted: boolean }>(`/api/asks/${encodeURIComponent(askId)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      void qc.invalidateQueries({ queryKey: ['asks'] })
      router.push('/community/asks')
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const ask = askData?.ask
  const answers = answersData?.list ?? []
  const totalAnswers = answersData?.total ?? ask?.answerCount ?? 0
  const totalPages = totalPagesOf(totalAnswers, ANSWERS_PAGE_SIZE)
  const isOwner = !!ask && !!user?.id && ask.userId === user.id

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {tc('loading')}
      </div>
    )
  }

  if (error || !ask) {
    return (
      <AskDetailErrorView
        error={error}
        onBack={() => navigateBackOr(router, '/community/asks')}
        onRetry={() => void refetch()}
      />
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    const trimmed = content.trim()
    if (!trimmed) {
      setFormError(t('empty'))
      return
    }
    answerMut.mutate({ content: trimmed })
  }

  const handleDeleteAsk = async () => {
    const ok = await confirm({
      title: t('deleteQuestion'),
      description: t('confirmDeleteQuestion'),
      confirmText: tc('delete'),
      cancelText: tc('cancel'),
      variant: 'destructive',
    })
    if (ok) removeAskMut.mutate()
  }

  const handleDeleteAnswer = async (answerId: string) => {
    const ok = await confirm({
      title: t('deleteAnswer'),
      description: t('confirmDeleteAnswer'),
      confirmText: tc('delete'),
      cancelText: tc('cancel'),
      variant: 'destructive',
    })
    if (ok) removeAnswerMut.mutate(answerId)
  }

  const askJsonLd = buildAskJsonLd(ask, locale)

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
      <script
        type="application/ld+json"
        // 安全转义:JSON.stringify 不转义 `<`,含 `</script>` 的用户输入会提前闭合脚本标签导致存储型 XSS
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(askJsonLd) }}
      />
      <AskDetailHeader
        askId={ask.id}
        isOwner={isOwner}
        isDeleting={removeAskMut.isPending}
        onDelete={() => void handleDeleteAsk()}
        onBack={() => navigateBackOr(router, '/community/asks')}
      />

      <AskQuestionCard ask={ask} totalAnswers={totalAnswers} />

      <AskAnswersPanel
        answers={answers}
        totalAnswers={totalAnswers}
        answersLoading={answersLoading}
        answersError={answersError}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        onRetry={() => void refetchAnswers()}
        isOwner={isOwner}
        askResolved={ask.isResolved}
        userId={user?.id}
        onAccept={(answerId) => acceptMut.mutate(answerId)}
        onDelete={(answerId) => void handleDeleteAnswer(answerId)}
        acceptPending={acceptMut.isPending}
        acceptVariables={acceptMut.variables}
        removePending={removeAnswerMut.isPending}
      />

      {isAuthenticated ? (
        <AskAnswerForm
          content={content}
          onChange={setContent}
          onSubmit={handleSubmit}
          formError={formError}
          isPending={answerMut.isPending}
        />
      ) : (
        <LoginRequiredCard
          title={t('answerAsGuest')}
          hint={t('answerAsGuestHint')}
          actionLabel={tc('login')}
        />
      )}
      <ConfirmDialogRenderer />
    </div>
  )
}
