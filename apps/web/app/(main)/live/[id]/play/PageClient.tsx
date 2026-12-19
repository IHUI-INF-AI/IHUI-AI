// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { ArrowLeft, Loader2, Radio, Share2, Bell } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { copyTextToClipboard } from '@/lib/clipboard'
import { Card, CardContent, Button } from '@ihui/ui-react'
import { LiveStreamPlayer } from '@/components/media'
import { toast } from '@/components/common/Toaster'
import { useAuthGate } from '@/hooks/use-auth-gate'

interface ChannelDetail {
  id: string
  title: string
  coverImage: string | null
  intro: string | null
  lecturerName: string | null
  lecturerAvatar: string | null
  playUrl: string | null
  startTime: string | null
  endTime: string | null
  isLive: boolean
  viewCount: number
}

interface ChannelResp {
  channel: ChannelDetail | null
}

interface SubscriptionListResp {
  list: Array<{ id: string }>
}

export default function LivePlayPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const t = useTranslations('livePlayPage')
  const locale = useLocale()
  const qc = useQueryClient()
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['live', 'channel', id, 'play'],
    queryFn: () => apiOrThrow<ChannelResp>(`/api/live/channels/${id}`),
  })

  const channel = data?.channel ?? null

  // 订阅状态以服务端为准，避免进入页面时把已订阅频道误显示为未订阅。
  const [subscribed, setSubscribed] = React.useState(false)
  const subscriptionsQuery = useQuery({
    queryKey: ['live', 'subscriptions'],
    queryFn: () => apiOrThrow<SubscriptionListResp>('/api/live/subscriptions'),
    enabled: allow,
  })

  React.useEffect(() => {
    if (subscriptionsQuery.data) {
      setSubscribed(subscriptionsQuery.data.list.some((item) => item.id === id))
    }
  }, [subscriptionsQuery.data, id])

  const subscribeMutation = useMutation({
    mutationFn: () =>
      apiOrThrow(`/api/live/${encodeURIComponent(id)}/subscribe`, {
        method: subscribed ? 'DELETE' : 'POST',
      }),
    onSuccess: () => {
      const next = !subscribed
      setSubscribed(next)
      qc.invalidateQueries({ queryKey: ['live', 'subscriptions'] })
      toast.success(next ? t('subscribed') : t('unsubscribed'))
    },
    onError: (e: Error) => toast.error(e.message || t('subscribeFailed')),
  })

  const handleSubscribe = () => {
    if (!allow) {
      router.push('/sso/login?redirect=' + encodeURIComponent(`/live/${id}/play`))
      return
    }
    subscribeMutation.mutate()
  }

  const handleShare = async () => {
    const url = window.location.href
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: channel?.title, url })
        return
      }
      const ok = await copyTextToClipboard(url)
      if (ok) toast.success(t('shareCopied'))
      else toast.error(t('shareFailed'))
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      toast.error(t('shareFailed'))
    }
  }

  const dateFmt = new Intl.DateTimeFormat(locale, {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  const backLink = (
    <Link
      href={`/live/${id}`}
      className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" />
      {t('detailBack')}
    </Link>
  )

  if (isLoading)
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4">
        {backLink}
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      </div>
    )

  if (error || !channel)
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4">
        {backLink}
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8">
          <Radio className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('notFound')}</p>
        </div>
      </div>
    )

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-4xl space-y-4">
      {backLink}

      <Card className="overflow-hidden">
        <div className="relative aspect-video bg-black">
          {channel.playUrl ? (
            <LiveStreamPlayer
              src={channel.playUrl}
              poster={channel.coverImage ?? undefined}
              autoPlay={channel.isLive}
              muted={channel.isLive}
              className="h-full w-full"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
              <Radio className="h-10 w-10" />
              <p className="text-body">{t('notLive')}</p>
            </div>
          )}
        </div>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="section-title">{channel.title}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-body text-muted-foreground">
                <span>{channel.lecturerName || '—'}</span>
                <span>·</span>
                <span>{t('viewCount', { n: channel.viewCount })}</span>
                {channel.startTime && (
                  <>
                    <span>·</span>
                    <span>{dateFmt.format(new Date(channel.startTime))}</span>
                  </>
                )}
              </div>
            </div>
            <Button
              size="sm"
              variant={subscribed ? 'outline' : 'default'}
              onClick={handleSubscribe}
              disabled={!ready || subscribeMutation.isPending}
            >
              {subscribeMutation.isPending ? (
                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Bell className="mr-1 h-3.5 w-3.5" />
              )}
              {subscribed ? t('subscribed') : t('subscribe')}
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={handleShare}>
              <Share2 className="mr-1 h-3.5 w-3.5" />
              {t('share')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {channel.intro && (
        <Card>
          <CardContent className="p-3 space-y-2">
            <h2 className="text-body font-medium">{t('introTitle')}</h2>
            <p className="whitespace-pre-wrap text-body text-muted-foreground">{channel.intro}</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
