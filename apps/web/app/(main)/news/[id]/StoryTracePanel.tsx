// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button, StatusPill } from '@ihui/ui-react'
import Link from 'next/link'
import { Radio, Users } from 'lucide-react'
import { ArrowUpRight, Flame } from '@/components/icons/lucide-safe'
import type { NewsStoryContext } from '@ihui/shared/news'
import { formatNewsCompactDateTime as formatTime } from '../helpers'

/** 事件脉络：同一事件被多家媒体报道时，给出聚合热度、来源与各家报道入口。 */
export function StoryTracePanel({ story }: { story: NewsStoryContext }) {
  if (!story.hot && story.coverage.length === 0) return null

  return (
    <section className="rounded-2xl bg-card p-4 shadow-elevation-sm sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="inline-flex items-center gap-1.5 text-title font-semibold text-foreground">
          <Flame className="h-4 w-4 text-orange-500" />
          事件脉络
        </h2>
        {story.hot && (
          <StatusPill toneClassName="bg-orange-500/10 text-caption text-orange-700 dark:text-orange-300 whitespace-normal">
            热度榜第 {story.hot.rank} 名
          </StatusPill>
        )}
        {story.hot && (
          <div className="ml-auto flex flex-wrap items-center gap-3 text-caption text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Radio className="h-3.5 w-3.5" />
              {story.hot.sourceCount} 家来源
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              {story.hot.participantCount} 人参与
            </span>
          </div>
        )}
      </div>

      {story.hot && story.hot.sourceNames.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {story.hot.sourceNames.slice(0, 10).map((name) => (
            <StatusPill
              key={name}
              toneClassName="bg-muted text-caption text-muted-foreground font-normal whitespace-normal"
            >
              {name}
            </StatusPill>
          ))}
        </div>
      )}

      {story.coverage.length > 0 && (
        <ul className="mt-4 space-y-2">
          {story.coverage.map((item) => (
            <li key={item.id} className="flex items-start gap-3 rounded-xl bg-muted-soft px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <Link
                  href={`/news/${item.id}`}
                  className="line-clamp-2 text-body-sm font-medium leading-snug text-foreground hover:text-primary"
                >
                  {item.title}
                </Link>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 text-caption text-muted-foreground">
                  {item.sourceName && <span>{item.sourceName}</span>}
                  {item.aiScore !== null && <span>AI {item.aiScore}</span>}
                  {item.publishedAt && (
                    <span suppressHydrationWarning>{formatTime(item.publishedAt)}</span>
                  )}
                </div>
              </div>
              {item.sourceUrl && (
                <Button
                  asChild
                  variant="icon-muted"
                  size="icon-xs"
                  aria-label="查看原文"
                  className="mt-0.5 hover:text-primary"
                >
                  <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
