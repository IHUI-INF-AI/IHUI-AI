// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { XlsxChartPreviewData, XlsxChartType } from '@/lib/xlsx-chart'
import { rnRadius } from '@ihui/design-tokens'

const COLORS = ['#2563EB', '#DC2626', '#16A34A', '#D97706', '#7C3AED', '#0891B2']
const WATERFALL_UP = COLORS[2]!
const WATERFALL_DOWN = COLORS[1]!

/** 瀑布图单根柱的累计区间：start 为变化前累计值，end 为变化后累计值。 */
export interface XlsxWaterfallBar {
  readonly start: number
  readonly end: number
  readonly delta: number
  readonly low: number
  readonly high: number
}

/** 按顺序累计数值：正值向上、负值向下，柱底为变化前后累计值中的较小者。 */
export function xlsxWaterfallBars(values: readonly number[]): XlsxWaterfallBar[] {
  const bars: XlsxWaterfallBar[] = []
  let cumulative = 0
  for (const raw of values) {
    const delta = Number.isFinite(raw) ? raw : 0
    const start = cumulative
    cumulative += delta
    bars.push({
      start,
      end: cumulative,
      delta,
      low: Math.min(start, cumulative),
      high: Math.max(start, cumulative),
    })
  }
  return bars
}

/** 表格图表实时预览：按区域数据绘制柱状/折线/面积/饼图/环形图/瀑布图。 */
export function XlsxChartPreview({
  type,
  title,
  data,
}: {
  type: XlsxChartType
  title: string
  data: XlsxChartPreviewData | null
}) {
  const categories = data?.categories ?? []
  const series = data?.series ?? []
  if (!data || categories.length === 0 || series.length === 0) {
    return <div className="p-3 text-label text-muted-foreground">数据区域无效</div>
  }
  const plotLeft = 44
  const plotRight = 392
  const plotTop = 54
  const plotBottom = 210
  const plotW = plotRight - plotLeft
  const plotH = plotBottom - plotTop
  const groupW = plotW / categories.length
  if (type === 'waterfall') {
    const bars = xlsxWaterfallBars(series[0]!.values)
    const minValue = Math.min(0, ...bars.map((bar) => bar.low))
    const maxValue = Math.max(0, ...bars.map((bar) => bar.high))
    const span = maxValue - minValue || 1
    const yOf = (value: number) => plotBottom - ((value - minValue) / span) * plotH
    const barW = Math.max(4, groupW * 0.58)
    return (
      <div data-testid="xlsx-chart-preview" className="rounded-md bg-white">
        <svg viewBox="0 0 400 240" className="h-auto w-full" preserveAspectRatio="xMidYMid meet">
          <text x="200" y="18" textAnchor="middle" fontSize="12" fontWeight="600" fill="#111827">
            {title.trim() || '图表预览'}
          </text>
          <g transform="translate(52, 34)" data-testid="xlsx-chart-waterfall-legend">
            <rect width="9" height="9" rx={rnRadius.xs} fill={WATERFALL_UP} />
            <text x="13" y="8.5" fontSize="8" fill="#374151">
              增加
            </text>
            <rect x="56" width="9" height="9" rx={rnRadius.xs} fill={WATERFALL_DOWN} />
            <text x="69" y="8.5" fontSize="8" fill="#374151">
              减少
            </text>
          </g>
          <line x1={plotLeft} y1={plotBottom} x2={plotRight} y2={plotBottom} stroke="#D1D5DB" />
          <line x1={plotLeft} y1={plotTop} x2={plotLeft} y2={plotBottom} stroke="#D1D5DB" />
          {minValue < 0 ? (
            <line
              x1={plotLeft}
              y1={yOf(0)}
              x2={plotRight}
              y2={yOf(0)}
              stroke="#9CA3AF"
              strokeDasharray="3 3"
            />
          ) : null}
          <g data-testid="xlsx-chart-waterfall">
            {bars.map((bar, index) => {
              const cx = plotLeft + groupW * (index + 0.5)
              const x = cx - barW / 2
              const yTop = yOf(bar.high)
              const yBottom = yOf(bar.low)
              const height = Math.max(0, yBottom - yTop)
              const positive = bar.delta >= 0
              return (
                <g key={index}>
                  {index > 0 ? (
                    <line
                      x1={plotLeft + groupW * (index - 0.5)}
                      y1={yOf(bar.start)}
                      x2={x}
                      y2={yOf(bar.start)}
                      stroke="#9CA3AF"
                      strokeDasharray="2 2"
                    />
                  ) : null}
                  {height > 0 ? (
                    <rect
                      data-waterfall-sign={positive ? 'up' : 'down'}
                      x={x}
                      y={yTop}
                      width={barW}
                      height={height}
                      fill={positive ? WATERFALL_UP : WATERFALL_DOWN}
                    />
                  ) : null}
                  <text
                    x={cx}
                    y={positive ? Math.max(plotTop + 8, yTop - 3) : Math.min(plotBottom - 2, yBottom + 9)}
                    textAnchor="middle"
                    fontSize="7"
                    fill={positive ? '#166534' : '#991B1B'}
                  >
                    {bar.delta > 0 ? `+${bar.delta}` : String(bar.delta)}
                  </text>
                </g>
              )
            })}
          </g>
          {categories.map((category, index) => (
            <text
              key={index}
              x={plotLeft + groupW * (index + 0.5)}
              y={plotBottom + 14}
              textAnchor="middle"
              fontSize="7"
              fill="#4B5563"
            >
              {category.slice(0, 5)}
            </text>
          ))}
        </svg>
      </div>
    )
  }
  const maxValue = Math.max(
    1,
    ...series.flatMap((item) => item.values.map((value) => Math.abs(value))),
  )
  const isDoughnut = type === 'doughnut'
  const isPie = type === 'pie' || isDoughnut
  const isLine = type === 'line' || type === 'area' || type === 'radar'
  const isHorizontal = type === 'barH'
  const isScatter = type === 'scatter' || type === 'bubble'
  const isBubble = type === 'bubble'
  const scatterXValues = categories.map((category, index) => {
    const value = Number(category.replace(/,/g, ''))
    return Number.isFinite(value) && category.trim() !== '' ? value : index + 1
  })
  const scatterXMin = Math.min(0, ...scatterXValues)
  const scatterXMax = Math.max(1, ...scatterXValues)
  const pieTotal = Math.max(
    1,
    series[0]!.values.reduce((sum, value) => sum + Math.abs(value), 0),
  )
  let pieAccum = 0
  const barW = Math.max(3, (groupW * 0.72) / Math.max(1, series.length))
  const linePoints = (values: readonly number[]) =>
    categories
      .map((_, index) => {
        const x = plotLeft + groupW * (index + 0.5)
        const y = plotBottom - (Math.abs(values[index] ?? 0) / maxValue) * plotH
        return `${x},${y}`
      })
      .join(' ')
  return (
    <div data-testid="xlsx-chart-preview" className="rounded-md bg-white">
      <svg viewBox="0 0 400 240" className="h-auto w-full" preserveAspectRatio="xMidYMid meet">
        <text x="200" y="18" textAnchor="middle" fontSize="12" fontWeight="600" fill="#111827">
          {title.trim() || '图表预览'}
        </text>
        {series.map((item, index) => (
          <g key={index} transform={`translate(${52 + index * 68}, 34)`}>
            <rect width="9" height="9" rx={rnRadius.xs} fill={COLORS[index % COLORS.length]} />
            <text x="13" y="8.5" fontSize="8" fill="#374151">
              {item.name.slice(0, 9)}
            </text>
          </g>
        ))}
        <line x1={plotLeft} y1={plotBottom} x2={plotRight} y2={plotBottom} stroke="#D1D5DB" />
        <line x1={plotLeft} y1={plotTop} x2={plotLeft} y2={plotBottom} stroke="#D1D5DB" />
        {isPie ? (
          series[0]!.values.map((value, index) => {
            const start = (pieAccum / pieTotal) * Math.PI * 2 - Math.PI / 2
            pieAccum += Math.abs(value)
            const end = (pieAccum / pieTotal) * Math.PI * 2 - Math.PI / 2
            const cx = 200
            const cy = 136
            const r = 64
            const x1 = cx + r * Math.cos(start)
            const y1 = cy + r * Math.sin(start)
            const x2 = cx + r * Math.cos(end)
            const y2 = cy + r * Math.sin(end)
            const large = end - start > Math.PI ? 1 : 0
            if (isDoughnut) {
              const inner = r * 0.58
              const ix1 = cx + inner * Math.cos(end)
              const iy1 = cy + inner * Math.sin(end)
              const ix2 = cx + inner * Math.cos(start)
              const iy2 = cy + inner * Math.sin(start)
              return (
                <path
                  key={index}
                  d={`M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${inner} ${inner} 0 ${large} 0 ${ix2} ${iy2} Z`}
                  fill={COLORS[index % COLORS.length]}
                />
              )
            }
            return (
              <path
                key={index}
                d={`M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`}
                fill={COLORS[index % COLORS.length]}
              />
            )
          })
        ) : isLine ? (
          <>
            {type === 'area'
              ? series.map((item, index) => (
                  <polygon
                    key={`area-${index}`}
                    points={`${plotLeft},${plotBottom} ${linePoints(item.values)} ${plotRight},${plotBottom}`}
                    fill={COLORS[index % COLORS.length]}
                    opacity="0.16"
                  />
                ))
              : null}
            {series.map((item, index) => (
              <polyline
                key={index}
                points={linePoints(item.values)}
                fill="none"
                stroke={COLORS[index % COLORS.length]}
                strokeWidth="2.5"
              />
            ))}
          </>
        ) : isScatter ? (
          series.map((item, index) =>
            scatterXValues.map((xValue, pointIndex) => {
              const x =
                plotLeft + ((xValue - scatterXMin) / (scatterXMax - scatterXMin || 1)) * plotW
              const y = plotBottom - (Math.abs(item.values[pointIndex] ?? 0) / maxValue) * plotH
              return (
                <circle
                  key={`${index}-${pointIndex}`}
                  cx={x}
                  cy={y}
                  r={
                    isBubble
                      ? 2.5 + Math.min(6, (Math.abs(item.values[pointIndex] ?? 0) / maxValue) * 6)
                      : 3.2
                  }
                  fill={COLORS[index % COLORS.length]}
                />
              )
            }),
          )
        ) : isHorizontal ? (
          series.map((item, index) => {
            const groupH = plotH / categories.length
            const h = Math.max(2, (groupH * 0.72) / Math.max(1, series.length))
            return categories.map((_, categoryIndex) => {
              const w = (Math.abs(item.values[categoryIndex] ?? 0) / maxValue) * plotW
              const y =
                plotTop +
                groupH * categoryIndex +
                (groupH * 0.72 - h * series.length) / 2 +
                index * h
              return (
                <rect
                  key={`${index}-${categoryIndex}`}
                  x={plotLeft}
                  y={y}
                  width={w}
                  height={Math.max(1, h - 1)}
                  fill={COLORS[index % COLORS.length]}
                />
              )
            })
          })
        ) : (
          series.map((item, index) =>
            categories.map((_, categoryIndex) => {
              const h = (Math.abs(item.values[categoryIndex] ?? 0) / maxValue) * plotH
              const x =
                plotLeft +
                groupW * categoryIndex +
                (groupW * 0.72 - barW * series.length) / 2 +
                index * barW
              return (
                <rect
                  key={`${index}-${categoryIndex}`}
                  x={x}
                  y={plotBottom - h}
                  width={Math.max(1, barW - 1)}
                  height={h}
                  fill={COLORS[index % COLORS.length]}
                />
              )
            }),
          )
        )}
        {!isPie && !isHorizontal
          ? categories.map((category, index) => (
              <text
                key={index}
                x={plotLeft + groupW * (index + 0.5)}
                y={plotBottom + 14}
                textAnchor="middle"
                fontSize="7"
                fill="#4B5563"
              >
                {category.slice(0, 5)}
              </text>
            ))
          : null}
        {isHorizontal
          ? categories.map((category, index) => (
              <text
                key={index}
                x={plotLeft - 4}
                y={plotTop + (plotH / categories.length) * (index + 0.5) + 2}
                textAnchor="end"
                fontSize="7"
                fill="#4B5563"
              >
                {category.slice(0, 5)}
              </text>
            ))
          : null}
      </svg>
    </div>
  )
}
