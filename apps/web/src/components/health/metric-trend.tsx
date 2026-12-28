// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 健康板块 · 单指标趋势折线图（纯 SVG，无第三方图表依赖）。

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { HEALTH_METRIC_BY_KEY, type HealthMetricKey, type HealthRecord } from '@ihui/shared/health'

interface MetricTrendProps {
  metric: HealthMetricKey
  records: HealthRecord[]
}

const W = 320
const H = 120
const PAD_X = 14
const PAD_Y = 16

export function MetricTrend({ metric, records }: MetricTrendProps) {
  const t = useTranslations('healthPage')
  const def = HEALTH_METRIC_BY_KEY[metric]
  const points = React.useMemo(
    () =>
      records
        .filter(
          (r) => r.metric === metric && typeof r.value === 'number' && Number.isFinite(r.value),
        )
        .sort((a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime())
        .slice(-40),
    [records, metric],
  )

  const layout = React.useMemo(() => {
    if (points.length === 0) return null
    const values = points.map((p) => p.value as number)
    let min = Math.min(...values)
    let max = Math.max(...values)
    if (def.normalLow !== null) {
      min = Math.min(min, def.normalLow)
      max = Math.max(max, def.normalLow)
    }
    if (def.normalHigh !== null) {
      min = Math.min(min, def.normalHigh)
      max = Math.max(max, def.normalHigh)
    }
    if (max === min) {
      max += 1
      min -= 1
    }
    const span = max - min
    const x = (i: number) =>
      points.length === 1 ? W / 2 : PAD_X + (i / (points.length - 1)) * (W - PAD_X * 2)
    const y = (v: number) => PAD_Y + (1 - (v - min) / span) * (H - PAD_Y * 2)
    const coords = points.map((p, i) => ({
      x: x(i),
      y: y(p.value as number),
      value: p.value as number,
      at: p.measuredAt,
    }))
    const band =
      def.normalLow !== null && def.normalHigh !== null
        ? { top: y(def.normalHigh), bottom: y(def.normalLow) }
        : null
    return { coords, min, max, band }
  }, [points, def])

  if (points.length === 0 || !layout) return null

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-[120px] w-full text-primary"
        role="img"
        aria-label={def.zhName}
      >
        {layout.band ? (
          <rect
            x={PAD_X}
            y={layout.band.top}
            width={W - PAD_X * 2}
            height={Math.max(1, layout.band.bottom - layout.band.top)}
            fill="rgb(34 197 94 / 0.12)"
          />
        ) : null}
        {points.length > 1 ? (
          <polyline
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            points={layout.coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')}
          />
        ) : null}
        {layout.coords.map((c, i) => (
          <circle
            key={i}
            cx={c.x}
            cy={c.y}
            r={i === layout.coords.length - 1 ? 3.2 : 2.2}
            fill="currentColor"
          />
        ))}
      </svg>
      <div className="flex items-center justify-between text-size-caption text-muted-foreground">
        <span>
          {layout.min}
          {def.unit}
        </span>
        <span>
          {points.length}
          {def.unit ? ` ${t('rowsUnit')} · ${def.unit}` : ` ${t('rowsUnit')}`}
        </span>
        <span>
          {layout.max}
          {def.unit}
        </span>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
