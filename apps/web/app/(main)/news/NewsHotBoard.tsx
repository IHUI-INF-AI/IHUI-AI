// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { MessageCircle, Radio, Users } from 'lucide-react'
import { ArrowUpRight, Flame } from '@/components/icons/lucide-safe'
import {
  formatNewsHeat,
  newsHotTopicHeat,
  newsHotTopicHeatTier,
  type NewsHotTopic,
} from '@ihui/shared/news'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface Props {
  topics: readonly NewsHotTopic[]
  isLoading: boolean
  error: string | null
  onRetry: () => void
}

const TIER_TONE: Record<string, string> = {
  爆: 'bg-rose-500 text-white',
  热: 'bg-orange-500 text-white',
  升: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  新: 'bg-muted text-muted-foreground',
}

function formatTime(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date)
  } catch {
    return iso
  }
}

export function NewsHotBoard({ topics, isLoading, error, onRetry }: Props) {
  const t = useTranslations('newsDesk')
  const feedT = useTranslations('aiNewsFeed')

  if (isLoading && topics.length === 0) {
    return (
      <div className="space-y-3" role="status" aria-label={feedT('loadingMore')}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
    )
  }
  if (error && topics.length === 0) {
    return <ErrorState message={error} onRetry={onRetry} retryLabel={feedT('retry')} />
  }
  if (topics.length === 0) {
    return <Empty icon={Flame} title={t('hotEmpty')} />
  }

  return (
    <section className="space-y-3">
      <div className="px-1">
        <h2 className="text-title font-semibold tracking-tight text-foreground">{t('hotBoard')}</h2>
        <p className="mt-0.5 text-caption text-muted-foreground">{t('hotBoardDesc')}</p>
      </div>
      <ol className="space-y-2.5">
        {topics.map((topic, index) => {
          const rank = topic.rank || index + 1
          const heat = newsHotTopicHeat(topic)
          const tier = newsHotTopicHeatTier(heat)
          const storyHref = `/news/story/${encodeURIComponent(topic.storyPublicId)}`
          return (
            <li key={topic.storyPublicId} className="rounded-2xl bg-card p-4 shadow-sm sm:p-5">
              <div className="flex items-start gap-3.5">
                <span
                  className={
                    'mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-body-sm font-semibold tabular-nums ' +
                    (rank === 1
                      ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                      : rank === 2
                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                        : rank === 3
                          ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400'
                          : 'bg-muted text-muted-foreground')
                  }
                >
                  {rank}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="min-w-0 text-title font-semibold leading-snug tracking-tight text-foreground">
                      <Link href={storyHref} className="hover:text-primary">
                        {topic.title}
                      </Link>
                    </h3>
                    <span
                      className={
                        'inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-badge font-semibold ' +
                        TIER_TONE[tier]
                      }
                    >
                      {tier}
                    </span>
                  </div>
                  {(topic.summary || topic.articleSummary) && (
                    <p className="mt-1.5 line-clamp-2 text-body-sm leading-relaxed text-muted-foreground">
                      {topic.summary || topic.articleSummary}
                    </p>
                  )}
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-orange-600 dark:text-orange-400">
                      <Flame className="h-3.5 w-3.5" aria-hidden />
                      热度 {formatNewsHeat(heat)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Radio className="h-3.5 w-3.5" aria-hidden />
                      {t('sources', { n: topic.sourceCount })}
                    </span>
                    {topic.participantCount > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" aria-hidden />
                        {t('participants', { n: topic.participantCount })}
                      </span>
                    )}
                    {topic.signalCount > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                        {t('signals', { n: topic.signalCount })}
                      </span>
                    )}
                    {topic.latestAt && (
                      <span suppressHydrationWarning>{formatTime(topic.latestAt)}</span>
                    )}
                  </div>
                  {topic.sourceNames.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {topic.sourceNames.slice(0, 6).map((name) => (
                        <span
                          key={name}
                          className="rounded-md bg-muted px-1.5 py-0.5 text-caption text-muted-foreground"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-caption">
                    <Link
                      href={storyHref}
                      className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary"
                    >
                      事件脉络
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                    {topic.articleId && (
                      <Link
                        href={`/news/${topic.articleId}`}
                        className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                      >
                        {t('readDetail')}
                      </Link>
                    )}
                    {topic.originalUrl && (
                      <a
                        href={topic.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                      >
                        {t('readOriginal')}
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
