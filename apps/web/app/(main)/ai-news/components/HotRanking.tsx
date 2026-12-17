// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Flame, ExternalLink } from 'lucide-react'
import { EmptyState } from './EmptyState'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { rankBadgeText } from '@ihui/shared'

interface Props {
  items: Array<{
    id: string
    title: string
    sourceCode: string
    currentHot: number | null
    currentRank: number | null
    url: string | null
    llmCategory: string | null
  }>
  sources: Array<{ sourceCode: string; sourceName: string; color: string | null }>
}

function formatHot(n: number | null, locale: string): string {
  if (n === null || n === 0) return ''
  return new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(n)
}

/** 排名颜色:Top 3 高亮,其余默认 */
function rankColor(idx: number): string {
  if (idx === 0) return 'bg-red-500 text-white'
  if (idx === 1) return 'bg-orange-500 text-white'
  if (idx === 2) return 'bg-amber-500 text-white'
  return 'bg-muted text-muted-foreground'
}

export function HotRanking({ items, sources }: Props) {
  const t = useTranslations('aiNews')
  const locale = useLocale()
  const sourceMap = React.useMemo(() => {
    const m = new Map<string, { sourceName: string; color: string | null }>()
    for (const s of sources) m.set(s.sourceCode, { sourceName: s.sourceName, color: s.color })
    return m
  }, [sources])

  // sourceMap 查不到时的 fallback(如 aihot 外部数据源不在本地 sources 表里)
  const sourceNameFallback = (code: string): string | null => {
    if (code === 'aihot') return 'AI HOT'
    return null
  }

  if (items.length === 0) {
    return (
      <section aria-label={t('hotRanking.label')}>
        <EmptyState
          icon={<Flame className="h-6 w-6" />}
          message={t('hotRanking.empty')}
          action={<AiAssistButton ctx={{ channel: 'search', errorCode: 'aiNews.hot_empty' }} />}
        />
      </section>
    )
  }

  return (
    <section
      aria-label={t('hotRanking.label')}
      className="overflow-hidden rounded-lg border border-stroke-default bg-card shadow-elevation-sm"
    >
      <div className="flex items-center gap-2 bg-orange-500/5 px-5 py-3">
        <Flame className="h-4 w-4 text-orange-500" />
        <h2 className="section-title-sm">{t('hotRanking.title')}</h2>
        <span className="ml-auto text-size-badge text-muted-foreground">
          {t('hotRanking.subtitle')}
        </span>
      </div>
      <div className="flex flex-col gap-2">
        {items.map((it, idx) => {
          const source = sourceMap.get(it.sourceCode)
          const sourceName = source?.sourceName ?? sourceNameFallback(it.sourceCode)
          const hot = formatHot(it.currentHot, locale)
          const rank = it.currentRank ?? null
          return (
            <a
              key={it.id}
              href={it.url ?? '#'}
              target={it.url ? '_blank' : undefined}
              rel={it.url ? 'noopener noreferrer' : undefined}
              className="group flex items-center gap-3 bg-card px-5 py-2.5 transition duration-200 hover:bg-accent/40"
            >
              <span
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-size-badge font-bold tabular-nums ${rankColor(idx)}`}
              >
                {idx + 1}
              </span>
              <span className="min-w-0 flex-1 truncate text-label font-medium leading-tight transition-colors group-hover:text-primary">
                {it.title}
              </span>
              {sourceName ? (
                <span className="shrink-0 text-size-badge text-muted-foreground">{sourceName}</span>
              ) : null}
              {hot ? (
                <span className="flex shrink-0 items-center gap-0.5 text-label font-bold tabular-nums text-orange-600 dark:text-orange-400">
                  <Flame className="h-2.5 w-2.5" />
                  {hot}
                </span>
              ) : rank !== null && rank > 0 ? (
                <span className="flex shrink-0 items-center gap-0.5 text-size-badge font-medium tabular-nums text-muted-foreground">
                  {rankBadgeText(rank)}
                </span>
              ) : null}
              {it.url ? (
                <ExternalLink className="h-2.5 w-2.5 shrink-0 text-muted-foreground/50 opacity-0 transition-opacity group-hover:opacity-100" />
              ) : null}
            </a>
          )
        })}
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
