// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Radio, RefreshCw } from 'lucide-react'
import { useNewsFeeds } from '@ihui/shared/hooks/use-news-feeds'
import {
  NEWS_FEED_FORMAT_OPTIONS,
  buildNewsFeedLinkList,
  buildNewsFeedTopicGroups,
  newsFeedOpmlPath,
  type NewsFeedFormat,
} from '@ihui/shared/news'
import { PageShell } from '@/components/common'
import { NewsDeskNav } from '../NewsDeskNav'
import { cn } from '@/lib/utils'
import { NewsFeedsOpmlHero } from './NewsSubscriptionCards'
import { NewsSubscriptionDiscovery } from './NewsSubscriptionDiscovery'
import { NewsFeedStreamCard } from './NewsSubscriptionStreamCards'
import { NewsSubscriptionChannels } from './NewsSubscriptionChannels'
import { NewsSubscriptionTopics } from './NewsSubscriptionTopics'

/** AI 订阅中心：6 个内容流 + 9 个频道流（普通/全文）+ 44 个主题流 + OPML 2.0 全量包。 */
export function NewsSubscriptionsDesk() {
  const t = useTranslations('aiNews')
  const [format, setFormat] = React.useState<NewsFeedFormat>('atom')
  const [groupFilter, setGroupFilter] = React.useState('all')
  const [query, setQuery] = React.useState('')
  const [copiedKey, setCopiedKey] = React.useState('')
  const { data, isLoading, error, refresh } = useNewsFeeds()

  const resolveUrl = React.useCallback((path: string): string => {
    if (!path) return ''
    if (typeof window === 'undefined') return path
    try {
      return new URL(path, window.location.origin).href
    } catch {
      return path
    }
  }, [])

  const handleCopy = React.useCallback((value: string, key: string) => {
    if (!value || typeof navigator === 'undefined' || !navigator.clipboard) return
    void navigator.clipboard
      .writeText(value)
      .then(() => {
        setCopiedKey(key)
        window.setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 1600)
      })
      .catch(() => setCopiedKey(''))
  }, [])

  const groups = React.useMemo(
    () => buildNewsFeedTopicGroups(data?.topics.items ?? [], query),
    [data, query],
  )
  const visibleGroups = React.useMemo(
    () => groups.filter((group) => groupFilter === 'all' || group.id === groupFilter),
    [groupFilter, groups],
  )
  const opmlPath = data ? newsFeedOpmlPath(data, format) : ''
  const allLinksText = data ? buildNewsFeedLinkList(data, format) : ''

  return (
    <PageShell
      back={false}
      padded={false}
      className="news-desk mx-auto w-full max-w-[1120px] space-y-4 px-4 py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-300">
            <Radio className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <h1 className="text-title font-semibold tracking-tight">
              {t('subscriptionDesk.title')}
            </h1>
            <p className="text-caption text-muted-foreground">
              {t('subscriptionDesk.subtitle')}
            </p>
          </div>
        </div>
        <NewsDeskNav />
      </div>

      {isLoading && !data ? (
        <div className="space-y-3" role="status" aria-label={t('subscriptionDesk.loading')}>
          <div className="h-40 animate-pulse rounded-2xl bg-muted" />
          <div className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-2.5">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-28 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        </div>
      ) : error && !data ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-5 py-12 text-center shadow-sm">
          <p className="text-body-sm text-muted-foreground">{error}</p>
          <button
            type="button"
            onClick={refresh}
            className="rounded-md bg-foreground px-3 py-1.5 text-caption font-medium text-background"
          >
            {t('subscriptionDesk.retry')}
          </button>
        </div>
      ) : data ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label={t('subscriptionDesk.formatAria')}
              className="flex items-center gap-0.5 rounded-xl bg-muted/60 p-0.5"
            >
              {NEWS_FEED_FORMAT_OPTIONS.map((option) => {
                const active = format === option.id
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFormat(option.id)}
                    className={cn(
                      'rounded-md px-3 py-1.5 text-caption font-medium transition-colors',
                      active
                        ? 'bg-card text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
            <div className="flex items-center gap-2 text-caption text-muted-foreground">
              <span>
                {t('subscriptionDesk.count', {
                  streams: data.streams.length,
                  topics: data.topics.items.length,
                })}
                {data.channels.items.length > 0 ? ` · ${data.channels.items.length} 个频道` : ''}
              </span>
              <button
                type="button"
                onClick={refresh}
                aria-label={t('subscriptionDesk.refreshAria')}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')} aria-hidden />
              </button>
            </div>
          </div>

          <NewsFeedsOpmlHero
            directory={data}
            format={format}
            opmlPath={opmlPath}
            allLinks={allLinksText}
            copiedKey={copiedKey}
            onCopy={handleCopy}
            resolveUrl={resolveUrl}
          />

          <section aria-label={t('subscriptionDesk.streamsAria')} className="space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-body font-semibold tracking-tight text-foreground">
                  {t('subscriptionDesk.streamsTitle')}
                </h2>
                <p className="text-caption text-muted-foreground">
                  {t('subscriptionDesk.streamsDesc')}
                </p>
              </div>
              <span className="text-caption tabular-nums text-muted-foreground">
                {t('subscriptionDesk.streamsCount', { count: data.streams.length })}
              </span>
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-2.5">
              {data.streams.map((stream) => (
                <NewsFeedStreamCard
                  key={stream.id}
                  stream={stream}
                  format={format}
                  copiedKey={copiedKey}
                  onCopy={handleCopy}
                  resolveUrl={resolveUrl}
                />
              ))}
            </div>
          </section>

          <NewsSubscriptionChannels
            channels={data.channels.items}
            format={format}
            copiedKey={copiedKey}
            onCopy={handleCopy}
            resolveUrl={resolveUrl}
          />

          <NewsSubscriptionTopics
            groups={visibleGroups}
            groupFilter={groupFilter}
            onGroupFilterChange={setGroupFilter}
            query={query}
            onQueryChange={setQuery}
            format={format}
            copiedKey={copiedKey}
            onCopy={handleCopy}
            resolveUrl={resolveUrl}
          />

          <NewsSubscriptionDiscovery directory={data} format={format} />
        </>
      ) : null}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
