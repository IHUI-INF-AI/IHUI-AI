// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowUpRight, Bookmark, Eye, FileText, Flame, Pin, Sparkles } from 'lucide-react'
import { NewsCoverImage } from '@/components/news/NewsCoverImage'
import { NewsFavoriteButton } from '@/components/news/NewsFavoriteButton'
import type { NewsListArticle } from '@ihui/shared/news'
import { NEWS_DEFAULT_COVER_PATH, NEWS_PAGE_SIZE, newsTopicLabel } from '@ihui/shared/news'
import { cn } from '@/lib/utils'
import { ListPager, Empty } from '@/components/common'
import { Tooltip } from '@/components/feedback'
import { ErrorState } from '@/components/common/ErrorState'
import { formatNewsClock as formatTimeOfDay, newsDayKey as dayKeyOf } from './helpers'
import { createDateFormatter } from '@/lib/date-format'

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
          message={error.message || tc('loadFailed')}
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
        <div className="space-y-5">
          {groups.map((group, groupIdx) => (
            <section key={group.key} className="space-y-2.5">
              <div className="flex items-center gap-3 px-1">
                <h2
                  className="shrink-0 text-body-sm font-semibold text-foreground/85"
                  suppressHydrationWarning
                >
                  {formatDayHeading(group.items[0]?.publishedAt, locale)}
                </h2>
                <span className="shrink-0 text-caption tabular-nums text-muted-foreground">
                  {ui('dayCount', { count: group.items.length })}
                </span>
                <span aria-hidden className="h-px flex-1 bg-line-divider" />
              </div>
              <div className="overflow-hidden rounded-2xl bg-card shadow-elevation-sm">
                {group.items.map((item, idx) => {
                  const read = readIds.includes(item.id)
                  const isLead = page === 1 && groupIdx === 0 && idx === 0
                  return (
                    <article
                      key={item.id}
                      className="relative border-t border-line-divider first:border-t-0"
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
                        className={cn(
                          'group flex flex-col gap-3.5 p-4 transition-colors hover:bg-accent/30 sm:flex-row sm:items-start lg:p-5',
                          read && 'opacity-60',
                        )}
                        onClick={() => onItemOpen?.(item.id)}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground">
                            {item.isPinned && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 font-medium text-primary">
                                <Pin className="h-3 w-3" />
                                {t('pinned')}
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
                            {item.isSelected && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/10 px-1.5 py-0.5 font-medium text-indigo-700 dark:text-indigo-300">
                                <Sparkles className="h-3 w-3" />
                                {tf('badgeSelected')}
                              </span>
                            )}
                            {item.categoryName && (
                              <span className="rounded-md bg-muted px-1.5 py-0.5 font-medium text-foreground/75">
                                {item.categoryName}
                              </span>
                            )}
                            {item.authorName && (
                              <span className="truncate font-medium text-foreground/70">
                                {item.authorName}
                              </span>
                            )}
                            <span aria-hidden>·</span>
                            <span suppressHydrationWarning>
                              {formatTimeOfDay(
                                item.originalPublishedAt ?? item.publishedAt,
                                locale,
                              )}
                            </span>
                          </div>
                          <h3 className="mt-2 text-title font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary">
                            <span className="line-clamp-2">{item.title}</span>
                          </h3>
                          {item.summary && (
                            <p className="mt-1.5 line-clamp-2 text-body-sm leading-relaxed text-muted-foreground">
                              {item.summary}
                            </p>
                          )}
                          {item.recommendReason && (
                            <div className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-muted/50 px-2.5 py-2 text-caption leading-relaxed text-foreground/80">
                              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                              <span className="line-clamp-2">
                                <span className="font-medium text-foreground">
                                  {ui('recommendReason')}
                                </span>
                                {item.recommendReason}
                              </span>
                            </div>
                          )}
                          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Eye className="h-3.5 w-3.5" />
                              {t('viewCount', { count: item.viewCount })}
                            </span>
                            {item.topicTags.slice(0, 2).map((slug) => (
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
                        </div>
                        {/* 资讯一定要有配图:空封面/外链失效都回落站内默认封面,封面位恒定渲染 */}
                        <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-xl bg-muted sm:aspect-[16/10] sm:w-[188px] lg:w-[208px]">
                          <NewsCoverImage
                            fill
                            src={item.coverImage || NEWS_DEFAULT_COVER_PATH}
                            alt={item.title}
                            sizes="(max-width: 640px) 100vw, 208px"
                            priority={isLead}
                            loading={isLead ? 'eager' : 'lazy'}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </div>
                      </Link>
                      {(item.authorName || item.sourceUrl || item.storyPublicId) && (
                        <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 px-4 pb-3 text-caption text-muted-foreground lg:px-5">
                          {item.storyPublicId && (
                            <Link
                              href={`/news/story/${item.storyPublicId}`}
                              className="mr-auto inline-flex items-center gap-1 rounded-md bg-orange-500/10 px-2 py-0.5 font-medium text-orange-700 transition-colors hover:bg-orange-500/15 dark:text-orange-300"
                            >
                              <Flame className="h-3 w-3" />
                              {storyLinkLabel(item, storyLabels)}
                              <ArrowUpRight className="h-3 w-3" />
                            </Link>
                          )}
                          {item.authorName && (
                            <span className="truncate text-foreground/60">
                              {ui('sourceLabel', { name: item.authorName })}
                            </span>
                          )}
                          {item.sourceUrl && (
                            <a
                              href={item.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-foreground/70 transition-colors hover:text-primary"
                            >
                              {ui('viewOriginal')}
                              <ArrowUpRight className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      )}
                    </article>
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
