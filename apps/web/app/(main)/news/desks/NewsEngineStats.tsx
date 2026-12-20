// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Activity, Layers, Newspaper, RadioTower, ShieldCheck, Sparkles } from 'lucide-react'
import type { NewsEngineOverview } from '@ihui/shared/news'

import { formatEngineTime } from './NewsEngineBadges'

const CAPABILITIES = [
  '零付费自有采集',
  '6 类信源',
  '透明规则评分',
  '事件聚簇',
  '独立来源热度',
] as const

const STAT_ITEMS = [
  { key: 'sources', label: '信源', icon: RadioTower, tone: 'text-sky-600 dark:text-sky-300' },
  {
    key: 'items',
    label: '近 14 天入库',
    icon: Newspaper,
    tone: 'text-violet-600 dark:text-violet-300',
  },
  { key: 'clusters', label: '事件聚簇', icon: Layers, tone: 'text-amber-600 dark:text-amber-300' },
  {
    key: 'selectedItems',
    label: '达到精选线',
    icon: Sparkles,
    tone: 'text-emerald-600 dark:text-emerald-300',
  },
] as const

export function NewsEngineStats({ data }: { data: NewsEngineOverview }) {
  const { stats } = data
  const values: Record<(typeof STAT_ITEMS)[number]['key'], string> = {
    sources: `${stats.enabledSources}/${stats.sources}`,
    items: String(stats.items),
    clusters: String(stats.clusters),
    selectedItems: `${stats.selectedItems}/${stats.editorialItems}`,
  }

  return (
    <section aria-label="信源雷达总览" className="rounded-2xl bg-card p-5 shadow-sm">
      <div className="space-y-4">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 px-2 py-0.5 text-badge font-semibold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3 w-3" aria-hidden />
              自有引擎 · 不依赖第三方资讯 API
            </span>
            <span className="text-caption text-muted-foreground">
              最近采集 {formatEngineTime(stats.lastFetchedAt)}
            </span>
          </div>
          <h2 className="text-body font-semibold tracking-tight text-foreground">
            公开信源直连采集，每条资讯的入选理由与热度算法全部可见
          </h2>
          <p className="max-w-2xl text-caption leading-relaxed text-muted-foreground">
            信源分 T1 一手、T1.5 准官方、T2 行业三档；预筛后按「来源级别 + 标题完整度 + 摘要信息量 +
            明确动作 + 版本数字 - 推广噪音」透明打分，再按同事件聚合独立信源，48
            小时时间衰减计算热度。
          </p>
          <div className="flex flex-wrap gap-1.5">
            {CAPABILITIES.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1 rounded-md bg-muted/70 px-2 py-0.5 text-badge font-medium text-muted-foreground"
              >
                <Activity className="h-2.5 w-2.5" aria-hidden />
                {item}
              </span>
            ))}
          </div>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-4">
          {STAT_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <div key={item.key} className="rounded-xl bg-muted/50 px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-caption text-muted-foreground">
                  <Icon className={`h-3.5 w-3.5 ${item.tone}`} aria-hidden />
                  {item.label}
                </div>
                <p className="mt-1 text-title font-semibold tabular-nums tracking-tight text-foreground">
                  {values[item.key]}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
