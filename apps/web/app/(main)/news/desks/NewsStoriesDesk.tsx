// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { ChevronLeft, ChevronRight, Layers, Search, X } from 'lucide-react'
import { useNewsStoriesArchive } from '@ihui/shared/hooks/use-news-stories-archive'
import { Empty, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { cn } from '@/lib/utils'
import { NewsDeskNav } from '../NewsDeskNav'
import { StoryArchiveCard } from '../StoryArchiveCard'
import { formatNewsCompactDateTime as formatTime } from '../helpers'

type StatusFilter = 'all' | 'active' | 'watching' | 'settled'
type ArchiveSort = 'latest' | 'reports' | 'sources'

const STATUS_OPTIONS: Array<{ key: StatusFilter; labelKey: string }> = [
  { key: 'all', labelKey: 'statusAll' },
  { key: 'active', labelKey: 'statusActive' },
  { key: 'watching', labelKey: 'statusWatching' },
  { key: 'settled', labelKey: 'statusSettled' },
]

const SORT_OPTIONS: Array<{ key: ArchiveSort; labelKey: string }> = [
  { key: 'latest', labelKey: 'sortLatest' },
  { key: 'reports', labelKey: 'sortReports' },
  { key: 'sources', labelKey: 'sortSources' },
]

export function NewsStoriesDesk() {
  const t = useTranslations('aiNews')
  const locale = useLocale()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<StatusFilter>('all')
  const [topic, setTopic] = useState('')
  const [sort, setSort] = useState<ArchiveSort>('latest')
  const [searchInput, setSearchInput] = useState('')
  const [q, setQ] = useState('')

  useEffect(() => {
    const next = searchInput.trim()
    const timer = window.setTimeout(() => {
      if (next !== q) {
        setQ(next)
        setPage(1)
      }
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput, q])

  const archive = useNewsStoriesArchive({
    page,
    status,
    topic: topic || undefined,
    q: q || undefined,
    sort,
  })
  const data = archive.data
  const shownPage = data.page
  const pageCount = data.pageCount
  const statusCounts = useMemo<Record<StatusFilter, number>>(
    () => ({
      all: data.meta.archivedTotal || data.total || data.entries.length,
      active: data.statusCounts.active,
      watching: data.statusCounts.watching,
      settled: data.statusCounts.settled,
    }),
    [data],
  )
  const hasActiveFilter = status !== 'all' || Boolean(topic) || Boolean(q)
  const topicChips = useMemo(() => {
    const chips = data.topTopics.slice(0, 12)
    if (topic && !chips.some((item) => item.slug === topic)) {
      chips.push({ slug: topic, name: topic, count: 0 })
    }
    return chips
  }, [data.topTopics, topic])

  const changeStatus = (next: StatusFilter) => {
    setStatus(next)
    setPage(1)
  }
  const changeTopic = (next: string) => {
    setTopic((current) => (current === next ? '' : next))
    setPage(1)
  }
  const changeSort = (next: ArchiveSort) => {
    setSort(next)
    setPage(1)
  }
  const resetFilters = () => {
    setStatus('all')
    setTopic('')
    setSort('latest')
    setSearchInput('')
    setQ('')
    setPage(1)
  }

  const showInitialSkeleton = archive.isLoading && data.entries.length === 0
  const topicLabel = (slug: string, fallback: string) => {
    const key = `newsTopics.topicLabels.${slug}`
    return t.has(key) ? t(key) : fallback
  }

  return (
    <PageShell
      back={false}
      padded={false}
      className="mx-auto w-full max-w-[1040px] space-y-4 px-4 py-4 sm:px-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/12 text-amber-700 dark:text-amber-300">
            <Layers className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <h1 className="text-title font-semibold tracking-tight">{t('newsStories.title')}</h1>
            <p className="text-caption text-muted-foreground">{t('newsStories.subtitle')}</p>
          </div>
        </div>
        <NewsDeskNav />
      </div>

      <section className="space-y-3 rounded-2xl bg-card p-4 shadow-elevation-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={t('newsStories.searchPlaceholder')}
              aria-label={t('newsStories.searchAria')}
              className="h-10 w-full rounded-md bg-muted/60 pl-10 pr-10 text-body-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-line-focus"
            />
            {searchInput && (
              <button
                type="button"
                aria-label={t('newsStories.clearSearch')}
                onClick={() => setSearchInput('')}
                className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label={t('newsStories.sortAria')}>
            {SORT_OPTIONS.map((item) => {
              const active = sort === item.key
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => changeSort(item.key)}
                  className={cn(
                    'rounded-md px-2.5 py-1.5 text-caption font-medium transition-colors',
                    active
                      ? 'bg-foreground text-background'
                      : 'bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                  )}
                >
                  {t(`newsStories.${item.labelKey}`)}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('newsStories.statusAria')}>
          {STATUS_OPTIONS.map((item) => {
            const active = status === item.key
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => changeStatus(item.key)}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-caption font-medium transition-colors',
                  active
                    ? 'bg-foreground text-background'
                    : 'bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                )}
              >
                {t(`newsStories.${item.labelKey}`)}
                <span
                  className={cn(
                    'tabular-nums',
                    active ? 'text-background/70' : 'text-muted-foreground/80',
                  )}
                >
                  {statusCounts[item.key]}
                </span>
              </button>
            )
          })}
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-1 rounded-md px-2 py-1 text-caption font-medium text-primary transition-colors hover:bg-primary/10"
            >
              {t('newsStories.clearFilters')}
            </button>
          )}
        </div>

        {topicChips.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label={t('newsStories.topicAria')}
          >
            <span className="mr-0.5 text-caption text-muted-foreground">
              {t('newsStories.hotTopics')}
            </span>
            {topicChips.map((item) => {
              const active = topic === item.slug
              return (
                <button
                  key={item.slug}
                  type="button"
                  aria-pressed={active}
                  onClick={() => changeTopic(item.slug)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-caption transition-colors',
                    active
                      ? 'bg-foreground text-background'
                      : 'bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                  )}
                >
                  {topicLabel(item.slug, item.name)}
                  {item.count > 0 && (
                    <span
                      className={cn(
                        'tabular-nums',
                        active ? 'text-background/70' : 'text-muted-foreground/70',
                      )}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-caption text-muted-foreground">
        <span>
          {t('newsStories.archiveCount', { count: statusCounts.all })}
          {data.meta.syncedAt
            ? t('newsStories.snapshotUpdated', { time: formatTime(data.meta.syncedAt, locale) })
            : ''}
          {archive.isFetching && !showInitialSkeleton ? t('newsStories.updating') : ''}
        </span>
        <Link href="/news/hot" className="font-medium text-foreground hover:text-primary">
          {t('newsStories.hotLink')}
        </Link>
      </div>

      {showInitialSkeleton ? (
        <div className="space-y-2.5" role="status" aria-label={t('newsStories.loadingAria')}>
          {[0, 1, 2, 3, 4].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : archive.error && data.entries.length === 0 ? (
        <ErrorState
          message={archive.error}
          onRetry={archive.refresh}
          retryLabel={t('newsStories.retry')}
        />
      ) : data.entries.length === 0 ? (
        <Empty
          icon={Layers}
          title={
            hasActiveFilter
              ? t('newsStories.emptyFilteredTitle')
              : t('newsStories.emptyNoneTitle')
          }
          description={
            hasActiveFilter
              ? t('newsStories.emptyFilteredDesc')
              : t('newsStories.emptyNoneDesc')
          }
        />
      ) : (
        <ol className="space-y-2.5">
          {data.entries.map((entry) => (
            <StoryArchiveCard key={entry.publicId} entry={entry} />
          ))}
        </ol>
      )}

      {data.total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-caption text-muted-foreground">
          <span>
            {t('newsStories.pageInfo', { page: shownPage, pages: pageCount, total: data.total })}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={shownPage <= 1 || archive.isFetching}
              onClick={() => setPage(1)}
              className="rounded-md bg-muted px-2.5 py-1.5 font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t('newsStories.first')}
            </button>
            <button
              type="button"
              disabled={shownPage <= 1 || archive.isFetching}
              onClick={() => setPage(Math.max(1, shownPage - 1))}
              className="inline-flex items-center gap-1 rounded-md bg-muted px-2.5 py-1.5 font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
              {t('newsStories.prev')}
            </button>
            <button
              type="button"
              disabled={shownPage >= pageCount || archive.isFetching}
              onClick={() => setPage(Math.min(pageCount, shownPage + 1))}
              className="inline-flex items-center gap-1 rounded-md bg-muted px-2.5 py-1.5 font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t('newsStories.next')}
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            </button>
            <button
              type="button"
              disabled={shownPage >= pageCount || archive.isFetching}
              onClick={() => setPage(pageCount)}
              className="rounded-md bg-muted px-2.5 py-1.5 font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t('newsStories.last')}
            </button>
          </div>
        </div>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
