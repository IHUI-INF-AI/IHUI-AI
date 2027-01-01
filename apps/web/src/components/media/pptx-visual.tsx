// @font-doc — 文档/导出保真字体,非界面字号;禁止在此加 UI 文本。
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// stroke-exempt-file: PPTX 演示文稿形状原始描边(还原演示文件数据,非宿主 UI 描边)

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { rnRadius } from '@ihui/design-tokens'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Download, MessageSquare, Play, Sparkles, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { AiReviewFinding, PreviewAnnotationPin } from '@/lib/document-annotations'
import {
  reviewDocumentBlocks,
  reviewDocumentFragment,
  saveAiFindings,
} from '@/lib/document-annotations'
import { AnnotationAnchorCapture } from '@/components/chat/annotation-anchor'
import { toast } from '@/components/common'
import { downloadBlob } from '@/lib/download'
import { buildJpegPdf, type JpegPdfPage } from '@/lib/pptx-export-pdf'
import { Loading, Button, TapTarget, useWorkspacePortalContainer, StatusPill } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import {
  SLIDE_BASE_PX,
  type PptxBasicShape,
  type PptxChartShape,
  type PptxDiagramShape,
  type PptxTextShape,
  type PptxTableShape,
  type PptxVisualShape,
  type PptxVisualSlide,
  type PptxVisualDeck,
  type PptxAnimationEffect,
  type PptxAnimationGroup,
  parsePptxVisual,
  type PptxOutlineSlide,
  parsePptx,
} from './pptx-visual-parser'

