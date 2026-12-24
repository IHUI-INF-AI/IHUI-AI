// @font-doc — 文档/导出保真字体,非界面字号;禁止在此加 UI 文本。
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { OFFICE_RENDER_EXTS } from '@/lib/file-preview-kind'
import { type AiReviewBlock } from '@/lib/document-annotations'
import { PREVIEW_SOURCE_MAX_CHARS, type PreviewSourceAvailability, type PreviewSourceText as SourceTextValue } from './preview-view-switch'
import type * as XlsxTypes from 'xlsx'

/** 超过该体积不自动加载,等用户点"加载预览"(默认 10MB)。 */
export const OFFICE_LAZY_THRESHOLD = 10 * 1024 * 1024
/** 超过该体积直接判"过大",不再给出内联预览(默认 50MB)。 */
export const OFFICE_HARD_MAX = 50 * 1024 * 1024
/** xlsx 表格默认最多渲染行数(防巨表)。 */
export const XLSX_PREVIEW_MAX_ROWS = 200

/** 支持富预览的扩展名(单一真相源在 lib/file-preview-kind 的 OFFICE_RENDER_EXTS)。
 *  这里保留同名导出供既有测试与分型守卫复用,不得另起第二张表。 */
export const SUPPORTED_EXTS = OFFICE_RENDER_EXTS

export type OfficePreviewStatus =
  'probing' | 'lazy' | 'loading' | 'ready' | 'too-large' | 'expired' | 'unsupported'

/**
 * 状态机 ↔ 源码视图的显式关系(D41 唯一还没钉成判据的一格)。
 *
 * 只有 ready(手里真的已有字节)才可切源码;too-large / expired / unsupported 三态**内容从未
 * 取回**,源码档只能是"禁用 + 说明",既不能隐藏(可发现面被抹掉),也不能"切过去是空白"。
 * probing / lazy / loading 是"还没拿到",同一 reason 通道,不给第二种说法。
 */
export function officeSourceAvailability(status: OfficePreviewStatus): PreviewSourceAvailability {
  switch (status) {
    case 'ready':
      return { available: true }
    case 'too-large':
      return { available: false, reason: 'previewSourceUnavailableTooLarge' }
    case 'expired':
      return { available: false, reason: 'previewSourceUnavailableExpired' }
    case 'unsupported':
      return { available: false, reason: 'previewSourceUnavailableUnsupported' }
    case 'probing':
    case 'lazy':
    case 'loading':
      return { available: false, reason: 'previewSourceUnavailableLoad' }
  }
}

/** OOXML 里可当文本读的部件(其余是图片/字体等二进制,倒进源码视图只会是乱码)。 */
const OOXML_TEXT_PART_RE = /\.(xml|rels|txt)$/i

/**
 * 从**已在手里的** ArrayBuffer 派生 OOXML 部件原文(docx/xlsx/pptx 同为 zip 容器)。
 *
 * 这里一次 fetch 都没有 —— jszip 只在内存字节上解包,`import('jszip')` 走 pptx-visual
 * 的 loadZip 已建立的同一份模块缓存。切视图因此结构上不可能触发新取数,而不是"记得没写 fetch"。
 */
export async function extractOfficeSourceText(
  data: ArrayBuffer,
  maxChars: number = PREVIEW_SOURCE_MAX_CHARS,
): Promise<SourceTextValue> {
  const JSZip = (await import('jszip')).default
  const zip = await JSZip.loadAsync(data)
  const parts: string[] = []
  zip.forEach((relPath, file) => {
    if (!file.dir && OOXML_TEXT_PART_RE.test(relPath)) parts.push(relPath)
  })
  parts.sort()

  const chunks: string[] = []
  let used = 0
  let truncated = false
  // G-647(2026-09-29 立):披露判据是 shown<total,total 必须是真全文长 —— 触发截断后
  // 余下部件也要把长度数完(只计长、不再蓄正文),拿 maxChars 充 total 是谎报。
  let totalChars = 0
  let seen = 0
  for (const part of parts) {
    const entry = zip.file(part)
    if (!entry) continue
    const body = await entry.async('string')
    const header = `--- ${part} ---\n`
    totalChars += header.length + body.length
    seen += 1
    if (truncated) continue
    if (used + header.length + body.length > maxChars) {
      chunks.push(header + body.slice(0, Math.max(0, maxChars - used - header.length)))
      truncated = true
      continue
    }
    chunks.push(header + body)
    used += header.length + body.length
  }
  // join('\n') 的分隔符一并计入全文总长;未截断时 shown === total,判据自然不念。
  return { text: chunks.join('\n'), truncated, totalChars: totalChars + Math.max(0, seen - 1) }
}

