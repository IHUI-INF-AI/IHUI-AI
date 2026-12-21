// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { Flame } from '@/components/icons/lucide-safe'
import {
  formatNewsHeat,
  newsHotTopicHeat,
  newsHotTopicHeatTier,
  type NewsHotTopic,
} from '@ihui/shared/news'
import { cn } from '@/lib/utils'

interface Props {
  topics: readonly NewsHotTopic[]
  limit?: number
  compact?: boolean
  className?: string
}

const TIER_TONE: Record<string, string> = {
  爆: 'bg-rose-500 text-white',
  热: 'bg-orange-500 text-white',
  升: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  新: 'bg-muted text-muted-foreground',
}

const TIER_LABEL_KEYS: Record<string, string> = {
  爆: 'heatTierBurst',
  热: 'heatTierHot',
  升: 'heatTierRising',
  新: 'heatTierNew',
}

/** 热点事件榜统一列表：展示排名、标题、来源覆盖与综合热度，点击进入事件脉络页。 */
export function HotTopicsList({ topics, limit = 10, compact = false, className }: Props) {
  const t = useTranslations('aiNews.newsHot')
  const nd = useTranslations('newsDesk')
  const locale = useLocale()
  const list = topics.slice(0, limit)
  if (list.length === 0) return null
  return (
    <ol className={cn('space-y-1', className)}>
      {list.map((topic, index) => {
        const rank = topic.rank || index + 1
        const heat = newsHotTopicHeat(topic)
        const tier = newsHotTopicHeatTier(heat)
        return (
          <li key={`${topic.storyPublicId}-${rank}`}>
            <Link
              href={`/news/story/${encodeURIComponent(topic.storyPublicId)}`}
              className="group flex items-start gap-2.5 rounded-xl px-2 py-2 transition-colors hover:bg-accent/60"
            >
              <span
                className={cn(
                  'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-caption font-bold tabular-nums',
                  rank <= 3 ? 'bg-orange-500 text-white' : 'bg-muted text-muted-foreground',
                )}
              >
                {rank}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    'block font-medium leading-snug text-foreground transition-colors group-hover:text-primary',
                    compact ? 'line-clamp-2 text-body-sm' : 'line-clamp-2 text-body',
                  )}
                >
                  {topic.title}
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption text-muted-foreground">
                  <span
                    className={cn(
                      'inline-flex items-center rounded-md px-1.5 py-0.5 text-badge font-semibold',
                      TIER_TONE[tier],
                    )}
                  >
                    {t(TIER_LABEL_KEYS[tier] ?? 'heatTierNew')}
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-semibold tabular-nums text-orange-600 dark:text-orange-400">
                    <Flame className="h-3 w-3" aria-hidden />
                    {formatNewsHeat(heat, locale)}
                  </span>
                  {topic.sourceCount > 0 && <span>{nd('sources', { n: topic.sourceCount })}</span>}
                  {!compact && topic.signalCount > 0 && (
                    <span>{nd('signals', { n: topic.signalCount })}</span>
                  )}
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
