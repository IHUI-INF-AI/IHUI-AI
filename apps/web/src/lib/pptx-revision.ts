// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type JSZip from 'jszip'
import {
  parsePptxVisual,
  type PptxTextShape,
  type PptxVisualSlide,
} from '@/components/media/pptx-visual-parser'

const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main'

export type PptxEditorReason = 'not-pptx' | 'zip-failed' | 'no-slides'
export type PptxPatchReason =
  | 'not-pptx'
  | 'zip-failed'
  | 'no-slides'
  | 'slide-missing'
  | 'table-missing'
  | 'cell-missing'
  | 'xml-failed'

export type PptxTextAlign = 'left' | 'center' | 'right' | 'justify'

export interface PptxTextStyle {
  readonly fontSizePt?: number
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
  readonly color?: string
  readonly align?: PptxTextAlign
}

export interface PptxTextStyleState {
  readonly fontSizePt: number
  readonly bold: boolean
  readonly italic: boolean
  readonly underline: boolean
  readonly color: string
  readonly align: PptxTextAlign
}

export interface PptxEditableTextBlock {
  readonly id: string
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly name: string
  readonly text: string
  readonly paragraphCount: number
  readonly style: PptxTextStyleState
}

export interface PptxEditableTableCell {
  readonly id: string
  readonly tableId: string
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly row: number
  readonly col: number
  readonly rowCount: number
  readonly colCount: number
  readonly name: string
  readonly text: string
}

export interface PptxEditableTable {
  readonly id: string
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly name: string
  readonly rowCount: number
  readonly colCount: number
  readonly cells: readonly PptxEditableTableCell[]
}

export interface PptxEditableSlide {
  readonly index: number
  readonly title: string
  readonly blocks: readonly PptxEditableTextBlock[]
  readonly tables: readonly PptxEditableTable[]
  readonly notes: string | null
  readonly otherShapeCount: number
}

export interface PptxEditorSeed {
  readonly slides: readonly PptxEditableSlide[]
  readonly reason?: PptxEditorReason
}

export interface PptxTextEdit {
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly text: string
  /** 仅写回用户改动过的样式字段；不传时保留原有字体与对齐。 */
  readonly style?: PptxTextStyle
}

export interface PptxTableCellEdit {
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly row: number
  readonly col: number
  readonly text: string
}

export interface PptxContentEdits {
  readonly textEdits?: readonly PptxTextEdit[]
  readonly cellEdits?: readonly PptxTableCellEdit[]
}

export interface PptxPatchResult {
  readonly bytes?: Uint8Array
  readonly changed: number
  readonly reason?: PptxPatchReason
}

function blockStyle(shape: PptxTextShape): PptxTextStyleState {
  const firstParagraph = shape.paragraphs[0]
  const firstRun = firstParagraph?.runs[0]
  return {
    fontSizePt: firstRun?.sizePt ?? 18,
    bold: firstRun?.bold ?? false,
    italic: firstRun?.italic ?? false,
    underline: firstRun?.underline ?? false,
    color: firstRun?.color ?? '#111827',
    align: firstParagraph?.align ?? 'left',
  }
}