/** 0 基列号 → 表格列标(A/B/…/Z/AA/…)。 */
export function xlsxColumnRef(col: number): string {
  let s = ''
  let c = col
  while (c >= 0) {
    s = String.fromCharCode((c % 26) + 65) + s
    c = Math.floor(c / 26) - 1
  }
  return s
}

/** AI 全文预审上限与服务端 `readReviewInput` 同一口径;超出部分必须明说而不是假装已通读。 */
const OFFICE_REVIEW_MAX_BLOCKS = 20
const OFFICE_REVIEW_MAX_CHARS = 30_000
const OFFICE_REVIEW_BLOCK_CHARS = 6_000
/** 一个 block 最多覆盖的段落数;否则 118 段会被并成 1 块,pin 只能落在第 1 段,失去定位价值。 */
const OFFICE_REVIEW_MAX_BLOCK_PARAGRAPHS = 8

/**
 * DOCX 段落 → 可定位 block。docx-preview 没有页码,段落序号就是它与正文、pin 的唯一共同坐标。
 * 相邻短段落合并成一个 block,避免 30 段小标题把 20 个 block 名额吃光;anchor 记录首尾段。
 */
export function buildDocxReviewBlocks(paragraphs: readonly string[]): {
  blocks: AiReviewBlock[]
  truncated: boolean
} {
  const blocks: AiReviewBlock[] = []
  let start = 0
  let buffer: string[] = []
  let chars = 0
  let lastNonEmpty = -1
  let stoppedEarly = false
  const flush = (endExclusive: number): void => {
    const text = buffer.join('\n').trim()
    if (text.length >= 10) {
      blocks.push({
        anchor: {
          kind: 'docx',
          paragraph: start + 1,
          paragraphEnd: Math.max(start + 1, endExclusive),
        },
        text,
      })
    }
    buffer = []
    chars = 0
  }
  for (let i = 0; i < paragraphs.length; i += 1) {
    const text = paragraphs[i]?.trim() ?? ''
    if (!text) continue
    lastNonEmpty = i
    if (!buffer.length) start = i
    if (
      buffer.length &&
      (buffer.length >= OFFICE_REVIEW_MAX_BLOCK_PARAGRAPHS ||
        chars + text.length > OFFICE_REVIEW_BLOCK_CHARS)
    ) {
      flush(i)
      start = i
    }
    buffer.push(text)
    chars += text.length + 1
    if (blocks.length >= OFFICE_REVIEW_MAX_BLOCKS) {
      stoppedEarly = i + 1 < paragraphs.length
      break
    }
  }
  if (buffer.length) flush(lastNonEmpty + 1)
  const coveredEnd = Number(blocks[blocks.length - 1]?.anchor.paragraphEnd ?? 0)
  let truncated = stoppedEarly || (lastNonEmpty >= 0 && coveredEnd < lastNonEmpty + 1)
  let total = 0
  const capped: AiReviewBlock[] = []
  for (const block of blocks) {
    if (total + block.text.length > OFFICE_REVIEW_MAX_CHARS) {
      truncated = true
      break
    }
    capped.push(block)
    total += block.text.length
  }
  return { blocks: capped.slice(0, OFFICE_REVIEW_MAX_BLOCKS), truncated }
}

/**
 * XLSX 行 → 可定位 block。anchor 带 sheet+range;pin 取 range 起点格落点,
 * 因此 AI 结论必须和“哪张表、哪一段行”一起回来,不能只给一句泛泛建议。
 */
