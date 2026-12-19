// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AI 资讯情报台：对标 AIHOT 的高密度时间线 + 评分/推荐理由/来源头像/原图直连 + 热点榜/日报入口。

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  Radar,
  RefreshCw,
  Newspaper,
  Sparkles,
  TrendingUp,
  CircleAlert,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react'
import { Flame } from '@/components/icons/lucide-safe'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { useNewsReadIds } from '@ihui/shared/hooks/use-news-read-ids'
import { useNewsFavorites } from '@ihui/shared/hooks/use-news-favorites'
import type { NewsHotTopic } from '@ihui/shared/news'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { fetchAiWorldNews, fetchAiWorldNewsBrief, fetchAiWorldNewsFacets } from './helpers'
import type { AiWorldItem, AiWorldNewsBrief } from './types'
import { AiNewsCard } from './AiNewsCard'
import { HotTopicsList } from '../HotTopicsList'
import { NEWS_WEB_STORAGE } from '../news-storage'
import { cn } from '@/lib/utils'

type ScopeKey = 'selected' | 'latest' | 'all'

const SCOPES: Array<{ key: ScopeKey; label: string }> = [
  { key: 'selected', label: '精选' },
  { key: 'latest', label: '24 小时' },
  { key: 'all', label: '全网' },
]

const CATEGORY_OPTIONS: Array<{ key: string; label: string; dot: string }> = [
  { key: '', label: '全部', dot: 'bg-slate-400' },
  { key: 'model', label: '模型', dot: 'bg-violet-500' },
  { key: 'product', label: '产品', dot: 'bg-sky-500' },
  { key: 'industry', label: '行业', dot: 'bg-amber-500' },
  { key: 'paper', label: '论文', dot: 'bg-emerald-500' },
  { key: 'tip', label: '技巧', dot: 'bg-rose-500' },
  { key: 'opinion', label: '观点', dot: 'bg-indigo-500' },
]

function storyIdFromUrl(url: string): string {
  const match = /\/story\/([A-Za-z0-9_-]+)/.exec(url || '')
  return match?.[1] ?? ''
}

