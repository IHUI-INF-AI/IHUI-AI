// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import ReactMarkdown from 'react-markdown'
import { Loader2, ArrowLeft, ArrowRight, Megaphone, CheckCheck } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import {
  api,
  markdownComponents,
  ANN_TYPE_BADGE,
  ANN_TYPE_KEY,
  type Announcement,
  type AnnouncementDetail,
} from '@/lib/content'
import { AnnouncementDetailScreen } from '@ihui/rn-app'

interface ListItem extends Announcement {
  isRead?: boolean
}

export default function AnnouncementDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const t = useTranslations()
  const tAnn = useTranslations('announcements')
  const locale = useLocale()
  const qc = useQueryClient()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['announcements', id],
    queryFn: () => api<AnnouncementDetail>(`/api/announcements/${id}`).then((d) => d.announcement),
  })

  // 复用列表缓存，推断上一篇/下一篇
  const { data: list } = useQuery({
    queryKey: ['announcements'],
    queryFn: () => api<{ list: ListItem[] }>('/api/announcements').then((d) => d.list ?? []),
  })

  const readMut = useMutation({
    mutationFn: () => api<{ ok: boolean }>(`/api/announcements/${id}/read`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['announcements'] }),
  })

  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const fmt = (v?: string) => {
    if (!v) return '-'
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? '-' : dateFmt.format(d)
  }

  const a = data

  // 列表按置顶 + 发布时间倒序排列，定位当前条目
  const sorted = (list ?? []).slice().sort((x: ListItem, y: ListItem) => {
    if (!!x.isPinned !== !!y.isPinned) return x.isPinned ? -1 : 1
    return new Date(y.publishedAt).getTime() - new Date(x.publishedAt).getTime()
  })
  const idx = a ? sorted.findIndex((x) => x.id === a.id) : -1
  const prev = idx > 0 ? sorted[idx - 1] : undefined
  const next = idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : undefined
  const isRead = a ? list?.find((x) => x.id === a.id)?.isRead : undefined

  return (
    <div className="mx-auto w-full max-w-3xl">
      <AnnouncementDetailScreen
        t={t}
        item={
          a
            ? {
                id: a.id,
                title: a.title,
                content: a.content,
                author: '',
                publishTime: `${tAnn('publishedAt')} ${fmt(a.publishedAt)}`,
              }
            : null
        }
        loading={isLoading}
        error={error ? String((error as Error).message) : !isLoading && !a ? tAnn('notFound') : ''}
        onBack={() => router.push('/news/announcements')}
        onRetry={() => refetch()}
        headerExtra={
          a ? (
            <>
              <span
                className={cn(
                  'rounded-md px-2 py-0.5 text-label font-medium',
                  ANN_TYPE_BADGE[a.type],
                )}
              >
                {tAnn(ANN_TYPE_KEY[a.type] ?? 'types.unknown')}
              </span>
              <Megaphone className="h-4 w-4 text-muted-foreground" />
              {a.isPinned && <span className="text-label text-primary">{tAnn('pinned')}</span>}
            </>
          ) : null
        }
        actions={
          a ? (
            <>
              <Button
                size="xs"
                variant="ghost"
                className="gap-1 px-2 text-label"
                disabled={isRead || readMut.isPending}
                onClick={() => readMut.mutate()}
              >
                {readMut.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : isRead ? (
                  <CheckCheck className="h-3.5 w-3.5" />
                ) : null}
                {isRead ? tAnn('markedRead') : tAnn('markRead')}
              </Button>
              {readMut.isError && (
                <span className="text-label text-destructive">
                  {(readMut.error as Error)?.message}
                </span>
              )}
            </>
          ) : null
        }
        renderContent={
          a
            ? () => (
                <article className="prose prose-sm dark:prose-invert max-w-none">
                  <ReactMarkdown components={markdownComponents}>{a.content}</ReactMarkdown>
                </article>
              )
            : undefined
        }
        footer={
          prev || next ? (
            <nav className="flex items-stretch gap-3">
              {prev ? (
                <Link
                  href={`/news/announcements/${prev.id}`}
                  className="group flex flex-1 items-center gap-2 rounded-md border border-line-container px-3 py-2 transition-colors hover:bg-accent/40"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0">
                    <span className="block text-label text-muted-foreground">{tAnn('prev')}</span>
                    <span className="block break-words text-body font-medium group-hover:text-primary">
                      {prev.title}
                    </span>
                  </span>
                </Link>
              ) : (
                <span className="flex-1" />
              )}
              {next ? (
                <Link
                  href={`/news/announcements/${next.id}`}
                  className="group flex flex-1 items-center justify-end gap-2 rounded-md border border-line-container px-3 py-2 text-right transition-colors hover:bg-accent/40"
                >
                  <span className="min-w-0">
                    <span className="block text-label text-muted-foreground">{tAnn('next')}</span>
                    <span className="block break-words text-body font-medium group-hover:text-primary">
                      {next.title}
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              ) : (
                <span className="flex-1" />
              )}
            </nav>
          ) : undefined
        }
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
