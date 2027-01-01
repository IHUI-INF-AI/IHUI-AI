// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 汇率历史走势图(2026-12-19 页面治理：自 page.tsx 拆出)
'use client'

import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'

import { formatDay, formatRate, type FxHistory } from './helpers'
import { TapTarget } from '@ihui/ui-react'

export function HistoryChart({ data }: { data: FxHistory }) {
  const t = useTranslations('exchangeRates')
  const locale = useLocale()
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
            {formatRate(active?.rate ?? last?.rate, locale)}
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
          {change.toFixed(2)}% · {t('chartChangeDays', { days: data.days })}
        </div>
      </div>

      <TapTarget asChild><svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="h-44 w-full touch-pan-y text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-line-focus"
        role="img"
        tabIndex={0}
        aria-label={t('chartAria', { base: data.base, quote: data.quote, days: data.days })}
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
      </svg></TapTarget>

      <div className="flex justify-between text-label text-muted-foreground">
        <span>{formatDay(first?.date ?? '')}</span>
        <span>{formatDay(last?.date ?? '')}</span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-label min-[560px]:grid-cols-4">
        <div className="rounded-md bg-muted-soft p-2">
          <div className="text-muted-foreground">{t('rangeLow')}</div>
          <div className="mt-0.5 font-medium tabular-nums">{formatRate(low, locale)}</div>
        </div>
        <div className="rounded-md bg-muted-soft p-2">
          <div className="text-muted-foreground">{t('rangeHigh')}</div>
          <div className="mt-0.5 font-medium tabular-nums">{formatRate(high, locale)}</div>
        </div>
        <div className="rounded-md bg-muted-soft p-2">
          <div className="text-muted-foreground">{t('tradingDays')}</div>
          <div className="mt-0.5 font-medium tabular-nums">
            {t('tradingDaysValue', { days: data.points.length })}
          </div>
        </div>
        <div className="rounded-md bg-muted-soft p-2">
          <div className="text-muted-foreground">{t('vsPrevDay')}</div>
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
        {t('historyFooter', { disclaimer: data.disclaimer })}
      </p>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
