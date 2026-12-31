/**
 * RN 办公只读预览「预览内查找」的纯函数层：
 * 匹配收集（按正文段落 / 表格单元格 / 幻灯片文本块 / 工作表单元格）+ 文本分段高亮。
 * RN 没有 DOM 选区，高亮只能把文本切成「普通 / 命中 / 当前命中」片段后分别着色。
 */
import type { DocxPreviewModel, PptxPreviewModel, XlsxPreviewModel } from './office-preview-model'
import {
  pageIndexForParagraphOffset,
  pageIndexForTableRow,
  type DocxPageItem,
} from './office-preview-pagination'

export interface TextHighlightRange {
  readonly start: number
  readonly end: number
  readonly active?: boolean
}

export interface TextSegment {
  readonly text: string
  readonly highlight: 'none' | 'match' | 'active'
}

/** 大小写不敏感、互不重叠地找出所有出现位置。 */
export function findTextOccurrences(text: string, query: string): { start: number; end: number }[] {
  const needle = query.trim().toLowerCase()
  if (!needle || !text) return []
  const haystack = text.toLowerCase()
  const result: { start: number; end: number }[] = []
  let from = 0
  while (from <= haystack.length - needle.length) {
    const index = haystack.indexOf(needle, from)
    if (index < 0) break
    result.push({ start: index, end: index + needle.length })
    from = index + needle.length
  }
  return result
}

/** 把一段文本按命中区间切成连续片段（相邻同态合并，重叠时当前命中优先）。 */
export function splitTextByHighlights(
  text: string,
  ranges: readonly TextHighlightRange[],
): TextSegment[] {
  if (!text) return []
  const sorted = ranges
    .map((range) => ({
      start: Math.max(0, Math.min(text.length, range.start)),
      end: Math.max(0, Math.min(text.length, range.end)),
      active: range.active === true,
    }))
    .filter((range) => range.end > range.start)
    .sort((a, b) => a.start - b.start || Number(b.active) - Number(a.active))
  if (sorted.length === 0) return [{ text, highlight: 'none' }]

  const segments: TextSegment[] = []
  let cursor = 0
  let index = 0
  while (index < sorted.length) {
    const range = sorted[index]!
    if (range.start > cursor) segments.push({ text: text.slice(cursor, range.start), highlight: 'none' })
    let end = range.end
    let active = range.active
    index += 1
    while (index < sorted.length && sorted[index]!.start < end) {
      const next = sorted[index]!
      end = Math.max(end, next.end)
      active = active || next.active
      index += 1
    }
    const start = Math.max(cursor, range.start)
    if (end > start) segments.push({ text: text.slice(start, end), highlight: active ? 'active' : 'match' })
    cursor = Math.max(cursor, end)
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), highlight: 'none' })
  return segments
}

export interface DocxFindMatch {
  readonly id: number
  readonly pageIndex: number
  readonly source: 'paragraph' | 'table'
  readonly paragraphIndex?: number
  readonly tableIndex?: number
  readonly row?: number
  readonly col?: number
  readonly start: number
  readonly end: number
}

export function findDocxMatches(
  model: DocxPreviewModel,
  pages: readonly (readonly DocxPageItem[])[],
  query: string,
): DocxFindMatch[] {
  if (!query.trim()) return []
  const matches: DocxFindMatch[] = []
  let id = 0
  for (const paragraphIndex of model.bodyParagraphIndexes) {
    const paragraph = model.paragraphByIndex.get(paragraphIndex)
    if (!paragraph) continue
    for (const occurrence of findTextOccurrences(paragraph.text, query)) {
      matches.push({
        id: id++,
        pageIndex: pageIndexForParagraphOffset(pages, paragraphIndex, occurrence.start),
        source: 'paragraph',
        paragraphIndex,
        start: occurrence.start,
        end: occurrence.end,
      })
    }
  }
  for (let tableIndex = 0; tableIndex < model.tables.length; tableIndex += 1) {
    const table = model.tables[tableIndex]!
    for (let row = 0; row < table.rows.length; row += 1) {
      const cells = table.rows[row] ?? []
      for (let col = 0; col < cells.length; col += 1) {
        const text = cells[col] ?? ''
        for (const occurrence of findTextOccurrences(text, query)) {
          matches.push({
            id: id++,
            pageIndex: pageIndexForTableRow(pages, tableIndex, row),
            source: 'table',
            tableIndex,
            row,
            col,
            start: occurrence.start,
            end: occurrence.end,
          })
        }
      }
    }
  }
  return matches.sort((a, b) => a.pageIndex - b.pageIndex || a.id - b.id)
}

export interface PptxFindMatch {
  readonly id: number
  readonly pageIndex: number
  readonly blockKey: string
  readonly start: number
  readonly end: number
}

export function findPptxMatches(model: PptxPreviewModel, query: string): PptxFindMatch[] {
  if (!query.trim()) return []
  const matches: PptxFindMatch[] = []
  let id = 0
  for (const slide of model.slides) {
    for (const block of slide.blocks) {
      for (const occurrence of findTextOccurrences(block.text, query)) {
        matches.push({
          id: id++,
          pageIndex: slide.slideIndex,
          blockKey: block.key,
          start: occurrence.start,
          end: occurrence.end,
        })
      }
    }
  }
  return matches
}

export interface XlsxFindMatch {
  readonly id: number
  readonly pageIndex: number
  readonly row: number
  readonly col: number
  readonly start: number
  readonly end: number
}

export function findXlsxMatches(model: XlsxPreviewModel, query: string): XlsxFindMatch[] {
  if (!query.trim()) return []
  const matches: XlsxFindMatch[] = []
  let id = 0
  for (let sheetIndex = 0; sheetIndex < model.sheets.length; sheetIndex += 1) {
    const sheet = model.sheets[sheetIndex]!
    for (let row = 0; row < sheet.rows.length; row += 1) {
      const cells = sheet.rows[row] ?? []
      for (let col = 0; col < cells.length; col += 1) {
        const text = cells[col] ?? ''
        for (const occurrence of findTextOccurrences(text, query)) {
          matches.push({
            id: id++,
            pageIndex: sheetIndex,
            row,
            col,
            start: occurrence.start,
            end: occurrence.end,
          })
        }
      }
    }
  }
  return matches
}

/** 某一段落在当前页切片上的高亮区间（段落原始字符偏移换算成切片内偏移）。 */
export function docxParagraphHighlightRanges(
  matches: readonly DocxFindMatch[],
  paragraphIndex: number,
  textStart: number,
  textEnd: number,
  activeId: number | null,
): TextHighlightRange[] {
  const ranges: TextHighlightRange[] = []
  for (const match of matches) {
    if (match.source !== 'paragraph' || match.paragraphIndex !== paragraphIndex) continue
    if (match.end <= textStart || match.start >= textEnd) continue
    ranges.push({
      start: Math.max(match.start, textStart) - textStart,
      end: Math.min(match.end, textEnd) - textStart,
      active: match.id === activeId,
    })
  }
  return ranges
}