/** 把用户的样式改动写到段落对齐与每个文本 run 上,未改的字段保持原样。 */
function applyTextStyle(doc: Document, txBody: Element, style: PptxTextStyle): void {
  const paragraphs = Array.from(txBody.children).filter((el) => el.localName === 'p')
  const fontSize =
    typeof style.fontSizePt === 'number' && Number.isFinite(style.fontSizePt)
      ? Math.max(1, Math.min(400, style.fontSizePt))
      : null
  const color =
    typeof style.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(style.color)
      ? style.color.slice(1).toUpperCase()
      : null
  const align =
    style.align === 'center'
      ? 'ctr'
      : style.align === 'right'
        ? 'r'
        : style.align === 'justify'
          ? 'just'
          : style.align === 'left'
            ? 'l'
            : null

  for (const paragraph of paragraphs) {
    if (align) {
      let pPr = Array.from(paragraph.children).find((el) => el.localName === 'pPr')
      if (!pPr) {
        pPr = doc.createElementNS(A_NS, 'a:pPr')
        paragraph.insertBefore(pPr, paragraph.firstChild)
      }
      pPr.setAttribute('algn', align)
    }
    for (const run of Array.from(paragraph.children)) {
      if (run.localName !== 'r') continue
      let rPr = Array.from(run.children).find((el) => el.localName === 'rPr')
      if (!rPr) {
        rPr = doc.createElementNS(A_NS, 'a:rPr')
        run.insertBefore(rPr, run.firstChild)
      }
      if (fontSize !== null) rPr.setAttribute('sz', String(Math.round(fontSize * 100)))
      if (typeof style.bold === 'boolean') rPr.setAttribute('b', style.bold ? '1' : '0')
      if (typeof style.italic === 'boolean') rPr.setAttribute('i', style.italic ? '1' : '0')
      if (typeof style.underline === 'boolean') {
        rPr.setAttribute('u', style.underline ? 'sng' : 'none')
      }
      if (color) {
        for (const child of Array.from(rPr.children)) {
          if (
            child.localName === 'solidFill' ||
            child.localName === 'gradFill' ||
            child.localName === 'noFill' ||
            child.localName === 'pattFill' ||
            child.localName === 'blipFill' ||
            child.localName === 'grpFill'
          ) {
            rPr.removeChild(child)
          }
        }
        const solidFill = doc.createElementNS(A_NS, 'a:solidFill')
        const srgbClr = doc.createElementNS(A_NS, 'a:srgbClr')
        srgbClr.setAttribute('val', color)
        solidFill.appendChild(srgbClr)
        const laterNames = new Set([
          'effectLst',
          'effectDag',
          'highlight',
          'uLnTx',
          'uLn',
          'uFillTx',
          'uFill',
          'latin',
          'ea',
          'cs',
          'sym',
          'hlinkClick',
          'hlinkMouseOver',
          'rtl',
          'extLst',
        ])
        const before = Array.from(rPr.children).find((el) => laterNames.has(el.localName))
        if (before) rPr.insertBefore(solidFill, before)
        else rPr.appendChild(solidFill)
      }
    }
  }
}

function shapeText(shape: PptxTextShape): string {
  return shape.paragraphs
    .map((paragraph) => paragraph.runs.map((run) => run.text).join(''))
    .join('\n')
}

function isTextShape(shape: PptxVisualSlide['shapes'][number]): shape is PptxTextShape {
  return shape.kind === 'text'
}

let zipPromise: ReturnType<typeof importZip> | null = null
async function importZip() {
  const mod = await import('jszip')
  return mod.default
}
function loadZip() {
  zipPromise ??= importZip()
  return zipPromise
}

function parseXml(xml: string): Document | null {
  if (typeof DOMParser === 'undefined') return null
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  const errors = Array.from(doc.getElementsByTagName('*')).filter(
    (el) => el.localName === 'parsererror',
  )
  return errors.length > 0 ? null : doc
}

function descendants(root: Element | Document, localName: string): Element[] {
  return Array.from(root.getElementsByTagName('*')).filter((el) => el.localName === localName)
}

function directChildren(root: Element, localName: string): Element[] {
  return Array.from(root.children).filter((el) => el.localName === localName)
}

function serializeXml(doc: Document, originalXml: string): string {
  const serialized = new XMLSerializer().serializeToString(doc)
  const declaration = /^<\?xml[^>]*\?>/.exec(originalXml.trimStart())?.[0]
  if (declaration && !serialized.trimStart().startsWith('<?xml')) {
    return `${declaration}\n${serialized}`
  }
  return serialized
}

