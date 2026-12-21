// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Compass, Search } from 'lucide-react'
import { useNewsTrends } from '@ihui/shared/hooks/use-news-trends'
import {
  NEWS_TOPIC_GROUPS,
  buildTopicMomentum,
  type NewsTrendCatalogTopic,
} from '@ihui/shared/news'
import { PageShell } from '@/components/common'
import { NewsDeskNav } from '../NewsDeskNav'
import { TopicChronicleDialog } from '../TopicChronicleDialog'
import { NewsTopicCard } from './NewsTopicCard'
import { cn } from '@/lib/utils'

const RANGE_OPTIONS = [7, 14, 30] as const
type TopicRangeDays = (typeof RANGE_OPTIONS)[number]
const SORT_OPTIONS = [
  { value: 'hot', labelKey: 'sortHot' },
  { value: 'rising', labelKey: 'sortRising' },
  { value: 'latest', labelKey: 'sortLatest' },
] as const
type TopicSort = (typeof SORT_OPTIONS)[number]['value']

function latestMs(topic: NewsTrendCatalogTopic): number {
  const ms = Date.parse(topic.latest?.publishedAt ?? '')
  return Number.isFinite(ms) ? ms : 0
}

function compareTopics(
  a: NewsTrendCatalogTopic,
  b: NewsTrendCatalogTopic,
  sort: TopicSort,
): number {
  if (sort === 'rising') {
    return (
      (b.momentum?.delta ?? 0) - (a.momentum?.delta ?? 0) ||
      (b.momentum?.recentCount ?? 0) - (a.momentum?.recentCount ?? 0) ||
      b.count - a.count ||
      a.slug.localeCompare(b.slug)
    )
  }
  if (sort === 'latest') {
    return latestMs(b) - latestMs(a) || b.count - a.count || a.slug.localeCompare(b.slug)
  }
  return b.count - a.count || b.delta - a.delta || a.slug.localeCompare(b.slug)
}

