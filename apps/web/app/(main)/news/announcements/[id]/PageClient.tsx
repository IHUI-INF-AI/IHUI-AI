// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useParams, useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { ArrowLeft, ArrowRight, Megaphone, CheckCheck, Pin } from 'lucide-react'

import { Loading, Badge, Button, Card, CardContent } from '@ihui/ui-react'
import { PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { cn } from '@/lib/utils'
import {
  api,
  ANN_TYPE_BADGE,
  ANN_TYPE_KEY,
  type Announcement,
  type AnnouncementDetail,
} from '@/lib/content'
import { createDateFormatter, formatWithDateFormatter } from '@/lib/date-format'

/** 公告正文 Markdown 栈按需加载,避免 react-markdown/remark 进入公告详情入口包。 */
const MarkdownBody = dynamic(
  () => import('@/components/docs/markdown-body').then((m) => m.MarkdownBody),
  { loading: () => null },
)

interface ListItem extends Announcement {
  isRead?: boolean
}

/** 公告详情（Web 原生版，2026-12-20 收口）。 */
export default function AnnouncementDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const tAnn = useTranslations('announcements')
  const locale = useLocale()
  const qc = useQueryClient()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['announcements', id],
    queryFn: () => api<AnnouncementDetail>(`/api/announcements/${id}`).then((d) => d.announcement),
  })

  const { data: list } = useQuery({
    queryKey: ['announcements'],
    queryFn: () => api<{ list: ListItem[] }>('/api/announcements').then((d) => d.list ?? []),
  })

  const readMut = useMutation({
    mutationFn: () => api<{ ok: boolean }>(`/api/announcements/${id}/read`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['announcements'] }),
  })

  const dateFmt = createDateFormatter(locale, 'longDate')

  const a = data

  const sorted = (list ?? []).slice().sort((x: ListItem, y: ListItem) => {
    if (!!x.isPinned !== !!y.isPinned) return x.isPinned ? -1 : 1
    return new Date(y.publishedAt).getTime() - new Date(x.publishedAt).getTime()
  })
  const idx = a ? sorted.findIndex((x) => x.id === a.id) : -1
  const prev = idx > 0 ? sorted[idx - 1] : undefined
  const next = idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : undefined
  const isRead = a ? list?.find((x) => x.id === a.id)?.isRead : undefined

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <Link
          href="/news/announcements"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {tAnn('backToList')}
        </Link>
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {tAnn('loading')}
        </div>
      </div>
    )
  }

  if (error || !a) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
        <Link
          href="/news/announcements"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {tAnn('backToList')}
        </Link>
        {error ? (
          <ErrorState message={toUserFriendlyMessage(error)} onRetry={() => void refetch()} />
        ) : (
          <div className="rounded-xl bg-muted/40 p-6 text-center text-body text-muted-foreground">
            {tAnn('notFound')}
          </div>
        )}
      </div>
    )
  }

  return (
    <PageShell
      backFallbackHref="/news/announcements"
      className="mx-auto w-full max-w-3xl space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/news/announcements"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {tAnn('backToList')}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="xs"
            variant="ghost"
            className="gap-1 px-2 text-label"
            disabled={isRead || readMut.isPending}
            onClick={() => readMut.mutate()}
          >
            {readMut.isPending ? (
              <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            ) : isRead ? (
              <CheckCheck className="h-3.5 w-3.5" />
            ) : null}
            {isRead ? tAnn('markedRead') : tAnn('markRead')}
          </Button>
          {readMut.isError ? (
            <span className="text-label text-destructive">
              {toUserFriendlyMessage(readMut.error)}
            </span>
          ) : null}
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4 p-4 min-[640px]:p-6">
          <header className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className={cn(
                  'h-auto border-transparent hover:bg-transparent',
                  cn(
                    'rounded-md px-2 py-0.5 text-label font-medium',
                    ANN_TYPE_BADGE[a.type] ?? ANN_TYPE_BADGE.info,
                  ),
                )}
              >
                {tAnn(ANN_TYPE_KEY[a.type] ?? 'types.unknown')}
              </Badge>
              <Megaphone className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              {a.isPinned ? (
                <span className="inline-flex items-center gap-1 text-label text-primary">
                  <Pin className="h-3 w-3" aria-hidden="true" />
                  {tAnn('pinned')}
                </span>
              ) : null}
              <span className="ml-auto text-label text-muted-foreground">
                {tAnn('publishedAt')} {formatWithDateFormatter(a.publishedAt, dateFmt)}
              </span>
            </div>
            <h1 className="text-display font-semibold leading-tight tracking-tight">{a.title}</h1>
          </header>

          <article>
            <MarkdownBody content={a.content} />
          </article>
        </CardContent>
      </Card>

      {prev || next ? (
        <nav className="flex items-stretch gap-3">
          {prev ? (
            <Link
              href={`/news/announcements/${prev.id}`}
              className="group flex-1 rounded-xl bg-card p-3 transition-colors hover:bg-accent/40"
            >
              <span className="flex items-center gap-2">
                <ArrowLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0">
                  <span className="block text-label text-muted-foreground">{tAnn('prev')}</span>
                  <span className="block break-words text-body font-medium group-hover:text-primary">
                    {prev.title}
                  </span>
                </span>
              </span>
            </Link>
          ) : (
            <span className="flex-1" />
          )}
          {next ? (
            <Link
              href={`/news/announcements/${next.id}`}
              className="group flex-1 rounded-lg bg-card p-3 text-right transition-colors hover:bg-accent/40"
            >
              <span className="flex items-center justify-end gap-2">
                <span className="min-w-0">
                  <span className="block text-label text-muted-foreground">{tAnn('next')}</span>
                  <span className="block break-words text-body font-medium group-hover:text-primary">
                    {next.title}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </span>
            </Link>
          ) : (
            <span className="flex-1" />
          )}
        </nav>
      ) : null}

      <Button variant="outline" onClick={() => router.push('/news/announcements')}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {tAnn('backToList')}
      </Button>
    </PageShell>
  )
}
