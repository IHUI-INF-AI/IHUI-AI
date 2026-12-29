// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'

import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowLeft, Star, MessageSquare } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { formatDate } from '@/lib/date-utils'
import { AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Loading, Button, Card, CardContent, CardHeader, CardTitle, Textarea } from '@ihui/ui-react'
import { Avatar } from '@/components/data/Avatar'

interface RateItem {
  id: string
  user?: { id: string; nickname: string; avatar?: string }
  userName?: string
  userAvatar?: string
  rating: number
  content: string
  createdAt?: string
  createTime?: string
}
interface RateListData {
  list: RateItem[]
  total?: number
}

export default function CourseRatePage() {
  const t = useTranslations('learnRatePage')
  const tc = useTranslations('common')
  const tGate = useTranslations('chatHistory')
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const qc = useQueryClient()

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['learn', 'rate', id],
    queryFn: () => apiOrThrow<RateListData>(`/api/learn/${id}/rates`),
    enabled: allow,
  })

  const [rating, setRating] = React.useState(5)
  const [content, setContent] = React.useState('')
  const [hoverRating, setHoverRating] = React.useState(0)

  const submitMut = useMutation({
    mutationFn: () =>
      apiOrThrow(`/api/learn/${id}/rates`, {
        method: 'POST',
        body: JSON.stringify({ rating, content }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['learn', 'rate', id] })
      setContent('')
      setRating(5)
    },
  })

  const list = data?.list ?? []

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!content.trim()) return
    submitMut.mutate()
  }

  if (!ready)
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {tc('loading')}
      </div>
    )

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
        <AuthGatePrompt message={tGate('loginRequired')} />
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
        <ErrorState
          message={t('loadFailed')}
          hint={toFriendlyOr(error, undefined)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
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
        <Star className="h-6 w-6 text-primary" />
        {t('title')}
      </h1>

      {/* 评价表单 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t('formTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <span className="text-body font-medium">{t('rating')}</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Button
                    variant="bare"
                    size="icon-3xs"
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    onMouseEnter={() => setHoverRating(n)}
                    onMouseLeave={() => setHoverRating(0)}
                    className=""
                    aria-label={t('starAriaLabel', { n })}
                  >
                    <Star
                      className={`h-6 w-6 transition-colors ${
                        (hoverRating || rating) >= n
                          ? 'fill-amber-400 text-amber-400'
                          : 'fill-none text-muted-foreground'
                      }`}
                    />
                  </Button>
                ))}
                <span className="ml-2 text-body text-muted-foreground">
                  {t('ratingValue', { rating })}
                </span>
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="rate-content" className="text-body font-medium">
                {t('contentLabel')}
              </label>
              <Textarea
                id="rate-content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={t('contentPlaceholder')}
                rows={4}
                className="w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              />
            </div>
            {submitMut.isError && (
              <p className="text-label text-destructive">{t('submitFailed')}</p>
            )}
            <Button type="submit" disabled={submitMut.isPending || !content.trim()}>
              {submitMut.isPending && <Loading iconOnly size="md" className="h-4 w-4" />}
              {t('submit')}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* 评价列表 */}
      <div className="space-y-3">
        <h2 className="section-title">{t('allRates', { n: list.length })}</h2>
        {list.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8">
            <MessageSquare className="h-8 w-8 text-muted-foreground" />
            <p className="text-body text-muted-foreground">{t('noRates')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {list.map((item) => {
              const name = item.user?.nickname ?? item.userName ?? t('anonymous')
              const avatar = item.user?.avatar ?? item.userAvatar
              const time = formatDate(item.createdAt ?? item.createTime ?? '')
              return (
                <Card key={item.id}>
                  <CardContent className="min-[640px]:p-3 flex items-start gap-3 p-3">
                    <Avatar src={avatar ?? undefined} name={name} size="md" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-body font-medium">{name}</span>
                        {time && <span className="text-label text-muted-foreground">{time}</span>}
                      </div>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`h-3.5 w-3.5 ${
                              item.rating >= n
                                ? 'fill-amber-400 text-amber-400'
                                : 'fill-none text-muted-foreground'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-body text-muted-foreground">{item.content}</p>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