export function NewsTopicsDesk() {
  const t = useTranslations('aiNews')
  const [groupFilter, setGroupFilter] = React.useState('all')
  const [query, setQuery] = React.useState('')
  const [rangeDays, setRangeDays] = React.useState<TopicRangeDays>(30)
  const [sort, setSort] = React.useState<TopicSort>('hot')
  const [chronicleTopic, setChronicleTopic] = React.useState<{
    slug: string
    label: string
  } | null>(null)
  const { data, isLoading, error, refresh } = useNewsTrends(rangeDays)

  const topicLabel = React.useCallback(
    (slug: string, fallback: string) => {
      const key = `newsTopics.topicLabels.${slug}`
      return t.has(key) ? t(key) : fallback
    },
    [t],
  )
  const groupLabel = (id: string, fallback: string) => {
    const key =
      id === 'companies'
        ? 'subscriptionTopics.groupCompanies'
        : id === 'directions'
          ? 'subscriptionTopics.groupDirections'
          : id === 'formats'
            ? 'subscriptionTopics.groupFormats'
            : ''
    return key && t.has(key) ? t(key) : fallback
  }
  const groupDescription = (id: string, fallback: string) => {
    const key =
      id === 'companies'
        ? 'subscriptionTopics.groupCompaniesDesc'
        : id === 'directions'
          ? 'subscriptionTopics.groupDirectionsDesc'
          : id === 'formats'
            ? 'subscriptionTopics.groupFormatsDesc'
            : ''
    return key && t.has(key) ? t(key) : fallback
  }
  const catalogBySlug = React.useMemo(
    () => new Map(data.topicCatalog.map((topic) => [topic.slug, topic])),
    [data.topicCatalog],
  )
  const keyword = query.trim().toLowerCase()
  const groups = React.useMemo(
    () =>
      NEWS_TOPIC_GROUPS.filter((group) => groupFilter === 'all' || group.id === groupFilter)
        .map((group) => {
          const topics = group.topics
            .map((topic) => ({ ...topic, label: topicLabel(topic.slug, topic.label) }))
            .filter((topic) => {
              if (!keyword) return true
              return (
                topic.label.toLowerCase().includes(keyword) ||
                topic.slug.includes(keyword) ||
                topic.keywords.some((word) => word.toLowerCase().includes(keyword))
              )
            })
            .map<NewsTrendCatalogTopic>((topic) => {
              const existing = catalogBySlug.get(topic.slug)
              if (existing) return { ...existing, label: topic.label }
              const dailyCounts = Array.from({ length: rangeDays }, () => 0)
              return {
                slug: topic.slug,
                label: topic.label,
                count: 0,
                previousCount: 0,
                delta: 0,
                groupId: group.id,
                groupLabel: groupLabel(group.id, group.label),
                latest: null,
                dailyCounts,
                momentum: buildTopicMomentum(dailyCounts),
              }
            })
            .sort((a, b) => compareTopics(a, b, sort))
          return {
            ...group,
            label: groupLabel(group.id, group.label),
            description: groupDescription(group.id, group.description),
            topics,
          }
        })
        .filter((group) => group.topics.length > 0),
    [catalogBySlug, groupFilter, keyword, rangeDays, sort, t],
  )
  const activeCount = data.topicCatalog.filter((topic) => topic.count > 0).length
  const warmingCount = data.topicCatalog.filter((topic) => (topic.momentum?.delta ?? 0) > 0).length

  return (
    <>
      <PageShell
        back={false}
        padded={false}
        className="news-desk mx-auto w-full max-w-[1120px] space-y-4 px-4 py-4 sm:px-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-300">
              <Compass className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <h1 className="text-title font-semibold tracking-tight">{t('newsTopics.title')}</h1>
              <p className="text-caption text-muted-foreground">
                {t('newsTopics.subtitle', {
                  count: data.topicCatalog.length,
                  days: rangeDays,
                })}
              </p>
            </div>
          </div>
          <NewsDeskNav />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div
            role="tablist"
            aria-label={t('newsTopics.groupAria')}
            className="flex flex-wrap items-center gap-1"
          >
            {[{ id: 'all', label: t('newsTopics.all') }, ...NEWS_TOPIC_GROUPS].map((group) => {
              const active = groupFilter === group.id
              return (
                <button
                  key={group.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setGroupFilter(group.id)}
                  className={cn(
                    'shrink-0 rounded-md px-3 py-1.5 text-caption font-medium transition-colors',
                    active
                      ? 'bg-foreground text-background shadow-elevation-sm'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  {group.id === 'all' ? group.label : groupLabel(group.id, group.label)}
                </button>
              )
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label={t('newsTopics.rangeAria')}
              className="flex items-center gap-0.5 rounded-lg bg-muted/60 p-0.5"
            >
              {RANGE_OPTIONS.map((days) => {
                const active = rangeDays === days
                return (
                  <button
                    key={days}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRangeDays(days)}
                    className={cn(
                      'rounded-md px-2.5 py-1 text-caption font-medium transition-colors',
                      active
                        ? 'bg-card text-foreground shadow-elevation-sm'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {t('newsTopics.rangeDays', { days })}
                  </button>
                )
              })}
            </div>
            <div
              role="group"
              aria-label={t('newsTopics.sortAria')}
              className="flex items-center gap-0.5 rounded-lg bg-muted/60 p-0.5"
            >
              {SORT_OPTIONS.map((option) => {
                const active = sort === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSort(option.value)}
                    className={cn(
                      'rounded-md px-2.5 py-1 text-caption font-medium transition-colors',
                      active
                        ? 'bg-card text-foreground shadow-elevation-sm'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {t(`newsTopics.${option.labelKey}`)}
                  </button>
                )
              })}
            </div>
            <label className="relative inline-flex items-center">
              <Search
                className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground"
                aria-hidden
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('newsTopics.searchPlaceholder')}
                aria-label={t('newsTopics.searchAria')}
                className="h-8 w-52 rounded-md bg-card pl-8 pr-3 text-caption text-foreground shadow-elevation-sm outline-none placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-line-focus"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted-foreground">
          <span>
            {t('newsTopics.statsTotal', { days: rangeDays })}{' '}
            <span className="font-semibold text-foreground tabular-nums">{data.total}</span>
            {t('newsTopics.statsTotalUnit') ? ` ${t('newsTopics.statsTotalUnit')}` : ''}
          </span>
          <span>
            {t('newsTopics.statsActive')}{' '}
            <span className="font-semibold text-foreground tabular-nums">{activeCount}</span> /{' '}
            {data.topicCatalog.length}
          </span>
          <span>
            {t('newsTopics.statsWarming')}{' '}
            <span className="font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
              {warmingCount}
            </span>
          </span>
          {data.changePercent !== null && (
            <span>
              {t('newsTopics.statsChange', { days: rangeDays })}{' '}
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  data.changePercent >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-300',
                )}
              >
                {data.changePercent > 0 ? '+' : ''}
                {data.changePercent}%
              </span>
            </span>
          )}
        </div>

        {isLoading && activeCount === 0 ? (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-36 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : error && activeCount === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-5 py-12 text-center shadow-elevation-sm">
            <p className="text-body-sm text-muted-foreground">{error}</p>
            <button
              type="button"
              onClick={refresh}
              className="rounded-md bg-foreground px-3 py-1.5 text-caption font-medium text-background"
            >
              {t('newsTopics.reload')}
            </button>
          </div>
        ) : groups.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-card px-5 py-12 text-center shadow-elevation-sm">
            <Compass className="h-6 w-6 text-muted-foreground" aria-hidden />
            <p className="text-body-sm text-muted-foreground">
              {t('newsTopics.empty', { query: query.trim() })}
            </p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-caption font-medium text-primary hover:underline"
            >
              {t('newsTopics.clearSearch')}
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {groups.map((group) => (
              <section key={group.id} aria-label={group.label}>
                <div className="mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h2 className="text-body font-semibold tracking-tight text-foreground">
                    {group.label}
                  </h2>
                  <span className="text-caption text-muted-foreground">{group.description}</span>
                  <span className="ml-auto text-caption text-muted-foreground tabular-nums">
                    {t('newsTopics.groupCount', { count: group.topics.length })}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {group.topics.map((topic) => (
                    <NewsTopicCard
                      key={topic.slug}
                      topic={topic}
                      days={rangeDays}
                      onChronicle={() =>
                        setChronicleTopic({ slug: topic.slug, label: topic.label })
                      }
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        <p className="text-badge leading-relaxed text-muted-foreground">
          {t('newsTopics.footnote')}
        </p>
      </PageShell>
      <TopicChronicleDialog
        topic={chronicleTopic}
        onOpenChange={(open) => {
          if (!open) setChronicleTopic(null)
        }}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
