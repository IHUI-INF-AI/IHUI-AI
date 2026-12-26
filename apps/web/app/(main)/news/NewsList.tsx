// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import {
  ArrowUpRight,
  Bookmark,
  ChevronDown,
  Eye,
  FileText,
  Flame,
  Pin,
  Sparkles,
} from 'lucide-react'
import { NewsCoverImage } from '@/components/news/NewsCoverImage'
import { NewsFavoriteButton } from '@/components/news/NewsFavoriteButton'
import type { NewsListArticle } from '@ihui/shared/news'
import { NEWS_DEFAULT_COVER_PATH, NEWS_PAGE_SIZE, newsTopicLabel } from '@ihui/shared/news'
import { cn } from '@/lib/utils'
import { ListPager, Empty } from '@/components/common'
import { Tooltip } from '@/components/feedback'
import { ErrorState } from '@/components/common/ErrorState'
import { formatNewsClock as formatTimeOfDay, newsDayKey as dayKeyOf } from './helpers'
import { StoryInlineCoverage } from './StoryInlineCoverage'
import { createDateFormatter } from '@/lib/date-format'
import { Button } from '@ihui/ui-react'

interface Props {
  items: NewsListArticle[]
  isLoading: boolean
  error: Error | null
  page: number
  totalPages: number
  total: number
  onPageChange: (p: number) => void
  onRetry?: () => void
  /** 已读文章 id(与 RN 共用 useNewsReadIds 的同一份存储口径) */
  readIds?: readonly string[]
  /** 点击文章时标记已读 */
  onItemOpen?: (id: string) => void
  /** 已收藏文章 id 列表（与 RN 共用 useNewsFavorites 同一份本地存储） */
  favoriteIds?: readonly string[]
  /** 切换收藏态 */
  onToggleFavorite?: (id: string) => void
  /** 空态标题/说明(收藏视图定制文案;不传沿用资讯流默认空态) */
  emptyTitle?: string
  emptyDescription?: string
}

function formatDayHeading(iso: string | null | undefined, locale: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  try {
    return createDateFormatter(locale, 'monthLongDayWeekdayLong').format(date)
  } catch {
    return date.toLocaleDateString()
  }
}

function groupByDay(items: NewsListArticle[]): Array<{ key: string; items: NewsListArticle[] }> {
  const groups: Array<{ key: string; items: NewsListArticle[] }> = []
  for (const item of items) {
    const key = dayKeyOf(item.publishedAt)
    const last = groups.at(-1)
    if (last && last.key === key) last.items.push(item)
    else groups.push({ key, items: [item] })
  }
  return groups
}

function scoreTone(score: number): string {
  if (score >= 80) return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
  if (score >= 70) return 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
  return 'bg-muted text-muted-foreground'
}

/** 同一事件除本文外的其他报道家数（优先独立信源数，其次报道数；无聚合数据返回 0）。 */
function otherCoverageCount(item: NewsListArticle): number {
  if (item.storySourceCount > 1) return item.storySourceCount - 1
  if (item.storyArticleCount > 1) return item.storyArticleCount - 1
  return 0
}

const SOURCE_TONES = [
  'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300',
]

/** 来源方形字标：按来源名稳定取色，零外部图片依赖，外链头像失效也不会裂图。 */
function SourceMark({ name }: { name: string }) {
  const clean = name.replace(/^(公众号：|X：|@)/, '').trim()
  const initial = clean.slice(0, 1).toUpperCase() || 'AI'
  let hash = 0
  for (let i = 0; i < clean.length; i += 1) hash = (hash * 31 + clean.charCodeAt(i)) >>> 0
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-size-caption font-semibold leading-none',
        SOURCE_TONES[hash % SOURCE_TONES.length],
      )}
    >
      {initial}
    </span>
  )
}

interface StoryLinkLabels {
  development: (count: number) => string
  other: (count: number) => string
  chronicle: string
  viewChronicle: string
}

/** 事件脉络入口文案：按已有数据拼「N 条进展 · 另外 N 家也报道了 · 事件脉络」，全无时给通用入口。 */
function storyLinkLabel(item: NewsListArticle, labels: StoryLinkLabels): string {
  const parts: string[] = []
  if (item.storyDevelopmentCount > 0) parts.push(labels.development(item.storyDevelopmentCount))
  const others = otherCoverageCount(item)
  if (others > 0) parts.push(labels.other(others))
  if (parts.length === 0) return labels.viewChronicle
  parts.push(labels.chronicle)
  return parts.join(' · ')
}

