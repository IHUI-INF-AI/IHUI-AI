// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import { createDateFormatter, makeDateFormatter } from '@/lib/date-format'
import * as React from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { ArrowLeft, Copy, Calendar, Sparkles } from 'lucide-react'
import { Eye } from '@/components/icons/lucide-safe'
import Image from 'next/image'

import { apiOrThrow } from '@/lib/api'
import { copyTextToClipboard } from '@/lib/clipboard'
import { Loading, Button, Card, CardContent, Input, ShareGlyph } from '@ihui/ui-react'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { SITE_ORIGIN } from '@/lib/site-origin'
import { resolveAiWorldCover } from '@ihui/shared/constants'

interface AiWorldItem {
  id: string
  kind?: string | null
  title: string
  content: string | null
  coverImage: string | null
  viewCount: number
  createdAt: string
}

export default function AiWorldSharePage() {
  const params = useParams<{ id: string }>()
  const locale = useLocale()
  const t = useTranslations('aiWorldSharePage')
  const tc = useTranslations('common')
  const [copied, setCopied] = React.useState(false)

  const {
    data: world,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['ai-world', 'share', params.id],
    queryFn: () =>
      apiOrThrow<{ world: AiWorldItem }>(`/api/ai-world/${params.id}`).then((d) => d.world),
    enabled: !!params.id,
  })

  const dateFmt = createDateFormatter(locale, 'yearMonthDay')
  const fmt = makeDateFormatter(dateFmt)

  const shareUrl = `${SITE_ORIGIN}/news/ai-world/${params.id}`

  function copyLink() {
    if (!shareUrl) return
    void copyTextToClipboard(shareUrl).then((ok) => {
      if (!ok) {
        toast.error(t('copyFailed'))
        return
      }
      setCopied(true)
      toast.success(t('linkCopied'))
      setTimeout(() => setCopied(false), 2000)
    })
  }

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  }

  if (error || !world) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-4">
        <Link
          href="/news/ai-world"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('back')}
        </Link>
        {error ? (
          <ErrorState
            message={toFriendlyOr(error, tc('loadFailed'))}
            onRetry={() => void refetch()}
            retryLabel={tc('retry')}
          />
        ) : (
          <Empty icon={Sparkles} title={t('notExists')} />
        )}
      </div>
    )
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-2xl space-y-4">
      <Link
        href={`/news/ai-world/${params.id}`}
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('back')}
      </Link>

      <div>
        <h1 className="flex items-center gap-2 page-title">
          <ShareGlyph className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      <Card className="overflow-hidden">
        <div className="relative h-40 w-full">
          <Image
            src={resolveAiWorldCover(world.coverImage, world.kind, world.id)}
            alt={world.title}
            fill
            unoptimized
            priority
            className="object-cover"
          />
        </div>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          <h2 className="text-lg font-bold tracking-tight">{world.title}</h2>
          <div className="flex flex-wrap items-center gap-3 text-label text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3 w-3" />
              {t('viewCount', { count: world.viewCount })}
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              {fmt(world.createdAt)}
            </span>
          </div>
          {world.content && (
            <p className="line-clamp-3 whitespace-pre-wrap text-body leading-relaxed text-muted-foreground">
              {world.content}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-4 p-3">
          <div className="space-y-2">
            <p className="text-body font-medium">{t('shareLink')}</p>
            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={shareUrl}
                className="flex h-9 flex-1 rounded-md border border-line-container bg-muted-soft px-3 py-1 text-body text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              />
              <Button size="sm" onClick={copyLink}>
                <Copy className="mr-1.5 h-4 w-4" />
                {copied ? t('copied') : t('copy')}
              </Button>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2 rounded-lg p-3">
            <div className="flex h-32 w-32 items-center justify-center rounded-lg bg-muted">
              <ShareGlyph className="h-12 w-12 text-muted-foreground/40" />
            </div>
            <p className="text-label text-muted-foreground">{t('scanShare')}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
