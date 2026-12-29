// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { TokenDistribution } from '@ihui/shared/context/index'
import { CHART_INDIGO } from '@ihui/design-tokens'
import { useTranslations } from 'next-intl'
import { Tooltip } from '@/components/feedback'

/** 5 类源的颜色映射(与 CONTEXT_TYPE_COLORS 共用色板) */
export const TOKEN_COLORS = {
  history: CHART_INDIGO,
  codebase: 'var(--chart-2)',
  mention: 'var(--chart-3)',
  web: 'var(--chart-1)',
  database: 'var(--chart-6)',
} as const

export const TOKEN_LABEL_KEYS = {
  history: 'typeHistory',
  codebase: 'typeCodebase',
  mention: 'typeMention',
  web: 'typeWeb',
  database: 'typeDatabase',
} as const

interface PieSlice {
  key: keyof typeof TOKEN_COLORS
  value: number
}

interface TokenPieChartProps {
  distribution: TokenDistribution
  size?: number
}

function polarToCartesian(cx: number, cy: number, r: number, angleRad: number) {
  return { x: cx + r * Math.cos(angleRad), y: cy + r * Math.sin(angleRad) }
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle)
  const end = polarToCartesian(cx, cy, r, startAngle)
  const largeArc = endAngle - startAngle <= Math.PI ? 0 : 1
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`
}

export function TokenPieChart({ distribution, size = 220 }: TokenPieChartProps) {
  const t = useTranslations('contextHub')
  const slices: PieSlice[] = [
    { key: 'history', value: distribution.historyTokens },
    { key: 'codebase', value: distribution.codebaseTokens },
    { key: 'mention', value: distribution.mentionTokens },
    { key: 'web', value: distribution.webTokens },
    { key: 'database', value: distribution.databaseTokens },
  ]
  const total = slices.reduce((s, x) => s + x.value, 0)
  const cx = size / 2
  const cy = size / 2
  const r = size / 2 - 4

  let acc = 0
  const paths: Array<{ key: keyof typeof TOKEN_COLORS; d: string; value: number }> = []
  if (total > 0) {
    for (const s of slices) {
      if (s.value <= 0) continue
      const startAngle = (acc / total) * 2 * Math.PI - Math.PI / 2
      acc += s.value
      const endAngle = (acc / total) * 2 * Math.PI - Math.PI / 2
      paths.push({ key: s.key, d: describeArc(cx, cy, r, startAngle, endAngle), value: s.value })
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={t('pieAria')}
      >
        {total === 0 ? (
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--muted)" strokeWidth={2} />
        ) : (
          paths.map((p) => (
            <Tooltip key={p.key} content={`${t(TOKEN_LABEL_KEYS[p.key])}: ${p.value} tokens`}>
              <path
                d={p.d}
                style={{ fill: TOKEN_COLORS[p.key] }}
                stroke="var(--card)"
                strokeWidth={1.5}
              />
            </Tooltip>
          ))
        )}
        <circle cx={cx} cy={cy} r={r * 0.55} fill="var(--card)" />
        <text
          x={cx}
          y={cy - 6}
          textAnchor="middle"
          className="fill-foreground"
          style={{ fontSize: 'var(--text-title)', fontWeight: 'var(--font-weight-bold)' }}
        >
          {total.toLocaleString()}
        </text>
        <text
          x={cx}
          y={cy + 12}
          textAnchor="middle"
          className="fill-muted-foreground"
          style={{ fontSize: 'var(--text-badge)' }}
        >
          total tokens
        </text>
      </svg>
      <div className="grid w-full grid-cols-2 gap-x-3 gap-y-1 text-label">
        {slices.map((s) => (
          <div key={s.key} className="flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-md"
              style={{ backgroundColor: TOKEN_COLORS[s.key] }}
            />
            <span className="text-muted-foreground">{t(TOKEN_LABEL_KEYS[s.key])}</span>
            <span className="ml-auto font-medium tabular-nums">{s.value.toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