export function NewsList({
  items,
  isLoading,
  error,
  page,
  totalPages,
  total,
  onPageChange,
  onRetry,
  readIds = [],
  onItemOpen,
  favoriteIds = [],
  onToggleFavorite,
  emptyTitle,
  emptyDescription,
}: Props) {
  const t = useTranslations('news')
  const tf = useTranslations('aiNewsFeed')
  const tc = useTranslations('common')
  const ui = useTranslations('newsFeedUi')
  const locale = useLocale()
  const [openStoryId, setOpenStoryId] = useState<string | null>(null)
  const expandLabel = tf('expandCoverage')
  const collapseLabel = tf('collapseCoverage')
  const storyLabels: StoryLinkLabels = {
    development: (count) => ui('storyDevelopment', { count }),
    other: (count) => ui('storyOtherCoverage', { count }),
    chronicle: ui('storyChronicle'),
    viewChronicle: ui('storyViewChronicle'),
  }
  const groups = groupByDay(items)

  return (
    <div className="min-w-0 space-y-4">
      {isLoading ? (
        <div className="space-y-4" role="status" aria-label={t('loading')}>
          <div className="h-4 w-28 rounded-md bg-muted" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-2xl bg-card p-4 shadow-elevation-sm sm:flex sm:gap-4">
              <div className="animate-pulse space-y-2.5 sm:flex-1">
                <div className="h-3 w-32 rounded-md bg-muted" />
                <div className="h-4 w-4/5 rounded-md bg-muted" />
                <div className="h-3.5 w-full rounded-md bg-muted/80" />
                <div className="h-3.5 w-2/3 rounded-md bg-muted/80" />
              </div>
              <div className="mt-3 h-28 w-full animate-pulse rounded-xl bg-muted sm:mt-0 sm:w-[188px]" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          message={toUserFriendlyMessage(error) || tc('loadFailed')}
          onRetry={onRetry}
          retryLabel={tc('retry')}
        />
      ) : items.length === 0 ? (
        <Empty
          icon={emptyDescription ? Bookmark : FileText}
          title={emptyTitle ?? t('empty')}
          description={emptyDescription}
        />
      ) : (
        <div className="space-y-3">
          {groups.map((group, groupIdx) => (
            <section key={group.key} className="space-y-2.5">
              <div className="flex items-center gap-3 px-1 pt-1">
                <h2
                  className="shrink-0 text-title font-bold tracking-tight text-foreground"
                  suppressHydrationWarning
                >
                  {formatDayHeading(group.items[0]?.publishedAt, locale)}
                </h2>
                <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-caption tabular-nums font-medium text-muted-foreground">
                  {ui('dayCount', { count: group.items.length })}
                </span>
                <span aria-hidden className="h-px flex-1" />
              </div>
              <div className="space-y-3">
                {group.items.map((item, idx) => {
                  const read = readIds.includes(item.id)
                  const isLead = page === 1 && groupIdx === 0 && idx === 0
                  const time = formatTimeOfDay(item.originalPublishedAt ?? item.publishedAt, locale)
                  const others = otherCoverageCount(item)
                  const canExpand = Boolean(
                    item.storyPublicId && (item.storyDevelopmentCount > 0 || others > 0),
                  )
                  const expanded = canExpand && openStoryId === item.id
                  return (
                    <div key={item.id} className="relative md:pl-[72px]">
                      <span className="absolute left-0 top-[18px] hidden w-12 text-right text-caption tabular-nums text-muted-foreground md:block">
                        {time}
                      </span>
                      <span
                        aria-hidden
                        className="absolute left-[62px] top-[23px] hidden h-2 w-2 rounded-xs bg-primary md:block"
                      />
                      <article
                        className={cn(
                          'relative overflow-hidden rounded-2xl bg-card shadow-elevation-sm transition-shadow hover:shadow-elevation-md',
                          read && 'opacity-65',
                        )}
                      >
                        {onToggleFavorite && (
                          <NewsFavoriteButton
                            articleId={item.id}
                            favorited={favoriteIds.includes(item.id)}
                            onToggle={onToggleFavorite}
                            className="absolute right-2 top-2 z-10 bg-card/85 backdrop-blur-sm"
                          />
                        )}
                        <Link
                          href={`/news/${item.id}`}
                          className="group block p-4 pr-10 transition-colors hover:bg-accent/20 lg:p-5 lg:pr-12"
                          onClick={() => onItemOpen?.(item.id)}
                        >
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground">
                            {item.isPinned && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 font-medium text-primary">
                                <Pin className="h-3 w-3" />
                                {t('pinned')}
                              </span>
                            )}
                            {item.authorName && (
                              <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-foreground/80">
                                <SourceMark name={item.authorName} />
                                <span className="max-w-[10rem] truncate">{item.authorName}</span>
                              </span>
                            )}
                            {item.isSelected && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/10 px-1.5 py-0.5 font-medium text-indigo-700 dark:text-indigo-300">
                                <Sparkles className="h-3 w-3" />
                                {tf('badgeSelected')}
                              </span>
                            )}
                            {typeof item.aiScore === 'number' && (
                              <Tooltip content={ui('aiScoreTooltip')}>
                                <span
                                  className={cn(
                                    'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold tabular-nums',
                                    scoreTone(item.aiScore),
                                  )}
                                >
                                  AI {item.aiScore}
                                </span>
                              </Tooltip>
                            )}
                            {item.categoryName && (
                              <span className="rounded-md bg-muted px-1.5 py-0.5 font-medium text-foreground/70">
                                {item.categoryName}
                              </span>
                            )}
                            <span
                              className="ml-auto tabular-nums md:hidden"
                              suppressHydrationWarning
                            >
                              {time}
                            </span>
                          </div>
                          <div className="mt-2.5 flex flex-col gap-3.5 sm:flex-row sm:items-start">
                            <div className="min-w-0 flex-1">
                              <h3 className="text-title font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary">
                                <span className="line-clamp-2">{item.title}</span>
                              </h3>
                              {item.summary && (
                                <p className="mt-1.5 line-clamp-2 text-body-sm leading-relaxed text-muted-foreground">
                                  {item.summary}
                                </p>
                              )}
                              {item.recommendReason && (
                                <div className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-muted/55 px-2.5 py-2 text-caption leading-relaxed text-foreground/80">
                                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                                  <span className="line-clamp-2">
                                    <span className="font-medium text-foreground">
                                      {ui('recommendReason')}
                                    </span>
                                    {item.recommendReason}
                                  </span>
                                </div>
                              )}
                            </div>
                            {/* 资讯一定要有配图:空封面/外部品牌无效封面走站内封面,封面位恒定渲染 */}
                            <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-xl bg-muted sm:aspect-[16/10] sm:w-[164px] lg:w-[180px]">
                              <NewsCoverImage
                                fill
                                src={item.coverImage || NEWS_DEFAULT_COVER_PATH}
                                alt={item.title}
                                sizes="(max-width: 640px) 100vw, 180px"
                                priority={isLead}
                                loading={isLead ? 'eager' : 'lazy'}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                            </div>
                          </div>
                          <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-caption text-muted-foreground">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Eye className="h-3.5 w-3.5" />
                              {t('viewCount', { count: item.viewCount })}
                            </span>
                            {item.topicTags.slice(0, 3).map((slug) => (
                              <span
                                key={slug}
                                className="rounded-md bg-muted px-1.5 py-0.5 text-muted-foreground"
                              >
                                #{newsTopicLabel(slug)}
                              </span>
                            ))}
                            <span className="ml-auto inline-flex items-center gap-1 font-medium text-foreground/60 transition-colors group-hover:text-primary">
                              {t('detail')}
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </Link>
                        {(item.storyPublicId || item.sourceUrl) && (
                          <div className="flex flex-wrap items-center gap-2 px-4 pb-3.5 text-caption lg:px-5">
                            {item.storyPublicId && (
                              <Link
                                href={`/news/story/${item.storyPublicId}`}
                                className="inline-flex items-center gap-1 rounded-md bg-orange-500/10 px-2 py-1 font-medium text-orange-700 transition-colors hover:bg-orange-500/15 dark:text-orange-300"
                              >
                                <Flame className="h-3 w-3" />
                                {storyLinkLabel(item, storyLabels)}
                                <ArrowUpRight className="h-3 w-3" />
                              </Link>
                            )}
                            {canExpand && item.storyPublicId && (
                              <Button
                                size="icon-2xs"
                                variant="bare"
                                type="button"
                                aria-expanded={expanded}
                                aria-label={expanded ? collapseLabel : expandLabel}
                                onClick={() => setOpenStoryId(expanded ? null : item.id)}
                                className="inline-flex items-center justify-center rounded-md bg-muted text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
                              >
                                <ChevronDown
                                  className={cn(
                                    'h-3.5 w-3.5 transition-transform',
                                    expanded && 'rotate-180',
                                  )}
                                />
                              </Button>
                            )}
                            {item.sourceUrl && (
                              <a
                                href={item.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ml-auto inline-flex items-center gap-1 font-medium text-foreground/60 transition-colors hover:text-primary"
                              >
                                {ui('viewOriginal')}
                                <ArrowUpRight className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        )}
                        {expanded && item.storyPublicId && (
                          <StoryInlineCoverage
                            storyId={item.storyPublicId}
                            excludeArticleId={item.id}
                          />
                        )}
                      </article>
                    </div>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {total > NEWS_PAGE_SIZE && (
        <div className="overflow-hidden rounded-2xl bg-card px-3 py-2 shadow-elevation-sm">
          <ListPager
            summary={t('total', { total })}
            page={page}
            totalPages={totalPages}
            pageLabel={`${page} / ${totalPages}`}
            prevLabel={t('prev')}
            nextLabel={t('next')}
            onPrev={() => onPageChange(Math.max(1, page - 1))}
            onNext={() => onPageChange(page + 1)}
          />
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
