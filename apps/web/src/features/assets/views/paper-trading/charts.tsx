// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Tooltip } from '@ihui/ui-react/tooltip'
import { createChartYScale } from '@ihui/shared/utils/chart-scale'
import { fmtPrice, fmtTime, type PaperEquityPoint, type PaperOrder } from './types'

function EmptyChart({ text }: { text: string }) {
  return (
    <div className="flex h-[240px] items-center justify-center rounded-lg bg-white/[0.03] text-label text-slate-400">
      {text}
    </div>
  )
}

function nearestPoint(points: PaperEquityPoint[], timestamp: number): PaperEquityPoint | null {
  if (points.length === 0) return null
  let best = points[0]!
  let bestDelta = Math.abs(new Date(best.t).getTime() - timestamp)
  for (const point of points) {
    const delta = Math.abs(new Date(point.t).getTime() - timestamp)
    if (delta < bestDelta) {
      best = point
      bestDelta = delta
    }
  }
  return best
}

function compactPrice(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US', { maximumFractionDigits: 0 })}`
}

export function PerformanceChart({ points }: { points: PaperEquityPoint[] }) {
  const rawId = React.useId()
  const gradientId = `equity-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`
  if (points.length < 2) return <EmptyChart text="等待历史回放数据" />

  const width = 920
  const height = 280
  const left = 48
  const right = 14
  const top = 16
  const bottom = 28
  const innerW = width - left - right
  const innerH = height - top - bottom
  const allValues = points.flatMap((p) => [p.returnPct, p.benchmarkReturnPct, 0])
  const rawMin = Math.min(...allValues)
  const rawMax = Math.max(...allValues)
  const span = Math.max(0.5, rawMax - rawMin)
  const yMin = rawMin - span * 0.08
  const yMax = rawMax + span * 0.08
  const x = (i: number) => left + (i / (points.length - 1)) * innerW
  const y = createChartYScale({ top, innerHeight: innerH, min: yMin, max: yMax })
  const linePath = (getter: (p: PaperEquityPoint) => number) =>
    points
      .map(
        (point, index) =>
          `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)},${y(getter(point)).toFixed(1)}`,
      )
      .join(' ')
  const strategyLine = linePath((p) => p.returnPct)
  const benchmarkLine = linePath((p) => p.benchmarkReturnPct)
  const strategyArea = `${strategyLine} L${x(points.length - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`
  const ticks = [0, 1, 2, 3, 4].map((i) => yMax - ((yMax - yMin) * i) / 4)
  const labelIndexes = [0, Math.floor((points.length - 1) / 2), points.length - 1]
  const last = points[points.length - 1]!

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-[250px] w-full"
      role="img"
      aria-label="策略与买入持有净值收益率走势"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#34d399" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {ticks.map((tick) => (
        <g key={tick}>
          <line
            x1={left}
            x2={width - right}
            y1={y(tick)}
            y2={y(tick)}
            stroke="#ffffff"
            strokeOpacity="0.07"
            strokeWidth="1"
          />
          <text x={left - 7} y={y(tick) + 3.5} textAnchor="end" fontSize="11" fill="#7f94ae">
            {tick >= 0 ? '+' : ''}
            {tick.toFixed(1)}%
          </text>
        </g>
      ))}
      <line
        x1={left}
        x2={width - right}
        y1={y(0)}
        y2={y(0)}
        stroke="#94a3b8"
        strokeOpacity="0.35"
        strokeWidth="1"
        strokeDasharray="4 5"
      />
      <path d={strategyArea} fill={`url(#${gradientId})`} />
      <path
        d={benchmarkLine}
        fill="none"
        stroke="#fbbf24"
        strokeWidth="1.6"
        strokeDasharray="6 5"
        strokeLinejoin="round"
      />
      <path
        d={strategyLine}
        fill="none"
        stroke="#34d399"
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle
        cx={x(points.length - 1)}
        cy={y(last.returnPct)}
        r="4"
        fill="#34d399"
        stroke="#07111f"
        strokeWidth="2"
      />
      <circle
        cx={x(points.length - 1)}
        cy={y(last.benchmarkReturnPct)}
        r="3.4"
        fill="#fbbf24"
        stroke="#07111f"
        strokeWidth="1.6"
      />
      {labelIndexes.map((index) => (
        <text
          key={index}
          x={x(index)}
          y={height - 7}
          textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}
          fontSize="11"
          fill="#7f94ae"
        >
          {fmtTime(points[index]!.t)}
        </text>
      ))}
    </svg>
  )
}

