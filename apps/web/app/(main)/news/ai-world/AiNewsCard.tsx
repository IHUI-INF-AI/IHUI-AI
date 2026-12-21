// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { Clock3, Sparkles } from 'lucide-react'
import { ArrowUpRight, ExternalLink, Flame } from '@/components/icons/lucide-safe'
import { NewsCoverImage } from '@/components/news/NewsCoverImage'
import { NewsFavoriteButton } from '@/components/news/NewsFavoriteButton'
import type { AiWorldItem } from './types'
import { cn } from '@/lib/utils'
import { asTrimmedString as asText } from '@ihui/shared/utils/trim-string'
import { createDateFormatter } from '@/lib/date-format'

const SOURCE_TONES = [
  'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
] as const

function sourceTone(name: string): string {
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return SOURCE_TONES[hash % SOURCE_TONES.length] ?? SOURCE_TONES[0]
}

function asNumber(value: unknown): number | null {
  const n = Number(value)
  return value !== null && value !== undefined && Number.isFinite(n) ? n : null
}

type FeedTranslate = (key: string, values?: Record<string, string | number>) => string

function timeAgoText(iso: string | null | undefined, t: FeedTranslate, locale: string): string {
  if (!iso) return ''
  const time = new Date(iso).getTime()
  if (!Number.isFinite(time)) return ''
  const diff = Math.max(0, Date.now() - time)
  const minute = 60_000
  if (diff < minute) return t('timeJustNow')
  if (diff < 60 * minute) return t('timeMinutesAgo', { n: Math.floor(diff / minute) })
  if (diff < 24 * 60 * minute) return t('timeHoursAgo', { n: Math.floor(diff / (60 * minute)) })
  if (diff < 7 * 24 * 60 * minute) {
    return t('timeDaysAgo', { n: Math.floor(diff / (24 * 60 * minute)) })
  }
  try {
    return createDateFormatter(locale, 'monthDay').format(new Date(time))
  } catch {
    return iso.slice(0, 10)
  }
}

export function scoreTone(score: number): string {
  if (score >= 80) return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
  if (score >= 70) return 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
  return 'bg-muted text-muted-foreground'
}

interface Props {
  item: AiWorldItem
  isRead?: boolean
  favorited?: boolean
  onToggleFavorite?: (id: string) => void
  onOpen?: (id: string) => void
  priority?: boolean
  /** 侧栏等窄容器使用的紧凑形态：缩略图、弱化摘要与元信息，不给正文挤压留白 */
  compact?: boolean
}

