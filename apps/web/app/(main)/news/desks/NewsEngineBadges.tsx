// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { NewsEngineCluster, NewsEngineSourceTier } from '@ihui/shared/news'
import { cn } from '@/lib/utils'

const TIER_STYLE: Record<NewsEngineSourceTier, string> = {
  T1: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  T1_5: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
  T2: 'bg-muted text-muted-foreground',
}

const TIER_LABEL: Record<NewsEngineSourceTier, string> = {
  T1: 'T1 一手',
  T1_5: 'T1.5 准官方',
  T2: 'T2 行业',
}

export function EngineTierBadge({
  tier,
  className,
}: {
  tier: NewsEngineSourceTier
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-badge font-semibold',
        TIER_STYLE[tier],
        className,
      )}
    >
      {TIER_LABEL[tier]}
    </span>
  )
}

const HEAT_STYLE: Record<NewsEngineCluster['heatLabel'], string> = {
  爆发: 'bg-rose-500/12 text-rose-600 dark:text-rose-300',
  升温: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
  新晋: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
  平稳: 'bg-muted text-muted-foreground',
}

export function EngineHeatBadge({
  label,
  hotness,
}: {
  label: NewsEngineCluster['heatLabel']
  hotness: number
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-badge font-semibold tabular-nums',
        HEAT_STYLE[label],
      )}
    >
      <span>{label}</span>
      <span className="opacity-70">热度 {hotness}</span>
    </span>
  )
}

export function formatEngineTime(value: string | null | undefined): string {
  if (!value) return '尚未采集'
  const ms = Date.parse(value)
  if (!Number.isFinite(ms)) return value
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ms))
}

export function formatEngineDate(value: string | null | undefined): string {
  if (!value) return '时间未知'
  const ms = Date.parse(value)
  if (!Number.isFinite(ms)) return value
  const diffMinutes = Math.round((Date.now() - ms) / 60_000)
  if (diffMinutes >= 0 && diffMinutes < 1) return '刚刚'
  if (diffMinutes >= 1 && diffMinutes < 60) return `${diffMinutes} 分钟前`
  const diffHours = Math.round(diffMinutes / 60)
  if (diffHours >= 1 && diffHours < 24) return `${diffHours} 小时前`
  return formatEngineTime(value)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
