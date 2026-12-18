// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { ArrowLeft, Loader2, MessageSquare, Eye, CheckCircle2, Send } from 'lucide-react'

import { createAnswer, getAnswers, getAskById } from '@ihui/api-client'
import { Button, Card, CardContent, CardHeader, CardTitle, Textarea } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { generateArticleSchema } from '@/lib/seo/schema-article'
import { jsonLdHtml } from '@/lib/seo/json-ld'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface AskDetail {
  id: string
  title: string
  content?: string | null
  tags?: string[] | null
  answerCount: number
  viewCount: number
  isResolved: boolean
  authorName?: string | null
  createdAt: string
}

interface AnswerItem {
  id: string
  content: string
  authorName?: string | null
  isAccepted: boolean
  createdAt: string
}

interface AnswersData {
  list: AnswerItem[]
  total: number
  page: number
  pageSize: number
}

export default function AskDetailPage() {
  const t = useTranslations('asks')
  const tc = useTranslations('common')
  const locale = useLocale()
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const qc = useQueryClient()

  const {
    data: askData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['ask', params.id],
    queryFn: async () => {
      const r = await getAskById(params.id)
      if (!r.success) throw new Error(r.error)
      return r.data as unknown as { ask: AskDetail }
    },
    enabled: !!params.id,
  })

  const {
    data: answersData,
    isLoading: answersLoading,
    error: answersError,
    refetch: refetchAnswers,
  } = useQuery({
    queryKey: ['ask-answers', params.id],
    queryFn: async (): Promise<AnswersData> => {
      const r = await getAnswers(params.id, { page: 1, pageSize: 10 })
      if (!r.success) throw new Error(r.error)
      return r.data as unknown as AnswersData
    },
    enabled: !!params.id,
  })

  const [content, setContent] = React.useState('')
  const [formError, setFormError] = React.useState<string | null>(null)

  const answerMut = useMutation({
    mutationFn: async (payload: { content: string }): Promise<{ answer: AnswerItem }> => {
      const r = await createAnswer(params.id, payload)
      if (!r.success) throw new Error(r.error)
      return r.data as unknown as { answer: AnswerItem }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ask-answers', params.id] })
      qc.invalidateQueries({ queryKey: ['ask', params.id] })
      setContent('')
      setFormError(null)
    },
    onError: (e: Error) => setFormError(e.message),
  })

  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  const ask = askData?.ask
  const answers = answersData?.list ?? []

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t('loading')}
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
            message={(error as Error).message || tc('loadFailed')}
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
    if (!content.trim()) {
      setFormError(t('required'))
      return
    }
    answerMut.mutate({ content: content.trim() })
  }

  // 2026-08-02 P0-5 GEO 强化:Article JSON-LD 注入(问答页,客户端渲染,Googlebot 2024+ 可解析)
  const askJsonLd = ask
    ? generateArticleSchema({
        headline: ask.title,
        description: ask.content?.slice(0, 160) || ask.title,
        url: `https://www.aizhs.top/asks/${ask.id}`,
        datePublished: ask.createdAt,
        authorName: ask.authorName || '智汇 AI 社区',
        keywords: ask.tags && ask.tags.length > 0 ? ask.tags : ['IHUI AI', '问答'],
        articleBody: ask.content?.slice(0, 5000) || '',
        articleSection: '社区问答',
        inLanguage: locale === 'zh-TW' ? 'zh-TW' : 'zh-CN',
      })
    : null

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
      {askJsonLd ? (
        <script
          type="application/ld+json"
          // 安全转义:JSON.stringify 不转义 `<`,含 `</script>` 的用户输入会提前闭合脚本标签导致存储型 XSS
          dangerouslySetInnerHTML={{ __html: jsonLdHtml(askJsonLd) }}
        />
      ) : null}
      <Button variant="ghost" size="sm" onClick={() => router.back()}>
        <ArrowLeft className="mr-1.5 h-4 w-4" />
        {tc('back')}
      </Button>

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
              {ask.isResolved ? t('resolved') : t('unresolved')}
            </span>
          </div>
          {ask.content && (
            <p className="mt-2 whitespace-pre-wrap text-body text-muted-foreground">
              {ask.content}
            </p>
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
          <div className="mt-3 flex items-center gap-4 text-label text-muted-foreground">
            {ask.authorName && <span>{ask.authorName}</span>}
            <span>{dateFmt.format(new Date(ask.createdAt))}</span>
            <span className="flex items-center gap-1">
              <MessageSquare className="h-3.5 w-3.5" />
              {t('answerCount', { count: ask.answerCount })}
            </span>
            <span className="flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" />
              {t('viewCount', { count: ask.viewCount })}
            </span>
          </div>
        </CardHeader>
      </Card>

      {/* 回答列表 */}
      <div className="space-y-3">
        <h2 className="section-title">
          {tc('answers')}
          <span className="ml-2 text-body font-normal text-muted-foreground">
            ({answers.length})
          </span>
        </h2>
        {answersLoading ? (
          <div className="empty-state-center">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t('loading')}
          </div>
        ) : answersError ? (
          <ErrorState
            dense
            message={(answersError as Error).message || tc('loadFailed')}
            onRetry={() => void refetchAnswers()}
            retryLabel={tc('retry')}
          />
        ) : answers.length === 0 ? (
          <Empty icon={MessageSquare} title={tc('noAnswers')} />
        ) : (
          <div className="space-y-2">
            {answers.map((a: AnswerItem) => (
              <Card key={a.id} className={cn(a.isAccepted && 'border-stroke-success-soft')}>
                <CardContent className="min-[640px]:p-3 p-3">
                  {a.isAccepted && (
                    <span className="mb-2 inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-label font-medium text-emerald-600">
                      <CheckCircle2 className="h-3 w-3" />
                      {tc('accepted')}
                    </span>
                  )}
                  <p className="whitespace-pre-wrap text-body">{a.content}</p>
                  <div className="mt-2 flex items-center gap-3 text-label text-muted-foreground">
                    {a.authorName && <span>{a.authorName}</span>}
                    <span>{dateFmt.format(new Date(a.createdAt))}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* 提交回答 */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <h2 className="section-title">{t('answerQuestion')}</h2>
        {formError && <div className="form-error">{formError}</div>}
        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={4}
          placeholder={t('contentPlaceholder')}
          className="flex w-full rounded-md border border-stroke-default bg-transparent px-3 py-2 text-body shadow-elevation-sm placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus"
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
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
