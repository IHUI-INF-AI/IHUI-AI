// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, CheckCircle2, Eye, Loader2, MessageSquare, Pencil, Send, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button, Card, CardContent, CardHeader, CardTitle, Textarea } from '@ihui/ui-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { cn } from '@/lib/utils'
import { generateArticleSchema } from '@/lib/seo/schema-article'
import { jsonLdHtml } from '@/lib/seo/json-ld'
import { apiOrThrow } from '@/lib/api'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuth } from '@/hooks/use-auth'
import { useConfirm } from '@/hooks/use-confirm'
import { fetchAsk, fetchAskAnswers } from '../../_shared/api'
import { formatCommunityDate, totalPagesOf } from '../../_shared/format'
import { CommunityPager, LoginRequiredCard } from '../../_shared/ui'
import type { CommunityAnswer } from '../../_shared/types'

const ANSWERS_PAGE_SIZE = 20

export default function AskDetailPage() {
  const t = useTranslations('askDetail')
  const ta = useTranslations('asks')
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
      apiOrThrow<{ answer: unknown }>(
        `/api/asks/answers/${encodeURIComponent(answerId)}/accept`,
        { method: 'POST' },
      ),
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
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {tc('loading')}
      </div>
    )
  }

  if (error || !ask) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
        <Button variant="ghost" size="sm" onClick={() => router.back()}>
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          {tc('back')}
        </Button>
        {error ? (
          <ErrorState
            message={toUserFriendlyMessage(error)}
            onRetry={() => void refetch()}
            retryLabel={tc('retry')}
          />
        ) : (
          <Empty icon={MessageSquare} title={t('empty')} />
        )}
      </div>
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

  const askJsonLd = generateArticleSchema({
    headline: ask.title,
    description: ask.content?.slice(0, 160) || ask.title,
    url: `https://www.aizhs.top/community/asks/${ask.id}`,
    datePublished: ask.createdAt,
    authorName: ask.authorName || '智汇 AI 社区',
    keywords: ask.tags && ask.tags.length > 0 ? ask.tags : ['IHUI AI', '问答'],
    articleBody: ask.content?.slice(0, 5000) || '',
    articleSection: '社区问答',
    inLanguage: locale === 'zh-TW' ? 'zh-TW' : 'zh-CN',
  })

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
      <script
        type="application/ld+json"
        // 安全转义:JSON.stringify 不转义 `<`,含 `</script>` 的用户输入会提前闭合脚本标签导致存储型 XSS
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(askJsonLd) }}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={() => router.back()}>
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          {tc('back')}
        </Button>
        {isOwner ? (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/community/asks/edit/${ask.id}`}>
                <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                {t('editQuestion')}
              </Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleDeleteAsk()}
              disabled={removeAskMut.isPending}
            >
              {removeAskMut.isPending ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              )}
              {t('deleteQuestion')}
            </Button>
          </div>
        ) : null}
      </div>

      {/* 问题 */}
      <Card>
        <CardHeader className="p-3">
          <div className="flex items-start justify-between gap-3">
            <CardTitle className="text-heading">{ask.title}</CardTitle>
            <span
              className={cn(
                'flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                ask.isResolved
                  ? 'bg-emerald-500/10 text-emerald-600'
                  : 'bg-amber-500/10 text-amber-600',
              )}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {ask.isResolved ? t('accepted') : ta('unresolved')}
            </span>
          </div>
          {ask.content && (
            <p className="mt-2 whitespace-pre-wrap text-body text-muted-foreground">{ask.content}</p>
          )}
          {ask.tags && ask.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {ask.tags.map((tag: string) => (
                <span
                  key={tag}
                  className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
            {ask.authorName && <span>{ask.authorName}</span>}
            <span>{formatCommunityDate(ask.createdAt, locale)}</span>
            <span className="flex items-center gap-1">
              <MessageSquare className="h-3.5 w-3.5" />
              {t('answersTotal', { count: totalAnswers })}
            </span>
            <span className="flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" />
              {t('views', { count: ask.viewCount })}
            </span>
          </div>
        </CardHeader>
      </Card>

      {/* 回答列表 */}
      <div className="space-y-3">
        <h2 className="section-title">{t('answersTotal', { count: totalAnswers })}</h2>
        {answersLoading ? (
          <div className="empty-state-center">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {tc('loading')}
          </div>
        ) : answersError ? (
          <ErrorState
            dense
            message={toUserFriendlyMessage(answersError)}
            onRetry={() => void refetchAnswers()}
            retryLabel={tc('retry')}
          />
        ) : answers.length === 0 ? (
          <Empty icon={MessageSquare} title={t('empty')} />
        ) : (
          <>
            <div className="space-y-2">
              {answers.map((a: CommunityAnswer) => {
                const canAccept = isOwner && !a.isAccepted && !ask.isResolved
                const isMine = !!user?.id && a.userId === user.id
                return (
                  <Card key={a.id}>
                    <CardContent className="p-3 min-[640px]:p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {a.isAccepted ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-label font-medium text-emerald-600">
                            <CheckCircle2 className="h-3 w-3" />
                            {t('accepted')}
                          </span>
                        ) : (
                          <span />
                        )}
                        <div className="flex items-center gap-2">
                          {canAccept ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => acceptMut.mutate(a.id)}
                              disabled={acceptMut.isPending}
                            >
                              {acceptMut.isPending && acceptMut.variables === a.id ? (
                                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <CheckCircle2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              {t('accept')}
                            </Button>
                          ) : null}
                          {isMine ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void handleDeleteAnswer(a.id)}
                              disabled={removeAnswerMut.isPending}
                            >
                              <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                              {t('deleteAnswer')}
                            </Button>
                          ) : null}
                        </div>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-body">{a.content}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-label text-muted-foreground">
                        {a.authorName && <span>{a.authorName}</span>}
                        <span>{formatCommunityDate(a.createdAt, locale)}</span>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
            <CommunityPager
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              labels={{
                prev: tc('prevPage'),
                next: tc('nextPage'),
                info: tc('pageOf', { page, total: totalPages }),
              }}
            />
          </>
        )}
      </div>

      {/* 提交回答 */}
      {isAuthenticated ? (
        <form onSubmit={handleSubmit} className="space-y-3">
          <h2 className="section-title">{ta('answerQuestion')}</h2>
          {formError && <div className="form-error">{formError}</div>}
          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={4}
            placeholder={ta('contentPlaceholder')}
            className="flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
          />
          <Button type="submit" disabled={answerMut.isPending}>
            {answerMut.isPending ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Send className="mr-1.5 h-4 w-4" />
            )}
            {tc('submit')}
          </Button>
        </form>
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