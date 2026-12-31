// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import * as React from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  QrCode,
  Copy,
  Check,
  Download,
  Star,
  Phone,
  Mail,
  MessageCircle,
  MapPin,
} from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { SITE_ORIGIN } from '@/lib/site-origin'
import { copyTextToClipboard } from '@/lib/clipboard'
import { cn } from '@/lib/utils'
import { Loading, Button, Card, CardContent } from '@ihui/ui-react'
import { QRCodeSVG } from 'qrcode.react'
import { Avatar } from '@/components/data/Avatar'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface BusinessCard {
  id: string
  name: string
  title?: string | null
  company?: string | null
  phone?: string | null
  email?: string | null
  wechat?: string | null
  address?: string | null
  avatar?: string | null
  intro?: string | null
  template?: string
}

const TPL_STYLES = {
  minimal: { card: 'bg-card', chip: 'bg-muted', chipHover: 'hover:bg-secondary', avatar: 'bg-muted' },
  business: {
    card: 'bg-gradient-to-br from-slate-700 to-slate-900 text-white',
    chip: 'bg-slate-800',
    chipHover: 'hover:bg-slate-700',
    avatar: 'bg-slate-800',
  },
  creative: {
    card: 'bg-gradient-to-br from-purple-500 to-pink-500 text-white',
    chip: 'bg-purple-800',
    chipHover: 'hover:bg-purple-900',
    avatar: 'bg-purple-800',
  },
} as const

export default function CardSharePage() {
  const { id } = useParams<{ id: string }>()
  const qc = useQueryClient()
  const t = useTranslations('businessCardSharePage')
  const tc = useTranslations('common')
  const [copied, setCopied] = React.useState(false)
  const shareUrl = id ? `${SITE_ORIGIN}/business-card/share/${encodeURIComponent(id)}` : ''

  const {
    data: card,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['business-card', 'share', id],
    queryFn: () => apiOrThrow<BusinessCard>(`/api/business-card/${id}`),
  })

  const favMut = useMutation({
    mutationFn: () => apiOrThrow(`/api/business-card/${id}/favorite`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['business-card'] }),
  })

  async function copyLink() {
    if (await copyTextToClipboard(shareUrl)) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  function downloadCard() {
    if (!card) return
    const vcf = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${card.name}`,
      card.company && `ORG:${card.company}`,
      card.title && `TITLE:${card.title}`,
      card.phone && `TEL:${card.phone}`,
      card.email && `EMAIL:${card.email}`,
      card.address && `ADR:;;${card.address}`,
      card.wechat && `X-WECHAT:${card.wechat}`,
      'END:VCARD',
    ]
      .filter(Boolean)
      .join('\r\n')
    const blob = new Blob([vcf], { type: 'text/vcard;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${card.name}.vcf`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (isLoading)
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )

  if (error || !card)
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
        <Link
          href="/business-card"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </Link>
        {error ? (
          <ErrorState
            message={toFriendlyOr(error, tc('loadFailed'))}
            onRetry={() => void refetch()}
            retryLabel={tc('retry')}
          />
        ) : (
          <Empty icon={QrCode} title={t('notFound')} />
        )}
      </div>
    )

  const tpl = card.template ?? 'minimal'
  const tplStyle = TPL_STYLES[tpl as keyof typeof TPL_STYLES] ?? TPL_STYLES.minimal

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
      <Link
        href="/business-card"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      <div
        className={cn('rounded-xl p-3 shadow-elevation-sm', tplStyle.card)}
      >
        <div className="flex items-start gap-4">
          <Avatar
            src={card.avatar ?? undefined}
            name={card.name}
            size="xl"
            className={cn('shrink-0 font-bold', tplStyle.avatar)}
          />
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-heading font-bold">{card.name}</h2>
            {card.title && <p className="text-body opacity-80">{card.title}</p>}
            {card.company && <p className="text-body opacity-80">{card.company}</p>}
            {card.intro && <p className="pt-1 text-body opacity-70">{card.intro}</p>}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 text-body">
          {card.phone && (
            <a
              href={`tel:${card.phone}`}
              className={cn('inline-flex items-center gap-2 rounded-md px-3 py-1.5 transition-colors', tplStyle.chip, tplStyle.chipHover)}
            >
              <Phone className="h-4 w-4" />
              {card.phone}
            </a>
          )}
          {card.email && (
            <a
              href={`mailto:${card.email}`}
              className={cn('inline-flex items-center gap-2 rounded-md px-3 py-1.5 transition-colors', tplStyle.chip, tplStyle.chipHover)}
            >
              <Mail className="h-4 w-4" />
              <span className="truncate">{card.email}</span>
            </a>
          )}
          {card.wechat && (
            <span className={cn('inline-flex items-center gap-2 rounded-md px-3 py-1.5', tplStyle.chip)}>
              <MessageCircle className="h-4 w-4" />
              {card.wechat}
            </span>
          )}
          {card.address && (
            <span className={cn('inline-flex items-center gap-2 rounded-md px-3 py-1.5', tplStyle.chip)}>
              <MapPin className="h-4 w-4" />
              <span className="truncate">{card.address}</span>
            </span>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-col items-center gap-4 p-3 min-[640px]:flex-row min-[640px]:justify-between">
          <div className="flex flex-col items-center gap-2">
            <span className="inline-flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white p-2">
              {shareUrl ? (
                <QRCodeSVG
                  value={shareUrl}
                  size={112}
                  level="M"
                  role="img"
                  aria-label={t('qrAlt')}
                  className="block h-full w-full"
                />
              ) : null}
            </span>
            <span className="inline-flex items-center gap-1 text-label text-muted-foreground">
              <QrCode className="h-3 w-3" />
              {t('scanTip')}
            </span>
          </div>
          <div className="flex flex-col gap-2">
            <Button variant="outline" onClick={copyLink} className="justify-start">
              {copied ? (
                <Check className="mr-2 h-4 w-4 text-emerald-500" />
              ) : (
                <Copy className="mr-2 h-4 w-4" />
              )}
              {copied ? t('copied') : t('copyLink')}
            </Button>
            <Button variant="outline" onClick={downloadCard} className="justify-start">
              <Download className="mr-2 h-4 w-4" />
              {t('downloadVcard')}
            </Button>
            <Button
              variant="outline"
              onClick={() => favMut.mutate()}
              disabled={favMut.isPending}
              className="justify-start"
            >
              <Star className="mr-2 h-4 w-4" />
              {favMut.isPending ? t('processing') : t('favoriteCard')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