export function buildXlsxReviewBlocks(
  sheet: string,
  rows: readonly (readonly string[])[],
  totalRows: number = rows.length,
): { blocks: AiReviewBlock[]; truncated: boolean } {
  const blocks: AiReviewBlock[] = []
  let startRow = 0
  let endRow = 0
  let buffer: string[] = []
  let chars = 0
  let lastNonEmptyRow = -1
  let stoppedEarly = false
  const flush = (): void => {
    const text = buffer.join('\n').trim()
    if (text.length >= 10 && sheet) {
      const lastCol = xlsxColumnRef(
        Math.max(0, ...buffer.map((line) => line.split(' | ').length - 1)),
      )
      blocks.push({
        anchor: {
          kind: 'xlsx',
          sheet,
          range: `A${startRow + 1}:${lastCol}${endRow + 1}`,
        },
        text,
      })
    }
    buffer = []
    chars = 0
  }
  for (let row = 0; row < rows.length; row += 1) {
    const values = (rows[row] ?? []).map((value) => String(value ?? ''))
    if (values.every((value) => !value.trim())) continue
    lastNonEmptyRow = row
    if (!buffer.length) {
      startRow = row
      endRow = row
    }
    const line = `${row + 1}: ${values.map((value, col) => `${xlsxColumnRef(col)}${row + 1}=${value}`).join(' | ')}`
    if (buffer.length && chars + line.length > OFFICE_REVIEW_BLOCK_CHARS) {
      flush()
      startRow = row
      endRow = row
    }
    buffer.push(line)
    endRow = row
    chars += line.length + 1
    if (blocks.length >= OFFICE_REVIEW_MAX_BLOCKS) {
      stoppedEarly = row + 1 < rows.length
      break
    }
  }
  if (buffer.length) flush()
  const coveredEnd = Number(
    /([1-9]\d*)$/.exec(String(blocks[blocks.length - 1]?.anchor.range ?? ''))?.[1] ?? 0,
  )
  let truncated =
    stoppedEarly ||
    (lastNonEmptyRow >= 0 && coveredEnd < lastNonEmptyRow + 1) ||
    totalRows > rows.length
  let total = 0
  const capped: AiReviewBlock[] = []
  for (const block of blocks) {
    if (total + block.text.length > OFFICE_REVIEW_MAX_CHARS) {
      truncated = true
      break
    }
    capped.push(block)
    total += block.text.length
  }
  return { blocks: capped.slice(0, OFFICE_REVIEW_MAX_BLOCKS), truncated }
}

/** 一个工作表参与 AI 全文预审的行快照;total 是未按预览上限截断前的真实行数。 */
export interface XlsxReviewSheet {
  readonly sheet: string
  readonly rows: readonly string[][]
  readonly total: number
}

/**
 * 工作簿 → 跨 sheet 的预审 blocks。AI 必须知道每个结论落在哪张表哪段行,
 * 所以这里按 sheet 分块,而不是把多张表拼成一段无坐标的文本。
 */
export function buildXlsxWorkbookReviewBlocks(sheets: readonly XlsxReviewSheet[]): {
  blocks: AiReviewBlock[]
  truncated: boolean
} {
  const blocks: AiReviewBlock[] = []
  let truncated = false
  let totalChars = 0
  for (const item of sheets) {
    const built = buildXlsxReviewBlocks(item.sheet, item.rows, item.total)
    if (built.truncated) truncated = true
    for (const block of built.blocks) {
      if (blocks.length >= OFFICE_REVIEW_MAX_BLOCKS) {
        truncated = true
        break
      }
      if (totalChars + block.text.length > OFFICE_REVIEW_MAX_CHARS) {
        truncated = true
        break
      }
      blocks.push(block)
      totalChars += block.text.length
    }
    if (blocks.length >= OFFICE_REVIEW_MAX_BLOCKS) break
  }
  return { blocks, truncated }
}

type OfficeReviewTranslate = (
  key: 'officeReviewDocRange' | 'officeReviewDocParagraph' | 'officeReviewSheetRange',
  values?: { start?: number; end?: number; sheet?: string; range?: string },
) => string

