// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { XlsxChartPreviewData, XlsxChartType } from '@/lib/xlsx-chart'
import { rnRadius } from '@ihui/design-tokens'

const COLORS = ['#2563EB', '#DC2626', '#16A34A', '#D97706', '#7C3AED', '#0891B2']

/** 表格图表实时预览：按区域数据绘制柱状/折线/面积/饼图/环形图。 */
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
  const maxValue = Math.max(
    1,
    ...series.flatMap((item) => item.values.map((value) => Math.abs(value))),
  )
  const plotLeft = 44
  const plotRight = 392
  const plotTop = 54
  const plotBottom = 210
  const plotW = plotRight - plotLeft
  const plotH = plotBottom - plotTop
  const groupW = plotW / categories.length
  const isDoughnut = type === 'doughnut'
  const isPie = type === 'pie' || isDoughnut
  const isLine = type === 'line' || type === 'area'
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
        {!isPie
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
      </svg>
    </div>
  )
}
