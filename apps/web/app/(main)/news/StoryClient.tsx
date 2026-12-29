// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Check, Clock3, Copy, FileText, Newspaper, Radio, Sparkles } from 'lucide-react'
import { ArrowUpDown, ArrowUpRight, ExternalLink, Flame } from '@/components/icons/lucide-safe'
import { Button, Card, CardContent, StatusPill } from '@ihui/ui-react'
import { apiOrThrow } from '@/lib/api'
import {
  buildNewsStoryBrief,
  formatNewsHeat,
  NEWS_CHRONOLOGY_OPTIONS,
  newsHotTopicDisplayHeat,
  newsHotTopicTrendView,
  normalizeNewsStoryDetail,
  orderNewsStoryTimeline,
  pickExternalNewsUrl,
  type NewsChronologyOrder,
} from '@ihui/shared/news'
import { buildSiteShareUrl } from '@ihui/shared/share'
import { PageShell } from '@/components/common'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { NewsDeskActions, NewsDeskNav } from './NewsDeskNav'
import { NewsRichDigest } from './NewsRichDigest'
import { StoryHeatPanel } from './StoryHeatPanel'
import { StoryInsights } from './StoryInsights'
import { cn } from '@/lib/utils'
import { formatNewsDateTime as formatDateTime } from './helpers'

function sourceTone(name: string): string {
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  const tones = [
    'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    'bg-violet-500/15 text-violet-700 dark:text-violet-300',
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  ] as const
  return tones[hash % tones.length] ?? tones[0]
}

