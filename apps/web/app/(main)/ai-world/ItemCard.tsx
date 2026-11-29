// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useLocale } from 'next-intl'
import {
  Sparkles,
  Star,
  Eye,
  Code,
  FileText,
  Newspaper,
  Wrench,
  AppWindow,
  Calendar,
  ExternalLink,
} from 'lucide-react'

import { Card, CardContent } from '@ihui/ui-react'
import type { AiWorldItem, ItemKind } from './types'
import { TrendingBadge } from './TrendingBadge'

const KIND_ICON: Record<ItemKind, React.ComponentType<{ className?: string }>> = {
  news: Newspaper,
  paper: FileText,
  project: Code,
  tool: Wrench,
  app: AppWindow,
}

const KIND_LABEL: Record<ItemKind, string> = {
  news: '资讯',
  paper: '论文',
  project: '项目',
  tool: '工具',
  app: '应用',
}

interface Props {
  item: AiWorldItem
  layout?: 'grid' | 'list'
  rank?: number
}

function rankStyle(rank: number): string {
  if (rank === 1) return 'bg-amber-400 text-amber-950'
  if (rank === 2) return 'bg-slate-300 text-slate-900'
  if (rank === 3) return 'bg-orange-400 text-orange-950'
  return 'bg-background/90 text-foreground'
}

export function ItemCard({ item, layout = 'grid', rank }: Props) {
  const locale = useLocale()
  const [coverError, setCoverError] = React.useState(false)
  React.useEffect(() => {
    setCoverError(false)
  }, [item.coverImage])
  const dateFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }),
    [locale],
  )
  const fmt = (v: string | null) => {
    if (!v) return ''
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? '' : dateFmt.format(d)
  }

  const KindIcon = KIND_ICON[item.kind] ?? Sparkles
  const date = fmt(item.publishedAt ?? item.fetchedAt)
  const metadata = item.metadata ?? {}
  const trendingMetrics = item.trendingMetrics ?? {}
  const stars =
    Number(metadata.githubStars ?? trendingMetrics.githubStars ?? metadata.stars ?? 0) || 0
  const isLogoCover = item.kind === 'app' || item.kind === 'tool'
  const starsLabel =
    stars > 0
      ? Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(stars)
      : ''
  const detailHref = `/ai-world/items/${item.id}`
  const externalHref = item.url ?? item.sourceUrl ?? '#'
  const isExternal = item.kind === 'project' || item.kind === 'news' || item.kind === 'paper'

  const Cover = (
    <div
      className={
        layout === 'grid' ? 'relative h-32 w-full bg-muted' : 'relative h-16 w-16 shrink-0 bg-muted'
      }
    >
      {item.coverImage && !coverError ? (
        isLogoCover ? (
          <div className="flex h-full w-full items-center justify-center bg-white p-4">
            <div className={layout === 'grid' ? 'relative h-16 w-16' : 'relative h-10 w-10'}>
              <Image
                fill
                src={item.coverImage}
                alt={item.title}
                className="object-contain"
                sizes={layout === 'grid' ? '64px' : '40px'}
                onError={() => setCoverError(true)}
              />
            </div>
          </div>
        ) : (
          <Image
            fill
            src={item.coverImage}
            alt={item.title}
            className="h-full w-full object-cover"
            sizes={layout === 'grid' ? '(max-width: 768px) 100vw, 33vw' : '64px'}
            onError={() => setCoverError(true)}
          />
        )
      ) : isLogoCover ? (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-sky-500/25 via-violet-500/15 to-amber-500/25">
          <span className="text-heading font-semibold tracking-tight text-foreground">
            {item.title.slice(0, 2)}
          </span>
        </div>
      ) : (
        <div className="flex h-full items-center justify-center">
          <KindIcon className="h-5 w-5 text-muted-foreground/50" />
        </div>
      )}
      {rank ? (
        <span
          className={`absolute left-2 top-2 z-10 rounded-md px-2 py-0.5 text-label font-semibold shadow-sm ${rankStyle(rank)}`}
        >
          #{rank}
        </span>
      ) : null}
    </div>
  )

  const Meta = (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
      <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5">
        <KindIcon className="h-3 w-3" />
        {KIND_LABEL[item.kind]}
      </span>
      <span className="inline-flex items-center gap-1">
        <Eye className="h-3 w-3" />
        {item.viewCount}
      </span>
      {stars > 0 && (
        <span className="inline-flex items-center gap-1">
          <Star className="h-3 w-3" />
          {starsLabel}
        </span>
      )}
      {date && (
        <span className="inline-flex items-center gap-1">
          <Calendar className="h-3 w-3" />
          {date}
        </span>
      )}
      {item.source && <span className="text-muted-foreground/80">@{item.source}</span>}
      {item.trendingScore !== null && (
        <TrendingBadge
          score={item.trendingScore}
          metrics={item.trendingMetrics}
          updatedAt={item.trendingUpdatedAt}
        />
      )}
    </div>
  )

  const Title = (
    <h3 className={`line-clamp-2 font-medium ${layout === 'grid' ? 'text-body' : 'text-body'}`}>
      {item.title}
    </h3>
  )

  const Summary = item.summary ? (
    <p className={`line-clamp-2 text-label text-muted-foreground ${layout === 'grid' ? '' : ''}`}>
      {item.summary}
    </p>
  ) : null

  if (layout === 'grid') {
    return (
      <Link
        href={isExternal ? externalHref : detailHref}
        target={isExternal ? '_blank' : undefined}
        rel={isExternal ? 'noopener noreferrer' : undefined}
        className="block"
      >
        <Card className="overflow-hidden transition-colors hover:bg-accent/40">
          {Cover}
          <CardContent className="min-[640px]:p-3 space-y-2 p-3">
            {Title}
            {Summary}
            {Meta}
          </CardContent>
        </Card>
      </Link>
    )
  }

  return (
    <Link
      href={isExternal ? externalHref : detailHref}
      target={isExternal ? '_blank' : undefined}
      rel={isExternal ? 'noopener noreferrer' : undefined}
      className="block"
    >
      <Card className="transition-colors hover:bg-accent/40">
        <CardContent className="min-[640px]:p-3 flex items-start gap-3 p-3">
          <div className="overflow-hidden rounded-lg">{Cover}</div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              {Title}
              {isExternal && (
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
              )}
            </div>
            {Summary}
            {Meta}
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
