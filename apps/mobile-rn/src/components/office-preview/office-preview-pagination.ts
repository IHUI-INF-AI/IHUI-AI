/**
 * RN DOCX 只读预览的 A4 分页（纯函数，无 React Native 依赖，可在 Node 下单测）。
 *
 * RN 没有浏览器排版引擎：按 Word 页面设置（纸张/方向/页边距，单位缇）换算磅值画布，
 * 再用「字号 × 字符宽度估算」把正文段落与表格行分配到固定高度的纸面上。
 * 估算只服务阅读与页码/查找定位——真实排版仍以桌面端为准。
 */
import { rnSpacing } from '@ihui/design-tokens'
import type { DocxPageLayout } from '@ihui/shared/utils/docx-revision'
import type { DocxPreviewModel, DocxPreviewParagraph, DocxPreviewTable } from './office-preview-model'

export interface DocxPageMetrics {
  readonly pageWidthPt: number
  readonly pageHeightPt: number
  readonly marginTopPt: number
  readonly marginRightPt: number
  readonly marginBottomPt: number
  readonly marginLeftPt: number
  readonly contentWidthPt: number
  readonly contentHeightPt: number
}

export type DocxPageItem =
  | {
      readonly type: 'paragraph'
      readonly paragraphIndex: number
      readonly textStart: number
      readonly textEnd: number
    }
  | {
      readonly type: 'table'
      readonly tableIndex: number
      readonly rowStart: number
      readonly rowEnd: number
    }

export interface DocxPaginationResult {
  readonly metrics: DocxPageMetrics
  readonly pages: readonly (readonly DocxPageItem[])[]
}

const PAPER_PT: Record<string, { width: number; height: number }> = {
  A4: { width: 595.28, height: 841.89 },
  A3: { width: 841.89, height: 1190.55 },
  Letter: { width: 612, height: 792 },
}

const DEFAULT_MARGINS_PT = { top: 72, right: 90, bottom: 72, left: 90 }
const PARAGRAPH_GAP_PT = rnSpacing['xs-loose']
const LINE_HEIGHT_RATIO = 1.55
const TABLE_FONT_SIZE_PT = 10.5
const TABLE_ROW_PADDING_PT = rnSpacing.sm
const TABLE_MIN_ROW_HEIGHT_PT = 24

/** A4 / A3 / Letter 与横向换算成磅（1pt = 1/72 英寸，Word 页面尺寸同口径）。 */
export function docxPaperSizePt(layout: DocxPageLayout): { width: number; height: number } {
  const base = PAPER_PT[layout.paper] ?? PAPER_PT.A4!
  return layout.orientation === 'landscape'
    ? { width: base.height, height: base.width }
    : { width: base.width, height: base.height }
}

/** 页面设置 → 纸张与内容区磅值；异常页边距回落到 Word 中文默认（上下 72pt / 左右 90pt）。 */
export function docxPageMetrics(layout: DocxPageLayout): DocxPageMetrics {
  const paper = docxPaperSizePt(layout)
  const twipsToPt = (value: number | undefined, fallback: number): number => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return fallback
    return value / 20
  }
  let top = twipsToPt(layout.margins?.top, DEFAULT_MARGINS_PT.top)
  let right = twipsToPt(layout.margins?.right, DEFAULT_MARGINS_PT.right)
  let bottom = twipsToPt(layout.margins?.bottom, DEFAULT_MARGINS_PT.bottom)
  let left = twipsToPt(layout.margins?.left, DEFAULT_MARGINS_PT.left)
  if (paper.width - left - right < paper.width * 0.4) {
    left = DEFAULT_MARGINS_PT.left
    right = DEFAULT_MARGINS_PT.right
  }
  if (paper.height - top - bottom < paper.height * 0.4) {
    top = DEFAULT_MARGINS_PT.top
    bottom = DEFAULT_MARGINS_PT.bottom
  }
  return {
    pageWidthPt: paper.width,
    pageHeightPt: paper.height,
    marginTopPt: top,
    marginRightPt: right,
    marginBottomPt: bottom,
    marginLeftPt: left,
    contentWidthPt: Math.max(1, paper.width - left - right),
    contentHeightPt: Math.max(1, paper.height - top - bottom),
  }
}

/** 估算一段文字的排版宽度（pt）：中文全角按 1 个字号，拉丁/数字按 0.55 个字号，空格 0.3。 */
export function estimateTextWidthPt(text: string, fontSizePt: number): number {
  let width = 0
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0
    if (code === 0x09) width += fontSizePt * 1.2
    else if (code < 0x2e80) width += fontSizePt * (ch === ' ' ? 0.3 : 0.55)
    else width += fontSizePt
  }
  return width
}

/** 单段高度（pt）：按内容区宽度换行后的行数 × 行高 + 段后距。 */
export function estimateParagraphHeightPt(
  paragraph: Pick<DocxPreviewParagraph, 'text' | 'fontSizePt'>,
  contentWidthPt: number,
): number {
  const width = estimateTextWidthPt(paragraph.text, paragraph.fontSizePt)
  const lines = Math.max(1, Math.ceil(width / Math.max(1, contentWidthPt)))
  return lines * paragraph.fontSizePt * LINE_HEIGHT_RATIO + PARAGRAPH_GAP_PT
}