function rewriteParagraphTexts(doc: Document, txBody: Element, text: string): void {
  const desired = text.split('\n')
  const existing = Array.from(txBody.children).filter((el) => el.localName === 'p')
  const template = (existing[0] ?? existing[existing.length - 1] ?? null)?.cloneNode(
    true,
  ) as Element | null

  const ensureParagraph = (): Element => {
    if (template) {
      const cloned = template.cloneNode(true) as Element
      txBody.appendChild(cloned)
      return cloned
    }
    const created = doc.createElementNS(A_NS, 'a:p')
    txBody.appendChild(created)
    return created
  }

  if (existing.length === 0 && desired.length > 0) {
    existing.push(ensureParagraph())
  }

  for (let index = 0; index < desired.length; index += 1) {
    const paragraph = existing[index] ?? ensureParagraph()
    if (!existing[index]) existing.push(paragraph)
    const line = desired[index] ?? ''
    const firstRun = Array.from(paragraph.children).find((el) => el.localName === 'r')
    const runProps = firstRun
      ? (Array.from(firstRun.children)
          .find((el) => el.localName === 'rPr')
          ?.cloneNode(true) as Element | undefined)
      : undefined

    for (const child of Array.from(paragraph.children)) {
      if (child.localName === 'r' || child.localName === 'br' || child.localName === 'fld') {
        paragraph.removeChild(child)
      }
    }

    if (line.length > 0) {
      const run = doc.createElementNS(A_NS, 'a:r')
      if (runProps) run.appendChild(runProps.cloneNode(true))
      const textEl = doc.createElementNS(A_NS, 'a:t')
      // 仅在首尾有空白的段落实写 xml:space="preserve"，普通文本保持与常见生成器一致的 <a:t> 形态。
      if (/^\s|\s$/.test(line)) textEl.setAttribute('xml:space', 'preserve')
      textEl.textContent = line
      run.appendChild(textEl)
      paragraph.appendChild(run)
    }
  }

  for (let index = desired.length; index < existing.length; index += 1) {
    const extra = existing[index]
    if (extra?.parentNode === txBody) txBody.removeChild(extra)
  }
}

/**
 * 从 pptx 中提取可编辑的文本形状（每张幻灯片的 `<p:sp>` 文本与段落），
 * 与 `pptx-visual-parser` 共用同一份解析器，避免出现第二套演示文稿判型。
 */
