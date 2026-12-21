// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { SelectableChip } from '@ihui/ui-react'
import {
  LEADERBOARD_SLICES,
  applyLeaderboardSlice,
  buildLeaderboardVendorIndex,
  summarizeLeaderboardInsights,
  type LeaderboardSliceKey,
} from '@ihui/shared/news'
import type { LeaderboardEntry } from '@/lib/ai-news-api'

const SLICE_MSG_KEYS: Record<LeaderboardSliceKey, { label: string; desc: string }> = {
  all: { label: 'sliceAll', desc: 'sliceAllDesc' },
  'open-source': { label: 'sliceOpen', desc: 'sliceOpenDesc' },
  domestic: { label: 'sliceDomestic', desc: 'sliceDomesticDesc' },
  'low-cost': { label: 'sliceLowCost', desc: 'sliceLowCostDesc' },
  value: { label: 'sliceValue', desc: 'sliceValueDesc' },
}

const RULE_KEYS = ['rule1', 'rule2', 'rule3', 'rule4', 'rule5', 'rule6'] as const

interface Props {
  /** 全量模型榜条目（用于厂商索引与口径统计） */
  entries: LeaderboardEntry[]
  /** 当前分类/子类过滤后的条目（不含切片、搜索与厂商过滤，用于统计切片数量） */
  scopeEntries: LeaderboardEntry[]
  activeSlice: LeaderboardSliceKey
  onSliceChange: (slice: LeaderboardSliceKey) => void
  activeVendor: string | null
  onVendorSelect: (vendor: string, primaryCategory: string | null) => void
  visibleCount: number
}

/** 模型榜情报切片条：开源权重 / 国产模型 / 低价档 / 高性价比。 */
export function LeaderboardSliceBar({
  entries,
  scopeEntries,
  activeSlice,
  onSliceChange,
  activeVendor,
  onVendorSelect,
  visibleCount,
}: Props) {
  const t = useTranslations('aiNews')
  const sliceCounts = React.useMemo(() => {
    const map = new Map<LeaderboardSliceKey, number>()
    for (const slice of LEADERBOARD_SLICES) {
      map.set(slice.key, applyLeaderboardSlice(scopeEntries, slice.key).length)
    }
    return map
  }, [scopeEntries])

  const vendorIndex = React.useMemo(() => buildLeaderboardVendorIndex(entries), [entries])
  const summary = React.useMemo(() => summarizeLeaderboardInsights(entries), [entries])
  const activeDef = LEADERBOARD_SLICES.find((slice) => slice.key === activeSlice)

  return (
    <div className="space-y-2 bg-muted/10 px-3 py-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-0.5 text-size-badge font-medium text-muted-foreground">
          {t('leaderboardInsights.sliceBarLabel')}
        </span>
        {LEADERBOARD_SLICES.map((slice) => (
          <SelectableChip
            key={slice.key}
            variant="tinted"
            size="sm"
            selected={activeSlice === slice.key}
            onClick={() => onSliceChange(slice.key)}
            className="gap-1 px-2 py-0.5 text-size-badge"
            title={t(`leaderboardInsights.${SLICE_MSG_KEYS[slice.key].desc}`)}
          >
            {t(`leaderboardInsights.${SLICE_MSG_KEYS[slice.key].label}`)}
            <span className="tabular-nums opacity-70">{sliceCounts.get(slice.key) ?? 0}</span>
          </SelectableChip>
        ))}
        <span className="ml-auto text-size-badge text-muted-foreground tabular-nums">
          {t('leaderboardInsights.showing', { visible: visibleCount, total: summary.total })}
        </span>
      </div>
      {activeDef && activeSlice !== 'all' ? (
        <p className="text-size-badge leading-relaxed text-muted-foreground">
          {t(`leaderboardInsights.${SLICE_MSG_KEYS[activeDef.key].label}`)}:{' '}
          {t(`leaderboardInsights.${SLICE_MSG_KEYS[activeDef.key].desc}`)}
          {activeSlice === 'value' ? t('leaderboardInsights.valueSorted') : ''}
        </p>
      ) : null}

      <div className="space-y-1.5 rounded-lg bg-card p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="text-size-badge font-medium text-foreground">
            {t('leaderboardInsights.vendorIndex')}
          </span>
          <span className="text-size-badge text-muted-foreground">
            {t('leaderboardInsights.vendorHint', { count: vendorIndex.length })}
          </span>
        </div>
        <div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto pr-0.5">
          {vendorIndex.map((row) => {
            const selected = activeVendor === row.vendor
            const primaryCategory = row.categories[0] ?? null
            return (
              <button
                key={row.vendor}
                type="button"
                aria-pressed={selected}
                onClick={() => onVendorSelect(row.vendor, primaryCategory)}
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-size-badge transition-colors ${
                  selected
                    ? 'bg-cta text-cta-foreground'
                    : 'bg-muted/40 text-muted-foreground hover:bg-accent hover:text-foreground'
                }`}
              >
                <span className="font-medium">{row.vendor}</span>
                <span className="tabular-nums opacity-80">{row.count}</span>
                {row.openCount > 0 ? (
                  <span className="opacity-80">
                    {t('leaderboardInsights.openBadge', { count: row.openCount })}
                  </span>
                ) : null}
                {row.domestic ? (
                  <span className="opacity-80">{t('leaderboardInsights.domesticBadge')}</span>
                ) : null}
              </button>
            )
          })}
        </div>
      </div>

      <details className="rounded-lg bg-card px-2.5 py-2">
        <summary className="cursor-pointer select-none text-size-badge font-medium text-foreground">
          {t('leaderboardInsights.rulesTitle')}
        </summary>
        <div className="mt-2 space-y-2">
          <ul className="list-disc space-y-1 pl-4 text-size-badge leading-relaxed text-muted-foreground">
            {RULE_KEYS.map((key) => (
              <li key={key}>{t(`leaderboardInsights.${key}`)}</li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/news/leaderboard.md"
              target="_blank"
              rel="noreferrer"
              className="rounded-md bg-muted/40 px-2 py-0.5 text-size-badge font-medium text-foreground transition-colors hover:bg-accent"
            >
              {t('leaderboardInsights.mdPage')}
            </a>
            <a
              href="/api/model-leaderboard/markdown"
              target="_blank"
              rel="noreferrer"
              className="rounded-md bg-muted/40 px-2 py-0.5 text-size-badge font-medium text-foreground transition-colors hover:bg-accent"
            >
              {t('leaderboardInsights.mdRaw')}
            </a>
            <a
              href="/api/model-leaderboard/insights"
              target="_blank"
              rel="noreferrer"
              className="rounded-md bg-muted/40 px-2 py-0.5 text-size-badge font-medium text-foreground transition-colors hover:bg-accent"
            >
              {t('leaderboardInsights.jsonApi')}
            </a>
          </div>
        </div>
      </details>
    </div>
  )
}
