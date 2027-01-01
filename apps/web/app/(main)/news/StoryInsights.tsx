// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { buttonVariants } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { ChevronRight, ShieldCheck, Tag } from 'lucide-react'
import { ListTree } from '@/components/icons/lucide-safe'
import {
  orderNewsStoryDevelopments,
  orderNewsStoryTimeline,
  type NewsChronologyOrder,
  type NewsStoryDetail,
} from '@ihui/shared/news'
import { formatNewsDateTime as formatDateTime } from './helpers'

/** 事件页 2.0：核心进展、一手信源、主题与实体提及；时间线随事件页排序方向联动。 */
export function StoryInsights({
  story,
  chronology = 'newest',
}: {
  story: NewsStoryDetail
  chronology?: NewsChronologyOrder
}) {
  const developments = orderNewsStoryDevelopments(story.developments ?? [], chronology)
  const officialReports = orderNewsStoryTimeline(story.officialReports ?? [], chronology)
  const topics = story.topics ?? []
  const mentions = story.mentions ?? []
  if (
    developments.length === 0 &&
    officialReports.length === 0 &&
    topics.length === 0 &&
    mentions.length === 0
  ) {
    return null
  }

  return (
    <>
      {developments.length > 0 && (
        <section className="rounded-2xl bg-card p-5 shadow-elevation-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-title font-semibold tracking-tight">
              <ListTree className="h-4 w-4 text-primary" aria-hidden />
              核心进展
            </h2>
            <span className="text-caption text-muted-foreground">{developments.length} 个节点</span>
          </div>
          <ol className="space-y-2.5">
            {developments.slice(0, 10).map((dev, index) => (
              <li
                key={dev.factId || `${dev.title}-${index}`}
                className="flex gap-3 rounded-xl bg-muted-soft p-3"
              >
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-muted-soft text-badge font-semibold text-orange-700 dark:text-orange-300">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-body-sm font-semibold leading-snug text-foreground">
                    {dev.title}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
                    {dev.firstReportAt && (
                      <span suppressHydrationWarning>{formatDateTime(dev.firstReportAt)}</span>
                    )}
                    <span>{dev.reportCount} 篇报道</span>
                    {dev.representative?.sourceName && <span>{dev.representative.sourceName}</span>}
                  </div>
                  {dev.representative?.title && (
                    <p className="mt-1.5 line-clamp-2 text-caption leading-relaxed text-foreground/75">
                      {dev.representative.title}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {officialReports.length > 0 && (
        <section className="rounded-2xl bg-card p-5 shadow-elevation-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-title font-semibold tracking-tight">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden />
              一手信源
            </h2>
            <span className="text-caption text-muted-foreground">{officialReports.length} 条</span>
          </div>
          <ul className="space-y-2.5">
            {officialReports.slice(0, 8).map((report, index) => (
              <li
                key={report.id || `${report.title}-${index}`}
                className="rounded-xl bg-muted-soft p-3"
              >
                <div className="text-body-sm font-medium leading-snug">{report.title}</div>
                {report.summary && (
                  <p className="mt-1 line-clamp-2 text-caption leading-relaxed text-muted-foreground">
                    {report.summary}
                  </p>
                )}
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption text-muted-foreground">
                  <span className="font-medium text-foreground/75">
                    {report.sourceName || '官方发布'}
                  </span>
                  {report.firstParty && (
                    <span className="rounded-md bg-success-tint px-1.5 py-0.5 text-badge font-medium text-emerald-700 dark:text-emerald-300">
                      第一方
                    </span>
                  )}
                  {report.publishedAt && (
                    <span suppressHydrationWarning>{formatDateTime(report.publishedAt)}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(topics.length > 0 || mentions.length > 0) && (
        <section className="rounded-2xl bg-card p-5 shadow-elevation-sm">
          <h2 className="mb-3 flex items-center gap-1.5 text-title font-semibold tracking-tight">
            <Tag className="h-4 w-4 text-muted-foreground" aria-hidden />
            主题与实体
          </h2>
          {topics.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {topics.map((topic) => (
                <Link
                  key={topic.slug}
                  href={`/news?topic=${encodeURIComponent(topic.slug)}`}
                  className={cn(buttonVariants({ variant: 'ghost', size: 'xs' }), 'gap-1 bg-muted-soft text-caption font-medium text-primary hover:bg-primary/15')}
                >
                  {topic.name}
                  <ChevronRight className="h-3 w-3" aria-hidden />
                </Link>
              ))}
            </div>
          )}
          {mentions.length > 0 && (
            <div className="mt-3 space-y-1.5">
              {mentions.slice(0, 8).map((mention, index) => {
                const names = (mention.names ?? []).filter(Boolean).join('、')
                if (!names) return null
                const external = /^https?:\/\//i.test(mention.href || '')
                return (
                  <div
                    key={`${mention.href}-${index}`}
                    className="text-caption text-muted-foreground"
                  >
                    {external ? (
                      <a
                        href={mention.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-foreground/80 hover:text-primary"
                      >
                        {names}
                      </a>
                    ) : (
                      <span className="font-medium text-foreground/80">{names}</span>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}
    </>
  )
}