function PptxOutline({ data }: { data: ArrayBuffer }) {
  const t = useTranslations('chat')
  const [slides, setSlides] = React.useState<PptxOutlineSlide[] | null>(null)
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false
    setFailed(false)
    parsePptx(data)
      .then((s) => {
        if (!cancelled) setSlides(s)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [data])

  if (failed) {
    return <p className="p-3 text-label text-muted-foreground">{t('officeFailed')}</p>
  }
  if (!slides) {
    return (
      <p className="flex items-center gap-1.5 p-3 text-label text-muted-foreground">
        <Loading iconOnly size="md" className="h-3 w-3" />
        {t('officeLoading')}
      </p>
    )
  }
  return (
    <ol className="max-h-[420px] overflow-auto p-3 text-body" data-testid="pptx-outline">
      {slides.map((s, i) => (
        <li key={i} data-testid="pptx-slide" className="mb-2">
          <p className="font-medium">{`#${i + 1} ${s.text || '—'}`}</p>
          {s.notes && (
            <p className="mt-0.5 text-label text-muted-foreground" data-testid="pptx-notes">
              {t('pptxNotes')}: {s.notes}
            </p>
          )}
        </li>
      ))}
    </ol>
  )
}

// --------------------------------------------------------------- renderer ----

function shapeStyle(shape: PptxTextShape): React.CSSProperties {
  return {
    left: `${shape.x * 100}%`,
    top: `${shape.y * 100}%`,
    width: `${shape.w * 100}%`,
    height: `${shape.h * 100}%`,
    background: shape.fill,
    border: shape.line ? `${shape.lineWidth ?? 1}px solid ${shape.line}` : undefined,
    borderRadius: shape.radius,
    color: shape.color,
    transform: shape.rotation ? `rotate(${shape.rotation}deg)` : undefined,
    alignItems:
      shape.alignY === 'center' ? 'center' : shape.alignY === 'bottom' ? 'flex-end' : 'flex-start',
  }
}

function TextShapeView({ shape }: { shape: PptxTextShape }) {
  return (
    <div
      className="absolute flex overflow-hidden"
      style={{
        ...shapeStyle(shape),
        padding: '0.8cqw',
        fontFamily:
          '"HarmonyOS Sans SC UI", "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", "Source Han Sans SC", sans-serif',
      }}
    >
      <div className="w-full">
        {shape.paragraphs.map((paragraph, pi) => (
          <div
            key={pi}
            style={{
              textAlign: paragraph.align,
              lineHeight: (Math.max(50, paragraph.lineSpacing) / 100) * 1.2,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {paragraph.bullet ? <span>{paragraph.bullet}</span> : null}
            {paragraph.runs.map((run, ri) => (
              <span
                key={ri}
                style={{
                  fontSize: `${(run.sizePt * 100) / SLIDE_BASE_PX}cqw`,
                  fontFamily: run.fontFamily
                    ? `"${run.fontFamily.replace(/"/g, '')}", "HarmonyOS Sans SC UI", "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif`
                    : undefined,
                  letterSpacing:
                    run.letterSpacingPt && run.letterSpacingPt !== 0
                      ? `${(run.letterSpacingPt * 100) / SLIDE_BASE_PX}cqw`
                      : undefined,
                  fontWeight: run.bold ? 700 : 400,
                  fontStyle: run.italic ? 'italic' : undefined,
                  textDecoration:
                    [run.underline ? 'underline' : null, run.strike ? 'line-through' : null]
                      .filter(Boolean)
                      .join(' ') || undefined,
                  color: run.color,
                  backgroundColor: run.highlight,
                }}
              >
                {run.text}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function BasicShapeView({ shape }: { shape: PptxBasicShape }) {
  const gradientId = `pptx-shape-grad-${React.useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const fill = shape.fillGradient ? `url(#${gradientId})` : (shape.fill ?? 'none')
  const stroke = shape.line ?? 'none'
  const strokeWidth = shape.line ? Math.max(1, shape.lineWidth ?? 1) : 0
  const strokeDasharray =
    shape.lineDash === 'dash'
      ? '6 4'
      : shape.lineDash === 'dot'
        ? '1 4'
        : shape.lineDash === 'dashDot'
          ? '6 3 1 3'
          : undefined
  const shapeProps = {
    fill,
    stroke,
    strokeWidth,
    strokeDasharray,
    vectorEffect: 'non-scaling-stroke' as const,
  }
  return (
    <div
      className="pointer-events-none absolute"
      style={{
        left: `${shape.x * 100}%`,
        top: `${shape.y * 100}%`,
        width: `${shape.w * 100}%`,
        height: `${shape.h * 100}%`,
        transform:
          [
            shape.rotation ? `rotate(${shape.rotation}deg)` : '',
            shape.flipH ? 'scaleX(-1)' : '',
            shape.flipV ? 'scaleY(-1)' : '',
          ]
            .filter(Boolean)
            .join(' ') || undefined,
        opacity: shape.opacity !== undefined ? shape.opacity / 100 : undefined,
        filter: shape.shadow ? 'drop-shadow(0 2px 4px rgba(0,0,0,0.35))' : undefined,
      }}
    >
      <svg
        className="h-full w-full overflow-visible"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {shape.fillGradient ? (
          <defs>
            <linearGradient
              id={gradientId}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="0%"
              gradientTransform={`rotate(${shape.fillGradient.angle} 0.5 0.5)`}
            >
              <stop offset="0%" stopColor={shape.fillGradient.from} />
              <stop offset="100%" stopColor={shape.fillGradient.to} />
            </linearGradient>
          </defs>
        ) : null}
        {shape.preset === 'ellipse' ? (
          <ellipse cx="50" cy="50" rx="49" ry="49" {...shapeProps} />
        ) : shape.preset === 'roundRect' ? (
          <rect
            x="1"
            y="1"
            width="98"
            height="98"
            rx={rnRadius.lg}
            ry={rnRadius.lg}
            {...shapeProps}
          />
        ) : shape.preset === 'rightArrow' ? (
          <polygon points="0,25 55,25 55,5 100,50 55,95 55,75 0,75" {...shapeProps} />
        ) : shape.preset === 'leftArrow' ? (
          <polygon points="100,25 45,25 45,5 0,50 45,95 45,75 100,75" {...shapeProps} />
        ) : shape.preset === 'downArrow' ? (
          <polygon points="25,0 75,0 75,55 95,55 50,100 5,55 25,55" {...shapeProps} />
        ) : shape.preset === 'triangle' ? (
          <polygon points="50,2 98,98 2,98" {...shapeProps} />
        ) : shape.preset === 'diamond' ? (
          <polygon points="50,0 100,50 50,100 0,50" {...shapeProps} />
        ) : shape.preset === 'star5' ? (
          <polygon
            points="50,2 61,38 98,38 68,60 79,96 50,74 21,96 32,60 2,38 39,38"
            {...shapeProps}
          />
        ) : shape.preset === 'line' ? (
          <g>
            <line
              x1="0"
              y1="50"
              x2="100"
              y2="50"
              fill="none"
              stroke={shape.line ?? '#111827'}
              strokeWidth={Math.max(1, shape.lineWidth ?? 1)}
              strokeDasharray={strokeDasharray}
              vectorEffect="non-scaling-stroke"
            />
            {shape.lineHead === 'dot' ? (
              <circle cx="0" cy="50" r="4.5" fill={shape.line ?? '#111827'} />
            ) : shape.lineHead === 'arrow' ? (
              <polygon points="0,50 14,38 10,50 14,62" fill={shape.line ?? '#111827'} />
            ) : shape.lineHead === 'triangle' ? (
              <polygon points="0,50 14,40 14,60" fill={shape.line ?? '#111827'} />
            ) : null}
            {shape.lineTail === 'dot' ? (
              <circle cx="100" cy="50" r="4.5" fill={shape.line ?? '#111827'} />
            ) : shape.lineTail === 'arrow' ? (
              <polygon points="100,50 86,38 90,50 86,62" fill={shape.line ?? '#111827'} />
            ) : shape.lineTail === 'triangle' ? (
              <polygon points="100,50 86,40 86,60" fill={shape.line ?? '#111827'} />
            ) : null}
          </g>
        ) : (
          <rect x="1" y="1" width="98" height="98" {...shapeProps} />
        )}
      </svg>
    </div>
  )
}

function TableShapeView({ shape }: { shape: PptxTableShape }) {
  const colCount = shape.rows[0]?.length ?? 0
  const columnWidths =
    shape.columnWidths?.length === colCount && colCount > 0 ? shape.columnWidths : null
  const colTotal = columnWidths?.reduce((sum, width) => sum + width, 0) ?? 0
  const rowHeights =
    shape.rowHeights?.length === shape.rows.length && shape.rows.length > 0
      ? shape.rowHeights
      : null
  const rowTotal = rowHeights?.reduce((sum, height) => sum + height, 0) ?? 0
  const coveredCells = new Set<string>()
  const mergeByOrigin = new Map<string, { rowSpan: number; colSpan: number }>()
  for (const merge of shape.merges ?? []) {
    mergeByOrigin.set(`${merge.row}:${merge.col}`, {
      rowSpan: merge.rowSpan,
      colSpan: merge.colSpan,
    })
    for (let r = merge.row; r < merge.row + merge.rowSpan; r += 1) {
      for (let c = merge.col; c < merge.col + merge.colSpan; c += 1) {
        if (r !== merge.row || c !== merge.col) coveredCells.add(`${r}:${c}`)
      }
    }
  }
  return (
    <div
      className="absolute overflow-hidden"
      style={{
        left: `${shape.x * 100}%`,
        top: `${shape.y * 100}%`,
        width: `${shape.w * 100}%`,
        height: `${shape.h * 100}%`,
        transform: shape.rotation ? `rotate(${shape.rotation}deg)` : undefined,
      }}
    >
      <table className="h-full w-full table-fixed border-collapse">
        {columnWidths && colTotal > 0 ? (
          <colgroup>
            {columnWidths.map((width, index) => (
              <col key={index} style={{ width: `${(width / colTotal) * 100}%` }} />
            ))}
          </colgroup>
        ) : null}
        <tbody>
          {shape.rows.map((row, ri) => (
            <tr
              key={ri}
              style={
                rowHeights && rowTotal > 0
                  ? { height: `${(rowHeights[ri]! / rowTotal) * 100}%` }
                  : undefined
              }
            >
              {row.map((cell, ci) => {
                if (coveredCells.has(`${ri}:${ci}`)) return null
                const cellStyle = shape.cellStyles?.[ri]?.[ci]
                const merge = mergeByOrigin.get(`${ri}:${ci}`)
                return (
                  <td
                    key={ci}
                    rowSpan={merge && merge.rowSpan > 1 ? merge.rowSpan : undefined}
                    colSpan={merge && merge.colSpan > 1 ? merge.colSpan : undefined}
                    className="overflow-hidden border border-line-container-strong px-[0.5cqw] py-[0.3cqw] align-top"
                    style={{
                      fontSize: `${((cellStyle?.fontSizePt ?? 18) * 100) / SLIDE_BASE_PX}cqw`,
                      lineHeight: 1.2,
                      fontWeight: cellStyle?.bold ? 700 : undefined,
                      fontStyle: cellStyle?.italic ? 'italic' : undefined,
                      textDecoration:
                        [
                          cellStyle?.underline ? 'underline' : null,
                          cellStyle?.strike ? 'line-through' : null,
                        ]
                          .filter(Boolean)
                          .join(' ') || undefined,
                      fontFamily: cellStyle?.fontFamily
                        ? `"${cellStyle.fontFamily.replace(/"/g, '')}", "HarmonyOS Sans SC UI", "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif`
                        : undefined,
                      letterSpacing:
                        cellStyle?.letterSpacingPt && cellStyle.letterSpacingPt !== 0
                          ? `${(cellStyle.letterSpacingPt * 100) / SLIDE_BASE_PX}cqw`
                          : undefined,
                      color: cellStyle?.color,
                      backgroundColor: cellStyle?.fill ?? undefined,
                      textAlign: cellStyle?.align,
                      border:
                        cellStyle?.borderWidthPt === 0
                          ? 'none'
                          : cellStyle?.borderWidthPt !== null &&
                              cellStyle?.borderWidthPt !== undefined &&
                              cellStyle.borderWidthPt > 0
                            ? `${Math.max(0.5, (cellStyle.borderWidthPt * 100) / 720).toFixed(2)}cqw solid ${cellStyle.borderColor ?? '#94A3B8'}`
                            : undefined,
                    }}
                  >
                    <span
                      style={{
                        backgroundColor: cellStyle?.highlight ?? undefined,
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {cell}
                    </span>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const CHART_COLORS = ['#2563EB', '#DC2626', '#16A34A', '#D97706', '#7C3AED', '#0891B2']

function ChartShapeView({ shape }: { shape: PptxChartShape }) {
  const td = useTranslations('documentViewer')
  const { data } = shape
  const categories = data.categories.slice(0, 12)
  const series = data.series.slice(0, 6)
  const maxValue = Math.max(
    1,
    ...series.flatMap((item) => item.values.slice(0, categories.length).map((v) => Math.abs(v))),
  )
  const plotLeft = 46
  const plotRight = 388
  const plotTop = 58
  const plotBottom = 212
  const plotW = plotRight - plotLeft
  const plotH = plotBottom - plotTop
  const count = Math.max(1, categories.length)
  const groupW = plotW / count
  const isLine =
    data.chartType === 'line' || data.chartType === 'scatter' || data.chartType === 'radar'
  const isPie = data.chartType === 'pie' || data.chartType === 'doughnut'
  const barW = Math.max(3, (groupW * 0.72) / Math.max(1, series.length))
  let pieAccum = 0
  const pieTotal = Math.max(
    1,
    (series[0]?.values ?? []).slice(0, categories.length).reduce((sum, v) => sum + Math.abs(v), 0),
  )
  return (
    <div
      className="absolute overflow-hidden rounded-xs border border-line-container bg-white"
      style={{
        left: `${shape.x * 100}%`,
        top: `${shape.y * 100}%`,
        width: `${shape.w * 100}%`,
        height: `${shape.h * 100}%`,
        transform: shape.rotation ? `rotate(${shape.rotation}deg)` : undefined,
      }}
      data-testid="pptx-chart-shape"
      data-chart-path={shape.chartPath}
    >
      <svg viewBox="0 0 400 240" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
        <text x="200" y="18" textAnchor="middle" fontSize="12" fontWeight="600" fill="#111827">
          {data.title || td('chartLabel')}
        </text>
        {series.map((item, index) => (
          <g key={item.name + index} transform={`translate(${52 + index * 68}, 34)`}>
            <rect
              width="9"
              height="9"
              rx={rnRadius.xs}
              fill={CHART_COLORS[index % CHART_COLORS.length]}
            />
            <text x="13" y="8.5" fontSize="8" fill="#374151">
              {item.name.slice(0, 9)}
            </text>
          </g>
        ))}
        <line x1={plotLeft} y1={plotBottom} x2={plotRight} y2={plotBottom} stroke="#D1D5DB" />
        <line x1={plotLeft} y1={plotTop} x2={plotLeft} y2={plotBottom} stroke="#D1D5DB" />
        {isPie
          ? (series[0]?.values ?? []).slice(0, categories.length).map((value, index) => {
              const start = (pieAccum / pieTotal) * Math.PI * 2 - Math.PI / 2
              pieAccum += Math.abs(value)
              const end = (pieAccum / pieTotal) * Math.PI * 2 - Math.PI / 2
              const cx = 200
              const cy = 138
              const r = 66
              const x1 = cx + r * Math.cos(start)
              const y1 = cy + r * Math.sin(start)
              const x2 = cx + r * Math.cos(end)
              const y2 = cy + r * Math.sin(end)
              const large = end - start > Math.PI ? 1 : 0
              const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`
              return <path key={index} d={d} fill={CHART_COLORS[index % CHART_COLORS.length]} />
            })
          : isLine
            ? series.map((item, sIdx) => {
                const points = categories
                  .map((_, cIdx) => {
                    const x = plotLeft + groupW * (cIdx + 0.5)
                    const y = plotBottom - (Math.abs(item.values[cIdx] ?? 0) / maxValue) * plotH
                    return `${x},${y}`
                  })
                  .join(' ')
                return (
                  <polyline
                    key={sIdx}
                    points={points}
                    fill="none"
                    stroke={CHART_COLORS[sIdx % CHART_COLORS.length]}
                    strokeWidth="2.5"
                  />
                )
              })
            : series.map((item, sIdx) =>
                categories.map((_, cIdx) => {
                  const value = Math.abs(item.values[cIdx] ?? 0)
                  const h = (value / maxValue) * plotH
                  const x =
                    plotLeft +
                    groupW * cIdx +
                    (groupW * 0.72 - barW * series.length) / 2 +
                    sIdx * barW
                  return (
                    <rect
                      key={`${sIdx}-${cIdx}`}
                      x={x}
                      y={plotBottom - h}
                      width={Math.max(1, barW - 1)}
                      height={h}
                      fill={CHART_COLORS[sIdx % CHART_COLORS.length]}
                    />
                  )
                }),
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
        <line
          x1={plotLeft}
          y1={plotTop}
          x2={plotLeft}
          y2={plotBottom}
          stroke="#E5E7EB"
          strokeDasharray="3 3"
        />
        <line
          x1={plotLeft}
          y1={plotBottom - 0.5 * plotH}
          x2={plotRight}
          y2={plotBottom - 0.5 * plotH}
          stroke="#E5E7EB"
          strokeDasharray="3 3"
        />
      </svg>
    </div>
  )
}

const DIAGRAM_TONES = [
  { background: '#EFF6FF', border: '#BFDBFE', color: '#1D4ED8' },
  { background: '#F0FDF4', border: '#BBF7D0', color: '#15803D' },
  { background: '#FFF7ED', border: '#FED7AA', color: '#C2410C' },
  { background: '#F5F3FF', border: '#DDD6FE', color: '#6D28D9' },
] as const

function DiagramShapeView({ shape }: { shape: PptxDiagramShape }) {
  const items = shape.items.slice(0, 24)
  return (
    <div
      className="absolute overflow-hidden rounded-xs border border-line-container bg-white p-[0.6cqw]"
      style={{
        left: `${shape.x * 100}%`,
        top: `${shape.y * 100}%`,
        width: `${shape.w * 100}%`,
        height: `${shape.h * 100}%`,
        transform: shape.rotation ? `rotate(${shape.rotation}deg)` : undefined,
      }}
      data-testid="pptx-smartart-shape"
      data-diagram-path={shape.diagramPath}
    >
      <div className="flex h-full w-full flex-wrap content-start gap-[0.4cqw] overflow-hidden">
        {items.map((item, index) => {
          const tone = DIAGRAM_TONES[index % DIAGRAM_TONES.length]!
          return (
            <div
              key={`${index}-${item}`}
              className="flex min-w-0 max-w-full items-center justify-center rounded-xs border px-[0.7cqw] py-[0.35cqw] text-center font-medium leading-tight"
              style={{
                backgroundColor: tone.background,
                borderColor: tone.border,
                color: tone.color,
                fontSize: '1.15cqw',
              }}
            >
              <span className="line-clamp-3 break-words">{item}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function shapeNameOf(shape: PptxVisualShape, index: number): string {
  return shape.name || `#${index + 1}`
}

function shapeTextOf(shape: PptxVisualShape): string {
  if (shape.kind === 'text') {
    return shape.paragraphs
      .map((paragraph) =>
        paragraph.runs
          .map((run) => run.text)
          .join('')
          .trim(),
      )
      .filter(Boolean)
      .join('\n')
  }
  if (shape.kind === 'table') {
    return shape.rows.map((row) => row.join(' | ')).join('\n')
  }
  if (shape.kind === 'diagram') {
    return shape.items.join('\n')
  }
  return ''
}

function ShapeHit({
  shape,
  label,
  slide,
  onSelect,
}: {
  shape: PptxVisualShape
  label: string
  slide: number
  onSelect: (slide: number, element: string) => void
}) {
  return (
    <Tooltip content={label}>
      <TapTarget
        type="button"
        aria-label={label}
        className="absolute z-20 rounded-none border-0 border-transparent bg-transparent p-0 transition-colors hover:bg-primary/10 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
        style={{
          left: `${shape.x * 100}%`,
          top: `${shape.y * 100}%`,
          width: `${shape.w * 100}%`,
          height: `${shape.h * 100}%`,
          transform: shape.rotation ? `rotate(${shape.rotation}deg)` : undefined,
        }}
        onClick={() => onSelect(slide, label)}
        data-testid="pptx-shape-hit"
        data-pptx-element={label}
      />
    </Tooltip>
  )
}

const PPTX_ENTRANCE_EFFECTS = new Set<PptxAnimationEffect>([
  'appear',
  'fade-in',
  'fly-in',
  'zoom-in',
  'wipe-in',
])

interface ShapeAnimationView {
  readonly phase: 'pending' | 'playing'
  readonly style: React.CSSProperties
}

function formatPresenterElapsed(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`
}

function leadingAutoAnimationGroups(slide: PptxVisualSlide | null): number {
  const groups = slide?.animations ?? []
  let count = 0
  while (count < groups.length) {
    const first = groups[count]?.steps[0]
    if (!first || first.trigger === 'click') break
    count += 1
  }
  return count
}

/** 按已触发的动画组计算每个形状的初始隐藏、入场或退场动画样式。 */
function slideshowShapeAnimations(
  slide: PptxVisualSlide,
  groupsShown: number,
): Map<number, ShapeAnimationView> {
  const result = new Map<number, ShapeAnimationView>()
  const groups: readonly PptxAnimationGroup[] = slide.animations ?? []
  groups.forEach((group, groupIndex) => {
    const triggered = groupIndex < groupsShown
    for (const step of group.steps) {
      for (const shapeIndex of step.shapeIndexes) {
        if (triggered) {
          result.set(shapeIndex, {
            phase: 'playing',
            style: {
              animation: `pptx-anim-${step.effect} ${Math.max(1, step.durationMs)}ms ease-out ${Math.max(0, step.delayMs)}ms both`,
            },
          })
        } else if (PPTX_ENTRANCE_EFFECTS.has(step.effect)) {
          const existing = result.get(shapeIndex)
          if (!existing || existing.phase === 'pending') {
            result.set(shapeIndex, { phase: 'pending', style: { opacity: 0 } })
          }
        }
      }
    }
  })
  return result
}

function VisualSlideView({
  slide,
  cx,
  cy,
  onSelect,
  annotationPins = [],
  focusedAnnotationId = null,
  onAnnotationSelect,
  onAiReview,
  aiReviewBusy = false,
  shapeAnimations,
  exportName,
}: {
  slide: PptxVisualSlide
  cx: number
  cy: number
  shapeAnimations?: ReadonlyMap<number, ShapeAnimationView>
  onSelect?: (slide: number, element: string) => void
  annotationPins?: readonly PreviewAnnotationPin[]
  focusedAnnotationId?: string | null
  onAnnotationSelect?: (id: string) => void
  onAiReview?: () => void
  aiReviewBusy?: boolean
  /** 传入（可为空串）时在页脚显示导出本页图片按钮；空格或未传则不显示。 */
  exportName?: string
}) {
  const tv = useTranslations('documentViewer')
  const [exportingImage, setExportingImage] = React.useState(false)
  const slideCanvasRef = React.useRef<HTMLDivElement | null>(null)
  const slidePins = annotationPins.filter((pin) => pin.kind === 'pptx' && pin.slide === slide.index)
  const pinsByShape = new Map<number, PreviewAnnotationPin[]>()
  for (const pin of slidePins) {
    const shapeIndex = pin.element
      ? slide.shapes.findIndex((shape, index) => shapeNameOf(shape, index) === pin.element)
      : -1
    if (shapeIndex < 0) continue
    const list = pinsByShape.get(shapeIndex) ?? []
    list.push(pin)
    pinsByShape.set(shapeIndex, list)
  }
  const stacks = new Map<string, number>()

  const exportSlideImage = async (): Promise<void> => {
    const element = slideCanvasRef.current
    if (!element || exportingImage) return
    setExportingImage(true)
    try {
      const { default: html2canvas } = await import('html2canvas')
      const canvas = await html2canvas(element, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
        logging: false,
        ignoreElements: (node) =>
          node instanceof HTMLElement &&
          (node.getAttribute('data-testid') === 'pptx-shape-hit' ||
            node.getAttribute('data-testid') === 'pptx-annotation-pin' ||
            node.getAttribute('data-testid') === 'pptx-annotation-shape'),
      })
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, 'image/png')
      })
      if (!blob) {
        toast.error(tv('pptxExportImageFailed'))
        return
      }
      const baseName = (exportName ?? '')
        .trim()
        .replace(/\.pptx$/i, '')
        .replace(/[\\/:*?"<>|]+/g, '_')
      const fileName = baseName
        ? `${baseName}-第${slide.index}页.png`
        : `幻灯片-第${slide.index}页.png`
      downloadBlob(blob, fileName, { revokeDelayMs: 30_000 })
      toast.success(tv('pptxExportImageSuccess', { name: fileName }))
    } catch {
      toast.error(tv('pptxExportImageFailed'))
    } finally {
      setExportingImage(false)
    }
  }

  return (
    <figure
      data-testid="pptx-visual-slide"
      data-pptx-notes={slide.notes ?? ''}
      className="mx-auto w-full max-w-[880px]"
    >
      <div
        ref={slideCanvasRef}
        data-pptx-slide-canvas="true"
        className="relative w-full overflow-hidden rounded-xs shadow-elevation-sm"
        style={
          {
            aspectRatio: `${cx} / ${cy}`,
            backgroundColor: slide.background,
            backgroundImage: slide.backgroundImage,
            backgroundPosition: 'center',
            backgroundSize: 'cover',
            backgroundRepeat: 'no-repeat',
            containerType: 'inline-size',
          } as React.CSSProperties
        }
      >
        {slide.shapes.map((shape, index) => {
          const node = (() => {
            if (shape.kind === 'text') return <TextShapeView key={index} shape={shape} />
            if (shape.kind === 'shape') return <BasicShapeView key={index} shape={shape} />
            if (shape.kind === 'table') return <TableShapeView key={index} shape={shape} />
            if (shape.kind === 'chart') return <ChartShapeView key={index} shape={shape} />
            if (shape.kind === 'diagram') return <DiagramShapeView key={index} shape={shape} />
            const crop = shape.crop
            if (!crop || (!crop.left && !crop.top && !crop.right && !crop.bottom)) {
              return (
                // 版式画布里的图片是 PPTX 内联的 data URL,尺寸/位置由 OOXML 决定,next/image 无法优化
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={index}
                  src={shape.src}
                  alt=""
                  className="absolute object-contain"
                  style={{
                    left: `${shape.x * 100}%`,
                    top: `${shape.y * 100}%`,
                    width: `${shape.w * 100}%`,
                    height: `${shape.h * 100}%`,
                    transform: shape.rotation ? `rotate(${shape.rotation}deg)` : undefined,
                  }}
                />
              )
            }
            const c = crop
            const keepW = Math.max(0.01, 1 - c.left - c.right)
            const keepH = Math.max(0.01, 1 - c.top - c.bottom)
            return (
              <div
                key={index}
                className="absolute overflow-hidden"
                style={{
                  left: `${shape.x * 100}%`,
                  top: `${shape.y * 100}%`,
                  width: `${shape.w * 100}%`,
                  height: `${shape.h * 100}%`,
                  transform: shape.rotation ? `rotate(${shape.rotation}deg)` : undefined,
                }}
              >
                {/* 同上:PPTX 内联图片为 data URL,由 OOXML 裁剪比例决定展示区域 */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={shape.src}
                  alt=""
                  style={{
                    position: 'absolute',
                    left: `${(-c.left / keepW) * 100}%`,
                    top: `${(-c.top / keepH) * 100}%`,
                    width: `${(100 / keepW) * 100}%`,
                    height: `${(100 / keepH) * 100}%`,
                    maxWidth: 'none',
                  }}
                />
              </div>
            )
          })()
          const animation = shapeAnimations?.get(index)
          if (!animation) return node
          return (
            <div
              key={`anim-${index}`}
              className="absolute inset-0"
              style={animation.style}
              data-testid="pptx-animated-shape"
              data-animation-phase={animation.phase}
            >
              {node}
            </div>
          )
        })}
        {onSelect
          ? slide.shapes.map((shape, index) => (
              <ShapeHit
                key={`hit-${index}`}
                shape={shape}
                label={shapeNameOf(shape, index)}
                slide={slide.index}
                onSelect={onSelect}
              />
            ))
          : null}
        {Array.from(pinsByShape.entries()).map(([shapeIndex, pins]) => {
          const shape = slide.shapes[shapeIndex]
          if (!shape) return null
          const hasOpen = pins.some((pin) => pin.status === 'open')
          return (
            <div
              key={`annotation-shape-${shapeIndex}`}
              className={
                hasOpen
                  ? 'pointer-events-none absolute z-10 bg-muted-soft'
                  : 'pointer-events-none absolute z-10 bg-success-tint'
              }
              style={{
                left: `${shape.x * 100}%`,
                top: `${shape.y * 100}%`,
                width: `${shape.w * 100}%`,
                height: `${shape.h * 100}%`,
                transform: shape.rotation ? `rotate(${shape.rotation}deg)` : undefined,
              }}
              data-testid="pptx-annotation-shape"
            />
          )
        })}
        {slidePins.map((pin) => {
          const stackKey = pin.element ?? `slide-${slide.index}`
          const stack = stacks.get(stackKey) ?? 0
          stacks.set(stackKey, stack + 1)
          const shapeIndex = pin.element
            ? slide.shapes.findIndex((shape, index) => shapeNameOf(shape, index) === pin.element)
            : -1
          const shape = shapeIndex >= 0 ? slide.shapes[shapeIndex] : undefined
          const left = shape ? Math.min(96, Math.max(2, (shape.x + shape.w) * 100)) : 96
          const top = shape
            ? Math.min(88, Math.max(4, shape.y * 100 + 2 + stack * 6))
            : 6 + stack * 7
          return (
            <Tooltip key={pin.id} content={pin.body}>
              <Button
                variant="ghost"
                size="xs"
                type="button"
                aria-label={`${pin.label}: ${pin.body}`}
                onClick={(event) => {
                  event.stopPropagation()
                  onAnnotationSelect?.(pin.id)
                }}
                data-testid="pptx-annotation-pin"
                data-annotation-id={pin.id}
                data-annotation-status={pin.status}
                data-annotation-focused={focusedAnnotationId === pin.id ? 'true' : undefined}
                className={cn(
                  '',
                  [
                    'absolute z-30 flex min-w-7 -translate-x-1/2 -translate-y-1/2 gap-1 text-size-badge font-semibold text-white shadow-elevation-md ring-2 ring-line-inverse transition-transform hover:scale-105 hover:text-white focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line-focus',
                    pin.status === 'resolved'
                      ? 'bg-emerald-600 hover:bg-emerald-600'
                      : 'bg-violet-600 hover:bg-violet-600',
                    focusedAnnotationId === pin.id ? 'ring-2 ring-line-selected' : '',
                  ].join(' '),
                )}
                style={{ left: `${left}%`, top: `${top}%` }}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span className="tabular-nums">{stack + 1}</span>
              </Button>
            </Tooltip>
          )
        })}
        {slide.shapes.length === 0 ? (
          <p className="absolute inset-0 flex items-center justify-center text-label text-muted-foreground">
            —
          </p>
        ) : null}
      </div>
      <div className="mt-1 flex items-center justify-between px-0.5 text-size-badge text-muted-foreground">
        <span>{tv('slideNumber', { n: slide.index })}</span>
        <div className="flex items-center gap-1.5">
          {exportName !== undefined ? (
            <Button
              variant="ghost"
              type="button"
              onClick={() => void exportSlideImage()}
              disabled={exportingImage}
              className="flex rounded disabled:opacity-60"
              aria-label={tv('pptxExportImageAria', { n: slide.index })}
              data-testid="pptx-export-slide-image"
            >
              {exportingImage ? (
                <Loading iconOnly size="md" className="h-3 w-3" />
              ) : (
                <Download className="h-3 w-3" />
              )}
              {tv('pptxExportImage')}
            </Button>
          ) : null}
          {onAiReview ? (
            <Button
              variant="brand-ai"
              type="button"
              onClick={onAiReview}
              disabled={aiReviewBusy}
              className="flex rounded disabled:opacity-60"
              aria-label={tv('aiReviewSlideAria', { n: slide.index })}
            >
              {aiReviewBusy ? (
                <Loading iconOnly size="md" className="h-3 w-3" />
              ) : (
                <Sparkles className="h-3 w-3" />
              )}
              {tv('aiReviewPage')}
            </Button>
          ) : null}
        </div>
      </div>
      {(slide.notes || slide.index > 0) && (
        <figcaption className="mt-1 flex items-start gap-2 px-1 text-label text-muted-foreground">
          <span className="shrink-0 tabular-nums">#{slide.index}</span>
          {slide.notes ? <span className="line-clamp-2">{slide.notes}</span> : null}
        </figcaption>
      )}
    </figure>
  )
}

export function PptxPreview({
  data,
  annotationPins = [],
  focusedAnnotationId = null,
  onAnnotationSelect,
  documentId,
  documentName,
  onAnnotationsMutated,
}: {
  data: ArrayBuffer
  annotationPins?: readonly PreviewAnnotationPin[]
  focusedAnnotationId?: string | null
  onAnnotationSelect?: (id: string) => void
  documentId?: string
  documentName?: string
  onAnnotationsMutated?: () => void
}) {
  const t = useTranslations('chat')
  const tv = useTranslations('documentViewer')
  // 2026-12-28:工作区内放映时挂进工作区卡片(卡内 fixed 铺满卡片),不再盖住 AI 面板/标签栏/整窗。
  const workspaceContainer = useWorkspacePortalContainer()
  const [deck, setDeck] = React.useState<PptxVisualDeck | null>(null)
  const [exportingPdf, setExportingPdf] = React.useState(false)
  const [exportingImages, setExportingImages] = React.useState(false)
  const deckRef = React.useRef<HTMLDivElement | null>(null)
  const [failed, setFailed] = React.useState(false)
  const [aiReviewSlide, setAiReviewSlide] = React.useState<number | null>(null)
  const [aiFullReviewBusy, setAiFullReviewBusy] = React.useState(false)
  const [slideshowIndex, setSlideshowIndex] = React.useState<number | null>(null)
  const [animationGroupsShown, setAnimationGroupsShown] = React.useState(0)
  const [presenterView, setPresenterView] = React.useState(false)
  const [presenterElapsed, setPresenterElapsed] = React.useState(0)
  const playableSlides = React.useMemo(
    () => (deck ? deck.slides.filter((slide) => !slide.hidden) : []),
    [deck],
  )
  const slideshowPosition =
    slideshowIndex === null || playableSlides.length === 0
      ? -1
      : Math.min(Math.max(0, slideshowIndex), playableSlides.length - 1)
  const slideshowSlide = slideshowPosition >= 0 ? (playableSlides[slideshowPosition] ?? null) : null
  const nextSlideshowSlide =
    slideshowPosition >= 0 ? (playableSlides[slideshowPosition + 1] ?? null) : null
  const slideshowGroups = slideshowSlide?.animations ?? []
  const shownAnimationGroups = Math.min(animationGroupsShown, slideshowGroups.length)
  const hasPendingAnimation = shownAnimationGroups < slideshowGroups.length
  const slideshowShapeAnimationMap = React.useMemo(
    () => (slideshowSlide ? slideshowShapeAnimations(slideshowSlide, shownAnimationGroups) : null),
    [shownAnimationGroups, slideshowSlide],
  )
  const [selected, setSelected] = React.useState<{
    readonly slide: number
    readonly element: string
  } | null>(null)

  const runAiReview = React.useCallback(
    async (slide: PptxVisualSlide) => {
      if (!documentId || aiReviewSlide !== null || aiFullReviewBusy) return
      const elements = slide.shapes
        .map((shape, index) => ({ name: shapeNameOf(shape, index), text: shapeTextOf(shape) }))
        .filter((item) => item.text)
      const text = elements.map((item) => `[${item.name}]\n${item.text}`).join('\n\n')
      if (text.length < 20) {
        toast.error(tv('aiReviewNoTextSlide'))
        return
      }
      setAiReviewSlide(slide.index)
      try {
        const findings = await reviewDocumentFragment({
          title: documentName || tv('pptxDocument'),
          anchor: { kind: 'pptx', slide: slide.index },
          text: text.slice(0, 12_000),
          elements,
        })
        if (findings.length === 0) {
          toast.success(tv('aiReviewDoneSlide'))
          return
        }
        const fallback = elements[0]?.name
        const groups = new Map<string, AiReviewFinding[]>()
        for (const finding of findings) {
          const element =
            finding.element && elements.some((item) => item.name === finding.element)
              ? finding.element
              : fallback
          if (!element) continue
          const group = groups.get(element) ?? []
          group.push(finding)
          groups.set(element, group)
        }
        let created = 0
        for (const [element, group] of groups) {
          const saved = await saveAiFindings({
            documentId,
            label: tv('pptxReviewLabelPage', { slide: slide.index, element }),
            anchorKind: 'pptx',
            anchor: { kind: 'pptx', slide: slide.index, element },
            findings: group,
          })
          created += saved.created.length
        }
        onAnnotationsMutated?.()
        toast.success(
          created > 0 ? tv('aiReviewFoundNew', { count: created }) : tv('aiReviewDedup'),
        )
      } catch (error) {
        toast.error(toFriendlyOr(error, tv('aiReviewFailed')))
      } finally {
        setAiReviewSlide(null)
      }
    },
    [aiFullReviewBusy, aiReviewSlide, documentId, documentName, onAnnotationsMutated, tv],
  )

  const runFullAiReview = React.useCallback(async () => {
    if (!documentId || !deck || aiReviewSlide !== null || aiFullReviewBusy) return
    setAiFullReviewBusy(true)
    try {
      const blocks: {
        anchor: Record<string, unknown>
        text: string
        elements: { name: string; text: string }[]
      }[] = []
      let totalChars = 0
      for (const slide of deck.slides.slice(0, 20)) {
        if (totalChars >= 30_000) break
        const elements = slide.shapes
          .map((shape, index) => ({ name: shapeNameOf(shape, index), text: shapeTextOf(shape) }))
          .filter((item) => item.text)
        const text = elements.map((item) => `[${item.name}]\n${item.text}`).join('\n\n')
        if (text.length < 20) continue
        const remaining = 30_000 - totalChars
        blocks.push({
          anchor: { kind: 'pptx', slide: slide.index },
          text: text.slice(0, remaining),
          elements,
        })
        totalChars += Math.min(text.length, remaining)
      }
      if (blocks.length === 0) {
        toast.error(tv('aiReviewNoTextDeck'))
        return
      }
      const findings = await reviewDocumentBlocks({
        title: documentName || tv('pptxDocument'),
        blocks,
      })
      if (findings.length === 0) {
        toast.success(tv('aiReviewFullNoIssuesSlides', { count: blocks.length }))
        return
      }
      const groups = new Map<
        string,
        { slide: PptxVisualSlide; element: string; items: AiReviewFinding[] }
      >()
      for (const finding of findings) {
        const blockNumber = finding.block
        if (!blockNumber || blockNumber < 1 || blockNumber > blocks.length) continue
        const block = blocks[blockNumber - 1]
        if (!block) continue
        const slide = deck.slides.find((item) => item.index === Number(block.anchor.slide))
        if (!slide) continue
        const elements = block.elements
        const element =
          finding.element && elements.some((item) => item.name === finding.element)
            ? finding.element
            : elements[0]?.name
        if (!element) continue
        const key = `${slide.index}:${element}`
        const group = groups.get(key) ?? { slide, element, items: [] }
        group.items.push(finding)
        groups.set(key, group)
      }
      let created = 0
      for (const { slide, element, items } of groups.values()) {
        const saved = await saveAiFindings({
          documentId,
          label: tv('pptxReviewLabelFull', { slide: slide.index, element }),
          anchorKind: 'pptx',
          anchor: { kind: 'pptx', slide: slide.index, element },
          findings: items,
        })
        created += saved.created.length
      }
      onAnnotationsMutated?.()
      toast.success(
        created > 0
          ? tv('aiReviewFullFoundNewSlides', { count: blocks.length, found: created })
          : tv('aiReviewFullDedupSlides', { count: blocks.length }),
      )
    } catch (error) {
      toast.error(toFriendlyOr(error, tv('aiReviewFullFailed')))
    } finally {
      setAiFullReviewBusy(false)
    }
  }, [aiFullReviewBusy, aiReviewSlide, deck, documentId, documentName, onAnnotationsMutated, tv])

  React.useEffect(() => {
    let cancelled = false
    setFailed(false)
    setSelected(null)
    setSlideshowIndex(null)
    setAnimationGroupsShown(0)
    parsePptxVisual(data)
      .then((d) => {
        if (!cancelled) setDeck(d)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [data])

  const openSlideshowAt = React.useCallback(
    (position: number, showAllAnimations = false) => {
      const total = playableSlides.length
      if (total === 0) return
      const next = Math.min(Math.max(0, position), total - 1)
      const slide = playableSlides[next] ?? null
      const groupCount = slide?.animations?.length ?? 0
      setSlideshowIndex(next)
      setAnimationGroupsShown(showAllAnimations ? groupCount : leadingAutoAnimationGroups(slide))
    },
    [playableSlides],
  )
  const closeSlideshow = React.useCallback(() => {
    setSlideshowIndex(null)
    setAnimationGroupsShown(0)
    setPresenterView(false)
    setPresenterElapsed(0)
  }, [])
  const advanceSlideshow = React.useCallback(() => {
    if (slideshowPosition < 0) return
    if (shownAnimationGroups < slideshowGroups.length) {
      setAnimationGroupsShown(shownAnimationGroups + 1)
      return
    }
    if (slideshowPosition < playableSlides.length - 1) openSlideshowAt(slideshowPosition + 1)
  }, [
    openSlideshowAt,
    playableSlides.length,
    shownAnimationGroups,
    slideshowGroups.length,
    slideshowPosition,
  ])
  const retreatSlideshow = React.useCallback(() => {
    if (slideshowPosition < 0) return
    const autoGroups = leadingAutoAnimationGroups(slideshowSlide)
    if (shownAnimationGroups > autoGroups) {
      setAnimationGroupsShown(shownAnimationGroups - 1)
      return
    }
    if (slideshowPosition > 0) openSlideshowAt(slideshowPosition - 1, true)
  }, [openSlideshowAt, shownAnimationGroups, slideshowPosition, slideshowSlide])

  const slideshowOpen = slideshowIndex !== null
  React.useEffect(() => {
    if (!slideshowOpen) {
      setPresenterElapsed(0)
      return
    }
    const startedAt = Date.now()
    setPresenterElapsed(0)
    const timer = window.setInterval(() => {
      setPresenterElapsed(Math.floor((Date.now() - startedAt) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [slideshowOpen])

  React.useEffect(() => {
    if (slideshowIndex === null || !deck) return
    if (playableSlides.length === 0) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeSlideshow()
        return
      }
      if (event.key === 'p' || event.key === 'P') {
        event.preventDefault()
        setPresenterView((prev) => !prev)
        return
      }
      if (event.key === 'ArrowRight' || event.key === ' ' || event.key === 'PageDown') {
        event.preventDefault()
        advanceSlideshow()
        return
      }
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault()
        retreatSlideshow()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    advanceSlideshow,
    closeSlideshow,
    deck,
    playableSlides.length,
    retreatSlideshow,
    slideshowIndex,
  ])

  const advanceMs =
    slideshowPosition >= 0 ? playableSlides[slideshowPosition]?.transition?.advanceMs : undefined
  React.useEffect(() => {
    if (slideshowIndex === null || !advanceMs || advanceMs <= 0) return
    if (hasPendingAnimation) return
    if (slideshowPosition < 0 || slideshowPosition >= playableSlides.length - 1) return
    const timer = window.setTimeout(() => openSlideshowAt(slideshowPosition + 1), advanceMs)
    return () => window.clearTimeout(timer)
  }, [
    advanceMs,
    hasPendingAnimation,
    openSlideshowAt,
    playableSlides.length,
    slideshowIndex,
    slideshowPosition,
  ])

  if (failed || !deck) {
    if (failed) {
      return (
        <div>
          <p className="p-3 text-label text-muted-foreground">{t('officeFailed')}</p>
          <PptxOutline data={data} />
        </div>
      )
    }
    return (
      <p className="flex items-center gap-1.5 p-3 text-label text-muted-foreground">
        <Loading iconOnly size="md" className="h-3 w-3" />
        {t('officeLoading')}
      </p>
    )
  }

  const slideshowTransition = slideshowSlide?.transition ?? null
  const slideshowAnimation =
    slideshowTransition && slideshowTransition.effect !== 'cut'
      ? `pptx-slide-${slideshowTransition.effect} ${
          slideshowTransition.speed === 'fast'
            ? 200
            : slideshowTransition.speed === 'slow'
              ? 700
              : 400
        }ms ease-out both`
      : undefined
  const slideshowStage = slideshowSlide ? (
    <div
      className="pptx-slideshow-stage w-full"
      style={{ maxWidth: presenterView ? 'min(760px, 58vw)' : 'min(1180px, 92vw)' }}
      data-testid="pptx-slideshow-slide"
      data-transition={slideshowTransition?.effect ?? 'none'}
      data-animation-groups={slideshowGroups.length}
      data-animation-shown={shownAnimationGroups}
    >
      <div
        key={`${slideshowPosition}-${slideshowSlide.index}-${slideshowTransition?.effect ?? 'none'}-${slideshowTransition?.speed ?? 'med'}`}
        data-testid="pptx-slideshow-animation"
        style={slideshowAnimation ? { animation: slideshowAnimation } : undefined}
      >
        <VisualSlideView
          slide={slideshowSlide}
          cx={deck.cx}
          cy={deck.cy}
          shapeAnimations={slideshowShapeAnimationMap ?? undefined}
        />
      </div>
    </div>
  ) : null

  const slideElementsOfDeck = (): HTMLElement[] =>
    Array.from(deckRef.current?.querySelectorAll<HTMLElement>('[data-pptx-slide-canvas]') ?? [])

  const exportAllSlideImages = async (): Promise<void> => {
    if (!deck || exportingImages) return
    const elements = slideElementsOfDeck()
    if (elements.length === 0) {
      toast.error(tv('pptxExportImageFailed'))
      return
    }
    setExportingImages(true)
    try {
      const [{ default: html2canvas }, { default: JSZip }] = await Promise.all([
        import('html2canvas'),
        import('jszip'),
      ])
      const zip = new JSZip()
      for (let index = 0; index < elements.length; index += 1) {
        const canvas = await html2canvas(elements[index]!, {
          backgroundColor: '#ffffff',
          scale: 2,
          useCORS: true,
          logging: false,
          ignoreElements: (node) =>
            node instanceof HTMLElement &&
            (node.getAttribute('data-testid') === 'pptx-shape-hit' ||
              node.getAttribute('data-testid') === 'pptx-annotation-pin' ||
              node.getAttribute('data-testid') === 'pptx-annotation-shape'),
        })
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, 'image/png')
        })
        if (!blob) throw new Error('empty-image')
        zip.file(`第${index + 1}页.png`, blob)
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' })
      const baseName = (documentName ?? '')
        .trim()
        .replace(/\.pptx$/i, '')
        .replace(/[\\/:*?"<>|]+/g, '_')
      const fileName = `${baseName || '演示文稿'}-全部图片.zip`
      downloadBlob(zipBlob, fileName, { revokeDelayMs: 30_000 })
      toast.success(tv('pptxExportImageSuccess', { name: fileName }))
    } catch {
      toast.error(tv('pptxExportImageFailed'))
    } finally {
      setExportingImages(false)
    }
  }

  const exportDeckPdf = async (): Promise<void> => {
    if (!deck || exportingPdf) return
    const elements = Array.from(
      deckRef.current?.querySelectorAll<HTMLElement>('[data-pptx-slide-canvas]') ?? [],
    )
    if (elements.length === 0) {
      toast.error(tv('pptxExportPdfFailed'))
      return
    }
    setExportingPdf(true)
    try {
      const { default: html2canvas } = await import('html2canvas')
      const pages: JpegPdfPage[] = []
      for (const element of elements) {
        const canvas = await html2canvas(element, {
          backgroundColor: '#ffffff',
          scale: 2,
          useCORS: true,
          logging: false,
          ignoreElements: (node) =>
            node instanceof HTMLElement &&
            (node.getAttribute('data-testid') === 'pptx-shape-hit' ||
              node.getAttribute('data-testid') === 'pptx-annotation-pin' ||
              node.getAttribute('data-testid') === 'pptx-annotation-shape'),
        })
        const dataUrl = canvas.toDataURL('image/jpeg', 0.92)
        const encoded = dataUrl.split(',')[1] ?? ''
        const binary = atob(encoded)
        const jpegBytes = new Uint8Array(binary.length)
        for (let i = 0; i < binary.length; i += 1) jpegBytes[i] = binary.charCodeAt(i)
        pages.push({
          jpegBytes,
          pixelWidth: Math.max(1, Math.round(canvas.width)),
          pixelHeight: Math.max(1, Math.round(canvas.height)),
        })
      }
      const pdfBytes = buildJpegPdf(pages)
      if (!pdfBytes) {
        toast.error(tv('pptxExportPdfFailed'))
        return
      }
      const baseName = (documentName ?? '')
        .trim()
        .replace(/\.pptx$/i, '')
        .replace(/[\\/:*?"<>|]+/g, '_')
      const fileName = `${baseName || '演示文稿'}.pdf`
      const pdfBlobBytes = new Uint8Array(pdfBytes.byteLength)
      pdfBlobBytes.set(pdfBytes)
      downloadBlob(new Blob([pdfBlobBytes], { type: 'application/pdf' }), fileName, {
        revokeDelayMs: 30_000,
      })
      toast.success(tv('pptxExportImageSuccess', { name: fileName }))
    } catch {
      toast.error(tv('pptxExportPdfFailed'))
    } finally {
      setExportingPdf(false)
    }
  }

  return (
    <div ref={deckRef} data-testid="pptx-visual-deck">
      {selected ? (
        <div className="bg-background p-2" data-testid="pptx-anchor-capture">
          <AnnotationAnchorCapture
            anchor={{ kind: 'pptx', slide: selected.slide, element: selected.element }}
            source="pptx-element"
            onDispose={() => setSelected(null)}
          />
        </div>
      ) : null}
      <div className="flex items-center justify-end gap-1 bg-background px-3 py-1.5">
        {documentId && deck.slides.length > 1 ? (
          <Button
            size="xs"
            variant="outline"
            type="button"
            onClick={() => void runFullAiReview()}
            disabled={aiReviewSlide !== null || aiFullReviewBusy}
            aria-label={tv('aiReviewFullBtn')}
            className="flex gap-1 text-size-caption text-brand-ai"
          >
            {aiFullReviewBusy ? (
              <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {tv('aiReviewFullBtn')}
          </Button>
        ) : null}
        <Button
          size="xs"
          variant="ghost"
          type="button"
          onClick={() => void exportAllSlideImages()}
          disabled={exportingImages || deck.slides.length === 0}
          data-testid="pptx-export-all-images"
          className="flex gap-1 text-size-caption"
        >
          {exportingImages ? (
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          {tv('pptxExportAllImages')}
        </Button>
        <Button
          size="xs"
          variant="ghost"
          type="button"
          onClick={() => void exportDeckPdf()}
          disabled={exportingPdf || deck.slides.length === 0}
          data-testid="pptx-export-pdf"
          className="flex gap-1 text-size-caption"
        >
          {exportingPdf ? (
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          {tv('pptxExportPdf')}
        </Button>
        <Button
          size="xs"
          variant="ghost"
          type="button"
          onClick={() => openSlideshowAt(0)}
          disabled={playableSlides.length === 0}
          data-testid="pptx-slideshow-start"
          className="flex gap-1 text-size-caption"
        >
          <Play className="h-3.5 w-3.5" />
          {t('pptxSlideshow')}
        </Button>
      </div>
      <div className="max-h-[480px] space-y-4 overflow-auto bg-muted p-3">
        {deck.slides.map((slide) => (
          <VisualSlideView
            key={slide.index}
            slide={slide}
            cx={deck.cx}
            cy={deck.cy}
            exportName={documentName ?? ''}
            onSelect={(slideNumber, element) => setSelected({ slide: slideNumber, element })}
            annotationPins={annotationPins}
            focusedAnnotationId={focusedAnnotationId}
            onAnnotationSelect={onAnnotationSelect}
            onAiReview={documentId ? () => void runAiReview(slide) : undefined}
            aiReviewBusy={aiReviewSlide === slide.index}
          />
        ))}
      </div>
      <details className="bg-background px-3 py-2 text-label text-muted-foreground">
        <summary className="cursor-pointer select-none">{t('pptxOutline')}</summary>
        <div className="mt-2">
          <PptxOutline data={data} />
        </div>
      </details>
      {slideshowSlide
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('pptxSlideshow')}
              data-testid="pptx-slideshow-overlay"
              className={cn(
                'fixed inset-0 flex flex-col bg-black text-white',
                // 工作区卡片内只用模态层级，避免高于工作区弹窗(同卡内 z-modal)造成层级错乱；
                // 卡片外仍保持 10000 覆盖全站顶栏。
                workspaceContainer ? 'z-modal' : 'z-[10000]',
              )}
            >
              <style>{`.pptx-slideshow-stage figure{max-width:none}@keyframes pptx-slide-fade{from{opacity:0}to{opacity:1}}@keyframes pptx-slide-push{from{transform:translateX(10%);opacity:.4}to{transform:translateX(0);opacity:1}}@keyframes pptx-slide-wipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}@keyframes pptx-anim-appear{from{opacity:0}to{opacity:1}}@keyframes pptx-anim-fade-in{from{opacity:0}to{opacity:1}}@keyframes pptx-anim-fly-in{from{opacity:0;transform:translateY(18%)}to{opacity:1;transform:translateY(0)}}@keyframes pptx-anim-zoom-in{from{opacity:0;transform:scale(.72)}to{opacity:1;transform:scale(1)}}@keyframes pptx-anim-wipe-in{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}@keyframes pptx-anim-disappear{from{opacity:1}to{opacity:0}}@keyframes pptx-anim-fade-out{from{opacity:1}to{opacity:0}}@keyframes pptx-anim-fly-out{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(-18%)}}@keyframes pptx-anim-zoom-out{from{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.72)}}@keyframes pptx-anim-wipe-out{from{clip-path:inset(0 0 0 0)}to{clip-path:inset(0 0 0 100%)}}@keyframes pptx-anim-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}`}</style>
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <span
                  data-testid="pptx-slideshow-counter"
                  className="text-label font-medium tabular-nums"
                >
                  {`${slideshowPosition + 1} / ${playableSlides.length}`}
                </span>
                <span className="hidden text-size-caption text-white/60 sm:inline">
                  {t('pptxSlideshowHint')}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    onClick={() => setPresenterView((prev) => !prev)}
                    aria-pressed={presenterView}
                    data-testid="pptx-slideshow-presenter-toggle"
                    className="flex gap-1 text-label aria-pressed:bg-white/15"
                  >
                    {presenterView ? t('pptxPresenterExit') : t('pptxPresenterToggle')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    onClick={closeSlideshow}
                    aria-label={t('pptxSlideshowExit')}
                    data-testid="pptx-slideshow-exit"
                    className="flex gap-1 text-label"
                  >
                    <X className="h-4 w-4" />
                    {t('pptxSlideshowExit')}
                  </Button>
                </div>
              </div>
              {presenterView ? (
                <div
                  className="flex min-h-0 flex-1 gap-4 overflow-auto px-4 pb-2"
                  data-testid="pptx-presenter-view"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-3">
                    <div className="flex min-h-0 flex-1 items-center justify-center rounded-lg bg-neutral-950 p-3">
                      {slideshowStage}
                    </div>
                    <div
                      className="shrink-0 rounded-lg border border-white/15 bg-neutral-900 p-3"
                      data-testid="pptx-presenter-next"
                    >
                      <p className="mb-2 text-size-caption text-white/60">
                        {t('pptxPresenterNext')}
                      </p>
                      {nextSlideshowSlide ? (
                        <div className="pointer-events-none mx-auto w-full max-w-[360px]">
                          <VisualSlideView slide={nextSlideshowSlide} cx={deck.cx} cy={deck.cy} />
                        </div>
                      ) : (
                        <p
                          data-testid="pptx-presenter-last"
                          className="py-4 text-center text-label text-white/60"
                        >
                          {t('pptxPresenterLastSlide')}
                        </p>
                      )}
                    </div>
                  </div>
                  <aside className="flex w-[min(20rem,54%)] min-w-0 shrink-0 flex-col gap-3 overflow-auto rounded-lg border border-white/15 bg-neutral-900 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        data-testid="pptx-presenter-counter"
                        className="text-label font-medium tabular-nums"
                      >
                        {t('pptxPresenterCounter', {
                          current: slideshowPosition + 1,
                          total: playableSlides.length,
                        })}
                      </span>
                      <StatusPill
                        data-testid="pptx-presenter-timer"
                        className="bg-neutral-800 tabular-nums"
                      >
                        {t('pptxPresenterElapsed', {
                          time: formatPresenterElapsed(presenterElapsed),
                        })}
                      </StatusPill>
                    </div>
                    <div className="flex-1">
                      <h2 className="mb-2 text-label font-medium text-white/80">
                        {t('pptxPresenterNotes')}
                      </h2>
                      <div
                        data-testid="pptx-presenter-notes"
                        className="whitespace-pre-wrap text-body leading-6 text-white/90"
                      >
                        {slideshowSlide.notes?.trim() || t('pptxPresenterNoNotes')}
                      </div>
                    </div>
                    <p className="text-size-caption text-white/50">{t('pptxPresenterHint')}</p>
                  </aside>
                </div>
              ) : (
                <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto px-4 pb-2">
                  {slideshowStage}
                </div>
              )}
              <div className="flex items-center justify-center gap-3 px-4 py-3">
                <Button
                  size="xs"
                  variant="ghost"
                  type="button"
                  onClick={retreatSlideshow}
                  disabled={
                    slideshowPosition <= 0 &&
                    shownAnimationGroups <= leadingAutoAnimationGroups(slideshowSlide)
                  }
                  aria-label={t('pptxSlideshowPrev')}
                  data-testid="pptx-slideshow-prev"
                  className="flex gap-1 text-label"
                >
                  <ChevronLeft className="h-4 w-4" />
                  {t('pptxSlideshowPrev')}
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  type="button"
                  onClick={advanceSlideshow}
                  disabled={slideshowPosition >= playableSlides.length - 1 && !hasPendingAnimation}
                  aria-label={t('pptxSlideshowNext')}
                  data-testid="pptx-slideshow-next"
                  className="flex gap-1 text-label"
                >
                  {t('pptxSlideshowNext')}
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>,
            workspaceContainer ?? document.body,
          )
        : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