/** AI 情报台富卡片：原图直连、来源头像、AI 评分、推荐理由、收藏与原文外链。 */
export function AiNewsCard({
  item,
  isRead = false,
  favorited = false,
  onToggleFavorite,
  onOpen,
  priority = false,
  compact = false,
}: Props) {
  const t = useTranslations('aiNewsFeed')
  const nd = useTranslations('newsDesk')
  const nh = useTranslations('aiNews.newsHot')
  const locale = useLocale()
  const metadata = item.metadata ?? {}
  const sourceName = asText(metadata.sourceName) || item.source || nd('publicSource')
  const categoryLabel = asText(metadata.newsCategoryLabel)
  const selected = metadata.selected === true || metadata.selected === 'true'
  const score = asNumber(metadata.score)
  const reason = asText(metadata.reason)
  const originalUrl = asText(metadata.originalUrl) || item.url || ''
  const storyPublicId = asText(metadata.storyPublicId)
  const timeText = timeAgoText(item.publishedAt ?? item.fetchedAt, t as FeedTranslate, locale)
  const zhColon = locale.startsWith('zh')
  const detailHref = `/news/ai-world/${encodeURIComponent(item.id)}`
  const hasCover = Boolean(item.coverImage)

  return (
    <article
      className={cn(
        'group relative rounded-lg bg-card shadow-elevation-sm transition-colors hover:bg-accent/25',
        compact ? 'p-3' : 'p-4',
        isRead && 'opacity-75',
      )}
    >
      <div
        className={cn(
          'flex items-start',
          compact ? 'flex-row gap-3' : 'flex-col gap-3.5 sm:flex-row',
        )}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground">
            <span
              className={cn(
                'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-badge font-bold',
                sourceTone(sourceName),
              )}
              aria-hidden
            >
              {sourceName.slice(0, 1).toUpperCase()}
            </span>
            <span
              className={cn(
                'truncate font-medium text-foreground/75',
                compact ? 'max-w-[76px]' : 'max-w-[180px]',
              )}
            >
              {sourceName}
            </span>
            {timeText && (
              <span className="inline-flex items-center gap-1" suppressHydrationWarning>
                <Clock3 className="h-3 w-3" aria-hidden />
                {timeText}
              </span>
            )}
            {typeof score === 'number' && score > 0 && (
              <span
                className={cn(
                  'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-badge font-semibold tabular-nums',
                  scoreTone(score),
                )}
              >
                <Flame className="h-3 w-3" aria-hidden />
                AI {Math.round(score)}
              </span>
            )}
            {selected && (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/12 px-1.5 py-0.5 text-badge font-medium text-amber-700 dark:text-amber-300">
                <Sparkles className="h-3 w-3" aria-hidden />
                {t('badgeSelected')}
              </span>
            )}
            {categoryLabel && (
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-badge font-medium text-foreground/70">
                {categoryLabel}
              </span>
            )}
            {isRead && <span className="text-badge text-muted-foreground/70">{nd('readBadge')}</span>}
            {onToggleFavorite && (
              <NewsFavoriteButton
                articleId={item.id}
                favorited={favorited}
                onToggle={onToggleFavorite}
                className="ml-auto -my-1 h-7 w-7 p-0"
              />
            )}
          </div>

          <h3
            className={cn(
              'mt-2 font-semibold tracking-tight',
              compact ? 'text-body-sm leading-snug' : 'text-title leading-snug',
            )}
          >
            <Link
              href={detailHref}
              onClick={() => onOpen?.(item.id)}
              className="block text-foreground transition-colors group-hover:text-primary"
            >
              <span className="line-clamp-2">{item.title}</span>
            </Link>
          </h3>

          {!compact && item.summary && item.summary !== item.title && (
            <p className="mt-1.5 line-clamp-2 text-body-sm leading-relaxed text-muted-foreground">
              {item.summary}
            </p>
          )}

          {!compact && reason && reason !== item.summary && (
            <div className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-muted/55 px-2.5 py-2 text-caption leading-relaxed text-foreground/80">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden />
              <span className="line-clamp-2">
                <span className="font-medium text-foreground">
                  {nd('recommendReason')}
                  {zhColon ? '：' : ': '}
                </span>
                {reason}
              </span>
            </div>
          )}

          {!compact && (
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption">
              <Link
                href={detailHref}
                onClick={() => onOpen?.(item.id)}
                className="inline-flex items-center gap-1 font-medium text-foreground/75 transition-colors hover:text-primary"
              >
                {nd('readFull')}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
              {storyPublicId && (
                <Link
                  href={`/news/story/${encodeURIComponent(storyPublicId)}`}
                  className="inline-flex items-center gap-1 text-orange-600 transition-colors hover:text-orange-500 dark:text-orange-400"
                >
                  <Flame className="h-3 w-3" aria-hidden />
                  {nh('storyTimeline')}
                </Link>
              )}
              {originalUrl && (
                <a
                  href={originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(event) => event.stopPropagation()}
                  className="ml-auto inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-primary"
                >
                  {nd('readOriginal')}
                  <ExternalLink className="h-3 w-3" aria-hidden />
                </a>
              )}
            </div>
          )}
        </div>

        {hasCover && (
          <Link
            href={detailHref}
            onClick={() => onOpen?.(item.id)}
            className={cn(
              'relative aspect-[16/10] shrink-0 overflow-hidden rounded-xl bg-muted',
              compact ? 'w-[84px]' : 'w-full sm:w-[176px] lg:w-[196px]',
            )}
            tabIndex={-1}
            aria-hidden
          >
            <NewsCoverImage
              fill
              src={item.coverImage ?? ''}
              alt={item.title}
              sizes="(max-width: 640px) 100vw, 196px"
              priority={priority}
              loading={priority ? 'eager' : 'lazy'}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </Link>
        )}
      </div>
    </article>
  )
}

export { timeAgoText, sourceTone }
export { asTrimmedString as readAiNewsText } from '@ihui/shared/utils/trim-string'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
