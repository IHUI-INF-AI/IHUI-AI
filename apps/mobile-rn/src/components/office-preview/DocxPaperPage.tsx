import { memo, useMemo, type ReactNode } from 'react'
import { Text, View } from 'react-native'
import { OFFICE_PREVIEW_COLORS } from '@ihui/design-tokens'
import { OFFICE_PREVIEW_PAGE_SHADOW } from './office-preview-geometry'
import type { DocxPreviewModel, DocxPreviewRun } from './office-preview-model'
import type { DocxPageItem, DocxPageMetrics } from './office-preview-pagination'
import {
  docxParagraphHighlightRanges,
  splitTextByHighlights,
  type DocxFindMatch,
  type TextHighlightRange,
} from './office-preview-find'

const DOCX_TABLE_FONT_PT = 10.5
const DOCX_TABLE_LINE_HEIGHT_RATIO = 1.55

export interface DocxPaperPageProps {
  readonly model: DocxPreviewModel
  readonly items: readonly DocxPageItem[]
  readonly metrics: DocxPageMetrics
  /** 纸张渲染宽度（dp）= 纸张磅宽 × 比例。 */
  readonly width: number
  /** 每磅折合多少 dp。 */
  readonly scale: number
  readonly matches?: readonly DocxFindMatch[]
  readonly activeMatchId?: number | null
  readonly testID?: string
}

function sliceRuns(
  runs: readonly DocxPreviewRun[],
  textStart: number,
  textEnd: number,
): DocxPreviewRun[] {
  const sliced: DocxPreviewRun[] = []
  let cursor = 0
  for (const run of runs) {
    const runStart = cursor
    const runEnd = cursor + run.text.length
    cursor = runEnd
    if (runEnd <= textStart || runStart >= textEnd) continue
    const from = Math.max(textStart, runStart) - runStart
    const to = Math.min(textEnd, runEnd) - runStart
    if (to > from) sliced.push({ ...run, text: run.text.slice(from, to) })
  }
  return sliced
}

interface StyledSegment {
  readonly text: string
  readonly highlight: 'none' | 'match' | 'active'
  readonly run: DocxPreviewRun
}

/** 把 run 序列按命中区间切段（RN 没有 DOM 选区，只能把文字拆开分别着色）。 */
function buildStyledSegments(
  runs: readonly DocxPreviewRun[],
  ranges: readonly TextHighlightRange[],
): StyledSegment[] {
  if (runs.length === 0) return []
  if (ranges.length === 0) {
    return runs.map((run) => ({ text: run.text, highlight: 'none', run }))
  }
  const sorted = [...ranges].sort((a, b) => a.start - b.start)
  const segments: StyledSegment[] = []
  let rangeIndex = 0
  let globalPos = 0
  for (const run of runs) {
    const runLength = run.text.length
    const runEnd = globalPos + runLength
    let local = 0
    while (local < runLength) {
      const abs = globalPos + local
      while (rangeIndex < sorted.length && sorted[rangeIndex]!.end <= abs) rangeIndex += 1
      const range = sorted[rangeIndex]
      if (range && range.start <= abs && abs < range.end) {
        const endAbs = Math.min(runEnd, range.end)
        segments.push({
          text: run.text.slice(local, endAbs - globalPos),
          highlight: range.active ? 'active' : 'match',
          run,
        })
        local = endAbs - globalPos
      } else if (range && range.start > abs) {
        const nextAbs = Math.min(runEnd, range.start)
        segments.push({
          text: run.text.slice(local, nextAbs - globalPos),
          highlight: 'none',
          run,
        })
        local = nextAbs - globalPos
      } else {
        segments.push({ text: run.text.slice(local), highlight: 'none', run })
        local = runLength
      }
    }
    globalPos = runEnd
  }
  return segments
}

function textStyleOf(run: DocxPreviewRun, scale: number) {
  const fontSize = Math.max(5, run.fontSizePt * scale)
  return {
    fontSize,
    lineHeight: fontSize * 1.55,
    // color-literal-exempt: 文档正文默认墨色(随文档内容渲染，不随应用主题)
    color: run.color ?? OFFICE_PREVIEW_COLORS.ink,
    ...(run.bold ? { fontWeight: '700' as const } : {}),
    ...(run.italic ? { fontStyle: 'italic' as const } : {}),
    ...(run.underline || run.strike
      ? { textDecorationLine: run.strike ? ('line-through' as const) : ('underline' as const) }
      : {}),
    ...(run.fontFamily ? { fontFamily: run.fontFamily } : {}),
  }
}

function highlightStyle(highlight: 'none' | 'match' | 'active') {
  if (highlight === 'active') {
    // color-literal-exempt: 查找当前命中高亮底色(文档阅读层叠色)；豁免类别：文档查找命中文字高亮叠层(非结构底色)
    return { backgroundColor: 'rgba(245, 158, 11, 0.6)' }
  }
  if (highlight === 'match') {
    // color-literal-exempt: 查找其余命中高亮底色(文档阅读层叠色)；豁免类别：文档查找命中文字高亮叠层(非结构底色)
    return { backgroundColor: 'rgba(250, 204, 21, 0.35)' }
  }
  return undefined
}

function paragraphAlignStyle(align: DocxPreviewModel['paragraphs'][number]['align']) {
  if (align === 'center') return 'center' as const
  if (align === 'right') return 'right' as const
  if (align === 'justify') return 'justify' as const
  return 'left' as const
}

