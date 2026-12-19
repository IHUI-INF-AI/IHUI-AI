// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import type { VisualizationData } from '@ihui/shared/context/index'
import { formatDateByTemplate } from '@ihui/shared'
import { rnRadius } from '@ihui/design-tokens'
import { useTranslations } from 'next-intl'
import { Tooltip } from '@/components/feedback'
import { TOKEN_COLORS, TOKEN_LABEL_KEYS } from './TokenPieChart'

interface TokenHistoryChartProps {
  data: VisualizationData['history']
  width?: number
  height?: number
}

type SeriesKey = keyof typeof TOKEN_COLORS

const SERIES_KEYS: SeriesKey[] = ['history', 'codebase', 'mention', 'web', 'database']

export function TokenHistoryChart({ data, width = 720, height = 240 }: TokenHistoryChartProps) {
  const t = useTranslations('contextHub')
  const padL = 48
  const padR = 16
  const padT = 16
  const padB = 28
  const legendH = 18
  const plotW = width - padL - padR
  const plotH = height - padT - padB - legendH

  const points = React.useMemo(() => {
    return data.map((d) => ({
      ts: d.timestamp,
      history: d.distribution.historyTokens,
      codebase: d.distribution.codebaseTokens,
      mention: d.distribution.mentionTokens,
      web: d.distribution.webTokens,
      database: d.distribution.databaseTokens,
    }))
  }, [data])

  const maxVal = React.useMemo(() => {
    let m = 0
    for (const p of points) {
      for (const k of SERIES_KEYS) m = Math.max(m, p[k])
    }
    return m <= 0 ? 1 : m
  }, [points])

  const xStep = points.length > 1 ? plotW / (points.length - 1) : 0
  const tickCount = 4
  const yTicks = Array.from({ length: tickCount + 1 }, (_, i) => (maxVal * i) / tickCount)

  const xOf = (i: number) => padL + i * xStep
  const yOf = (v: number) => padT + plotH - (v / maxVal) * plotH

  const fmtTime = (ts: string) => {
    return formatDateByTemplate(ts, 'HH:mm')
  }

  return (
    <svg
      width="100%"
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={t('historyAria')}
    >
      {/* Y 轴网格 + 刻度 */}
      {yTicks.map((t, i) => {
        const y = yOf(t)
        return (
          <g key={`y-${i}`}>
            <line
              x1={padL}
              x2={width - padR}
              y1={y}
              y2={y}
              stroke="var(--border)"
              strokeWidth={1}
              strokeDasharray={i === 0 ? '' : '3 3'}
            />
            <text
              x={padL - 6}
              y={y + 3}
              textAnchor="end"
              className="fill-muted-foreground"
              style={{ fontSize: 'var(--text-badge)' }}
            >
              {Math.round(t).toLocaleString()}
            </text>
          </g>
        )
      })}

      {/* X 轴标签(最多 6 个,等距) */}
      {points.length > 0 &&
        Array.from({ length: Math.min(6, points.length) }).map((_, idx) => {
          const i = points.length > 1 ? Math.round((idx / 5) * (points.length - 1)) : 0
          const p = points[i]
          if (!p) return null
          return (
            <text
              key={`x-${idx}`}
              x={xOf(i)}
              y={height - padB + 14}
              textAnchor="middle"
              className="fill-muted-foreground"
              style={{ fontSize: 'var(--text-badge)' }}
            >
              {fmtTime(p.ts)}
            </text>
          )
        })}

      {/* 5 条折线 */}
      {SERIES_KEYS.map((k) => {
        if (points.length === 0) return null
        const coords = points.map((p, i) => `${xOf(i)},${yOf(p[k])}`).join(' ')
        return (
          <g key={k}>
            <Tooltip content={t(TOKEN_LABEL_KEYS[k])}>
              <polyline
                points={coords}
                fill="none"
                stroke={TOKEN_COLORS[k]}
                strokeWidth={1.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </Tooltip>
            {points.length <= 30 &&
              points.map((p, i) => (
                <rect
                  key={`pt-${k}-${i}`}
                  x={xOf(i) - 2}
                  y={yOf(p[k]) - 2}
                  width={4}
                  height={4}
                  rx={rnRadius.xs}
                  fill={TOKEN_COLORS[k]}
                />
              ))}
          </g>
        )
      })}

      {/* Legend */}
      {SERIES_KEYS.map((k, i) => {
        const lx = padL + i * (plotW / SERIES_KEYS.length)
        return (
          <g key={`leg-${k}`}>
            <line
              x1={lx}
              x2={lx + 14}
              y1={padT + plotH + legendH + 4}
              y2={padT + plotH + legendH + 4}
              stroke={TOKEN_COLORS[k]}
              strokeWidth={2}
            />
            <text
              x={lx + 18}
              y={padT + plotH + legendH + 7}
              className="fill-muted-foreground"
              style={{ fontSize: 'var(--text-badge)' }}
            >
              {t(TOKEN_LABEL_KEYS[k])}
            </text>
          </g>
        )
      })}

      {points.length === 0 && (
        <text
          x={width / 2}
          y={height / 2}
          textAnchor="middle"
          className="fill-muted-foreground"
          style={{ fontSize: 'var(--text-label)' }}
        >
          {t('historyEmpty')}
        </text>
      )}
    </svg>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
