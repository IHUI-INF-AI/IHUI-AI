import { memo, useMemo } from 'react'
import { Text, View } from 'react-native'
import { OFFICE_PREVIEW_COLORS, STROKE_WIDTH, rnSpacing } from '@ihui/design-tokens'
import type { XlsxPreviewSheet } from './office-preview-model'
import {
  splitTextByHighlights,
  type TextHighlightRange,
  type XlsxFindMatch,
} from './office-preview-find'

export interface XlsxSheetPageProps {
  readonly sheet: XlsxPreviewSheet
  /** 每个表格单位折合多少 dp（适应宽度基准 × 缩放）。 */
  readonly scale: number
  readonly matches?: readonly XlsxFindMatch[]
  readonly activeMatchId?: number | null
  readonly testID?: string
}

const BASE_COL_WIDTH = 64
const BASE_ROW_HEIGHT = 20
const MAX_PREVIEW_ROWS = 200
const MAX_PREVIEW_COLS = 32

function highlightStyle(highlight: 'none' | 'match' | 'active') {
  if (highlight === 'active') {
    // color-literal-exempt: 查找当前命中高亮底色(表格只读层叠色)；豁免类别：文档查找命中文字高亮叠层(非结构底色)
    return { backgroundColor: 'rgba(245, 158, 11, 0.6)' }
  }
  if (highlight === 'match') {
    // color-literal-exempt: 查找其余命中高亮底色(表格只读层叠色)；豁免类别：文档查找命中文字高亮叠层(非结构底色)
    return { backgroundColor: 'rgba(250, 204, 21, 0.35)' }
  }
  return undefined
}

/** 只读工作表：按行列宽高渲染单元格网格（含样式摘要与查找高亮）。 */
export const XlsxSheetPage = memo(function XlsxSheetPage({
  sheet,
  scale,
  matches,
  activeMatchId,
  testID,
}: XlsxSheetPageProps) {
  const rows = sheet.rows.slice(0, MAX_PREVIEW_ROWS)
  const colCount = Math.min(
    MAX_PREVIEW_COLS,
    rows.reduce((max, row) => Math.max(max, row.length), 0),
  )
  const truncated =
    sheet.rows.length > MAX_PREVIEW_ROWS || (rows[0]?.length ?? 0) > MAX_PREVIEW_COLS
  const hiddenRows = useMemo(() => new Set(sheet.hiddenRows ?? []), [sheet.hiddenRows])
  const hiddenCols = useMemo(() => new Set(sheet.hiddenCols ?? []), [sheet.hiddenCols])
  // 命中索引：按 row:col 预分桶，避免每个单元格都全量扫描 matches（200×32 网格时是 O(单元格×命中)）。
  const cellRanges = useMemo(() => {
    const map = new Map<string, TextHighlightRange[]>()
    for (const match of matches ?? []) {
      const range: TextHighlightRange = {
        start: match.start,
        end: match.end,
        active: match.id === activeMatchId,
      }
      const key = `${match.row}:${match.col}`
      const bucket = map.get(key)
      if (bucket) bucket.push(range)
      else map.set(key, [range])
    }
    return map
  }, [matches, activeMatchId])

  return (
    <View testID={testID} className="self-center">
      {rows.map((row, rowIndex) => {
        if (hiddenRows.has(rowIndex + 1)) return null
        const rowHeight = (sheet.rowHeights?.[rowIndex + 1] ?? BASE_ROW_HEIGHT) * scale
        return (
          <View key={`row-${rowIndex}`} className="flex-row">
            {Array.from({ length: colCount }, (_, colIndex) => {
              if (hiddenCols.has(colIndex)) return null
              const cell = row[colIndex] ?? ''
              const style = sheet.styles?.[rowIndex]?.[colIndex] ?? null
              const width = (sheet.colWidths?.[colIndex] ?? BASE_COL_WIDTH) * scale
              const ranges: readonly TextHighlightRange[] =
                cellRanges.get(`${rowIndex}:${colIndex}`) ?? []
              const segments = splitTextByHighlights(cell, ranges)
              const fontSize = Math.max(5, 12 * scale)
              return (
                <View
                  key={`cell-${rowIndex}-${colIndex}`}
                  style={{
                    width,
                    height: rowHeight,
                    paddingHorizontal: rnSpacing['2xs'],
                    justifyContent: 'center',
                    borderRightWidth: STROKE_WIDTH.base,
                    borderBottomWidth: STROKE_WIDTH.base,
                    borderColor: OFFICE_PREVIEW_COLORS.gridLine,
                    ...(style?.fill
                      ? // color-literal-exempt: 单元格底纹取自文档单元格样式(文档内容色)
                        { backgroundColor: `#${style.fill}` }
                      : {}),
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize,
                      lineHeight: fontSize * 1.3,
                      // color-literal-exempt: 单元格默认墨色(文档内容，不随应用主题)
                      color: style?.color ? `#${style.color}` : OFFICE_PREVIEW_COLORS.ink,
                      textAlign:
                        style?.align === 'center' || style?.align === 'right'
                          ? style.align
                          : 'left',
                      ...(style?.bold ? { fontWeight: '700' as const } : {}),
                      ...(style?.italic ? { fontStyle: 'italic' as const } : {}),
                      ...(style?.underline ? { textDecorationLine: 'underline' as const } : {}),
                    }}
                  >
                    {segments.map((segment, segmentIndex) =>
                      segment.highlight === 'none' ? (
                        <Text key={`seg-${segmentIndex}`}>{segment.text}</Text>
                      ) : (
                        <Text key={`seg-${segmentIndex}`} style={highlightStyle(segment.highlight)}>
                          {segment.text}
                        </Text>
                      ),
                    )}
                  </Text>
                </View>
              )
            })}
          </View>
        )
      })}
      {truncated ? (
        <Text className="mt-1 text-xs text-muted-foreground">
          {`只读预览仅显示前 ${MAX_PREVIEW_ROWS} 行、前 ${MAX_PREVIEW_COLS} 列`}
        </Text>
      ) : null}
    </View>
  )
})
