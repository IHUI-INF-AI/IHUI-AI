// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AI 资讯情报台:AIHOT 日报/热点 + 精选/24h/全网三层信息流。

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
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

const SCOPES: Array<{ key: ScopeKey; labelKey: string; hintKey: string }> = [
  { key: 'selected', labelKey: 'scopeSelected', hintKey: 'scopeSelectedHint' },
  { key: 'latest', labelKey: 'scopeLatest', hintKey: 'scopeLatestHint' },
  { key: 'all', labelKey: 'scopeAll', hintKey: 'scopeAllHint' },
]

const CATEGORY_OPTIONS: Array<{ key: string; labelKey: string; dot: string }> = [
  { key: '', labelKey: 'catAll', dot: 'bg-slate-400' },
  { key: 'model', labelKey: 'catModel', dot: 'bg-violet-500' },
  { key: 'product', labelKey: 'catProduct', dot: 'bg-sky-500' },
  { key: 'industry', labelKey: 'catIndustry', dot: 'bg-amber-500' },
  { key: 'paper', labelKey: 'catPaper', dot: 'bg-emerald-500' },
  { key: 'tip', labelKey: 'catTip', dot: 'bg-rose-500' },
  { key: 'opinion', labelKey: 'catOpinion', dot: 'bg-indigo-500' },
]

