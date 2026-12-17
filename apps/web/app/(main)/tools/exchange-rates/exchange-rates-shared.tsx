// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { Card, CardContent } from '@ihui/ui-react'

export interface FxCurrencyMeta {
  code: string
  nameZh: string
  nameEn: string
  symbol: string
  decimals: number
  stablecoin?: boolean
}

export interface FxLive {
  cnyPer: { USD: number; USDT: number }
  usdPer?: Record<string, number>
  effectiveAt?: string
  fetchedAt: string
  ageSeconds?: number
  marketStatus?: 'open' | 'closed_weekend' | 'unknown'
  stale: boolean
  staleReasons?: string[]
  sourceDivergencePercent?: number | null
  refreshing?: boolean
}

export interface FxQuote {
  from: string
  to: string
  rate: number
  inverse: number | null
  amount: number
  converted: number
  source: string
  effectiveAt: string | null
  asOf: string | null
  ageSeconds: number | null
  marketStatus: 'open' | 'closed_weekend' | 'unknown'
  stale: boolean
  staleReasons: string[]
  disclaimer: string
}

/** 历史参考汇率的单个交易日 */
export interface FxHistoryPoint {
  date: string
  rate: number
}

/** 一对法币的日线参考汇率 */
export interface FxHistory {
  base: string
  quote: string
  days: number
  points: FxHistoryPoint[]
  source: string
  fetchedAt: string
  disclaimer: string
}
export const DEFAULT_FROM = 'USD'
export const DEFAULT_TO = 'CNY'
export const DEFAULT_AMOUNT = '100'

/** 历史走势可选区间；后端支持 7–365 天 */
export const HISTORY_RANGES = [
  { days: 7, label: '7 天' },
  { days: 30, label: '30 天' },
  { days: 90, label: '90 天' },
  { days: 365, label: '1 年' },
] as const

export const QUICK_CODES = ['USD', 'CNY', 'EUR', 'GBP', 'JPY', 'HKD', 'AUD', 'CAD'] as const

export const STATUS_TEXT: Record<string, string> = {
  open: '参考汇率',
  closed_weekend: '周末休市',
  unknown: '参考汇率',
}

export const REASON_TEXT: Record<string, string> = {
  source_fallback: '上游不可用，已用兜底价',
  source_divergence: '两个汇率源偏差较大',
  rate_aged: '汇率已过期',
  refresh_failed: '后台刷新失败，展示上次可用价',
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso.replace(/-/g, '/')
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d)
}

export function formatRate(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  if (value >= 1000) return value.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
  if (value >= 1) return value.toFixed(4)
  return value.toFixed(6)
}

export function formatAmount(value: number | null | undefined, decimals: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  return value.toLocaleString('zh-CN', {
    minimumFractionDigits: Math.min(2, Math.max(0, decimals)),
    maximumFractionDigits: Math.max(2, decimals),
  })
}

export function statusLine(live: FxLive | undefined, quote: FxQuote | undefined): string {
  if (quote?.stale && quote.staleReasons?.length) {
    return quote.staleReasons.map((r) => REASON_TEXT[r] ?? '数据状态异常').join('；')
  }
  if (live?.stale && live.staleReasons?.length) {
    return live.staleReasons.map((r) => REASON_TEXT[r] ?? '数据状态异常').join('；')
  }
  return STATUS_TEXT[quote?.marketStatus ?? live?.marketStatus ?? 'unknown'] ?? '参考汇率'
}

export function sourceLabel(source: string | undefined): string {
  if (!source) return '公开汇率源'
  if (source.includes('frankfurter')) return '公开汇率源 B'
  if (source.includes('er-api')) return '公开汇率源 A'
  if (source.includes('coingecko')) return 'USDT 参考源'
  if (source.includes('db:')) return '平台兜底价'
  return '公开汇率源'
}

export function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? '' : String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function formatDay(date: string): string {
  return date.replace(/-/g, '/')
}