export function officeReviewLabel(
  kind: 'docx' | 'xlsx',
  block: AiReviewBlock,
  translate: OfficeReviewTranslate,
): string {
  if (kind === 'docx') {
    const start = Number(block.anchor.paragraph)
    const end = Number(block.anchor.paragraphEnd)
    if (Number.isInteger(start) && Number.isInteger(end) && end > start) {
      return translate('officeReviewDocRange', { start, end })
    }
    return translate('officeReviewDocParagraph', { start })
  }
  return translate('officeReviewSheetRange', {
    sheet: String(block.anchor.sheet ?? ''),
    range: String(block.anchor.range ?? ''),
  })
}

interface XlsxMergeSpan {
  readonly rowSpan: number
  readonly colSpan: number
}

/** ARGB / RGB 都归一成 CSS 可用色值;无法识别时交给上层忽略。 */
function xlsxColor(value: string | undefined): string | undefined {
  if (!value) return undefined
  const hex = value.replace(/^#/, '').trim()
  if (/^[0-9a-fA-F]{8}$/.test(hex)) return `#${hex.slice(-6)}`
  if (/^[0-9a-fA-F]{6}$/.test(hex)) return `#${hex}`
  return undefined
}

/** 单元格样式只在 SheetJS 真解析出 `s` 时生效;没有样式就完全沿用表格默认样式。 */
export function xlsxCellCss(
  cell: XlsxTypes.CellObject | undefined,
): React.CSSProperties | undefined {
  const style = cell?.s as
    | {
        fill?: { fgColor?: { rgb?: string } }
        font?: { bold?: boolean; color?: { rgb?: string }; sz?: number }
        alignment?: { horizontal?: string }
      }
    | undefined
  if (!style) return undefined
  const background = xlsxColor(style.fill?.fgColor?.rgb)
  const color = xlsxColor(style.font?.color?.rgb)
  const align = style.alignment?.horizontal
  return {
    backgroundColor: background,
    color,
    fontWeight: style.font?.bold ? 700 : undefined,
    fontSize: style.font?.sz ? `${style.font.sz}px` : undefined,
    textAlign: align === 'center' || align === 'right' ? align : undefined,
  }
}

/** Excel 列宽优先用 px/wch,老式 width 单位按 7px 近似;只为可视对齐,不承诺像素级。 */
export function xlsxColumnWidths(sheet: XlsxTypes.WorkSheet | undefined): (string | undefined)[] {
  const cols = sheet?.['!cols'] as
    readonly { wpx?: number; wch?: number; width?: number }[] | undefined
  if (!cols) return []
  return cols.map((col) => {
    if (typeof col?.wpx === 'number' && col.wpx > 0) return `${Math.round(col.wpx)}px`
    if (typeof col?.wch === 'number' && col.wch > 0) return `${Math.round(col.wch)}ch`
    if (typeof col?.width === 'number' && col.width > 0) return `${Math.round(col.width * 7)}px`
    return undefined
  })
}

/** 合并单元格索引:起点带 span,被覆盖格不再重复渲染。行号一律 1 基。 */
export function xlsxMergeMaps(merges: readonly XlsxTypes.Range[] | undefined): {
  readonly starts: ReadonlyMap<string, XlsxMergeSpan>
  readonly covered: ReadonlySet<string>
} {
  const starts = new Map<string, XlsxMergeSpan>()
  const covered = new Set<string>()
  for (const merge of merges ?? []) {
    const rowSpan = merge.e.r - merge.s.r + 1
    const colSpan = merge.e.c - merge.s.c + 1
    if (rowSpan <= 0 || colSpan <= 0) continue
    starts.set(`${merge.s.r + 1}:${merge.s.c}`, { rowSpan, colSpan })
    for (let r = merge.s.r; r <= merge.e.r; r += 1) {
      for (let c = merge.s.c; c <= merge.e.c; c += 1) {
        if (r === merge.s.r && c === merge.s.c) continue
        covered.add(`${r + 1}:${c}`)
      }
    }
  }
  return { starts, covered }
}

// eslint 的 consistent-type-imports 禁止 `typeof import('xlsx')` 这种 import() 类型标注;
// 类型面用 `import type * as` 拿同一份声明,值面仍走下面 loadXlsx 的动态 import(不进主包)。
type XlsxModule = typeof XlsxTypes
let xlsxModPromise: Promise<XlsxModule> | null = null
export function loadXlsx(): Promise<XlsxModule> {
  xlsxModPromise ??= import('xlsx')
  return xlsxModPromise
}