const CATEGORY_KEY: Record<string, string> = {
  model: 'catModel',
  product: 'catProduct',
  industry: 'catIndustry',
  paper: 'catPaper',
  tip: 'catTip',
  opinion: 'catOpinion',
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

// 与 next-intl Translator 的 values 签名对齐（string | number | Date）：
// 早先写 Record<string, unknown> 比它宽，strictFunctionTypes 下反而不兼容。
type TFn = (key: string, values?: Record<string, string | number | Date>) => string

function timeAgo(value: string | null, t: TFn, locale: string): string {
  if (!value) return ''
  const time = new Date(value).getTime()
  if (!Number.isFinite(time)) return ''
  const diff = Math.max(0, Date.now() - time)
  const minute = 60_000
  if (diff < minute) return t('timeJustNow')
  if (diff < 60 * minute) return t('timeMinutesAgo', { n: Math.floor(diff / minute) })
  if (diff < 24 * 60 * minute) return t('timeHoursAgo', { n: Math.floor(diff / (60 * minute)) })
  if (diff < 7 * 24 * 60 * minute)
    return t('timeDaysAgo', { n: Math.floor(diff / (24 * 60 * minute)) })
  return new Intl.DateTimeFormat(locale, { month: '2-digit', day: '2-digit' }).format(
    new Date(time),
  )
}

function NewsCard({ item }: { item: AiWorldItem }) {
  const t = useTranslations('aiNewsFeed')
  const locale = useLocale()
  const metadata = item.metadata ?? {}
  const category = asText(metadata.newsCategory)
  const categoryLabel = asText(metadata.newsCategoryLabel) || t(CATEGORY_KEY[category] ?? 'catNews')
  const sourceName = asText(metadata.sourceName) || item.source || 'AIHOT'
  const selected = metadata.selected === true || metadata.selected === 'true'
  const provider = asText(metadata.provider)
  const originalUrl = asText(metadata.originalUrl) || item.url || ''
  const aihotUrl = asText(metadata.aihotUrl) || ''
  const isAihot = provider === 'AIHOT'

  return (
    <article className="group rounded-lg border bg-card p-4 transition-colors hover:border-stroke-strong hover:bg-accent/30">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stroke-default bg-muted/40">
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
                {t('badgeAllSources')}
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
                {t('badgeSelected')}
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
              {timeAgo(item.publishedAt ?? item.fetchedAt, t, locale)}
            </span>
            <span className="max-w-[260px] truncate">@{sourceName}</span>
            {originalUrl && (
              <a
                href={originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-foreground/70 hover:text-cta"
              >
                {t('original')}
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
                {t('aihotPage')}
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
  const t = useTranslations('aiNewsFeed')
  const daily = brief?.daily
  const hotTopics = brief?.hotTopics ?? []

  if (!daily && hotTopics.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex items-center gap-3 p-4 text-body text-muted-foreground">
          <CircleAlert className="h-4 w-4 text-amber-500" />
          {t('briefUnavailable')}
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
                {t('briefTitle')}
              </span>
              <span>{daily.date}</span>
              <span>·</span>
              <span>{t('briefSubtitle')}</span>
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
              <div className="rounded-lg border border-stroke-inverse dark:border-stroke-default bg-white/[0.04] p-3 text-label leading-relaxed text-slate-300">
                {t('briefEmpty')}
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
                    className="group/h rounded-lg border border-stroke-inverse dark:border-stroke-default bg-white/[0.04] p-3 transition-colors hover:bg-white/[0.09]"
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
              {t('briefViewFull')}
              <ChevronRight className="h-3 w-3" />
            </a>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-dashed">
          <CardContent className="flex h-full items-center justify-center p-5 text-body text-muted-foreground min-[640px]:p-5">
            {t('briefNotReady')}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-label font-semibold">
              <Flame className="h-4 w-4 text-orange-500" />
              {t('hotTitle')}
            </div>
            <span className="text-badge text-muted-foreground">
              {t('hotSources', { n: facets?.sources ?? 0 })}
            </span>
          </div>

          {hotTopics.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center text-label text-muted-foreground">
              <span>{t('hotEmpty')}</span>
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
                      {topic.sourceCount > 0
                        ? t('hotSourceCount', { n: topic.sourceCount })
                        : topic.sourceName}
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
  const t = useTranslations('aiNewsFeed')
  const locale = useLocale()
  const items = [
    { label: t('statSelected'), value: facets?.selected ?? 0, icon: Sparkles },
    { label: t('stat24h'), value: facets?.aihot24h ?? 0, icon: TrendingUp },
    { label: t('statTotal'), value: facets?.total ?? 0, icon: Newspaper },
  ]
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map((item) => {
        const Icon = item.icon
        return (
          <div
            key={item.label}
            className="rounded-lg border border-stroke-default bg-card px-3 py-2"
          >
            <div className="flex items-center gap-1 text-badge text-muted-foreground">
              <Icon className="h-3 w-3" />
              {item.label}
            </div>
            <div className="mt-1 text-heading font-semibold leading-none tabular-nums">
              {item.value.toLocaleString(locale)}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function NewsFeed() {
  const t = useTranslations('aiNewsFeed')
  const locale = useLocale()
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
    ? timeAgo(facets.lastSyncedAt, t, locale)
    : brief?.updatedAt
      ? timeAgo(brief.updatedAt, t, locale)
      : ''

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-label font-medium text-muted-foreground">
            <Radar className="h-4 w-4 text-cta" />
            {t('feedTitle')}
          </div>
          <h2 className="mt-1 text-title font-semibold tracking-tight">{t('feedHeading')}</h2>
          <p className="mt-1 text-label text-muted-foreground">
            {t('feedDesc')}
            {latestSync && t('feedSyncedAt', { time: latestSync })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isFetching && <RefreshCw className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
          <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            {t('refresh')}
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

      <div className="space-y-3 rounded-xl border border-stroke-default bg-card p-3">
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
              <span className="block text-label font-semibold">{t(item.labelKey)}</span>
              <span
                className={`block text-badge ${scope === item.key ? 'text-background/70' : 'text-muted-foreground/70'}`}
              >
                {t(item.hintKey)}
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
            placeholder={t('searchPlaceholder')}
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
                    {t(option.labelKey)}
                    {count > 0 && <span className="text-muted-foreground">{count}</span>}
                  </Button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {error ? (
        <Card className="border-stroke-danger/30">
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <CircleAlert className="h-5 w-5 text-destructive" />
            <div className="text-body font-medium">{t('loadFailed')}</div>
            <div className="text-label text-muted-foreground">{t('loadFailedHint')}</div>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              {t('retry')}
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
            {search ? t('emptySearch') : scope === 'selected' ? t('emptySelected') : t('emptyAll')}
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
              {t('shownCount', { n: items.length, total: total.toLocaleString(locale) })}
            </div>
            {hasMore && (
              <Button
                variant="outline"
                size="sm"
                disabled={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
              >
                {isFetchingNextPage ? t('loadingMore') : t('loadMore')}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