export function StoryClient({ storyId }: { storyId?: string } = {}) {
  const params = useParams<{ id: string }>()
  const id = decodeURIComponent(storyId ?? params?.id ?? '')
  const [copied, setCopied] = React.useState(false)
  const [copiedBrief, setCopiedBrief] = React.useState(false)
  const [chronology, setChronology] = React.useState<NewsChronologyOrder>('newest')

  const storyQ = useQuery({
    queryKey: ['news', 'story', id],
    queryFn: async () => {
      const raw = await apiOrThrow<unknown>(`/api/news/stories/${encodeURIComponent(id)}`)
      return normalizeNewsStoryDetail(raw)
    },
    enabled: Boolean(id),
    staleTime: 60_000,
  })
  const story = storyQ.data
  const topicTrend = story?.topic ? newsHotTopicTrendView(story.topic) : null
  const topicHeat = story?.topic ? newsHotTopicDisplayHeat(story.topic) : null
  const sortedReports = React.useMemo(
    () => orderNewsStoryTimeline(story?.reports ?? [], chronology),
    [story?.reports, chronology],
  )

  React.useEffect(() => {
    if (!story?.title) return
    const previous = document.title
    document.title = `${story.title} — AI 热点事件 — 智汇 AI`
    return () => {
      if (document.title !== previous) document.title = previous
    }
  }, [story?.title])

  const copyLink = async () => {
    try {
      const shareUrl = buildSiteShareUrl(
        typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '',
      )
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  const copyBrief = async () => {
    if (!story) return
    try {
      const shareUrl = buildSiteShareUrl(
        typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '',
      )
      await navigator.clipboard.writeText(buildNewsStoryBrief(story, shareUrl))
      setCopiedBrief(true)
      window.setTimeout(() => setCopiedBrief(false), 1600)
    } catch {
      setCopiedBrief(false)
    }
  }

  return (
    <PageShell
      back={false}
      padded={false}
      className="news-desk mx-auto w-full max-w-[1120px] space-y-4 px-4 py-4 sm:px-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <NewsDeskNav />
          <Link
            href="/news/hot"
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-caption font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            热点榜
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {story && (
            <Button
              variant="secondary"
              size="sm"
              className="gap-1.5"
              onClick={() => void copyBrief()}
            >
              {copiedBrief ? (
                <Check className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <FileText className="h-3.5 w-3.5" aria-hidden />
              )}
              {copiedBrief ? '简报已复制' : '复制事件简报'}
            </Button>
          )}
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => void copyLink()}>
            {copied ? (
              <Check className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden />
            )}
            {copied ? '链接已复制' : '复制链接'}
          </Button>
          <NewsDeskActions />
        </div>
      </div>

      {storyQ.isLoading ? (
        <div className="space-y-3">
          <div className="h-44 animate-pulse rounded-2xl bg-muted" />
          <div className="h-56 animate-pulse rounded-2xl bg-muted" />
        </div>
      ) : storyQ.error || !story ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-[calc(var(--spacing-4xl)_+_var(--spacing-lg))] text-center">
            <Flame className="h-6 w-6 text-muted-foreground" aria-hidden />
            <div className="text-body font-medium">事件暂时无法加载</div>
            <div className="text-label text-muted-foreground">可能已下线或上游暂不可用</div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => void storyQ.refetch()}>
                重试
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/news/hot">返回热点榜</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="news-split news-split-story">
          <div className="min-w-0 space-y-4">
            <header className="rounded-2xl bg-card p-5 shadow-elevation-sm">
              <div className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                <StatusPill toneClassName="bg-orange-500/12 font-semibold text-orange-600 dark:text-orange-400 whitespace-normal">
                  <Flame className="h-3.5 w-3.5" aria-hidden />
                  热点事件
                </StatusPill>
                {story.status && (
                  <span className="rounded-md bg-muted px-1.5 py-0.5 font-medium text-foreground/75">
                    {story.status === 'active'
                      ? '持续跟进'
                      : story.status === 'resolved' || story.status === 'closed'
                        ? '已完结'
                        : '跟踪中'}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Radio className="h-3.5 w-3.5" aria-hidden />
                  {story.sourceCount} 家来源
                </span>
                <span className="inline-flex items-center gap-1">
                  <Newspaper className="h-3.5 w-3.5" aria-hidden />
                  {story.reportCount} 篇报道
                </span>
                {story.latestAt && (
                  <span className="inline-flex items-center gap-1" suppressHydrationWarning>
                    <Clock3 className="h-3.5 w-3.5" aria-hidden />
                    最近更新 {formatDateTime(story.latestAt)}
                  </span>
                )}
              </div>
              <h1 className="mt-3 text-heading font-semibold leading-snug tracking-tight">
                {story.title}
              </h1>
              {story.sourceNames.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {story.sourceNames.slice(0, 6).map((name) => (
                    <span
                      key={name}
                      className={cn(
                        'rounded-md px-2 py-0.5 text-caption font-medium',
                        sourceTone(name),
                      )}
                    >
                      {name}
                    </span>
                  ))}
                  {story.sourceNames.length > 6 && (
                    <StatusPill toneClassName="bg-muted text-caption text-muted-foreground font-normal whitespace-normal">
                      +{story.sourceNames.length - 6} 家来源
                    </StatusPill>
                  )}
                </div>
              )}
              {story.topic && (
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-muted/50 px-3 py-2 text-caption">
                  <span className="inline-flex items-center gap-1 font-semibold text-orange-600 dark:text-orange-400">
                    <Flame className="h-3.5 w-3.5" aria-hidden />
                    热度 {topicHeat !== null ? formatNewsHeat(topicHeat) : '-'}
                  </span>
                  {topicTrend && (
                    <span
                      className={cn(
                        'rounded-md px-1.5 py-0.5 font-medium',
                        topicTrend.tone === 'up'
                          ? 'bg-orange-500/12 text-orange-700 dark:text-orange-300'
                          : topicTrend.tone === 'down'
                            ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                            : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {topicTrend.label}
                      {topicTrend.pctText ? ` ${topicTrend.pctText}` : ''}
                    </span>
                  )}
                  <span className="text-muted-foreground">48h 榜第 {story.topic.rank} 位</span>
                  <span className="text-muted-foreground">信号 {story.topic.signalCount}</span>
                  <span className="text-muted-foreground">参与 {story.topic.participantCount}</span>
                  <span className="text-muted-foreground">覆盖 {story.topic.sourceCount} 家</span>
                </div>
              )}
            </header>

            <StoryHeatPanel story={story} />

            {story.digest && (
              <section className="rounded-2xl bg-card p-5 shadow-elevation-sm">
                <div className="mb-3 flex items-center gap-1.5 section-title-sm">
                  <Sparkles className="h-4 w-4 text-amber-500" aria-hidden />
                  AI 事件综述
                </div>
                <NewsRichDigest content={story.digest} />
              </section>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3 shadow-elevation-sm">
              <div className="flex min-w-0 items-center gap-2.5">
                <ArrowUpDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0">
                  <div className="text-body-sm font-semibold">时间线顺序</div>
                  <div className="text-caption text-muted-foreground">
                    核心进展与报道时间线同步切换，缺时间条目始终排在末尾
                  </div>
                </div>
              </div>
              <div
                className="inline-flex shrink-0 rounded-lg bg-muted p-0.5"
                role="group"
                aria-label="事件时间线排序"
              >
                {NEWS_CHRONOLOGY_OPTIONS.map((option) => {
                  const active = chronology === option.value
                  return (
                    <Button
                      variant="bare"
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setChronology(option.value)}
                      className={cn(
                        'rounded-md px-3 py-1.5 text-caption font-medium transition-colors',
                        active
                          ? 'bg-card text-foreground shadow-elevation-sm'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {option.label}
                    </Button>
                  )
                })}
              </div>
            </div>

            <StoryInsights story={story} chronology={chronology} />

            <section className="rounded-lg bg-card p-5 shadow-elevation-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-title font-semibold tracking-tight">报道时间线</h2>
                <span className="text-caption text-muted-foreground">
                  {sortedReports.length} 篇 · {chronology === 'newest' ? '最新在前' : '最早在前'}
                </span>
              </div>
              {sortedReports.length === 0 ? (
                <div className="flex flex-col items-start gap-2 py-4">
                  <p className="text-body-sm text-muted-foreground">暂无详细报道</p>
                  <AiAssistButton ctx={{ channel: 'list', errorCode: 'news.story.no_reports' }} />
                </div>
              ) : (
                <ol className="space-y-3">
                  {sortedReports.map((report) => {
                    const href = pickExternalNewsUrl(report.originalUrl, report.aihotUrl)
                    return (
                      <li key={report.id} className="relative rounded-xl bg-muted/40 p-3.5">
                        <div className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                          <span
                            className={cn(
                              'inline-flex h-5 w-5 items-center justify-center rounded-md text-badge font-bold',
                              sourceTone(report.sourceName),
                            )}
                            aria-hidden
                          >
                            {report.sourceName.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="font-medium text-foreground/80">
                            {report.sourceName}
                          </span>
                          {report.publishedAt && (
                            <span suppressHydrationWarning>
                              {formatDateTime(report.publishedAt)}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 section-title-sm leading-snug">
                          {href ? (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="transition-colors hover:text-primary"
                            >
                              {report.title}
                            </a>
                          ) : (
                            report.title
                          )}
                        </h3>
                        {report.summary && (
                          <p className="mt-1.5 text-body-sm leading-relaxed text-foreground/80">
                            {report.summary}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-caption">
                          {report.articleId && (
                            <Link
                              href={`/news/${report.articleId}`}
                              className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary"
                            >
                              站内阅读
                              <ArrowUpRight className="h-3 w-3" aria-hidden />
                            </Link>
                          )}
                          {href && (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                            >
                              查看原文
                              <ExternalLink className="h-3 w-3" aria-hidden />
                            </a>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </section>
          </div>

          <aside className="space-y-3 lg:sticky lg:top-4">
            {story.coverage.length > 0 && (
              <div className="rounded-lg bg-card p-4 shadow-elevation-sm">
                <h2 className="text-body-sm font-semibold">站内相关文章</h2>
                <ul className="mt-2.5 space-y-2.5">
                  {story.coverage.slice(0, 6).map((row) => (
                    <li key={row.id} className="text-body-sm">
                      <Link
                        href={`/news/${row.id}`}
                        className="line-clamp-2 font-medium leading-snug hover:text-primary"
                      >
                        {row.title}
                      </Link>
                      <div className="mt-1 flex items-center gap-2 text-caption text-muted-foreground">
                        {row.sourceName && <span>{row.sourceName}</span>}
                        {typeof row.aiScore === 'number' && (
                          <span className="rounded bg-amber-500/12 px-1.5 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                            AI {Math.round(row.aiScore)}
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {story.related.length > 0 && (
              <div className="rounded-lg bg-card p-4 shadow-elevation-sm">
                <h2 className="text-body-sm font-semibold">相关热点事件</h2>
                <ul className="mt-2.5 space-y-2.5">
                  {story.related.slice(0, 6).map((topic) => (
                    <li key={topic.storyPublicId}>
                      <Link
                        href={`/news/story/${encodeURIComponent(topic.storyPublicId)}`}
                        className="line-clamp-2 text-body-sm font-medium leading-snug hover:text-primary"
                      >
                        {topic.title}
                      </Link>
                      <div className="mt-0.5 text-caption text-muted-foreground">
                        第 {topic.rank} 位 · {topic.sourceCount} 家来源
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <Link
              href="/news/hot"
              className="block rounded-lg bg-card p-4 text-body-sm font-medium text-muted-foreground shadow-elevation-sm transition-colors hover:text-primary"
            >
              <span className="inline-flex items-center gap-1">
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
                返回完整热点榜
              </span>
            </Link>
          </aside>
        </div>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
