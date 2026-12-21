// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { SelectableChip } from '@ihui/ui-react'
import {
  LEADERBOARD_RULES,
  LEADERBOARD_SLICES,
  applyLeaderboardSlice,
  buildLeaderboardVendorIndex,
  summarizeLeaderboardInsights,
  type LeaderboardSliceKey,
} from '@ihui/shared/news'
import type { LeaderboardEntry } from '@/lib/ai-news-api'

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
        <span className="mr-0.5 text-size-badge font-medium text-muted-foreground">情报切片</span>
        {LEADERBOARD_SLICES.map((slice) => (
          <SelectableChip
            key={slice.key}
            variant="tinted"
            size="sm"
            selected={activeSlice === slice.key}
            onClick={() => onSliceChange(slice.key)}
            className="gap-1 px-2 py-0.5 text-size-badge"
            title={slice.description}
          >
            {slice.label}
            <span className="tabular-nums opacity-70">{sliceCounts.get(slice.key) ?? 0}</span>
          </SelectableChip>
        ))}
        <span className="ml-auto text-size-badge text-muted-foreground tabular-nums">
          当前展示 {visibleCount} 条 · 全站 {summary.total} 个模型
        </span>
      </div>
      {activeDef && activeSlice !== 'all' ? (
        <p className="text-size-badge leading-relaxed text-muted-foreground">
          {activeDef.label}：{activeDef.description}
          {activeSlice === 'value' ? '（已按性价比分从高到低排序）' : ''}
        </p>
      ) : null}

      <div className="space-y-1.5 rounded-lg bg-card p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="text-size-badge font-medium text-foreground">厂商索引</span>
          <span className="text-size-badge text-muted-foreground">
            共 {vendorIndex.length} 家厂商，点击即可筛选（再次点击取消）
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
                {row.openCount > 0 ? <span className="opacity-80">开源{row.openCount}</span> : null}
                {row.domestic ? <span className="opacity-80">国产</span> : null}
              </button>
            )
          })}
        </div>
      </div>

      <details className="rounded-lg bg-card px-2.5 py-2">
        <summary className="cursor-pointer select-none text-size-badge font-medium text-foreground">
          口径说明与开放格式（模型榜 .md / API）
        </summary>
        <div className="mt-2 space-y-2">
          <ul className="list-disc space-y-1 pl-4 text-size-badge leading-relaxed text-muted-foreground">
            {LEADERBOARD_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/news/leaderboard.md"
              target="_blank"
              rel="noreferrer"
              className="rounded-md bg-muted/40 px-2 py-0.5 text-size-badge font-medium text-foreground transition-colors hover:bg-accent"
            >
              页面 Markdown 版 /news/leaderboard.md
            </a>
            <a
              href="/api/model-leaderboard/markdown"
              target="_blank"
              rel="noreferrer"
              className="rounded-md bg-muted/40 px-2 py-0.5 text-size-badge font-medium text-foreground transition-colors hover:bg-accent"
            >
              原始接口 /api/model-leaderboard/markdown
            </a>
            <a
              href="/api/model-leaderboard/insights"
              target="_blank"
              rel="noreferrer"
              className="rounded-md bg-muted/40 px-2 py-0.5 text-size-badge font-medium text-foreground transition-colors hover:bg-accent"
            >
              切片与厂商索引 JSON
            </a>
            <a
              href="/en/news"
              className="rounded-md bg-muted/40 px-2 py-0.5 text-size-badge font-medium text-foreground transition-colors hover:bg-accent"
            >
              English edition /en/news
            </a>
          </div>
        </div>
      </details>
    </div>
  )
}
