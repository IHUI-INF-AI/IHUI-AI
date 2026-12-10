// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AI 资讯情报台:AIHOT 日报/热点 + 精选/24h/全网三层信息流。

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  Radar,
  Flame,
  Clock3,
  ExternalLink,
  Sparkles,
  RefreshCw,
  Newspaper,
  ChevronRight,
  TrendingUp,
  CircleAlert,
} from 'lucide-react'

import { Button, Card, CardContent, SearchInput, TapTarget } from '@ihui/ui-react'

import { fetchAiWorldNews, fetchAiWorldNewsBrief, fetchAiWorldNewsFacets } from './helpers'
import type { AiWorldItem, AiWorldNewsBrief, AiWorldNewsFacets } from './types'
import { AiAssistButton } from '@/components/ai/ai-assist'

type ScopeKey = 'selected' | 'latest' | 'all'

const SCOPES: Array<{ key: ScopeKey; label: string; hint: string }> = [
  { key: 'selected', label: 'AIHOT 精选', hint: '一手策展 · 近 7 天' },
  { key: 'latest', label: '24 小时', hint: '实时情报 · 全网新鲜事' },
  { key: 'all', label: '全网聚合', hint: '历史全量 · 可搜索' },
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

const CATEGORY_LABEL: Record<string, string> = {
  model: '模型',
  product: '产品',
  industry: '行业',
  paper: '论文',
  tip: '技巧',
  opinion: '观点',
}

const CATEGORY_TONE: Record<string, string> = {
  model: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
  product: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
  industry: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  paper: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  tip: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
  opinion: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function timeAgo(value: string | null): string {
  if (!value) return ''
  const time = new Date(value).getTime()
  if (!Number.isFinite(time)) return ''
  const diff = Math.max(0, Date.now() - time)
  const minute = 60_000
  if (diff < minute) return '刚刚'
  if (diff < 60 * minute) return `${Math.floor(diff / minute)} 分钟前`
  if (diff < 24 * 60 * minute) return `${Math.floor(diff / (60 * minute))} 小时前`
  if (diff < 7 * 24 * 60 * minute) return `${Math.floor(diff / (24 * 60 * minute))} 天前`
  return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit' }).format(
    new Date(time),
  )
}

function NewsCard({ item }: { item: AiWorldItem }) {
  const metadata = item.metadata ?? {}
  const category = asText(metadata.newsCategory)
  const categoryLabel = asText(metadata.newsCategoryLabel) || CATEGORY_LABEL[category] || '资讯'
  const sourceName = asText(metadata.sourceName) || item.source || 'AIHOT'
  const selected = metadata.selected === true || metadata.selected === 'true'
  const provider = asText(metadata.provider)
  const originalUrl = asText(metadata.originalUrl) || item.url || ''
  const aihotUrl = asText(metadata.aihotUrl) || ''
  const isAihot = provider === 'AIHOT'

  return (
    <article className="group rounded-lg border bg-card p-4 transition-colors hover:border-foreground/20 hover:bg-accent/30">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-muted/40">
          {selected ? (
            <Sparkles className="h-4 w-4 text-amber-500" />
          ) : (
            <Newspaper className="h-4 w-4 text-muted-foreground" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            {isAihot ? (
              <span className="rounded-md bg-foreground px-1.5 py-0.5 text-badge font-semibold tracking-wide text-background">
                AIHOT
              </span>
            ) : (
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-badge font-medium text-muted-foreground">
                全网
              </span>
            )}
            {category && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-badge font-medium ${CATEGORY_TONE[category] ?? 'bg-muted text-muted-foreground'}`}
              >
                {categoryLabel}
              </span>
            )}
            {selected && (
              <span className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-badge font-medium text-amber-700 dark:text-amber-300">
                精选
              </span>
            )}
          </div>

          <Link
            href={`/ai-world/${item.id}`}
            className="block text-strong font-semibold leading-snug text-foreground transition-colors group-hover:text-cta"
          >
            {item.title}
          </Link>

          {item.summary && (
            <p className="mt-1 line-clamp-2 text-body-sm leading-relaxed text-muted-foreground">
              {item.summary}
            </p>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Clock3 className="h-3 w-3" />
              {timeAgo(item.publishedAt ?? item.fetchedAt)}
            </span>
            <span className="max-w-[260px] truncate">@{sourceName}</span>
            {originalUrl && (
              <a
                href={originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-foreground/70 hover:text-cta"
              >
                原文
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {aihotUrl && isAihot && (
              <a
                href={aihotUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-foreground/70 hover:text-cta"
              >
                AIHOT 情报页
                <ChevronRight className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

function DailyBrief({
  brief,
  facets,
}: {
  brief: AiWorldNewsBrief | undefined
  facets: AiWorldNewsFacets | undefined
}) {
  const daily = brief?.daily
  const hotTopics = brief?.hotTopics ?? []

  if (!daily && hotTopics.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex items-center gap-3 p-4 text-body text-muted-foreground">
          <CircleAlert className="h-4 w-4 text-amber-500" />
          AIHOT 日报/热点暂时不可用,下方实时流仍可正常浏览。
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="grid items-start gap-3 min-[1024px]:grid-cols-[1.45fr_0.55fr]">
      {daily ? (
        <Card className="overflow-hidden border-0 bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 text-slate-100">
          <CardContent className="space-y-4 p-5 min-[640px]:p-5">
            <div className="flex flex-wrap items-center gap-2 text-caption text-slate-400">
              <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 font-medium text-slate-200">
                <Radar className="h-3 w-3" />
                AIHOT 日报
              </span>
              <span>{daily.date}</span>
              <span>·</span>
              <span>一手情报 · 每日更新</span>
            </div>

            <div>
              <h3 className="text-heading-sm font-semibold leading-snug text-white">
                {daily.lead.title}
              </h3>
              {daily.lead.summary && (
                <p className="mt-2 line-clamp-3 text-body-sm leading-relaxed text-slate-300">
                  {daily.lead.summary}
                </p>
              )}
            </div>

            {daily.highlights.length === 0 && (
              <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3 text-label leading-relaxed text-slate-300">
                今日暂无新的 AI 大事。情报台仍按 10 分钟频率捕捉 24
                小时增量,可在下方实时流继续查看最新原文。
              </div>
            )}

            {daily.highlights.length > 0 && (
              <div className="grid gap-2 min-[640px]:grid-cols-3">
                {daily.highlights.slice(0, 3).map((highlight, index) => (
                  <a
                    key={highlight.id}
                    href={highlight.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group/h rounded-lg border border-white/10 bg-white/[0.04] p-3 transition-colors hover:bg-white/[0.09]"
                  >
                    <div className="mb-1 flex items-center gap-1.5 text-badge text-slate-400">
                      <span className="flex h-4 w-4 items-center justify-center rounded bg-white/10 font-semibold text-slate-200">
                        {index + 1}
                      </span>
                      <span className="truncate">{highlight.sourceName}</span>
                    </div>
                    <div className="line-clamp-3 text-label font-medium leading-snug text-slate-200 group-hover/h:text-white">
                      {highlight.title}
                    </div>
                  </a>
                ))}
              </div>
            )}

            <a
              href={daily.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-label font-medium text-sky-300 hover:text-sky-200"
            >
              查看完整 AIHOT 日报
              <ChevronRight className="h-3 w-3" />
            </a>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-dashed">
          <CardContent className="flex h-full items-center justify-center p-5 text-body text-muted-foreground min-[640px]:p-5">
            今日日报尚未生成
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-label font-semibold">
              <Flame className="h-4 w-4 text-orange-500" />
              今日热点
            </div>
            <span className="text-badge text-muted-foreground">来源 {facets?.sources ?? 0} 个</span>
          </div>

          {hotTopics.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center text-label text-muted-foreground">
              <span>暂无热点</span>
              <AiAssistButton ctx={{ channel: 'list', errorCode: 'ai_world.hotspots_empty' }} />
            </div>
          ) : (
            <div className="space-y-2.5">
              {hotTopics.slice(0, 5).map((topic) => (
                <a
                  key={topic.id}
                  href={topic.storyUrl || topic.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-2.5 rounded-lg px-1 py-1 transition-colors hover:bg-accent/50"
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-badge font-bold ${
                      topic.rank <= 3
                        ? 'bg-orange-500 text-white'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {topic.rank}
                  </span>
                  <div className="min-w-0">
                    <div className="line-clamp-2 text-label font-medium leading-snug">
                      {topic.title}
                    </div>
                    <div className="mt-0.5 text-badge text-muted-foreground">
                      {topic.sourceCount > 0 ? `${topic.sourceCount} 个信源` : topic.sourceName}
                    </div>
                  </div>
                </a>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function Stats({ facets }: { facets: AiWorldNewsFacets | undefined }) {
  const items = [
    { label: 'AIHOT 精选', value: facets?.selected ?? 0, icon: Sparkles },
    { label: '24h 新增', value: facets?.aihot24h ?? 0, icon: TrendingUp },
    { label: '全网资讯', value: facets?.total ?? 0, icon: Newspaper },
  ]
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map((item) => {
        const Icon = item.icon
        return (
          <div key={item.label} className="rounded-lg border bg-card px-3 py-2">
            <div className="flex items-center gap-1 text-badge text-muted-foreground">
              <Icon className="h-3 w-3" />
              {item.label}
            </div>
            <div className="mt-1 text-heading font-semibold leading-none tabular-nums">
              {item.value.toLocaleString('zh-CN')}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function NewsFeed() {
  const [scope, setScope] = React.useState<ScopeKey>('selected')
  const [category, setCategory] = React.useState('')
  const [search, setSearch] = React.useState('')
  const pageSize = 18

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

  const items = data?.pages.flatMap((page) => page.items) ?? []
  const total = data?.pages[0]?.total ?? 0
  const hasMore = Boolean(hasNextPage)

  const categoryCounts = React.useMemo(() => {
    const map = new Map<string, number>()
    for (const row of facets?.categories ?? []) map.set(row.key, row.count)
    return map
  }, [facets])

  const latestSync = facets?.lastSyncedAt
    ? timeAgo(facets.lastSyncedAt)
    : brief?.updatedAt
      ? timeAgo(brief.updatedAt)
      : ''

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-label font-medium text-muted-foreground">
            <Radar className="h-4 w-4 text-cta" />
            AI 情报台
          </div>
          <h2 className="mt-1 text-title font-semibold tracking-tight">
            一手 · 最新 · 最全的 AI 情报
          </h2>
          <p className="mt-1 text-label text-muted-foreground">
            AIHOT 策展 + 全网聚合,日报、热点、原文一键直达。
            {latestSync && ` 最近同步 ${latestSync}。`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isFetching && <RefreshCw className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
          <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            刷新
          </Button>
        </div>
      </div>

      <Stats facets={facets} />

      {briefLoading ? (
        <div className="grid items-start gap-3 min-[1024px]:grid-cols-[1.45fr_0.55fr]">
          <div className="h-56 animate-pulse rounded-xl bg-muted" />
          <div className="h-56 animate-pulse rounded-xl bg-muted" />
        </div>
      ) : (
        <DailyBrief brief={brief} facets={facets} />
      )}

      <div className="space-y-3 rounded-xl border bg-card p-3">
        <div className="flex flex-wrap items-center gap-1">
          {SCOPES.map((item) => (
            <TapTarget
              key={item.key}
              type="button"
              onClick={() => {
                setScope(item.key)
                setCategory('')
              }}
              className={`rounded-md px-3 py-1.5 text-left transition-colors ${
                scope === item.key
                  ? 'bg-foreground text-background'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              }`}
            >
              <span className="block text-label font-semibold">{item.label}</span>
              <span
                className={`block text-badge ${scope === item.key ? 'text-background/70' : 'text-muted-foreground/70'}`}
              >
                {item.hint}
              </span>
            </TapTarget>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3">
          <SearchInput
            size="lg"
            wrapperClassName="min-w-[180px] min-[640px]:min-w-[260px] flex-1"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="搜索标题、摘要或正文..."
          />
          {scope !== 'all' && (
            <div className="flex flex-wrap items-center gap-1">
              {CATEGORY_OPTIONS.map((option) => {
                const count =
                  option.key === '' ? (facets?.aihot ?? 0) : (categoryCounts.get(option.key) ?? 0)
                return (
                  <Button
                    key={option.key || 'all'}
                    variant={category === option.key ? 'secondary' : 'ghost'}
                    size="xs"
                    className="gap-1 px-2 text-caption"
                    onClick={() => setCategory(option.key)}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${option.dot}`} />
                    {option.label}
                    {count > 0 && <span className="text-muted-foreground">{count}</span>}
                  </Button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {error ? (
        <Card className="border-destructive/30">
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <CircleAlert className="h-5 w-5 text-destructive" />
            <div className="text-body font-medium">资讯加载失败</div>
            <div className="text-label text-muted-foreground">后端服务可能正在同步,稍后重试。</div>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              重试
            </Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-[104px] animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-body text-muted-foreground">
            {search
              ? '没有匹配的资讯,换个关键词试试。'
              : scope === 'selected'
                ? 'AIHOT 精选正在同步,稍后自动出现。'
                : '暂无资讯,等待下一轮同步。'}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-2">
            {items.map((item) => (
              <NewsCard key={item.id} item={item} />
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="text-label text-muted-foreground">
              已展示 {items.length} / {total.toLocaleString('zh-CN')} 条
            </div>
            {hasMore && (
              <Button
                variant="outline"
                size="sm"
                disabled={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
              >
                {isFetchingNextPage ? '加载中...' : '加载更多'}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