export function HistoryChart({ data }: { data: FxHistory }) {
  const gradientId = React.useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null)
  const width = 640
  const height = 180
  const padX = 6
  const padY = 14
  const rates = data.points.map((point) => point.rate)
  const low = Math.min(...rates)
  const high = Math.max(...rates)
  const span = high - low || Math.max(Math.abs(high) * 0.001, 0.000001)
  const x = (index: number) =>
    padX + (index * (width - padX * 2)) / Math.max(1, data.points.length - 1)
  const y = (value: number) => height - padY - ((value - low) / span) * (height - padY * 2)
  const line = data.points
    .map(
      (point, index) =>
        `${index === 0 ? 'M' : 'L'}${x(index).toFixed(2)},${y(point.rate).toFixed(2)}`,
    )
    .join(' ')
  const area = `${line} L${x(data.points.length - 1).toFixed(2)},${height - padY} L${padX},${height - padY} Z`
  const first = data.points[0]
  const last = data.points[data.points.length - 1]
  const previous = data.points.length > 1 ? data.points[data.points.length - 2] : null
  const active = activeIndex === null ? null : data.points[activeIndex]
  const change = first && first.rate > 0 ? ((last!.rate - first.rate) / first.rate) * 100 : 0
  const dailyChange =
    previous && last && previous.rate > 0
      ? ((last.rate - previous.rate) / previous.rate) * 100
      : null

  const selectPoint = (event: React.PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    const plotRatio =
      (((event.clientX - rect.left) / rect.width) * width - padX) / (width - padX * 2)
    const index = Math.round(Math.max(0, Math.min(1, plotRatio)) * (data.points.length - 1))
    setActiveIndex(index)
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-body" aria-live="polite">
          1 {data.base} ={' '}
          <span className="font-semibold tabular-nums">
            {formatRate(active?.rate ?? last?.rate)}
          </span>{' '}
          {data.quote}
          {active ? (
            <span className="ml-2 text-label text-muted-foreground">{formatDay(active.date)}</span>
          ) : null}
        </div>
        <div
          className={`text-label font-medium tabular-nums ${
            change >= 0 ? 'text-emerald-600' : 'text-rose-600'
          }`}
        >
          {change >= 0 ? '+' : ''}
          {change.toFixed(2)}% · {data.days} 天
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="h-44 w-full touch-pan-y text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus/40"
        role="img"
        tabIndex={0}
        aria-label={`${data.base} 兑 ${data.quote} 近 ${data.days} 天参考走势；可用左右方向键查看每日参考值`}
        onPointerMove={selectPoint}
        onPointerDown={selectPoint}
        onPointerLeave={(event) => {
          if (event.pointerType !== 'touch') setActiveIndex(null)
        }}
        onBlur={() => setActiveIndex(null)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          setActiveIndex((current) => {
            const base = current ?? data.points.length - 1
            const delta = event.key === 'ArrowRight' ? 1 : -1
            return Math.max(0, Math.min(data.points.length - 1, base + delta))
          })
        }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${gradientId})`} />
        <path
          d={line}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        {activeIndex !== null && active ? (
          <>
            <line
              x1={x(activeIndex)}
              x2={x(activeIndex)}
              y1={padY}
              y2={height - padY}
              stroke="currentColor"
              strokeOpacity="0.28"
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
            <circle cx={x(activeIndex)} cy={y(active.rate)} r="4" fill="currentColor" />
          </>
        ) : (
          <circle
            cx={x(data.points.length - 1)}
            cy={y(last?.rate ?? 0)}
            r="3.5"
            fill="currentColor"
          />
        )}
      </svg>

      <div className="flex justify-between text-label text-muted-foreground">
        <span>{formatDay(first?.date ?? '')}</span>
        <span>{formatDay(last?.date ?? '')}</span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-label min-[560px]:grid-cols-4">
        <div className="rounded-md bg-muted/40 p-2">
          <div className="text-muted-foreground">区间最低</div>
          <div className="mt-0.5 font-medium tabular-nums">{formatRate(low)}</div>
        </div>
        <div className="rounded-md bg-muted/40 p-2">
          <div className="text-muted-foreground">区间最高</div>
          <div className="mt-0.5 font-medium tabular-nums">{formatRate(high)}</div>
        </div>
        <div className="rounded-md bg-muted/40 p-2">
          <div className="text-muted-foreground">交易日</div>
          <div className="mt-0.5 font-medium tabular-nums">{data.points.length} 天</div>
        </div>
        <div className="rounded-md bg-muted/40 p-2">
          <div className="text-muted-foreground">较上一交易日</div>
          <div
            className={`mt-0.5 font-medium tabular-nums ${
              dailyChange === null ? '' : dailyChange >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {dailyChange === null
              ? '—'
              : `${dailyChange >= 0 ? '+' : ''}${dailyChange.toFixed(2)}%`}
          </div>
        </div>
      </div>

      <p className="text-label leading-relaxed text-muted-foreground">
        来源：公开汇率源 B · 周末与节假日无报价 · {data.disclaimer}
      </p>
    </div>
  )
}