export function PriceTradeChart({
  points,
  orders,
}: {
  points: PaperEquityPoint[]
  orders: PaperOrder[]
}) {
  const rawId = React.useId()
  const gradientId = `price-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`
  if (points.length < 2) return <EmptyChart text="等待比特币行情曲线" />

  const width = 920
  const height = 260
  const left = 60
  const right = 14
  const top = 16
  const bottom = 26
  const innerW = width - left - right
  const innerH = height - top - bottom
  const values = points.map((p) => p.priceCents)
  const rawMin = Math.min(...values)
  const rawMax = Math.max(...values)
  const span = Math.max(100, rawMax - rawMin)
  const yMin = rawMin - span * 0.07
  const yMax = rawMax + span * 0.07
  const x = (i: number) => left + (i / (points.length - 1)) * innerW
  const y = createChartYScale({ top, innerHeight: innerH, min: yMin, max: yMax })
  const priceLine = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.priceCents).toFixed(1)}`)
    .join(' ')
  const area = `${priceLine} L${x(points.length - 1).toFixed(1)},${height - bottom} L${x(0).toFixed(1)},${height - bottom} Z`
  const ticks = [0, 1, 2, 3].map((i) => yMax - ((yMax - yMin) * i) / 3)
  const startMs = new Date(points[0]!.t).getTime()
  const endMs = new Date(points[points.length - 1]!.t).getTime()
  const duration = Math.max(1, endMs - startMs)
  const markers = orders
    .filter((order) => order.side === 'buy' || order.side === 'sell')
    .slice(0, 80)
    .map((order) => {
      const timeMs = new Date(order.createdAt).getTime()
      if (!Number.isFinite(timeMs)) return null
      if (timeMs < startMs - 3_600_000 || timeMs > endMs + 3_600_000) return null
      const anchor = nearestPoint(points, timeMs)
      if (!anchor) return null
      const ratio = Math.max(0, Math.min(1, (timeMs - startMs) / duration))
      return {
        order,
        cx: left + ratio * innerW,
        cy: y(anchor.priceCents),
      }
    })
    .filter((marker): marker is { order: PaperOrder; cx: number; cy: number } => marker !== null)
  const labelIndexes = [0, Math.floor((points.length - 1) / 2), points.length - 1]
  const last = points[points.length - 1]!

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-[240px] w-full"
      role="img"
      aria-label="比特币一小时行情与模拟买卖点"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.01" />
        </linearGradient>
      </defs>
      {ticks.map((tick) => (
        <g key={tick}>
          <line
            x1={left}
            x2={width - right}
            y1={y(tick)}
            y2={y(tick)}
            stroke="#ffffff"
            strokeOpacity="0.07"
            strokeWidth="1"
          />
          <text x={left - 7} y={y(tick) + 3.5} textAnchor="end" fontSize="11" fill="#7f94ae">
            {compactPrice(tick)}
          </text>
        </g>
      ))}
      <path d={area} fill={`url(#${gradientId})`} />
      <path
        d={priceLine}
        fill="none"
        stroke="#38bdf8"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle
        cx={x(points.length - 1)}
        cy={y(last.priceCents)}
        r="3.8"
        fill="#38bdf8"
        stroke="#07111f"
        strokeWidth="2"
      />
      {markers.map(({ order, cx, cy }) => (
        <Tooltip
          key={order.id}
          content={`${order.side === 'buy' ? '模拟买入' : '模拟卖出'} ${fmtPrice(order.priceCents)} · ${fmtTime(order.createdAt)}`}
        >
          <circle
            cx={cx}
            cy={cy}
            r="4.2"
            fill={order.side === 'buy' ? '#22c55e' : '#f87171'}
            stroke="#07111f"
            strokeWidth="1.6"
          />
        </Tooltip>
      ))}
      {labelIndexes.map((index) => (
        <text
          key={index}
          x={x(index)}
          y={height - 7}
          textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}
          fontSize="11"
          fill="#7f94ae"
        >
          {fmtTime(points[index]!.t)}
        </text>
      ))}
    </svg>
  )
}

export function DrawdownChart({ points }: { points: PaperEquityPoint[] }) {
  if (points.length < 2) return <EmptyChart text="等待回撤曲线" />
  const width = 920
  const height = 130
  const left = 46
  const right = 14
  const top = 12
  const bottom = 18
  const innerW = width - left - right
  const innerH = height - top - bottom
  const values = points.map((p) => -p.drawdownPct)
  const minValue = Math.min(...values, -0.1)
  const x = (i: number) => left + (i / (points.length - 1)) * innerW
  const y = createChartYScale({ top, innerHeight: innerH, min: minValue, max: 0 })
  const line = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(-p.drawdownPct).toFixed(1)}`)
    .join(' ')
  const area = `${line} L${x(points.length - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`
  const ticks = [0, minValue / 2, minValue]
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-[120px] w-full"
      role="img"
      aria-label="策略回撤曲线"
      preserveAspectRatio="none"
    >
      {ticks.map((tick) => (
        <g key={tick}>
          <line
            x1={left}
            x2={width - right}
            y1={y(tick)}
            y2={y(tick)}
            stroke="#ffffff"
            strokeOpacity="0.07"
            strokeWidth="1"
          />
          <text x={left - 7} y={y(tick) + 3.5} textAnchor="end" fontSize="11" fill="#7f94ae">
            {tick.toFixed(1)}%
          </text>
        </g>
      ))}
      <path d={area} fill="#f87171" fillOpacity="0.22" />
      <path d={line} fill="none" stroke="#fb7185" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  )
}
