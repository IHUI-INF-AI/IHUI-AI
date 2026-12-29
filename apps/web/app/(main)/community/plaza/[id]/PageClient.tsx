// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable @next/next/no-img-element */
'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { CalendarDays, UserRound } from 'lucide-react'

import { Loading, Button, Card, CardContent } from '@ihui/ui-react'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import { getPlazaDetail } from '@ihui/api-client'
import { PageShell } from '@/components/common'
import {
  CYCLE_UNIT_KEYS,
  ContactLink,
  DetailRow,
  TRACK_LABEL_KEYS,
  formatDay,
  formatPrice,
  imagesOf,
  statusOf,
} from './PlazaDetailSupport'

export default function PlazaDetailPageClient() {
  const t = useTranslations('plazaMarket')
  const params = useParams<{ id: string }>()
  const id = Array.isArray(params?.id) ? String(params.id[0] ?? '') : String(params?.id ?? '')

  const query = useQuery({
    queryKey: ['plaza-detail', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const res = await getPlazaDetail(id)
      if (!res.success) throw apiFailureToError(res)
      return res.data
    },
  })

  if (query.isLoading) {
    return (
      <div className="flex min-h-[min(60vh,100%)] items-center justify-center">
        <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
      </div>
    )
  }

  if (query.isError || !query.data) {
    return (
      <PageShell backFallbackHref="/community/plaza" className="mx-auto w-full max-w-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-lg font-medium">{t('detailTitle')}</h1>
          <div className="w-10" />
        </div>
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-4 min-[640px]:p-8 text-center">
            <p className="text-body text-muted-foreground">
              {query.error
                ? toUserFriendlyMessage(query.error) || t('detailNotFound')
                : t('detailNotFound')}
            </p>
            <Button asChild variant="outline" size="sm">
              <Link href="/community/plaza">{t('backToList')}</Link>
            </Button>
          </CardContent>
        </Card>
      </PageShell>
    )
  }

  const item = query.data
  const images = imagesOf(item)
  const status = statusOf(item)
  const statusLabel =
    status === 'completed' || status === '2'
      ? t('statusCompleted')
      : status === 'developing' || status === '1'
        ? t('statusDeveloping')
        : t('statusWaiting')
  const author = (item.creator || '').trim() || t('anonymous')
  const cycleUnitKey = CYCLE_UNIT_KEYS[String(item.cycleUnit ?? '')] ?? ''
  const cycle = item.cycle ? `${item.cycle}${cycleUnitKey ? t(cycleUnitKey) : ''}` : ''
  const trackId =
    (typeof item['track'] === 'string' && item['track']) ||
    (item.categories?.[0] as string | undefined) ||
    ''
  const trackKey = TRACK_LABEL_KEYS[trackId]
  const track = trackKey ? t(trackKey) : trackId || '-'

  return (
    <PageShell backFallbackHref="/community/plaza" className="mx-auto w-full max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Button asChild size="sm">
          <Link href="/community/plaza/new">{t('publish')}</Link>
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-5 p-4 min-[640px]:p-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-line-container bg-secondary/60 px-2 py-0.5 text-caption text-muted-foreground">
                {t('track')}: {track}
              </span>
              <span className="rounded-md border border-line-container bg-secondary/60 px-2 py-0.5 text-caption text-muted-foreground">
                {t('statusLabel')}: {statusLabel}
              </span>
            </div>
            <h1 className="text-heading font-semibold text-foreground">{item.title}</h1>
            <p className="text-caption text-muted-foreground">
              {formatDay(item.createdAt)} - {formatDay(item.closingTime)}
            </p>
          </div>

          {images.length > 0 ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {images.map((src, index) => (
                <div key={`${src}-${index}`} className="overflow-hidden rounded-lg bg-secondary/40">
                  <img
                    src={src}
                    alt={`${item.title} ${index + 1}`}
                    className="h-auto w-full object-cover"
                  />
                </div>
              ))}
            </div>
          ) : null}

          {item.description ? (
            <p className="whitespace-pre-wrap text-body leading-relaxed text-foreground">
              {item.description}
            </p>
          ) : null}

          <div className="grid gap-3 rounded-lg bg-secondary/30 p-4 text-body sm:grid-cols-2">
            <DetailRow label={t('budget')}>
              <span className="font-medium text-foreground">
                ￥{formatPrice(item.lowestPrice)} - ￥{formatPrice(item.peakPrice)}
              </span>
            </DetailRow>
            {cycle ? <DetailRow label={t('cycle')}>{cycle}</DetailRow> : null}
            <DetailRow label={t('author')}>
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="h-3.5 w-3.5 text-muted-foreground" />
                {author}
              </span>
            </DetailRow>
            <DetailRow label={t('closingTime')}>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                {formatDay(item.closingTime)}
              </span>
            </DetailRow>
            {item.contact ? (
              <DetailRow label={t('contact')}>
                <ContactLink contact={item.contact} />
              </DetailRow>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/community/plaza">{t('backToList')}</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </PageShell>
  )
}
