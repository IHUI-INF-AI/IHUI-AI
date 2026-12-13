// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { ArrowLeft } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { LiveStreamPlayer } from '@/components/media'
import { LiveDetailScreen } from '@ihui/rn-app'

interface ChannelDetail {
  id: string
  title: string
  coverImage: string | null
  intro: string | null
  lecturerName: string | null
  playUrl: string | null
  startTime: string | null
  endTime: string | null
  isLive: boolean
  viewCount: number
}
interface ChannelResp {
  channel: ChannelDetail | null
}

export default function LiveDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const t = useTranslations()
  const tLive = useTranslations('live')
  const locale = useLocale()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['live', 'channel', id, 'detail'],
    queryFn: () => apiOrThrow<ChannelResp>(`/api/live/channels/${id}`),
  })

  const channel = data?.channel ?? null

  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
  const fmt = (v?: string | null) => {
    if (!v) return '-'
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? '-' : dateFmt.format(d)
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-3 px-4 py-4">
      <Link
        href="/live"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {tLive('detailBack')}
      </Link>

      <LiveDetailScreen
        t={t}
        live={
          channel
            ? {
                id: channel.id,
                title: channel.title,
                isLive: channel.isLive,
                lecturerName: channel.lecturerName ?? undefined,
                viewCount: channel.viewCount,
                playUrl: channel.playUrl,
                intro: channel.intro,
                startTime: channel.startTime ?? undefined,
                coverUrl: channel.coverImage ?? undefined,
              }
            : null
        }
        loading={isLoading}
        error={
          error
            ? String((error as Error).message)
            : !isLoading && !channel
              ? tLive('notFound')
              : ''
        }
        subscribed={false}
        subscribing={false}
        messages={[]}
        input=""
        chatStatus="closed"
        chatError=""
        onInputChange={() => {}}
        onSend={() => {}}
        onSubscribe={() => {}}
        onBack={() => router.push('/live')}
        onRetry={() => refetch()}
        title={channel?.title}
        hideChat
        hideSubscribe
        renderExtraMeta={
          channel ? (
            <>
              <span className="ui-chip rounded-md bg-muted px-2.5 py-0.5 text-label text-muted-foreground">
                {tLive('startTime')}：{fmt(channel.startTime)}
              </span>
              <span className="ui-chip rounded-md bg-muted px-2.5 py-0.5 text-label text-muted-foreground">
                {tLive('endTime')}：{fmt(channel.endTime)}
              </span>
            </>
          ) : null
        }
        renderVideo={(item) =>
          item.playUrl ? (
            <LiveStreamPlayer
              src={item.playUrl}
              poster={item.coverUrl}
              autoPlay={item.isLive}
              muted={item.isLive}
              className="h-full w-full"
            />
          ) : (
            <div className="relative flex h-full w-full items-center justify-center">
              {item.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.coverUrl}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : null}
              {item.coverUrl ? <div className="absolute inset-0 bg-black/25" /> : null}
            </div>
          )
        }
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
