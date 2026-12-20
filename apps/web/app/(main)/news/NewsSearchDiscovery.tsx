// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { Clock, Flame, Hash, Search, TrendingUp, X } from 'lucide-react'
import { buildNewsTopicHref, type NewsSearchDiscovery as DiscoveryData } from '@ihui/shared/news'
import { cn } from '@/lib/utils'
import { formatNewsSearchTime } from './news-search-ui'

const chipClass =
  'inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 text-caption text-foreground transition-colors hover:bg-accent'

export function NewsSearchDiscovery({
  discovery,
  recent,
  onPickQuery,
  onClearRecent,
}: {
  discovery: DiscoveryData
  recent: string[]
  onPickQuery: (query: string) => void
  onClearRecent: () => void
}) {
  const hasDiscovery =
    discovery.hotQueries.length > 0 ||
    discovery.hotStories.length > 0 ||
    discovery.topics.length > 0

  if (recent.length === 0 && !hasDiscovery) {
    return (
      <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
        <Search className="h-5 w-5 text-muted-foreground" aria-hidden />
        <p className="text-body-sm text-muted-foreground">输入关键词，搜索资讯、热点事件、主题、日报与信源</p>
      </div>
    )
  }

  return (
    <div className="space-y-4 px-4 py-3 sm:px-5">
      {recent.length > 0 ? (
        <section aria-label="最近搜索">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-label font-medium text-muted-foreground">
              <Clock className="h-3.5 w-3.5" aria-hidden />
              最近搜索
            </h3>
            <button
              type="button"
              onClick={onClearRecent}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-caption text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="h-3 w-3" aria-hidden />
              清空
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {recent.map((query) => (
              <button
                key={query}
                type="button"
                data-news-search-item=""
                onClick={() => onPickQuery(query)}
                className={chipClass}
              >
                {query}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {discovery.hotQueries.length > 0 ? (
        <section aria-label="趋势搜索词">
          <h3 className="mb-2 flex items-center gap-1.5 text-label font-medium text-muted-foreground">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden />
            趋势搜索词
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {discovery.hotQueries.map((query) => (
              <button
                key={query}
                type="button"
                data-news-search-item=""
                onClick={() => onPickQuery(query)}
                className={chipClass}
              >
                {query}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {discovery.hotStories.length > 0 ? (
        <section aria-label="正在热议">
          <h3 className="mb-2 flex items-center gap-1.5 text-label font-medium text-muted-foreground">
            <Flame className="h-3.5 w-3.5" aria-hidden />
            正在热议
          </h3>
          <div className="space-y-1">
            {discovery.hotStories.slice(0, 5).map((story, index) => (
              <Link
                key={story.storyPublicId}
                href={`/news/story/${encodeURIComponent(story.storyPublicId)}`}
                data-news-search-item=""
                className="flex items-start gap-2.5 rounded-xl px-2.5 py-2 transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
              >
                <span
                  className={cn(
                    'mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-caption font-semibold tabular-nums',
                    index < 3 ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground',
                  )}
                >
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 text-body-sm font-medium text-foreground">
                    {story.title}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption text-muted-foreground">
                    <span>{story.sourceCount} 个信源</span>
                    <span>{story.signalCount} 条信号</span>
                    {story.latestAt ? <span>{formatNewsSearchTime(story.latestAt)}</span> : null}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {discovery.topics.length > 0 ? (
        <section aria-label="主题直达">
          <h3 className="mb-2 flex items-center gap-1.5 text-label font-medium text-muted-foreground">
            <Hash className="h-3.5 w-3.5" aria-hidden />
            主题直达
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {discovery.topics.slice(0, 10).map((topic) => (
              <Link
                key={topic.slug}
                href={buildNewsTopicHref(topic.slug)}
                data-news-search-item=""
                className={chipClass}
              >
                <span>{topic.label}</span>
                {topic.count > 0 ? (
                  <span className="text-caption text-muted-foreground">{topic.count}</span>
                ) : null}
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