/** 只读 A4 纸面：白纸 + 保留页边距 + 正文段落 / 表格行（含查找命中分段高亮）。 */
export const DocxPaperPage = memo(function DocxPaperPage({
  model,
  items,
  metrics,
  width,
  scale,
  matches,
  activeMatchId,
  testID,
}: DocxPaperPageProps) {
  const height = metrics.pageHeightPt * scale
  // 命中索引：段落按 paragraphIndex、表格按 tableIndex:row:col 预分桶，避免每个段落/单元格都全量扫描 matches。
  const { paragraphMatches, tableCellRanges } = useMemo(() => {
    const byParagraph = new Map<number, DocxFindMatch[]>()
    const byCell = new Map<string, TextHighlightRange[]>()
    for (const match of matches ?? []) {
      if (match.source === 'paragraph') {
        const index = match.paragraphIndex ?? -1
        const bucket = byParagraph.get(index)
        if (bucket) bucket.push(match)
        else byParagraph.set(index, [match])
      } else {
        const key = `${match.tableIndex ?? -1}:${match.row ?? -1}:${match.col ?? -1}`
        const range: TextHighlightRange = {
          start: match.start,
          end: match.end,
          active: match.id === activeMatchId,
        }
        const bucket = byCell.get(key)
        if (bucket) bucket.push(range)
        else byCell.set(key, [range])
      }
    }
    return { paragraphMatches: byParagraph, tableCellRanges: byCell }
  }, [matches, activeMatchId])
  return (
    <View
      testID={testID}
      className="self-center overflow-hidden rounded-md"
      style={{
        width,
        height,
        backgroundColor: OFFICE_PREVIEW_COLORS.paper,
        paddingTop: metrics.marginTopPt * scale,
        paddingBottom: metrics.marginBottomPt * scale,
        paddingLeft: metrics.marginLeftPt * scale,
        paddingRight: metrics.marginRightPt * scale,
        ...OFFICE_PREVIEW_PAGE_SHADOW,
      }}
    >
      {items.map((item) => {
        if (item.type === 'paragraph') {
          const paragraph = model.paragraphByIndex.get(item.paragraphIndex)
          if (!paragraph) return null
          const sliceText = paragraph.text.slice(item.textStart, item.textEnd)
          if (!sliceText) return null
          let runs = sliceRuns(paragraph.runs, item.textStart, item.textEnd)
          if (runs.map((run) => run.text).join('') !== sliceText) {
            runs = [
              {
                text: sliceText,
                bold: paragraph.bold,
                italic: paragraph.italic,
                underline: paragraph.underline,
                strike: false,
                fontSizePt: paragraph.fontSizePt,
                ...(paragraph.color ? { color: paragraph.color } : {}),
                ...(paragraph.fontFamily ? { fontFamily: paragraph.fontFamily } : {}),
              },
            ]
          }
          const ranges = docxParagraphHighlightRanges(
            paragraphMatches.get(item.paragraphIndex) ?? [],
            item.paragraphIndex,
            item.textStart,
            item.textEnd,
            activeMatchId ?? null,
          )
          const segments = buildStyledSegments(runs, ranges)
          return (
            <View
              key={`p-${item.paragraphIndex}-${item.textStart}`}
              style={{ marginBottom: 6 * scale }}
            >
              <Text
                className="text-left"
                style={{ textAlign: paragraphAlignStyle(paragraph.align) }}
              >
                {segments.map((segment, segmentIndex) => (
                  <Text
                    key={`p-${item.paragraphIndex}-${item.textStart}-${segmentIndex}`}
                    style={[textStyleOf(segment.run, scale), highlightStyle(segment.highlight)]}
                  >
                    {segment.text}
                  </Text>
                ))}
              </Text>
            </View>
          )
        }
        const table = model.tables[item.tableIndex]
        if (!table) return null
        const rowIndexes: number[] = []
        for (let row = item.rowStart; row < item.rowEnd; row += 1) rowIndexes.push(row)
        return (
          <View
            key={`t-${item.tableIndex}-${item.rowStart}`}
            className="mb-2 border border-line-container"
          >
            {rowIndexes.map((row) => {
              const cells = table.rows[row] ?? []
              const rendered: ReactNode[] = []
              for (let col = 0; col < cells.length; col += 1) {
                const merge = table.merges.find(
                  (m) =>
                    row >= m.row &&
                    row < m.row + m.rowSpan &&
                    col >= m.col &&
                    col < m.col + m.colSpan,
                )
                if (merge && (merge.row !== row || merge.col !== col)) continue
                const text = cells[col] ?? ''
                const cellRanges: readonly TextHighlightRange[] =
                  tableCellRanges.get(`${item.tableIndex}:${row}:${col}`) ?? []
                const segments = splitTextByHighlights(text, cellRanges)
                rendered.push(
                  <View
                    key={`c-${row}-${col}`}
                    className="border border-line-container p-1"
                    style={{ flex: merge?.colSpan ?? 1 }}
                  >
                    <Text
                      style={{
                        fontSize: Math.max(6, DOCX_TABLE_FONT_PT * scale),
                        lineHeight: DOCX_TABLE_FONT_PT * scale * DOCX_TABLE_LINE_HEIGHT_RATIO,
                      }}
                    >
                      {segments.map((segment, segmentIndex) => (
                        <Text
                          key={`c-${row}-${col}-${segmentIndex}`}
                          style={[
                            // color-literal-exempt: 表格单元格默认墨色(文档本色，不随应用主题)
                            { color: OFFICE_PREVIEW_COLORS.ink },
                            highlightStyle(segment.highlight),
                          ]}
                        >
                          {segment.text}
                        </Text>
                      ))}
                    </Text>
                  </View>,
                )
              }
              return (
                <View key={`r-${item.tableIndex}-${row}`} className="flex-row">
                  {rendered}
                </View>
              )
            })}
          </View>
        )
      })}
    </View>
  )
})