function dayKeyOf(iso: string | null | undefined): string {
  if (!iso) return 'unknown'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'unknown'
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

function dayHeadingOf(iso: string | null | undefined): string {
  if (!iso) return '最新情报'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '最新情报'
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const diffDays = Math.round((today - target) / 86_400_000)
  let label = ''
  try {
    label = new Intl.DateTimeFormat('zh-CN', {
      month: 'long',
      day: 'numeric',
      weekday: 'short',
    }).format(date)
  } catch {
    label = `${date.getMonth() + 1}月${date.getDate()}日`
  }
  if (diffDays === 0) return `今天 · ${label}`
  if (diffDays === 1) return `昨天 · ${label}`
  return label
}

function groupByDay(items: AiWorldItem[]): Array<{ key: string; items: AiWorldItem[] }> {
  const groups: Array<{ key: string; items: AiWorldItem[] }> = []
  for (const item of items) {
    const key = dayKeyOf(item.publishedAt ?? item.fetchedAt)
    const last = groups.at(-1)
    if (last && last.key === key) last.items.push(item)
    else groups.push({ key, items: [item] })
  }
  return groups
}

function HotTopicListFromBrief({ brief }: { brief: AiWorldNewsBrief | undefined }) {
  const topics: NewsHotTopic[] = (brief?.hotTopics ?? []).slice(0, 4).map((topic, index) => {
    const storyId = storyIdFromUrl(topic.storyUrl) || `aihot-${topic.id || index}`
    return {
      id: String(topic.id ?? index),
      storyPublicId: storyId,
      externalItemId: String(topic.id ?? ''),
      rank: topic.rank || index + 1,
      title: topic.title,
      summary: null,
      sourceName: topic.sourceName || null,
      originalUrl: topic.originalUrl || null,
      sourceCount: topic.sourceCount ?? 0,
      signalCount: topic.signalCount ?? 0,
      participantCount: topic.participantCount ?? 0,
      sourceNames: topic.sourceNames ?? [],
      latestAt: topic.latestAt ?? null,
      articleId: null,
      articleSummary: null,
    }
  })
  return <HotTopicsList topics={topics} limit={4} compact />
}

function DailyBriefPanel({ brief }: { brief: AiWorldNewsBrief | undefined }) {
  const daily = brief?.daily
  return (
    <div className="flex h-full flex-col rounded-2xl bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-body-sm font-semibold">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300">
            <Radar className="h-3.5 w-3.5" aria-hidden />
          </span>
          AI 日报
          {daily?.date && (
            <span className="text-caption font-normal text-muted-foreground">{daily.date}</span>
          )}
        </div>
        <Link
          href="/news/daily"
          className="inline-flex items-center gap-0.5 text-caption font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          完整日报
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>

      {!daily ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 py-5 text-center text-label text-muted-foreground">
          <span>日报尚未生成，稍后自动更新</span>
          <AiAssistButton ctx={{ channel: 'list', errorCode: 'ai_world.brief_empty' }} />
        </div>
      ) : (
        <>
          <h3 className="mt-3 text-title font-semibold leading-snug tracking-tight">
            <Link href="/news/daily" className="transition-colors hover:text-primary">
              {daily.lead.title}
            </Link>
          </h3>
          {daily.lead.summary && (
            <p className="mt-1.5 line-clamp-2 text-body-sm leading-relaxed text-muted-foreground">
              {daily.lead.summary}
            </p>
          )}
          {daily.highlights.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {daily.highlights.slice(0, 3).map((highlight, index) => (
                <li key={highlight.id || index} className="flex items-start gap-2 text-caption">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-muted text-badge font-semibold text-muted-foreground">
                    {index + 1}
                  </span>
                  <span className="line-clamp-1 text-foreground/80">{highlight.title}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

function HotPanel({ brief }: { brief: AiWorldNewsBrief | undefined }) {
  return (
    <div className="rounded-2xl bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-body-sm font-semibold">
          <Flame className="h-4 w-4 text-orange-500" aria-hidden />
          今日热点
        </div>
        <Link
          href="/news/hot"
          className="inline-flex items-center gap-0.5 text-caption font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          完整榜单
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
      {(brief?.hotTopics.length ?? 0) > 0 ? (
        <HotTopicListFromBrief brief={brief} />
      ) : (
        <div className="py-5 text-center text-label text-muted-foreground">暂无热点事件</div>
      )}
    </div>
  )
}

export function NewsFeed() {
  const [scope, setScope] = React.useState<ScopeKey>('selected')
  const [category, setCategory] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [onlyUnread, setOnlyUnread] = React.useState(false)
  const pageSize = 18
  const { readIds, markRead } = useNewsReadIds(NEWS_WEB_STORAGE)
  const favorites = useNewsFavorites(NEWS_WEB_STORAGE)

  const { data: brief, isLoading: briefLoading } = useQuery({
    queryKey: ['ai-world-news-brief'],
    queryFn: fetchAiWorldNewsBrief,
    refetchInterval: 5 * 60_000,
    staleTime: 2 * 60_000,
  })

  const { data: facets } = useQuery({
    queryKey: ['ai-world-news-facets'],
    queryFn: fetchAiWorldNewsFacets,
    refetchInterval: 60_000,
    staleTime: 30_000,
  })

  const scopeConfig = React.useMemo(() => {
    if (scope === 'selected') {
      return { provider: 'aihot-selected' as const, window: '7d' as const }
    }
    if (scope === 'latest') {
      return { provider: 'aihot' as const, window: '24h' as const }
    }
    return { provider: undefined, window: 'all' as const }
  }, [scope])

  const {
    data,
    isLoading,
    isFetching,
    isFetchingNextPage,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
  } = useInfiniteQuery({
    queryKey: ['ai-world-news-list', scope, category, search],
    queryFn: ({ pageParam }) =>
      fetchAiWorldNews({
        provider: scopeConfig.provider,
        window: scopeConfig.window,
        newsCategory: scope === 'all' ? undefined : category || undefined,
        search: search.trim() || undefined,
        order: 'latest',
        limit: pageSize,
        offset: pageParam,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((count, page) => count + page.items.length, 0)
      return loaded < lastPage.total ? loaded : undefined
    },
    refetchInterval: scope === 'latest' ? 60_000 : 5 * 60_000,
    staleTime: 30_000,
  })

  const rawItems = React.useMemo(() => data?.pages.flatMap((page) => page.items) ?? [], [data])
  const items = React.useMemo(
    () => (onlyUnread ? rawItems.filter((item) => !readIds.includes(item.id)) : rawItems),
    [rawItems, onlyUnread, readIds],
  )
  const total = data?.pages[0]?.total ?? 0
  const hasMore = Boolean(hasNextPage)
  const groups = React.useMemo(() => groupByDay(items), [items])
  const unreadCount = rawItems.filter((item) => !readIds.includes(item.id)).length

  return (
    <div className="news-desk space-y-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cta text-cta-foreground">
            <Radar className="h-4 w-4" aria-hidden />
          </span>
          <h2 className="text-title font-semibold tracking-tight">AI 情报台</h2>
          <span className="hidden text-caption text-muted-foreground sm:inline">
            7×24 多源聚合 · AI 评分精选
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-caption text-muted-foreground">
          <span className="inline-flex items-center gap-1 rounded-lg bg-muted/70 px-2 py-1">
            <Sparkles className="h-3 w-3 text-amber-500" aria-hidden />
            <strong className="font-semibold text-foreground">
              {(facets?.selected ?? 0).toLocaleString('zh-CN')}
            </strong>
            精选
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-muted/70 px-2 py-1">
            <TrendingUp className="h-3 w-3 text-emerald-500" aria-hidden />
            <strong className="font-semibold text-foreground">
              {(facets?.aihot24h ?? 0).toLocaleString('zh-CN')}
            </strong>
            24h
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-muted/70 px-2 py-1">
            <Newspaper className="h-3 w-3" aria-hidden />
            <strong className="font-semibold text-foreground">
              {(facets?.total ?? 0).toLocaleString('zh-CN')}
            </strong>
            全网
          </span>
          <span className="hidden items-center gap-1 rounded-lg bg-muted/70 px-2 py-1 sm:inline-flex">
            {facets?.sources ?? 0} 信源
          </span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {isFetching && <RefreshCw className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
          <Button variant="ghost" size="sm" onClick={() => void refetch()} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            刷新
          </Button>
        </div>
      </div>

      {briefLoading ? (
        <div className="news-feed-grid">
          <div className="h-40 animate-pulse rounded-2xl bg-muted" />
          <div className="h-40 animate-pulse rounded-2xl bg-muted" />
        </div>
      ) : (
        <div className="news-feed-grid items-stretch">
          <DailyBriefPanel brief={brief} />
          <HotPanel brief={brief} />
        </div>
      )}

      <div className="space-y-3 rounded-2xl bg-card p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="资讯范围"
            className="flex items-center gap-0.5 rounded-xl bg-muted/60 p-0.5"
          >
            {SCOPES.map((item) => {
              const active = scope === item.key
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setScope(item.key)
                    setCategory('')
                  }}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-caption font-medium transition-colors',
                    active
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
          <SearchInput
            size="md"
            wrapperClassName="min-w-[160px] flex-1"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="搜索主题、公司、模型或事件"
          />
          <button
            type="button"
            aria-pressed={onlyUnread}
            onClick={() => setOnlyUnread((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-caption font-medium transition-colors',
              onlyUnread
                ? 'bg-foreground text-background'
                : 'bg-muted/60 text-muted-foreground hover:text-foreground',
            )}
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
            只看未读{unreadCount > 0 ? ` ${unreadCount}` : ''}
          </button>
        </div>

        {scope !== 'all' && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {CATEGORY_OPTIONS.map((option) => {
              const active = category === option.key
              return (
                <button
                  key={option.key || 'all'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(option.key)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-caption transition-colors',
                    active
                      ? 'bg-foreground font-medium text-background'
                      : 'bg-muted/50 text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  <span className={cn('h-1.5 w-1.5 rounded-full', option.dot)} aria-hidden />
                  {option.label}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {error ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <CircleAlert className="h-5 w-5 text-destructive" aria-hidden />
            <div className="text-body font-medium">资讯加载失败</div>
            <div className="text-label text-muted-foreground">请检查网络后重试</div>
            <Button variant="secondary" size="sm" onClick={() => void refetch()}>
              重新加载
            </Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="h-[138px] animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <CircleAlert className="h-5 w-5 text-muted-foreground" aria-hidden />
            <div className="text-body text-muted-foreground">
              {onlyUnread
                ? '没有未读情报了，关闭「只看未读」查看全部'
                : search
                  ? '没有匹配的资讯，换个关键词试试'
                  : scope === 'selected'
                    ? '精选池暂时没有新内容'
                    : '暂无资讯'}
            </div>
            {onlyUnread ? (
              <Button variant="secondary" size="sm" onClick={() => setOnlyUnread(false)}>
                查看全部
              </Button>
            ) : (
              <AiAssistButton ctx={{ channel: 'list', errorCode: 'ai_world.news_empty' }} />
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-5">
            {groups.map((group, groupIndex) => (
              <section key={group.key} className="space-y-2.5">
                <div className="flex items-center gap-3 px-1">
                  <h3
                    className="shrink-0 text-body-sm font-semibold text-foreground/85"
                    suppressHydrationWarning
                  >
                    {dayHeadingOf(group.items[0]?.publishedAt ?? group.items[0]?.fetchedAt)}
                  </h3>
                  <span className="text-caption text-muted-foreground">
                    {group.items.length} 条
                  </span>
                  <span aria-hidden className="h-px flex-1 bg-line-divider" />
                </div>
                <div className="space-y-2.5">
                  {group.items.map((item, index) => (
                    <AiNewsCard
                      key={item.id}
                      item={item}
                      isRead={readIds.includes(item.id)}
                      favorited={favorites.favoriteIds.includes(item.id)}
                      onToggleFavorite={favorites.toggleFavorite}
                      onOpen={markRead}
                      priority={groupIndex === 0 && index === 0}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="text-caption text-muted-foreground">
              已展示 {items.length} / {total.toLocaleString('zh-CN')} 条
            </div>
            {hasMore && (
              <Button
                variant="secondary"
                size="sm"
                disabled={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
              >
                {isFetchingNextPage ? '加载中…' : '加载更多'}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
