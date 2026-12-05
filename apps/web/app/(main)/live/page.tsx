// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import {
  Radio,
  PlayCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Calendar,
  ExternalLink,
} from 'lucide-react'
import { LiveQuickActions } from '@ihui/rn-app/features/live-list/LiveQuickActions'

import { apiOrThrow } from '@/lib/api'
import {
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@ihui/ui-react'

import { FeaturePageShell } from '@/components/layout'
import { AiAlert } from '@/components/ai/ai-assist'
import { LiveStreamPlayer, isEmbeddablePageUrl } from '@/components/media'

interface LiveCategory {
  id: string
  name: string
}

interface LiveChannel {
  id: string
  title: string
  categoryId: string | null
  coverImage: string | null
  playUrl: string | null
  pushUrl: string | null
  lecturerName: string | null
  intro: string | null
  isLive: boolean
  isPublished: boolean
  viewCount: number
  startTime: string | null
  endTime: string | null
  status: number
}

interface LiveChannelListData {
  list: LiveChannel[]
  total: number
  page: number
  pageSize: number
}

interface LiveCategoryListData {
  list: LiveCategory[]
  total: number
}

const PAGE_SIZE = 12

function formatTime(value: string | null, locale: string): string {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '-'
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

export default function LivePage() {
  const t = useTranslations('eduAi.live')
  const subsT = useTranslations('subscriptions')
  const locale = useLocale()
  const router = useRouter()
  const { resolvedTheme } = useTheme()

  const [category, setCategory] = React.useState<string | null>(null)
  const [page, setPage] = React.useState(1)
  const [selected, setSelected] = React.useState<LiveChannel | null>(null)
  const [dialogOpen, setDialogOpen] = React.useState(false)

  const { data: categoriesData, error: categoriesError } = useQuery({
    queryKey: ['eduAi', 'live', 'categories'],
    queryFn: () => apiOrThrow<LiveCategoryListData>(`/api/live/categories`),
  })
  const categories = categoriesData?.list ?? []

  const { data, isLoading, error } = useQuery({
    queryKey: ['eduAi', 'live', 'channels', category, page],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      if (category !== null) qs.set('categoryId', category)
      return apiOrThrow<LiveChannelListData>(`/api/live/channels?${qs.toString()}`)
    },
  })

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const channels = data?.list ?? []

  const categoryName = (id: string | null): string => {
    if (id === null) return '-'
    return categories.find((c) => c.id === id)?.name ?? '-'
  }

  const openDialog = (channel: LiveChannel) => {
    setSelected(channel)
    setDialogOpen(true)
  }

  const isUpcoming = (c: LiveChannel): boolean => {
    if (c.isLive) return false
    if (!c.startTime) return false
    return new Date(c.startTime).getTime() > Date.now()
  }

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 自动带上「教育」返回 chip(取 eduHub.title,与域入口页大标题恒等)。
    <FeaturePageShell title={t('title')} description={t('subtitle')} icon={Radio} domain="edu">
      {/* 快捷动作条:与小程序/RN 共用同一段(LiveQuickActions);web 无直播日历页 ⇒ 不传 onPressCalendar */}
      <LiveQuickActions
        labels={{ host: t('hostLink'), calendar: '', subscriptions: subsT('title') }}
        onPressHost={() => router.push('/live/host')}
        onPressSubscriptions={() => router.push('/subscriptions')}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />

      {/* 分类筛选 chips */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-label text-muted-foreground">{t('category')}</span>
        <Button
          size="sm"
          variant={category === null ? 'default' : 'outline'}
          onClick={() => {
            setCategory(null)
            setPage(1)
          }}
        >
          {t('allCategories')}
        </Button>
        {categories.map((cat) => (
          <Button
            key={cat.id}
            size="sm"
            variant={category === cat.id ? 'default' : 'outline'}
            onClick={() => {
              setCategory(cat.id)
              setPage(1)
            }}
          >
            {cat.name}
          </Button>
        ))}
      </div>

      {categoriesError && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.live.error' }}
          variant="danger"
          description={(categoriesError as Error).message}
        />
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      ) : error ? (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.live.error' }}
          variant="danger"
          description={(error as Error).message}
        />
      ) : channels.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
          <PlayCircle className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
        </div>
      ) : (
        // 2× 字号下媒体查询里的 rem 仍按初始 16px 解析，断点不会随根字号放大；
        // 用行内 auto-fit + rem 最小卡宽，卡片宽度才真正随字号增长（2× 时自动降为 1 列）。
        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 14rem), 1fr))' }}
        >
          {channels.map((channel) => (
            <Card
              key={channel.id}
              className="flex cursor-pointer flex-col overflow-hidden transition-colors hover:bg-accent"
              onClick={() => openDialog(channel)}
            >
              <div className="relative flex h-36 items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
                {channel.coverImage ? (
                  <Image
                    fill
                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                    src={channel.coverImage}
                    alt={channel.title}
                    className="object-cover"
                  />
                ) : (
                  <PlayCircle className="h-10 w-10 text-primary/40" />
                )}
                {channel.isLive ? (
                  <span className="absolute left-2 top-2 flex items-center gap-1 rounded-md bg-red-500 px-2 py-0.5 text-label font-medium text-white">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                    {t('liveNow')}
                  </span>
                ) : isUpcoming(channel) ? (
                  <span className="absolute left-2 top-2 rounded-md bg-primary/90 px-2 py-0.5 text-label font-medium text-white">
                    {t('upcoming')}
                  </span>
                ) : null}
              </div>
              <CardContent className="min-[640px]:p-3 flex min-w-0 flex-1 flex-col gap-2 p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-2 font-medium">{channel.title}</p>
                  <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-label text-muted-foreground">
                    {categoryName(channel.categoryId)}
                  </span>
                </div>
                <p className="flex items-center gap-1 text-label text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5 shrink-0" />
                  {t('startTime')}: {formatTime(channel.startTime, locale)}
                </p>
                {channel.intro && (
                  <p className="line-clamp-2 flex-1 text-body text-muted-foreground">
                    {channel.intro}
                  </p>
                )}
                <Link
                  href={`/live/${channel.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="mt-auto flex shrink-0 items-center gap-1 pt-1 text-label text-primary hover:underline"
                >
                  {t('viewDetail')}
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between">
          <span className="text-body text-muted-foreground">
            {t('page', { page, total: totalPages })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-body text-muted-foreground">
              {page} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* 播放 Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2 pr-8">
              {selected?.title}
              {selected?.isLive ? (
                <span className="flex items-center gap-1 rounded-md bg-red-500 px-2 py-0.5 text-label font-medium text-white">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                  {t('liveNow')}
                </span>
              ) : selected && isUpcoming(selected) ? (
                <span className="rounded-md bg-primary/90 px-2 py-0.5 text-label font-medium text-white">
                  {t('upcoming')}
                </span>
              ) : null}
            </DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span>
                {t('category')}: {categoryName(selected?.categoryId ?? null)}
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {t('startTime')}: {formatTime(selected?.startTime ?? null, locale)}
              </span>
            </DialogDescription>
          </DialogHeader>

          {selected ? (
            <div className="space-y-4">
              {selected.playUrl ? (
                <div className="space-y-3">
                  <div className="relative aspect-video overflow-hidden rounded-lg bg-black">
                    {/* HLS 用 LivePlayer(.m3u8)，B 站等网页用 iframe；不再无条件 iframe */}
                    <LiveStreamPlayer
                      src={selected.playUrl}
                      poster={selected.coverImage}
                      title={selected.title}
                      autoPlay={selected.isLive}
                      muted={selected.isLive}
                      className="h-full w-full"
                    />
                  </div>
                  {isEmbeddablePageUrl(selected.playUrl) && (
                    <a
                      href={selected.playUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex w-fit items-center gap-1 text-body text-primary hover:underline"
                    >
                      <ExternalLink className="h-4 w-4" />
                      {t('watch')}
                    </a>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
                  <PlayCircle className="h-10 w-10 text-muted-foreground" />
                  <p className="text-body text-muted-foreground">{t('noStream')}</p>
                </div>
              )}

              {selected.intro && (
                <p className="whitespace-pre-line text-body leading-6 text-muted-foreground">
                  {selected.intro}
                </p>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t('loading')}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
