// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌​​‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍‌​‌​​‌‌‍​‌​​‌​‌‌‍‍​‌​​‌‌‌​‍‍​‌​​‌​‌‍‍‌​​‌​‌‌‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌​​‌​‌‌‍‍‌​‌‌‌​‌‌‍​‌‌‌​​‌‌‍‍​‌​‌​​‌‌‍‍‌​‌‌​‌‌‌‍‍​​‌​‌‌‌​‍‍‌​‌‌‌​​‌‍‌‌​‌​‌​‍‍‌‌​​‌‌‌‌​​‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​‌​‌​‌‍‍‌​‌‌​‌‌‌‍‍​​‌‌‌‌​‍‍​‌​​‌‌‌‍​‌‌​‌‌‌‍‍​‌‌‌​​​​‍‍‌‌​‌‌​​‌‍​​‌​‌​‌‍‍​‌​​‌​​‌‍‍​‌‌​‌‌‌‌‍‍‌​​‌‌​‌‍‌‌‌​​​‌‍‍‌‌​‌​‌​‍‍​​‌‌‌​‌‍‍​‌​‌​​‌‌‍‍‌​‌​‌‌‌‍‍‌​​‌‌​​‍‍​‌‌​‌​‌‌‍​‌​​​‌​‌​⁠

'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useNewsStoryDetail } from '@ihui/shared/hooks/use-news-story-detail'
import { ChevronRight, Sparkles } from 'lucide-react'
import { Button, Loading } from '@ihui/ui-react'
import { formatNewsClock, formatNewsCompactDateTime } from './helpers'

interface Props {
  storyId: string
  /** 当前卡片对应的文章 id，展开的报道列表里不再重复展示 */
  excludeArticleId?: string
}

/**
 * 资讯流卡片内联展开「多条进展 + 其他信源报道」：
 * 直接复用事件详情共享 Hook（Web / RN 同一份取数与归一），用户不用离开信息流就能看到同一事件的全貌，
 * 同时保留跳转事件脉络页的入口。
 */
export function StoryInlineCoverage({ storyId, excludeArticleId }: Props) {
  const { data, isLoading, error, refresh } = useNewsStoryDetail(storyId)
  const locale = useLocale()
  const common = useTranslations('common')
  const ui = useTranslations('newsFeedUi')

  if (isLoading) {
    return (
      <div
        className="mx-4 mb-4 flex items-center gap-2 rounded-xl bg-muted/50 px-3 py-2.5 text-caption text-muted-foreground lg:mx-5"
        role="status"
      >
        <Loading iconOnly size="md" className="h-3.5 w-3.5" />
        {common('loading')}
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="mx-4 mb-4 flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-3 py-2.5 text-caption text-muted-foreground lg:mx-5">
        <span>{error || common('loadFailed')}</span>
        <Button
          variant="bare"
          size="auto"
          type="button"
          className="shrink-0 font-medium text-primary hover:underline"
          onClick={() => refresh()}
        >
          {common('retry')}
        </Button>
      </div>
    )
  }

  const developments = data.developments ?? []
  const coverage = data.coverage.filter((row) => row.id !== excludeArticleId).slice(0, 5)

  return (
    <div className="mx-4 mb-4 space-y-3 rounded-xl bg-muted/45 p-3 lg:mx-5">
      {developments.length > 0 && (
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-caption font-semibold text-foreground/80">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {ui('storyDevelopment', { count: developments.length })}
          </p>
          <ol className="space-y-1.5">
            {developments.slice(0, 4).map((row) => (
              <li key={row.factId} className="flex items-start gap-2 text-caption leading-relaxed">
                <span
                  aria-hidden
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-xs bg-primary/70"
                />
                <span className="min-w-0 flex-1 text-foreground/80">
                  {row.representative?.id ? (
                    <Link href={`/news/${row.representative.id}`} className="hover:text-primary">
                      {row.title}
                    </Link>
                  ) : (
                    row.title
                  )}
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {formatNewsClock(row.firstReportAt, locale)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {coverage.length > 0 && (
        <div>
          <p className="mb-1.5 text-caption font-semibold text-foreground/80">
            {ui('storyOtherCoverage', { count: coverage.length })}
          </p>
          <ul className="space-y-1.5">
            {coverage.map((row) => (
              <li key={row.id} className="flex items-start gap-2 text-caption leading-relaxed">
                <span
                  aria-hidden
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-xs bg-muted-foreground/40"
                />
                <Link href={`/news/${row.id}`} className="min-w-0 flex-1 hover:text-primary">
                  <span className="font-medium text-foreground/70">
                    {row.sourceName || ui('sourceLabel', { name: '—' })}
                  </span>
                  <span className="mx-1 text-muted-foreground">·</span>
                  {row.title}
                </Link>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {formatNewsCompactDateTime(row.publishedAt, locale)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {developments.length === 0 && coverage.length === 0 && (
        <p className="text-caption text-muted-foreground">{ui('storyChronicle')}</p>
      )}

      <Link
        href={`/news/story/${storyId}`}
        className="inline-flex items-center gap-1 text-caption font-medium text-primary hover:underline"
      >
        {ui('storyViewChronicle')}
        <ChevronRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  )
}