export async function extractPptxEditorSeed(buffer: ArrayBuffer): Promise<PptxEditorSeed> {
  let deck
  try {
    deck = await parsePptxVisual(buffer)
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
  if (deck.slides.length === 0) return { slides: [], reason: 'no-slides' }
  const slides: PptxEditableSlide[] = deck.slides.map((slide) => {
    let textOrdinal = 0
    let tableOrdinal = 0
    const blocks: PptxEditableTextBlock[] = []
    const tables: PptxEditableTable[] = []
    for (const shape of slide.shapes) {
      if (isTextShape(shape)) {
        if (typeof shape.sourceIndex !== 'number') continue
        textOrdinal += 1
        blocks.push({
          id: `${slide.index}:${shape.sourceIndex}`,
          slideIndex: slide.index,
          sourceIndex: shape.sourceIndex,
          name: shape.name?.trim() || `文本 ${textOrdinal}`,
          text: shapeText(shape),
          paragraphCount: shape.paragraphs.length,
          style: blockStyle(shape),
        })
        continue
      }
      if (shape.kind !== 'table' || typeof shape.sourceIndex !== 'number') continue
      tableOrdinal += 1
      const cellTexts = shape.cellTexts ?? shape.rows
      const rowCount = cellTexts.length
      const colCount = cellTexts.reduce((max, row) => Math.max(max, row.length), 0)
      const tableId = `${slide.index}:${shape.sourceIndex}`
      const cells: PptxEditableTableCell[] = []
      cellTexts.forEach((row, rowIndex) => {
        row.forEach((text, colIndex) => {
          cells.push({
            id: `${tableId}:${rowIndex}:${colIndex}`,
            tableId,
            slideIndex: slide.index,
            sourceIndex: shape.sourceIndex as number,
            row: rowIndex,
            col: colIndex,
            rowCount,
            colCount,
            name: `第 ${rowIndex + 1} 行第 ${colIndex + 1} 列`,
            text,
          })
        })
      })
      tables.push({
        id: tableId,
        slideIndex: slide.index,
        sourceIndex: shape.sourceIndex,
        name: shape.name?.trim() || `表格 ${tableOrdinal}`,
        rowCount,
        colCount,
        cells,
      })
    }
    const firstLine = blocks[0]?.text
      .split('\n')
      .find((line) => line.trim())
      ?.trim()
    return {
      index: slide.index,
      title: firstLine || `第 ${slide.index} 张`,
      blocks,
      tables,
      notes: slide.notes,
      otherShapeCount: slide.shapes.filter(
        (shape) => shape.kind !== 'text' && shape.kind !== 'table',
      ).length,
    }
  })
  return { slides }
}

/**
 * 把文本框与表格单元格编辑写回 pptx：保留段落属性与首个 run 的字体样式，
 * 不重写图片/版式等其他包内容。
 */
export async function patchPptxEdits(
  buffer: ArrayBuffer,
  edits: PptxContentEdits,
): Promise<PptxPatchResult> {
  const textEdits = edits.textEdits ?? []
  const cellEdits = edits.cellEdits ?? []
  const totalEdits = textEdits.length + cellEdits.length
  if (totalEdits === 0) return { bytes: new Uint8Array(buffer), changed: 0 }
  let deck
  try {
    deck = await parsePptxVisual(buffer)
  } catch {
    return { changed: 0, reason: 'zip-failed' }
  }
  if (deck.slides.length === 0) return { changed: 0, reason: 'no-slides' }

  let JSZipCtor: typeof JSZip
  try {
    JSZipCtor = await loadZip()
  } catch {
    return { changed: 0, reason: 'zip-failed' }
  }
  let zip: JSZip
  try {
    zip = await JSZipCtor.loadAsync(buffer)
  } catch {
    return { changed: 0, reason: 'zip-failed' }
  }

  const slidesByIndex = new Map(deck.slides.map((slide) => [slide.index, slide]))
  const textBySlide = new Map<number, PptxTextEdit[]>()
  for (const edit of textEdits) {
    const list = textBySlide.get(edit.slideIndex) ?? []
    list.push(edit)
    textBySlide.set(edit.slideIndex, list)
  }
  const cellBySlide = new Map<number, PptxTableCellEdit[]>()
  for (const edit of cellEdits) {
    const list = cellBySlide.get(edit.slideIndex) ?? []
    list.push(edit)
    cellBySlide.set(edit.slideIndex, list)
  }
  const slideIndexes = new Set<number>([...textBySlide.keys(), ...cellBySlide.keys()])

  const dirtyPaths = new Set<string>()
  for (const slideIndex of slideIndexes) {
    const slide = slidesByIndex.get(slideIndex)
    if (!slide?.slidePath) return { changed: 0, reason: 'slide-missing' }
    const entry = zip.file(slide.slidePath)
    if (!entry) return { changed: 0, reason: 'slide-missing' }
    const xml = await entry.async('string')
    const doc = parseXml(xml)
    if (!doc) return { changed: 0, reason: 'xml-failed' }

    const slideTextEdits = textBySlide.get(slideIndex) ?? []
    if (slideTextEdits.length > 0) {
      const spElements = descendants(doc.documentElement, 'sp')
      for (const edit of slideTextEdits) {
        const sp = spElements[edit.sourceIndex]
        if (!sp) return { changed: 0, reason: 'slide-missing' }
        const txBody = directChildren(sp, 'txBody')[0]
        if (!txBody) return { changed: 0, reason: 'xml-failed' }
        rewriteParagraphTexts(doc, txBody, edit.text)
        if (edit.style) applyTextStyle(doc, txBody, edit.style)
      }
    }

    const slideCellEdits = cellBySlide.get(slideIndex) ?? []
    if (slideCellEdits.length > 0) {
      const frames = descendants(doc.documentElement, 'graphicFrame')
      for (const edit of slideCellEdits) {
        const frame = frames[edit.sourceIndex]
        if (!frame) return { changed: 0, reason: 'table-missing' }
        const table = descendants(frame, 'tbl')[0]
        if (!table) return { changed: 0, reason: 'table-missing' }
        const tr = directChildren(table, 'tr')[edit.row]
        if (!tr) return { changed: 0, reason: 'cell-missing' }
        const tc = directChildren(tr, 'tc')[edit.col]
        if (!tc) return { changed: 0, reason: 'cell-missing' }
        const txBody = directChildren(tc, 'txBody')[0]
        if (!txBody) return { changed: 0, reason: 'cell-missing' }
        rewriteParagraphTexts(doc, txBody, edit.text)
      }
    }

    zip.file(slide.slidePath, serializeXml(doc, xml))
    dirtyPaths.add(slide.slidePath)
  }

  if (dirtyPaths.size === 0) return { changed: 0, reason: 'slide-missing' }
  try {
    const bytes = await zip.generateAsync({
      type: 'uint8array',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    })
    return { bytes, changed: totalEdits }
  } catch {
    return { changed: 0, reason: 'zip-failed' }
  }
}

/** 仅写回文本框文本的兼容入口，复用同一份写回实现。 */
export async function patchPptxText(
  buffer: ArrayBuffer,
  edits: readonly PptxTextEdit[],
): Promise<PptxPatchResult> {
  return patchPptxEdits(buffer, { textEdits: edits })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