function charsFittingHeight(
  text: string,
  start: number,
  fontSizePt: number,
  contentWidthPt: number,
  availableHeightPt: number,
): number {
  if (start >= text.length) return 0
  const lineHeight = fontSizePt * LINE_HEIGHT_RATIO
  const maxLines = Math.max(1, Math.floor((availableHeightPt - PARAGRAPH_GAP_PT) / lineHeight))
  if (maxLines < 1) return 0
  let lines = 1
  let lineWidth = 0
  let count = 0
  for (const ch of text.slice(start)) {
    const code = ch.codePointAt(0) ?? 0
    const charWidth =
      code === 0x09
        ? fontSizePt * 1.2
        : code < 0x2e80
          ? fontSizePt * (ch === ' ' ? 0.3 : 0.55)
          : fontSizePt
    if (lineWidth > 0 && lineWidth + charWidth > contentWidthPt) {
      lines += 1
      lineWidth = 0
      if (lines > maxLines) break
    }
    lineWidth += charWidth
    count += ch.length
  }
  return count
}

function tableRowHeightPt(table: DocxPreviewTable, row: number, contentWidthPt: number): number {
  const cells = table.rows[row] ?? []
  const colCount = Math.max(1, cells.length)
  const cellWidth = contentWidthPt / colCount
  let max = 0
  for (const cell of cells) {
    const text = cell ?? ''
    if (!text) continue
    const lines = Math.max(1, Math.ceil(estimateTextWidthPt(text, TABLE_FONT_SIZE_PT) / Math.max(1, cellWidth)))
    max = Math.max(max, lines * TABLE_FONT_SIZE_PT * LINE_HEIGHT_RATIO)
  }
  return Math.max(TABLE_MIN_ROW_HEIGHT_PT, max + TABLE_ROW_PADDING_PT)
}

/** 把正文段落与表格行分页成固定高度的 A4 纸面；空文档也给出 1 张空页。 */
export function paginateDocxDocument(model: DocxPreviewModel): DocxPaginationResult {
  const metrics = docxPageMetrics(model.pageLayout)
  const pages: DocxPageItem[][] = []
  let current: DocxPageItem[] = []
  let used = 0

  const flush = (): void => {
    if (current.length > 0) {
      pages.push(current)
      current = []
      used = 0
    }
  }

  for (const paragraphIndex of model.bodyParagraphIndexes) {
    const paragraph = model.paragraphByIndex.get(paragraphIndex)
    if (!paragraph || paragraph.text.length === 0) continue
    let offset = 0
    while (offset < paragraph.text.length) {
      const fullHeight = estimateParagraphHeightPt(
        { text: paragraph.text.slice(offset), fontSizePt: paragraph.fontSizePt },
        metrics.contentWidthPt,
      )
      const remaining = metrics.contentHeightPt - used
      if (fullHeight <= remaining) {
        current.push({
          type: 'paragraph',
          paragraphIndex,
          textStart: offset,
          textEnd: paragraph.text.length,
        })
        used += fullHeight
        offset = paragraph.text.length
        continue
      }
      if (current.length > 0) {
        flush()
        continue
      }
      // 空页仍装不下整段：按能放下的行数切开，剩下的进下一页。
      const take = charsFittingHeight(
        paragraph.text,
        offset,
        paragraph.fontSizePt,
        metrics.contentWidthPt,
        metrics.contentHeightPt,
      )
      if (take <= 0) {
        // 极端字号下至少前进 1 个字符，避免死循环。
        current.push({
          type: 'paragraph',
          paragraphIndex,
          textStart: offset,
          textEnd: offset + 1,
        })
        used = metrics.contentHeightPt
        offset += 1
        flush()
        continue
      }
      current.push({
        type: 'paragraph',
        paragraphIndex,
        textStart: offset,
        textEnd: offset + take,
      })
      used = metrics.contentHeightPt
      offset += take
      flush()
    }
  }

  for (let tableIndex = 0; tableIndex < model.tables.length; tableIndex += 1) {
    const table = model.tables[tableIndex]!
    if (table.rows.length === 0) continue
    let row = 0
    while (row < table.rows.length) {
      const rowHeight = tableRowHeightPt(table, row, metrics.contentWidthPt)
      const remaining = metrics.contentHeightPt - used
      if (rowHeight > remaining && current.length > 0) {
        flush()
        continue
      }
      const startRow = row
      let endRow = row
      let addedHeight = 0
      // 同页连续塞入能放下的行；单行超过整页高度时独占一页。
      while (endRow < table.rows.length) {
        const h = tableRowHeightPt(table, endRow, metrics.contentWidthPt)
        const remainingNow = metrics.contentHeightPt - used - addedHeight
        if (endRow > startRow && h > remainingNow) break
        addedHeight += h
        endRow += 1
        if (h > remainingNow) break
      }
      current.push({ type: 'table', tableIndex, rowStart: startRow, rowEnd: endRow })
      used += addedHeight
      row = endRow
      if (used >= metrics.contentHeightPt) flush()
    }
  }

  flush()
  if (pages.length === 0) pages.push([])
  return { metrics, pages }
}

/** 段落中的字符偏移落在哪一页（找不到回落第 0 页）。 */
export function pageIndexForParagraphOffset(
  pages: readonly (readonly DocxPageItem[])[],
  paragraphIndex: number,
  offset: number,
): number {
  for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
    for (const item of pages[pageIndex]!) {
      if (
        item.type === 'paragraph' &&
        item.paragraphIndex === paragraphIndex &&
        offset >= item.textStart &&
        offset < item.textEnd
      ) {
        return pageIndex
      }
    }
  }
  return 0
}

/** 表格某一行的起始页（找不到回落第 0 页）。 */
export function pageIndexForTableRow(
  pages: readonly (readonly DocxPageItem[])[],
  tableIndex: number,
  row: number,
): number {
  for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
    for (const item of pages[pageIndex]!) {
      if (item.type === 'table' && item.tableIndex === tableIndex && row >= item.rowStart && row < item.rowEnd) {
        return pageIndex
      }
    }
  }
  return 0
}
