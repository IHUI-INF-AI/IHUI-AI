// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import {
  ArrowUpRight,
  FileText,
  Flame,
  Hash,
  Newspaper,
  Radio,
  Search,
  Sparkles,
} from 'lucide-react'
import {
  buildNewsTopicHref,
  newsSearchMatchLabel,
  type NewsSearchResponse,
} from '@ihui/shared/news'
import { Button } from '@ihui/ui-react'
import { hostnameOfUrl } from '@ihui/shared/utils/url-hostname'
import { cn } from '@/lib/utils'
import { formatNewsSearchTime, reportKindLabel, sourceTypeLabel } from './news-search-ui'

function GroupHeading({ label, count }: { label: string; count: number }) {
  return (
    <h3 className="mb-1.5 flex items-center gap-1.5 text-label font-medium text-muted-foreground">
      <span>{label}</span>
      <span className="rounded-md bg-muted px-1.5 py-0.5 text-caption tabular-nums">{count}</span>
    </h3>
  )
}

const resultItemClass =
  'flex items-start gap-2.5 rounded-xl px-2.5 py-2 transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none'

export function NewsSearchResults({
  data,
  query,
  onItemSelect,
  onReset,
  onRetry,
}: {
  data: NewsSearchResponse
  query: string
  onItemSelect: () => void
  onReset: () => void
  onRetry?: () => void
}) {
  const { counts } = data
  if (data.total === 0) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
        <Search className="h-6 w-6 text-muted-foreground" aria-hidden />
        <div className="space-y-1">
          <p className="text-body font-medium text-foreground">没有找到与「{query}」相关的结果</p>
          <p className="text-caption text-muted-foreground">
            试试更短的关键词，或让 AI 汇总资讯给出直接回答
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {data.answerHref ? (
            <Button asChild size="sm">
              <Link href={data.answerHref} data-news-search-item="" onClick={onItemSelect}>
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                AI 直答
              </Link>
            </Button>
          ) : null}
          <Button variant="secondary" size="sm" onClick={onReset}>
            清空关键词
          </Button>
          {onRetry ? (
            <Button variant="ghost" size="sm" onClick={onRetry}>
              重新搜索
            </Button>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 px-4 py-3 sm:px-5">
      {data.answerHref ? (
        <Link
          href={data.answerHref}
          data-news-search-item=""
          onClick={onItemSelect}
          className="flex items-center gap-3 rounded-xl bg-foreground px-3.5 py-3 text-background transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-background/15">
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-1 text-body-sm font-semibold">AI 直答「{query}」</span>
            <span className="mt-0.5 line-clamp-1 text-caption text-background/70">
              汇总相关资讯、事件与趋势，先给结论再列依据
            </span>
          </span>
          <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden />
        </Link>
      ) : null}

      {counts.articles > 0 ? (
        <section aria-label="资讯结果">
          <GroupHeading label="资讯" count={counts.articles} />
          <div className="space-y-0.5">
            {data.articles.slice(0, 6).map((item) => (
              <Link
                key={item.id}
                href={`/news/${encodeURIComponent(item.id)}`}
                data-news-search-item=""
                onClick={onItemSelect}
                className={resultItemClass}
              >
                <Newspaper className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="line-clamp-1 text-body-sm font-medium text-foreground">
                      {item.title}
                    </span>
                    {item.isSelected ? (
                      <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-caption font-medium text-emerald-700 dark:text-emerald-300">
                        精选
                      </span>
                    ) : null}
                    {item.matchedIn.slice(0, 2).map((field) => (
                      <span
                        key={field}
                        className="rounded-md bg-muted px-1.5 py-0.5 text-caption text-muted-foreground"
                      >
                        命中{newsSearchMatchLabel(field)}
                      </span>
                    ))}
                  </span>
                  {item.summary ? (
                    <span className="mt-0.5 line-clamp-2 text-caption leading-relaxed text-muted-foreground">
                      {item.summary}
                    </span>
                  ) : null}
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption text-muted-foreground">
                    <span>{item.sourceName}</span>
                    {item.publishedAt ? (
                      <span>{formatNewsSearchTime(item.publishedAt)}</span>
                    ) : null}
                    {item.aiScore !== null ? <span>AI 评分 {item.aiScore}</span> : null}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {counts.stories > 0 ? (
        <section aria-label="热点事件结果">
          <GroupHeading label="热点事件" count={counts.stories} />
          <div className="space-y-0.5">
            {data.stories.slice(0, 4).map((story) => (
              <Link
                key={story.storyPublicId}
                href={`/news/story/${encodeURIComponent(story.storyPublicId)}`}
                data-news-search-item=""
                onClick={onItemSelect}
                className={resultItemClass}
              >
                <Flame className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 text-body-sm font-medium text-foreground">
                    {story.title}
                  </span>
                  {story.summary ? (
                    <span className="mt-0.5 line-clamp-1 text-caption text-muted-foreground">
                      {story.summary}
                    </span>
                  ) : null}
                  <span className="mt-1 block text-caption text-muted-foreground">
                    热度第 {story.rank} · {story.sourceCount} 个信源
                    {story.latestAt ? ` · ${formatNewsSearchTime(story.latestAt)}` : ''}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {counts.topics > 0 ? (
        <section aria-label="主题结果">
          <GroupHeading label="主题" count={counts.topics} />
          <div className="flex flex-wrap gap-1.5">
            {data.topics.map((topic) => (
              <Link
                key={topic.slug}
                href={buildNewsTopicHref(topic.slug)}
                data-news-search-item=""
                onClick={onItemSelect}
                className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 text-caption text-foreground transition-colors hover:bg-accent"
              >
                <Hash className="h-3 w-3 text-muted-foreground" aria-hidden />
                <span>{topic.label}</span>
                {topic.groupLabel ? (
                  <span className="text-caption text-muted-foreground">{topic.groupLabel}</span>
                ) : null}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {counts.reports > 0 ? (
        <section aria-label="报告结果">
          <GroupHeading label="报告" count={counts.reports} />
          <div className="space-y-0.5">
            {data.reports.slice(0, 4).map((report) => (
              <Link
                key={`${report.kind}-${report.period}`}
                href="/news/daily"
                data-news-search-item=""
                onClick={onItemSelect}
                className={cn(resultItemClass, 'items-center')}
              >
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 text-body-sm font-medium text-foreground">
                    {report.title || `${reportKindLabel(report.kind)} ${report.period}`}
                  </span>
                  {report.summary ? (
                    <span className="mt-0.5 line-clamp-1 text-caption text-muted-foreground">
                      {report.summary}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">
                  {reportKindLabel(report.kind)} {report.period}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {counts.sources > 0 ? (
        <section aria-label="信源结果">
          <GroupHeading label="信源" count={counts.sources} />
          <div className="space-y-0.5">
            {data.sources.slice(0, 4).map((source) => (
              <Link
                key={source.id}
                href="/news/sources"
                data-news-search-item=""
                onClick={onItemSelect}
                className={cn(resultItemClass, 'items-center')}
              >
                <Radio className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 text-body-sm font-medium text-foreground">
                    {source.name}
                  </span>
                  <span className="mt-0.5 line-clamp-1 text-caption text-muted-foreground">
                    {hostnameOfUrl(source.url, { stripWww: true, fallback: source.url })}
                    {source.lastFetchAt
                      ? ` · 最近抓取 ${formatNewsSearchTime(source.lastFetchAt)}`
                      : ''}
                  </span>
                </span>
                <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">
                  {sourceTypeLabel(source.sourceType)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
