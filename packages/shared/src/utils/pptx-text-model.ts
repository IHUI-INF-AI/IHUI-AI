// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PPTX 纯文本级读写（无 DOM 环境，RN 办公编辑底座，2026-12-30 立）。
 *
 * 与 pptx-revision 的完整 DOM 编辑器互补：Web 端用 DOMParser 做全量样式/表格/图片编辑；
 * 移动端（Hermes，无 DOMParser）无法运行 DOM 版，这里只做文本块读取与文本改写——
 * 直接基于 JSZip + 字符串替换修改 slide XML，不触碰样式、版式、图片与关系。
 *
 * sourceIndex 口径与 pptx-revision 完全一致：该页文档顺序中第几个 `<p:sp>`（0 基，含无文本形状）。
 */

import type JSZip from 'jszip'
import { parseOfficeImageDataUrl } from './office-image'
import { type PptxChartData, type PptxChartType } from './pptx-chart'
import {
  extractPptxEditorSeed,
  patchPptxEdits,
  patchPptxText,
  type PptxDeckSlide,
  type PptxSlideRichTextEdit,
  type PptxSlideTextStyleEdit,
  type PptxTableCellStyle,
  type PptxTimelineEditItem,
} from './pptx-revision'

export type PptxTextSeedReason = 'not-pptx' | 'zip-failed' | 'no-slides'

export interface PptxTextSeedBlock {
  /** 该页内第几个 `<p:sp>`（0 基，与 Web 端 pptx-revision 的 sourceIndex 同口径）。 */
  readonly sourceIndex: number
  readonly text: string
}

export interface PptxTextSeedTableCell {
  readonly row: number
  readonly col: number
  readonly text: string
}

export interface PptxTextSeedTable {
  /** 该页内第几个 `<p:graphicFrame>`（0 基，与 Web 端 pptx-revision 的 cellEdits.sourceIndex 同口径）。 */
  readonly sourceIndex: number
  readonly cells: readonly PptxTextSeedTableCell[]
}

export interface PptxTextSeedSlide {
  readonly slideIndex: number
  readonly blocks: readonly PptxTextSeedBlock[]
  readonly tables: readonly PptxTextSeedTable[]
}

export interface PptxTextSeed {
  readonly slides: readonly PptxTextSeedSlide[]
  readonly reason?: PptxTextSeedReason
}

export interface PptxTextBlockEdit {
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly text: string
}

export type PptxTextPatchReason = PptxTextSeedReason | 'slide-missing' | 'shape-missing'

export interface PptxTextPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxTextPatchReason
  readonly changedBlocks?: number
}

export interface PptxTableCellEdit {
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly row: number
  readonly col: number
  readonly text: string
}

export type PptxCellPatchReason =
  PptxTextSeedReason | 'slide-missing' | 'table-missing' | 'cell-missing'

export interface PptxCellPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxCellPatchReason
  readonly changedCells?: number
}

const P = '(?:[A-Za-z0-9_]+:)?'

function toArrayBuffer(data: Uint8Array): ArrayBuffer {
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer
}

function editorSeedReason(reason: string | undefined): PptxTextSeedReason | undefined {
  if (!reason) return undefined
  return reason === 'zip-failed' ? 'not-pptx' : (reason as PptxTextSeedReason)
}

function escapeXmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function normalizeZipPath(path: string): string {
  const parts: string[] = []
  for (const part of path.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') parts.pop()
    else parts.push(part)
  }
  return parts.join('/')
}

/** 按 presentation.xml 的 sldIdLst 顺序解析幻灯片路径；缺关系时回退按文件名序号排序。 */
async function resolveSlidePaths(zip: JSZip): Promise<string[]> {
  const paths: string[] = []
  const presentation = zip.file('ppt/presentation.xml')
  const rels = zip.file('ppt/_rels/presentation.xml.rels')
  if (presentation && rels) {
    const presentationXml = await presentation.async('string')
    const relsXml = await rels.async('string')
    const targets = new Map<string, string>()
    for (const match of relsXml.matchAll(/<Relationship\b[^>]*>/g)) {
      const tag = match[0]
      const id = /\bId="([^"]+)"/.exec(tag)?.[1]
      const target = /\bTarget="([^"]+)"/.exec(tag)?.[1]
      if (id && target) targets.set(id, target.replace(/&amp;/g, '&'))
    }
    const list =
      /<(?:(?:[A-Za-z0-9_]+):)?sldIdLst\b[^>]*>([\s\S]*?)<\/(?:(?:[A-Za-z0-9_]+):)?sldIdLst>/.exec(
        presentationXml,
      )?.[1] ?? ''
    for (const match of list.matchAll(/<(?:(?:[A-Za-z0-9_]+):)?sldId\b[^>]*\/?>/g)) {
      const tag = match[0]
      const rid = /\br:id="([^"]+)"/.exec(tag)?.[1]
      const target = rid ? targets.get(rid) : undefined
      if (!target) continue
      const path = normalizeZipPath(target.startsWith('/') ? target.slice(1) : `ppt/${target}`)
      if (zip.file(path)) paths.push(path)
    }
  }
  if (paths.length > 0) return paths
  return Object.keys(zip.files)
    .map((name) => ({ name, match: /^ppt\/slides\/slide(\d+)\.xml$/.exec(name) }))
    .filter((item): item is { name: string; match: RegExpExecArray } => item.match !== null)
    .sort((a, b) => Number(a.match[1]) - Number(b.match[1]))
    .map((item) => item.name)
}

interface ShapeSpan {
  readonly start: number
  readonly end: number
  readonly block: string
}

function listTagSpans(xml: string, tag: string): ShapeSpan[] {
  const spans: ShapeSpan[] = []
  const re = new RegExp(
    `<${P}${tag}\\b[^>]*\\/>|<${P}${tag}\\b[^>]*>[\\s\\S]*?<\\/${P}${tag}>`,
    'g',
  )
  for (const match of xml.matchAll(re)) {
    if (match.index === undefined) continue
    spans.push({ start: match.index, end: match.index + match[0].length, block: match[0] })
  }
  return spans
}

function listShapeSpans(xml: string): ShapeSpan[] {
  return listTagSpans(xml, 'sp')
}

interface TxBodySpan {
  readonly index: number
  readonly length: number
  readonly openTag: string
  readonly body: string
  readonly closeTag: string
}

function findTxBody(block: string): TxBodySpan | null {
  const match = new RegExp(`<${P}txBody\\b[^>]*>[\\s\\S]*?<\\/${P}txBody>`).exec(block)
  if (!match || match.index === undefined) return null
  const whole = match[0]
  const openEnd = whole.indexOf('>') + 1
  const closeStart = whole.lastIndexOf('</')
  if (openEnd <= 0 || closeStart < openEnd) return null
  return {
    index: match.index,
    length: whole.length,
    openTag: whole.slice(0, openEnd),
    body: whole.slice(openEnd, closeStart),
    closeTag: whole.slice(closeStart),
  }
}

function listParagraphs(body: string): string[] {
  const paragraphs: string[] = []
  const re = new RegExp(`<${P}p\\b[^>]*\\/>|<${P}p\\b[^>]*>[\\s\\S]*?<\\/${P}p>`, 'g')
  for (const match of body.matchAll(re)) paragraphs.push(match[0])
  return paragraphs
}

interface ParagraphParts {
  readonly attrs: string
  readonly pPr: string
  readonly rPr: string
  readonly endParaRPr: string
}

function paragraphParts(paragraphXml: string): ParagraphParts {
  const open = new RegExp(`^<${P}p\\b([^>]*?)(\\/?)>`).exec(paragraphXml)
  const attrs = (open?.[1] ?? '').replace(/\/$/, '')
  let inner = ''
  if (open && open[2] !== '/') {
    const openEnd = paragraphXml.indexOf('>') + 1
    const closeStart = paragraphXml.lastIndexOf('</')
    if (closeStart > openEnd) inner = paragraphXml.slice(openEnd, closeStart)
  }
  const pPr =
    new RegExp(`<${P}pPr\\b[^>]*\\/>|<${P}pPr\\b[^>]*>[\\s\\S]*?<\\/${P}pPr>`).exec(inner)?.[0] ??
    ''
  const endParaRPr =
    new RegExp(
      `<${P}endParaRPr\\b[^>]*\\/>|<${P}endParaRPr\\b[^>]*>[\\s\\S]*?<\\/${P}endParaRPr>`,
    ).exec(inner)?.[0] ?? ''
  const firstRun = new RegExp(`<${P}r\\b[^>]*>[\\s\\S]*?<\\/${P}r>`).exec(inner)?.[0] ?? ''
  const rPr = firstRun
    ? (new RegExp(`<${P}rPr\\b[^>]*\\/>|<${P}rPr\\b[^>]*>[\\s\\S]*?<\\/${P}rPr>`).exec(
        firstRun,
      )?.[0] ?? '')
    : ''
  return { attrs, pPr, rPr, endParaRPr }
}

function buildParagraph(parts: ParagraphParts, line: string): string {
  const preserve = /^\s|\s$/.test(line) ? ' xml:space="preserve"' : ''
  const run =
    line.length > 0 ? `<a:r>${parts.rPr}<a:t${preserve}>${escapeXmlText(line)}</a:t></a:r>` : ''
  return `<a:p${parts.attrs}>${parts.pPr}${run}${parts.endParaRPr}</a:p>`
}

/** 与 Web 端 rewriteParagraphTexts 同语义：按换行拆段、复用首段/首 run 的样式模板、多余段删除。 */
function rewriteShapeBody(body: string, text: string): string {
  const desired = text.split('\n')
  const paragraphs = listParagraphs(body)
  const firstP = body.search(new RegExp(`<${P}p\\b`))
  const prefix = firstP >= 0 ? body.slice(0, firstP) : body
  const parts = paragraphs.map(paragraphParts)
  const template = parts[0] ?? { attrs: '', pPr: '', rPr: '', endParaRPr: '' }
  const output = desired.map((line, index) => buildParagraph(parts[index] ?? template, line))
  return prefix + output.join('')
}

/** 读取 PPTX 每页的可编辑文本块：直接复用共享 pptx-revision 引擎。 */
export async function extractPptxTextSeed(data: Uint8Array): Promise<PptxTextSeed> {
  try {
    const buffer = data.buffer.slice(
      data.byteOffset,
      data.byteOffset + data.byteLength,
    ) as ArrayBuffer
    const seed = await extractPptxEditorSeed(buffer)
    if (seed.reason) {
      return { slides: [], reason: seed.reason === 'zip-failed' ? 'not-pptx' : seed.reason }
    }
    const slides: PptxTextSeedSlide[] = seed.slides.map((slide, slideIndex) => ({
      slideIndex,
      blocks: slide.blocks.map((block) => ({ sourceIndex: block.sourceIndex, text: block.text })),
      tables: slide.tables.map((table) => ({
        sourceIndex: table.sourceIndex,
        cells: table.cells.map((cell) => ({ row: cell.row, col: cell.col, text: cell.text })),
      })),
    }))
    return slides.length > 0 ? { slides } : { slides: [], reason: 'no-slides' }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 按 slideIndex + sourceIndex 改写 PPTX 文本块并生成新的 pptx 字节（无 DOM 环境）。 */
export async function patchPptxTextBlocks(
  data: Uint8Array,
  edits: readonly PptxTextBlockEdit[],
): Promise<PptxTextPatchResult> {
  if (edits.length === 0) return { bytes: data, changedBlocks: 0 }
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { bytes: null, reason: 'not-pptx' }
  }
  let slidePaths: string[]
  try {
    slidePaths = await resolveSlidePaths(zip)
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
  if (slidePaths.length === 0) return { bytes: null, reason: 'no-slides' }
  try {
    for (const edit of edits) {
      if (
        !Number.isInteger(edit.slideIndex) ||
        edit.slideIndex < 0 ||
        edit.slideIndex >= slidePaths.length
      ) {
        return { bytes: null, reason: 'slide-missing' }
      }
      const entry = zip.file(slidePaths[edit.slideIndex]!)
      if (!entry) return { bytes: null, reason: 'slide-missing' }
      const xml = await entry.async('string')
      const spans = listShapeSpans(xml)
      const span =
        Number.isInteger(edit.sourceIndex) && edit.sourceIndex >= 0
          ? spans[edit.sourceIndex]
          : undefined
      if (!span) return { bytes: null, reason: 'shape-missing' }
    }
    const buffer = data.buffer.slice(
      data.byteOffset,
      data.byteOffset + data.byteLength,
    ) as ArrayBuffer
    const result = await patchPptxText(
      buffer,
      edits.map((edit) => ({ ...edit, slideIndex: edit.slideIndex + 1 })),
    )
    if (!result.bytes) {
      const reason =
        result.reason === 'zip-failed' || result.reason === 'slide-missing'
          ? result.reason
          : 'not-pptx'
      return { bytes: null, reason }
    }
    return { bytes: result.bytes, changedBlocks: result.changed }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

function rewriteTableCell(
  frameBlock: string,
  row: number,
  col: number,
  text: string,
): string | null {
  const tableMatch = new RegExp(`<${P}tbl\\b[^>]*>[\\s\\S]*?<\\/${P}tbl>`).exec(frameBlock)
  if (!tableMatch || tableMatch.index === undefined) return null
  const table = tableMatch[0]
  const rows = listTagSpans(table, 'tr')
  const targetRow = Number.isInteger(row) && row >= 0 ? rows[row] : undefined
  if (!targetRow) return null
  const cols = listTagSpans(targetRow.block, 'tc')
  const targetCell = Number.isInteger(col) && col >= 0 ? cols[col] : undefined
  if (!targetCell) return null
  const tx = findTxBody(targetCell.block)
  if (!tx) return null
  const nextCell =
    targetCell.block.slice(0, tx.index) +
    tx.openTag +
    rewriteShapeBody(tx.body, text) +
    tx.closeTag +
    targetCell.block.slice(tx.index + tx.length)
  const nextRow =
    targetRow.block.slice(0, targetCell.start) + nextCell + targetRow.block.slice(targetCell.end)
  const nextTable = table.slice(0, targetRow.start) + nextRow + table.slice(targetRow.end)
  return (
    frameBlock.slice(0, tableMatch.index) +
    nextTable +
    frameBlock.slice(tableMatch.index + table.length)
  )
}

/** 按 slideIndex + graphicFrame/sourceIndex + row/col 改写 PPTX 表格单元格文本（无 DOM 环境）。 */
export async function patchPptxTableCells(
  data: Uint8Array,
  edits: readonly PptxTableCellEdit[],
): Promise<PptxCellPatchResult> {
  if (edits.length === 0) return { bytes: data, changedCells: 0 }
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { bytes: null, reason: 'not-pptx' }
  }
  let slidePaths: string[]
  try {
    slidePaths = await resolveSlidePaths(zip)
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
  if (slidePaths.length === 0) return { bytes: null, reason: 'no-slides' }
  try {
    for (const edit of edits) {
      if (
        !Number.isInteger(edit.slideIndex) ||
        edit.slideIndex < 0 ||
        edit.slideIndex >= slidePaths.length
      ) {
        return { bytes: null, reason: 'slide-missing' }
      }
      const entry = zip.file(slidePaths[edit.slideIndex]!)
      if (!entry) return { bytes: null, reason: 'slide-missing' }
      const xml = await entry.async('string')
      const frames = listTagSpans(xml, 'graphicFrame')
      const frame =
        Number.isInteger(edit.sourceIndex) && edit.sourceIndex >= 0
          ? frames[edit.sourceIndex]
          : undefined
      if (!frame) return { bytes: null, reason: 'table-missing' }
      const cells = rewriteTableCell(frame.block, edit.row, edit.col, edit.text)
      if (cells === null) return { bytes: null, reason: 'cell-missing' }
    }
    const buffer = data.buffer.slice(
      data.byteOffset,
      data.byteOffset + data.byteLength,
    ) as ArrayBuffer
    const result = await patchPptxEdits(buffer, {
      cellEdits: edits.map((edit) => ({ ...edit, slideIndex: edit.slideIndex + 1 })),
    })
    if (!result.bytes) {
      const reason =
        result.reason === 'zip-failed' ||
        result.reason === 'slide-missing' ||
        result.reason === 'table-missing' ||
        result.reason === 'cell-missing'
          ? result.reason
          : 'not-pptx'
      return { bytes: null, reason }
    }
    return { bytes: result.bytes, changedCells: result.changed }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export interface PptxTextBoxAppend {
  readonly slideIndex: number
  readonly text: string
  /** 文本框位置与尺寸（单位 EMU，1 英寸 = 914400）；不传时默认距左/上各 1 英寸、宽 4 英寸、高 1 英寸。 */
  readonly x?: number
  readonly y?: number
  readonly width?: number
  readonly height?: number
  /** 字号（磅），默认 18。 */
  readonly fontSizePt?: number
}

export type PptxTextBoxAppendReason = PptxTextSeedReason | 'slide-missing' | 'no-sp-tree'

export interface PptxTextBoxAppendResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxTextBoxAppendReason
  readonly addedBoxes?: number
}

/** 在指定页追加文本框：校验后委托共享引擎的整稿文本框追加计划。 */
export async function appendPptxTextBoxes(
  data: Uint8Array,
  boxes: readonly PptxTextBoxAppend[],
): Promise<PptxTextBoxAppendResult> {
  if (boxes.length === 0) return { bytes: data, addedBoxes: 0 }
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    const cx = seed.cx ?? 12192000
    const cy = seed.cy ?? 6858000
    const bySlide = new Map<
      number,
      {
        text: string
        style: { fontSizePt: number }
        box: { x: number; y: number; w: number; h: number }
      }[]
    >()
    for (const box of boxes) {
      if (!Number.isInteger(box.slideIndex) || box.slideIndex < 0 || box.slideIndex >= count) {
        return { bytes: null, reason: 'slide-missing' }
      }
      const fontSizePt = Math.max(6, Math.min(96, Math.round(box.fontSizePt ?? 18)))
      const list = bySlide.get(box.slideIndex) ?? []
      list.push({
        text: box.text,
        style: { fontSizePt },
        box: {
          x: (box.x ?? 914400) / cx,
          y: (box.y ?? 914400) / cy,
          w: (box.width ?? 3657600) / cx,
          h: (box.height ?? 914400) / cy,
        },
      })
      bySlide.set(box.slideIndex, list)
    }
    const deck = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(bySlide.has(slideIndex) ? { addedTextBoxes: bySlide.get(slideIndex) } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      return {
        bytes: null,
        reason: result.reason === 'slide-missing' ? 'slide-missing' : 'zip-failed',
      }
    }
    return { bytes: result.bytes, addedBoxes: boxes.length }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export interface PptxShapeRemoveEdit {
  readonly slideIndex: number
  readonly sourceIndex: number
}

export type PptxShapeRemoveReason = PptxTextSeedReason | 'slide-missing' | 'shape-missing'

export interface PptxShapeRemoveResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxShapeRemoveReason
  readonly removedShapes?: number
}

/** 按 slideIndex + sourceIndex 删除形状：校验后委托共享引擎的整稿删除计划。 */
export async function removePptxShapes(
  data: Uint8Array,
  edits: readonly PptxShapeRemoveEdit[],
): Promise<PptxShapeRemoveResult> {
  if (edits.length === 0) return { bytes: data, removedShapes: 0 }
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    const keys = new Set<string>()
    const deletedTextBySlide = new Map<number, Set<number>>()
    const deletedShapeBySlide = new Map<number, Set<number>>()
    for (const edit of edits) {
      if (!Number.isInteger(edit.slideIndex) || edit.slideIndex < 0 || edit.slideIndex >= count) {
        return { bytes: null, reason: 'slide-missing' }
      }
      if (!Number.isInteger(edit.sourceIndex) || edit.sourceIndex < 0) {
        return { bytes: null, reason: 'shape-missing' }
      }
      const slide = seed.slides[edit.slideIndex]!
      const block = slide.blocks.find((item) => item.sourceIndex === edit.sourceIndex)
      const shape = block
        ? undefined
        : slide.shapes.find((item) => item.sourceIndex === edit.sourceIndex)
      if (!block && !shape) return { bytes: null, reason: 'shape-missing' }
      keys.add(`${edit.slideIndex}:${edit.sourceIndex}`)
      if (block) {
        const set = deletedTextBySlide.get(edit.slideIndex) ?? new Set<number>()
        set.add(edit.sourceIndex)
        deletedTextBySlide.set(edit.slideIndex, set)
      } else {
        const set = deletedShapeBySlide.get(edit.slideIndex) ?? new Set<number>()
        set.add(edit.sourceIndex)
        deletedShapeBySlide.set(edit.slideIndex, set)
      }
    }
    const deck = seed.slides.map((slide, slideIndex) => {
      const texts = deletedTextBySlide.get(slideIndex)
      const shapes = deletedShapeBySlide.get(slideIndex)
      return {
        kind: 'keep' as const,
        sourceIndex: slide.index,
        ...(texts ? { deletedTextSources: Array.from(texts) } : {}),
        ...(shapes ? { deletedShapeSources: Array.from(shapes) } : {}),
      }
    })
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      return {
        bytes: null,
        reason: result.reason === 'slide-missing' ? 'slide-missing' : 'zip-failed',
      }
    }
    return { bytes: result.bytes, removedShapes: keys.size }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxSlideReorderReason = PptxTextSeedReason | 'slide-missing'

export interface PptxSlideReorderResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxSlideReorderReason
  readonly reordered?: boolean
}

/**
 * 按 `order` 重排幻灯片（`order` 为原 0 基页序的完整排列，如 `[2, 0, 1]`）。
 * 只重写 presentation.xml 的 sldIdLst 顺序，不改动各页内容与关系。
 */
export async function reorderPptxSlides(
  data: Uint8Array,
  order: readonly number[],
): Promise<PptxSlideReorderResult> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    if (order.length !== count) return { bytes: null, reason: 'slide-missing' }
    const seen = new Set<number>()
    for (const index of order) {
      if (!Number.isInteger(index) || index < 0 || index >= count || seen.has(index)) {
        return { bytes: null, reason: 'slide-missing' }
      }
      seen.add(index)
    }
    if (order.every((value, index) => value === index)) {
      return { bytes: data, reordered: false }
    }
    const result = await patchPptxEdits(toArrayBuffer(data), {
      deck: order.map((sourceIndex) => ({ kind: 'keep' as const, sourceIndex: sourceIndex + 1 })),
    })
    if (!result.bytes) {
      return {
        bytes: null,
        reason: result.reason === 'slide-missing' ? 'slide-missing' : 'zip-failed',
      }
    }
    return { bytes: result.bytes, reordered: true }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxSlideDuplicateReason = PptxTextSeedReason | 'slide-missing'

export interface PptxSlideDuplicateResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxSlideDuplicateReason
  /** 新页在演示文稿中的页码（0 基，追加在末尾）。 */
  readonly newSlideIndex?: number
}

/** 复制指定页并在末尾追加同内容新页：复制 slide XML 及其 rels，并登记 presentation 关系、content-types 与 sldIdLst。 */
export async function duplicatePptxSlide(
  data: Uint8Array,
  slideIndex: number,
): Promise<PptxSlideDuplicateResult> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    if (!Number.isInteger(slideIndex) || slideIndex < 0 || slideIndex >= count) {
      return { bytes: null, reason: 'slide-missing' }
    }
    const deck: PptxDeckSlide[] = seed.slides.map((slide) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
    }))
    deck.push({ kind: 'copy', sourceIndex: slideIndex + 1 })
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      return {
        bytes: null,
        reason: result.reason === 'slide-missing' ? 'slide-missing' : 'zip-failed',
      }
    }
    return { bytes: result.bytes, newSlideIndex: count }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxSlideRemoveReason = PptxTextSeedReason | 'slide-missing' | 'last-slide'

export interface PptxSlideRemoveResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxSlideRemoveReason
  readonly removedSlideIndex?: number
}

/**
 * 删除指定页：从 presentation.xml 的 sldIdLst 摘掉该页条目、删除对应关系与
 * 幻灯片文件（含其 rels 与 content-types 覆盖项）。至少保留一页，否则返回 last-slide。
 */
export async function removePptxSlide(
  data: Uint8Array,
  slideIndex: number,
): Promise<PptxSlideRemoveResult> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    if (!Number.isInteger(slideIndex) || slideIndex < 0 || slideIndex >= count) {
      return { bytes: null, reason: 'slide-missing' }
    }
    if (count <= 1) return { bytes: null, reason: 'last-slide' }
    const deck = seed.slides
      .filter((slide) => slide.index !== slideIndex + 1)
      .map((slide) => ({ kind: 'keep' as const, sourceIndex: slide.index }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      return {
        bytes: null,
        reason: result.reason === 'slide-missing' ? 'slide-missing' : 'zip-failed',
      }
    }
    return { bytes: result.bytes, removedSlideIndex: slideIndex }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export interface PptxSlideAddResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxTextSeedReason | 'zip-failed'
  /** 新空白页在演示文稿中的页码（0 基，追加在末尾）。 */
  readonly newSlideIndex?: number
}

/**
 * 在演示文稿末尾新增一页空白幻灯片：复用共享引擎的空白页结构计划，
 * 沿用现有页的版式关系并登记演示文稿关系、content-types 与 sldIdLst 条目。
 */
export async function addPptxBlankSlide(data: Uint8Array): Promise<PptxSlideAddResult> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    const deck: PptxDeckSlide[] = seed.slides.map((slide) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
    }))
    deck.push({ kind: 'blank', title: '', body: '' })
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) return { bytes: null, reason: 'zip-failed' }
    return { bytes: result.bytes, newSlideIndex: count }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxTextStylePatchReason =
  PptxTextSeedReason | 'slide-missing' | 'shape-missing' | 'invalid-style'

/** 单个文本形状首个文字 run 的文字格式摘要。 */
export interface PptxTextStyleInfo {
  readonly sourceIndex: number
  /** 字号（磅）。 */
  readonly fontSizePt?: number
  /** 是否加粗（仅读取到显式 b 属性时给出）。 */
  readonly bold?: boolean
  /** 文字颜色 RGB 十六进制（不含 #，如 "FF0000"）。 */
  readonly color?: string
}

export interface PptxTextStyleSeedSlide {
  readonly slideIndex: number
  readonly shapes: readonly PptxTextStyleInfo[]
}

export interface PptxTextStyleSeed {
  readonly slides: readonly PptxTextStyleSeedSlide[]
  readonly reason?: PptxTextSeedReason
}

export interface PptxTextStyleEdit {
  readonly slideIndex: number
  readonly sourceIndex: number
  /** 字号（磅，1~400）；传 null 清除显式字号 */
  readonly fontSizePt?: number | null
  /** 是否加粗；传 null 清除加粗属性 */
  readonly bold?: boolean | null
  /** 文字颜色 RGB 十六进制（6 位）；传 null 清除颜色 */
  readonly color?: string | null
}

export interface PptxTextStylePatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxTextStylePatchReason
  readonly changedShapes?: number
}

/** 读取每页文本块的文字格式摘要（字号/加粗/颜色，取首个文字 run，复用共享编辑器种子）。 */
export async function extractPptxTextStyleSeed(data: Uint8Array): Promise<PptxTextStyleSeed> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { slides: [], reason: editorSeedReason(seed.reason) }
    if (seed.slides.length === 0) return { slides: [], reason: 'no-slides' }
    const slides: PptxTextStyleSeedSlide[] = seed.slides.map((slide, slideIndex) => {
      const shapes: PptxTextStyleInfo[] = []
      for (const block of [...slide.blocks].sort((a, b) => a.sourceIndex - b.sourceIndex)) {
        const explicit = block.richRuns?.[0]?.explicit
        if (!explicit) {
          shapes.push({ sourceIndex: block.sourceIndex })
          continue
        }
        shapes.push({
          sourceIndex: block.sourceIndex,
          ...(explicit.fontSizePt !== undefined ? { fontSizePt: explicit.fontSizePt } : {}),
          ...(explicit.bold !== undefined ? { bold: explicit.bold } : {}),
          ...(explicit.color !== undefined ? { color: explicit.color } : {}),
        })
      }
      return { slideIndex, shapes }
    })
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 改写指定文本形状内全部文字 run 的字号、加粗与颜色：校验后委托共享编辑器计划。 */
export async function patchPptxTextStyles(
  data: Uint8Array,
  edits: readonly PptxTextStyleEdit[],
): Promise<PptxTextStylePatchResult> {
  if (edits.length === 0) return { bytes: data, changedShapes: 0 }
  let seed
  try {
    seed = await extractPptxEditorSeed(toArrayBuffer(data))
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
  if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
  if (seed.slides.length === 0) return { bytes: null, reason: 'no-slides' }
  const bySlide = new Map<number, PptxSlideTextStyleEdit[]>()
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.slideIndex) ||
      edit.slideIndex < 0 ||
      edit.slideIndex >= seed.slides.length
    ) {
      return { bytes: null, reason: 'slide-missing' }
    }
    if (
      edit.fontSizePt !== undefined &&
      edit.fontSizePt !== null &&
      (!Number.isFinite(edit.fontSizePt) || edit.fontSizePt < 1 || edit.fontSizePt > 400)
    ) {
      return { bytes: null, reason: 'invalid-style' }
    }
    let color = edit.color
    if (color !== undefined && color !== null) {
      if (!/^[0-9A-Fa-f]{6}$/.test(color)) return { bytes: null, reason: 'invalid-style' }
      color = color.toUpperCase()
    }
    const list = bySlide.get(edit.slideIndex) ?? []
    list.push({
      sourceIndex: edit.sourceIndex,
      ...(edit.fontSizePt !== undefined ? { fontSizePt: edit.fontSizePt } : {}),
      ...(edit.bold !== undefined ? { bold: edit.bold } : {}),
      ...(color !== undefined ? { color } : {}),
    })
    bySlide.set(edit.slideIndex, list)
  }
  try {
    const deck: PptxDeckSlide[] = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(bySlide.has(slideIndex) ? { textStyleEdits: bySlide.get(slideIndex) } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      return { bytes: null, reason: (result.reason as PptxTextStylePatchReason) ?? 'zip-failed' }
    }
    return { bytes: result.bytes, changedShapes: edits.length }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

/** 单个文字 run 的格式摘要（按段落与 run 下标定位，支持局部富文本）。 */
export interface PptxRichTextRunInfo {
  readonly sourceIndex: number
  readonly paragraphIndex: number
  readonly runIndex: number
  readonly text: string
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
  readonly fontSizePt?: number
  /** 文字颜色 RGB 十六进制（不含 #）。 */
  readonly color?: string
  /** 字体名（latin/ea 的 typeface）。 */
  readonly fontFace?: string
}

export interface PptxRichTextSeedSlide {
  readonly slideIndex: number
  readonly runs: readonly PptxRichTextRunInfo[]
}

export interface PptxRichTextSeed {
  readonly slides: readonly PptxRichTextSeedSlide[]
  readonly reason?: PptxTextSeedReason
}

export interface PptxRichTextRunEdit {
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly paragraphIndex: number
  readonly runIndex: number
  readonly bold?: boolean | null
  readonly italic?: boolean | null
  readonly underline?: boolean | null
  readonly fontSizePt?: number | null
  readonly color?: string | null
  readonly fontFace?: string | null
}

export type PptxRichTextPatchReason =
  PptxTextSeedReason | 'slide-missing' | 'shape-missing' | 'run-missing' | 'invalid-style'

export interface PptxRichTextPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxRichTextPatchReason
  readonly changedRuns?: number
}

/** 读取每页全部文字 run 的格式（复用共享编辑器种子的富文本 run 明细）。 */
export async function extractPptxRichTextSeed(data: Uint8Array): Promise<PptxRichTextSeed> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { slides: [], reason: editorSeedReason(seed.reason) }
    if (seed.slides.length === 0) return { slides: [], reason: 'no-slides' }
    const slides: PptxRichTextSeedSlide[] = seed.slides.map((slide, slideIndex) => {
      const runs: PptxRichTextRunInfo[] = []
      for (const block of [...slide.blocks].sort((a, b) => a.sourceIndex - b.sourceIndex)) {
        for (const run of block.richRuns ?? []) {
          const explicit = run.explicit
          runs.push({
            sourceIndex: block.sourceIndex,
            paragraphIndex: run.paragraphIndex,
            runIndex: run.runIndex,
            text: run.text,
            ...(explicit.bold !== undefined ? { bold: explicit.bold } : {}),
            ...(explicit.italic !== undefined ? { italic: explicit.italic } : {}),
            ...(explicit.underline !== undefined ? { underline: explicit.underline } : {}),
            ...(explicit.fontSizePt !== undefined ? { fontSizePt: explicit.fontSizePt } : {}),
            ...(explicit.color !== undefined ? { color: explicit.color } : {}),
            ...(explicit.fontFace !== undefined ? { fontFace: explicit.fontFace } : {}),
          })
        }
      }
      return { slideIndex, runs }
    })
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 改写指定文字 run 的加粗/斜体/下划线/字号/颜色/字体：校验后委托共享编辑器计划。 */
export async function patchPptxRichTextRuns(
  data: Uint8Array,
  edits: readonly PptxRichTextRunEdit[],
): Promise<PptxRichTextPatchResult> {
  if (edits.length === 0) return { bytes: data, changedRuns: 0 }
  let seed
  try {
    seed = await extractPptxEditorSeed(toArrayBuffer(data))
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
  if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
  if (seed.slides.length === 0) return { bytes: null, reason: 'no-slides' }
  const bySlide = new Map<number, PptxSlideRichTextEdit[]>()
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.slideIndex) ||
      edit.slideIndex < 0 ||
      edit.slideIndex >= seed.slides.length
    ) {
      return { bytes: null, reason: 'slide-missing' }
    }
    if (
      (edit.fontSizePt !== undefined &&
        edit.fontSizePt !== null &&
        (!Number.isFinite(edit.fontSizePt) || edit.fontSizePt < 1 || edit.fontSizePt > 400)) ||
      (edit.color !== undefined && edit.color !== null && !/^[0-9A-Fa-f]{6}$/.test(edit.color)) ||
      (edit.fontFace !== undefined &&
        edit.fontFace !== null &&
        (!edit.fontFace.trim() || edit.fontFace.length > 80 || /[<>"]/.test(edit.fontFace)))
    ) {
      return { bytes: null, reason: 'invalid-style' }
    }
    const list = bySlide.get(edit.slideIndex) ?? []
    list.push({
      sourceIndex: edit.sourceIndex,
      paragraphIndex: edit.paragraphIndex,
      runIndex: edit.runIndex,
      ...(edit.bold !== undefined ? { bold: edit.bold } : {}),
      ...(edit.italic !== undefined ? { italic: edit.italic } : {}),
      ...(edit.underline !== undefined ? { underline: edit.underline } : {}),
      ...(edit.fontSizePt !== undefined ? { fontSizePt: edit.fontSizePt } : {}),
      ...(edit.color !== undefined
        ? { color: edit.color === null ? null : edit.color.toUpperCase() }
        : {}),
      ...(edit.fontFace !== undefined ? { fontFace: edit.fontFace } : {}),
    })
    bySlide.set(edit.slideIndex, list)
  }
  try {
    const deck: PptxDeckSlide[] = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(bySlide.has(slideIndex) ? { richTextEdits: bySlide.get(slideIndex) } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      return { bytes: null, reason: (result.reason as PptxRichTextPatchReason) ?? 'zip-failed' }
    }
    return { bytes: result.bytes, changedRuns: result.changed }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxShapeGeometryPatchReason =
  PptxTextSeedReason | 'slide-missing' | 'shape-missing' | 'invalid-geometry'

/** 形状位置与尺寸（单位 EMU；1 英寸 = 914400 EMU）。 */
export interface PptxShapeGeometry {
  readonly sourceIndex: number
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export interface PptxShapeGeometrySeedSlide {
  readonly slideIndex: number
  readonly shapes: readonly PptxShapeGeometry[]
}

export interface PptxShapeGeometrySeed {
  readonly slides: readonly PptxShapeGeometrySeedSlide[]
  readonly reason?: PptxTextSeedReason
}

export interface PptxShapeGeometryEdit {
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly x?: number
  readonly y?: number
  readonly width?: number
  readonly height?: number
}

export interface PptxShapeGeometryPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxShapeGeometryPatchReason
  readonly changedShapes?: number
}

/** 读取每页形状的位置与尺寸：直接复用共享引擎的文本框与基础形状几何。 */
export async function extractPptxShapeGeometrySeed(
  data: Uint8Array,
): Promise<PptxShapeGeometrySeed> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { slides: [], reason: editorSeedReason(seed.reason) }
    if (seed.slides.length === 0) return { slides: [], reason: 'no-slides' }
    const cx = seed.cx ?? 12192000
    const cy = seed.cy ?? 6858000
    const slides: PptxShapeGeometrySeedSlide[] = seed.slides.map((slide, slideIndex) => {
      const entries = [
        ...slide.blocks.map((block) => ({ sourceIndex: block.sourceIndex, box: block.box })),
        ...slide.shapes.map((shape) => ({ sourceIndex: shape.sourceIndex, box: shape.box })),
      ].sort((a, b) => a.sourceIndex - b.sourceIndex)
      const shapes: PptxShapeGeometry[] = entries.map((entry) => ({
        sourceIndex: entry.sourceIndex,
        x: Math.round(entry.box.x * cx),
        y: Math.round(entry.box.y * cy),
        width: Math.round(entry.box.w * cx),
        height: Math.round(entry.box.h * cy),
      }))
      return { slideIndex, shapes }
    })
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 改写指定形状的位置与尺寸：校验后委托共享引擎的整稿形状编辑计划。 */
export async function patchPptxShapeGeometry(
  data: Uint8Array,
  edits: readonly PptxShapeGeometryEdit[],
): Promise<PptxShapeGeometryPatchResult> {
  if (edits.length === 0) return { bytes: data, changedShapes: 0 }
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    const limit = 100000000
    for (const edit of edits) {
      if (!Number.isInteger(edit.slideIndex) || edit.slideIndex < 0 || edit.slideIndex >= count) {
        return { bytes: null, reason: 'slide-missing' }
      }
      for (const key of ['x', 'y', 'width', 'height'] as const) {
        const value = edit[key]
        if (value === undefined) continue
        if (!Number.isFinite(value) || value < -limit || value > limit) {
          return { bytes: null, reason: 'invalid-geometry' }
        }
        if ((key === 'width' || key === 'height') && value <= 0) {
          return { bytes: null, reason: 'invalid-geometry' }
        }
      }
    }
    const cx = seed.cx ?? 12192000
    const cy = seed.cy ?? 6858000
    const states = new Map<
      string,
      {
        slideIndex: number
        sourceIndex: number
        initial: { x: number; y: number; width: number; height: number }
        current: { x: number; y: number; width: number; height: number }
      }
    >()
    for (const edit of edits) {
      const slide = seed.slides[edit.slideIndex]!
      const block = slide.blocks.find((item) => item.sourceIndex === edit.sourceIndex)
      const shape = block
        ? undefined
        : slide.shapes.find((item) => item.sourceIndex === edit.sourceIndex)
      const box = block?.box ?? shape?.box
      if (!box) return { bytes: null, reason: 'shape-missing' }
      const key = `${edit.slideIndex}:${edit.sourceIndex}`
      let state = states.get(key)
      if (!state) {
        const initial = {
          x: Math.round(box.x * cx),
          y: Math.round(box.y * cy),
          width: Math.round(box.w * cx),
          height: Math.round(box.h * cy),
        }
        state = {
          slideIndex: edit.slideIndex,
          sourceIndex: edit.sourceIndex,
          initial,
          current: { ...initial },
        }
        states.set(key, state)
      }
      if (edit.x !== undefined) state.current.x = Math.round(edit.x)
      if (edit.y !== undefined) state.current.y = Math.round(edit.y)
      if (edit.width !== undefined) state.current.width = Math.round(edit.width)
      if (edit.height !== undefined) state.current.height = Math.round(edit.height)
    }
    let changedShapes = 0
    const bySlide = new Map<
      number,
      {
        sourceIndex: number
        box: { x: number; y: number; w: number; h: number }
      }[]
    >()
    for (const state of states.values()) {
      if (
        state.initial.x === state.current.x &&
        state.initial.y === state.current.y &&
        state.initial.width === state.current.width &&
        state.initial.height === state.current.height
      ) {
        continue
      }
      changedShapes += 1
      const list = bySlide.get(state.slideIndex) ?? []
      list.push({
        sourceIndex: state.sourceIndex,
        box: {
          x: state.current.x / cx,
          y: state.current.y / cy,
          w: state.current.width / cx,
          h: state.current.height / cy,
        },
      })
      bySlide.set(state.slideIndex, list)
    }
    if (changedShapes === 0) return { bytes: data, changedShapes: 0 }
    const deck = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(bySlide.has(slideIndex) ? { shapeEdits: bySlide.get(slideIndex) } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      return {
        bytes: null,
        reason: result.reason === 'slide-missing' ? 'slide-missing' : 'zip-failed',
      }
    }
    return { bytes: result.bytes, changedShapes }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxShapeColorPatchReason =
  PptxTextSeedReason | 'slide-missing' | 'shape-missing' | 'invalid-color'

/** 形状填充与轮廓颜色摘要（RGB 六位十六进制，不含 #）。 */
export interface PptxShapeColorInfo {
  readonly sourceIndex: number
  readonly fill?: string
  readonly line?: string
}

export interface PptxShapeColorSeedSlide {
  readonly slideIndex: number
  readonly shapes: readonly PptxShapeColorInfo[]
}

export interface PptxShapeColorSeed {
  readonly slides: readonly PptxShapeColorSeedSlide[]
  readonly reason?: PptxTextSeedReason
}

export interface PptxShapeColorEdit {
  readonly slideIndex: number
  readonly sourceIndex: number
  /** 填充颜色 RGB 六位十六进制；传 null 清除填充（noFill） */
  readonly fill?: string | null
  /** 轮廓颜色 RGB 六位十六进制；传 null 移除轮廓设置 */
  readonly line?: string | null
}

export interface PptxShapeColorPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxShapeColorPatchReason
  readonly changedShapes?: number
}

/** 读取每页形状的填充与轮廓颜色：直接复用共享引擎的文本框与基础形状颜色。 */
export async function extractPptxShapeColorSeed(data: Uint8Array): Promise<PptxShapeColorSeed> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { slides: [], reason: editorSeedReason(seed.reason) }
    if (seed.slides.length === 0) return { slides: [], reason: 'no-slides' }
    const slides: PptxShapeColorSeedSlide[] = seed.slides.map((slide, slideIndex) => {
      const entries = [
        ...slide.blocks.map((block) => ({
          sourceIndex: block.sourceIndex,
          fill: block.fill ?? null,
          line: block.line ?? null,
        })),
        ...slide.shapes.map((shape) => ({
          sourceIndex: shape.sourceIndex,
          fill: shape.fill ?? null,
          line: shape.line ?? null,
        })),
      ].sort((a, b) => a.sourceIndex - b.sourceIndex)
      const shapes: PptxShapeColorInfo[] = []
      for (const entry of entries) {
        const fill =
          entry.fill && /^#[0-9A-Fa-f]{6}$/.test(entry.fill)
            ? entry.fill.slice(1).toUpperCase()
            : undefined
        const line =
          entry.line && /^#[0-9A-Fa-f]{6}$/.test(entry.line)
            ? entry.line.slice(1).toUpperCase()
            : undefined
        if (fill === undefined && line === undefined) continue
        shapes.push({
          sourceIndex: entry.sourceIndex,
          ...(fill ? { fill } : {}),
          ...(line ? { line } : {}),
        })
      }
      return { slideIndex, shapes }
    })
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 改写指定形状的填充与轮廓颜色：校验后委托共享引擎的整稿形状编辑计划。 */
export async function patchPptxShapeColors(
  data: Uint8Array,
  edits: readonly PptxShapeColorEdit[],
): Promise<PptxShapeColorPatchResult> {
  if (edits.length === 0) return { bytes: data, changedShapes: 0 }
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    const normalized = edits.map((edit) => {
      if (!Number.isInteger(edit.slideIndex) || edit.slideIndex < 0 || edit.slideIndex >= count) {
        return null
      }
      let fill = edit.fill
      let line = edit.line
      if (fill !== undefined && fill !== null) {
        if (!/^[0-9A-Fa-f]{6}$/.test(fill)) return null
        fill = fill.toUpperCase()
      }
      if (line !== undefined && line !== null) {
        if (!/^[0-9A-Fa-f]{6}$/.test(line)) return null
        line = line.toUpperCase()
      }
      return { ...edit, fill, line }
    })
    for (let index = 0; index < edits.length; index += 1) {
      const edit = edits[index]!
      if (!Number.isInteger(edit.slideIndex) || edit.slideIndex < 0 || edit.slideIndex >= count) {
        return { bytes: null, reason: 'slide-missing' }
      }
      for (const key of ['fill', 'line'] as const) {
        const value = edit[key]
        if (value !== undefined && value !== null && !/^[0-9A-Fa-f]{6}$/.test(value)) {
          return { bytes: null, reason: 'invalid-color' }
        }
      }
    }
    const states = new Map<
      string,
      {
        slideIndex: number
        sourceIndex: number
        initialFill: string | null
        initialLine: string | null
        fill: string | null
        line: string | null
      }
    >()
    for (const edit of normalized) {
      if (!edit) continue
      const slide = seed.slides[edit.slideIndex]!
      const block = slide.blocks.find((item) => item.sourceIndex === edit.sourceIndex)
      const shape = block
        ? undefined
        : slide.shapes.find((item) => item.sourceIndex === edit.sourceIndex)
      const source = block ?? shape
      if (!source) return { bytes: null, reason: 'shape-missing' }
      const key = `${edit.slideIndex}:${edit.sourceIndex}`
      let state = states.get(key)
      if (!state) {
        const initialFill =
          source.fill && /^#[0-9A-Fa-f]{6}$/.test(source.fill)
            ? `#${source.fill.slice(1).toUpperCase()}`
            : null
        const initialLine =
          source.line && /^#[0-9A-Fa-f]{6}$/.test(source.line)
            ? `#${source.line.slice(1).toUpperCase()}`
            : null
        state = {
          slideIndex: edit.slideIndex,
          sourceIndex: edit.sourceIndex,
          initialFill,
          initialLine,
          fill: initialFill,
          line: initialLine,
        }
        states.set(key, state)
      }
      if (edit.fill !== undefined) {
        state.fill = edit.fill === null ? null : `#${edit.fill}`
      }
      if (edit.line !== undefined) {
        state.line = edit.line === null ? null : `#${edit.line}`
      }
    }
    let changedShapes = 0
    const bySlide = new Map<
      number,
      {
        sourceIndex: number
        fill?: string | null
        line?: string | null
      }[]
    >()
    for (const state of states.values()) {
      const fillChanged = state.fill !== state.initialFill
      const lineChanged = state.line !== state.initialLine
      if (!fillChanged && !lineChanged) continue
      changedShapes += 1
      const list = bySlide.get(state.slideIndex) ?? []
      list.push({
        sourceIndex: state.sourceIndex,
        ...(fillChanged ? { fill: state.fill } : {}),
        ...(lineChanged ? { line: state.line } : {}),
      })
      bySlide.set(state.slideIndex, list)
    }
    if (changedShapes === 0) return { bytes: data, changedShapes: 0 }
    const deck = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(bySlide.has(slideIndex) ? { shapeEdits: bySlide.get(slideIndex) } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      return {
        bytes: null,
        reason: result.reason === 'slide-missing' ? 'slide-missing' : 'zip-failed',
      }
    }
    return { bytes: result.bytes, changedShapes }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxImagePatchReason =
  PptxTextSeedReason | 'slide-missing' | 'image-missing' | 'invalid-image'

/** 图片裁剪比例（0..0.98，按边裁剪的比例）。 */
export interface PptxImageCrop {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

/** 幻灯片内一张图片的元信息（imageIndex 为该页第几个 `<p:pic>`，0 基）。 */
export interface PptxImageInfo {
  readonly imageIndex: number
  readonly name: string
  readonly mediaPath: string
  readonly format: string
  readonly x?: number
  readonly y?: number
  readonly width?: number
  readonly height?: number
  /** 旋转角度（度，顺时针为正，-360..360） */
  readonly rotation?: number
  /** 裁剪比例；无裁剪时省略 */
  readonly crop?: PptxImageCrop
  /** 选中预览用 data URL；仅小图（≤1.5MB、常见位图格式）提供，总量上限 8MB。 */
  readonly previewDataUrl?: string
}

export interface PptxImageSeedSlide {
  readonly slideIndex: number
  readonly images: readonly PptxImageInfo[]
}

export interface PptxImageSeed {
  readonly slides: readonly PptxImageSeedSlide[]
  readonly reason?: PptxTextSeedReason
}

export interface PptxImageReplaceEdit {
  readonly slideIndex: number
  readonly imageIndex: number
  /** data:image/png|jpeg|gif;base64,...（仅支持 Office 常见位图） */
  readonly dataUrl: string
}

export interface PptxImagePatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxImagePatchReason
  readonly changedImages?: number
}

/** 读取每页图片元信息：复用共享引擎的图片路径、几何、旋转与裁剪，并保留预览体积上限。 */
export async function extractPptxImageSeed(data: Uint8Array): Promise<PptxImageSeed> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { slides: [], reason: editorSeedReason(seed.reason) }
    if (seed.slides.length === 0) return { slides: [], reason: 'no-slides' }
    const cx = seed.cx ?? 12192000
    const cy = seed.cy ?? 6858000
    const previewMimeByFormat: Record<string, string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      gif: 'image/gif',
      webp: 'image/webp',
      bmp: 'image/bmp',
    }
    const previewCache = new Map<string, string | undefined>()
    let previewBudget = 8 * 1024 * 1024
    const slides: PptxImageSeedSlide[] = seed.slides.map((slide, slideIndex) => {
      const images: PptxImageInfo[] = slide.images.map((image) => {
        const mediaPath = image.mediaPath ?? ''
        const format = mediaPath.includes('.')
          ? (mediaPath.split('.').pop() ?? '').toLowerCase()
          : 'unknown'
        let previewDataUrl = mediaPath ? previewCache.get(mediaPath) : undefined
        if (mediaPath && !previewCache.has(mediaPath)) {
          const mime = previewMimeByFormat[format]
          if (mime && image.src.startsWith(`data:${mime};base64,`)) {
            const base64 = image.src.slice(image.src.indexOf(',') + 1)
            const byteLength = Math.floor((base64.length * 3) / 4)
            if (byteLength <= 1.5 * 1024 * 1024 && byteLength <= previewBudget) {
              previewBudget -= byteLength
              previewDataUrl = image.src
            }
          }
          previewCache.set(mediaPath, previewDataUrl)
        }
        const rotation = image.rotation !== 0 ? image.rotation : undefined
        const crop = image.crop
        const hasCrop = Boolean(
          crop && (crop.left !== 0 || crop.top !== 0 || crop.right !== 0 || crop.bottom !== 0),
        )
        return {
          imageIndex: image.sourceIndex,
          name: image.name,
          mediaPath,
          format,
          x: Math.round(image.box.x * cx),
          y: Math.round(image.box.y * cy),
          width: Math.round(image.box.w * cx),
          height: Math.round(image.box.h * cy),
          ...(rotation !== undefined ? { rotation } : {}),
          ...(hasCrop && crop
            ? { crop: { left: crop.left, top: crop.top, right: crop.right, bottom: crop.bottom } }
            : {}),
          ...(previewDataUrl ? { previewDataUrl } : {}),
        }
      })
      return { slideIndex, images }
    })
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 替换指定图片：校验后委托共享引擎的整稿图片替换计划。 */
export async function patchPptxImages(
  data: Uint8Array,
  edits: readonly PptxImageReplaceEdit[],
): Promise<PptxImagePatchResult> {
  if (edits.length === 0) return { bytes: data, changedImages: 0 }
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    for (const edit of edits) {
      if (!Number.isInteger(edit.slideIndex) || edit.slideIndex < 0 || edit.slideIndex >= count) {
        return { bytes: null, reason: 'slide-missing' }
      }
      if (!parseOfficeImageDataUrl(edit.dataUrl)) return { bytes: null, reason: 'invalid-image' }
    }
    const bySlide = new Map<number, { sourceIndex: number; dataUrl: string }[]>()
    for (const edit of edits) {
      const slide = seed.slides[edit.slideIndex]!
      const image = slide.images.find((item) => item.sourceIndex === edit.imageIndex)
      if (!image) return { bytes: null, reason: 'image-missing' }
      const list = bySlide.get(edit.slideIndex) ?? []
      list.push({ sourceIndex: edit.imageIndex, dataUrl: edit.dataUrl })
      bySlide.set(edit.slideIndex, list)
    }
    const deck = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(bySlide.has(slideIndex) ? { imageEdits: bySlide.get(slideIndex) } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      const reason = result.reason
      if (reason === 'slide-missing' || reason === 'image-missing' || reason === 'image-invalid') {
        return { bytes: null, reason: reason === 'image-invalid' ? 'invalid-image' : reason }
      }
      return { bytes: null, reason: 'zip-failed' }
    }
    return { bytes: result.bytes, changedImages: edits.length }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxImageLifecycleOp =
  | {
      readonly kind: 'add'
      readonly slideIndex: number
      readonly dataUrl: string
      readonly x?: number
      readonly y?: number
      readonly width?: number
      readonly height?: number
      readonly name?: string
    }
  | { readonly kind: 'remove'; readonly slideIndex: number; readonly imageIndex: number }

export type PptxImageLifecycleReason =
  PptxTextSeedReason | 'slide-missing' | 'image-missing' | 'invalid-image' | 'invalid-geometry'

export interface PptxImageLifecycleResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxImageLifecycleReason
  readonly changedImages?: number
}

/** 新增或删除幻灯片图片：校验后委托共享引擎的整稿图片生命周期计划。 */
export async function patchPptxImageLifecycle(
  data: Uint8Array,
  ops: readonly PptxImageLifecycleOp[],
): Promise<PptxImageLifecycleResult> {
  if (ops.length === 0) return { bytes: data, changedImages: 0 }
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    const cx = seed.cx ?? 12192000
    const cy = seed.cy ?? 6858000
    const addedBySlide = new Map<
      number,
      {
        dataUrl: string
        name?: string
        box: { x: number; y: number; w: number; h: number }
      }[]
    >()
    const deletedBySlide = new Map<number, number[]>()
    for (const op of ops) {
      if (!Number.isInteger(op.slideIndex) || op.slideIndex < 0 || op.slideIndex >= count) {
        return { bytes: null, reason: 'slide-missing' }
      }
      if (op.kind === 'remove') {
        const slide = seed.slides[op.slideIndex]!
        const image = slide.images.find((item) => item.sourceIndex === op.imageIndex)
        if (!image) return { bytes: null, reason: 'image-missing' }
        const list = deletedBySlide.get(op.slideIndex) ?? []
        list.push(op.imageIndex)
        deletedBySlide.set(op.slideIndex, list)
        continue
      }
      const image = parseOfficeImageDataUrl(op.dataUrl)
      if (!image) return { bytes: null, reason: 'invalid-image' }
      const x = op.x ?? 914400
      const y = op.y ?? 914400
      const width = op.width ?? Math.max(1, image.width * 9525)
      const height = op.height ?? Math.max(1, image.height * 9525)
      if (
        ![x, y, width, height].every((value) => Number.isFinite(value)) ||
        width <= 0 ||
        height <= 0
      ) {
        return { bytes: null, reason: 'invalid-geometry' }
      }
      const list = addedBySlide.get(op.slideIndex) ?? []
      list.push({
        dataUrl: op.dataUrl,
        ...(op.name?.trim() ? { name: op.name.trim() } : {}),
        box: { x: x / cx, y: y / cy, w: width / cx, h: height / cy },
      })
      addedBySlide.set(op.slideIndex, list)
    }
    const deck = seed.slides.map((slide, slideIndex) => {
      const added = addedBySlide.get(slideIndex)
      const deleted = deletedBySlide.get(slideIndex)
      return {
        kind: 'keep' as const,
        sourceIndex: slide.index,
        ...(added ? { addedImages: added } : {}),
        ...(deleted ? { deletedImageSources: deleted } : {}),
      }
    })
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      const reason = result.reason
      if (reason === 'slide-missing' || reason === 'image-missing' || reason === 'image-invalid') {
        return { bytes: null, reason: reason === 'image-invalid' ? 'invalid-image' : reason }
      }
      return { bytes: null, reason: 'zip-failed' }
    }
    return { bytes: result.bytes, changedImages: ops.length }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxShapeLayerReason =
  PptxTextSeedReason | 'slide-missing' | 'shape-missing' | 'shape-not-movable'

export interface PptxShapeLayerEdit {
  readonly slideIndex: number
  /** 该页文档顺序中第几个 `<p:sp>`（0 基，与文本/几何种子同口径） */
  readonly sourceIndex: number
  /** 正数=上移（更靠前/顶层），负数=下移（更靠后/底层），绝对值是移动层数 */
  readonly delta: number
}

export interface PptxShapeLayerPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxShapeLayerReason
  readonly changedShapes?: number
}

/** 调整形状层级顺序：校验后委托共享引擎的页内绘图元素层级移动计划。 */
export async function patchPptxShapeLayer(
  data: Uint8Array,
  edits: readonly PptxShapeLayerEdit[],
): Promise<PptxShapeLayerPatchResult> {
  if (edits.length === 0) return { bytes: data, changedShapes: 0 }
  let seed
  try {
    seed = await extractPptxEditorSeed(toArrayBuffer(data))
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
  if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
  if (seed.slides.length === 0) return { bytes: null, reason: 'no-slides' }
  const bySlide = new Map<number, { sourceIndex: number; delta: number }[]>()
  const changedKeys = new Set<string>()
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.slideIndex) ||
      edit.slideIndex < 0 ||
      edit.slideIndex >= seed.slides.length
    ) {
      return { bytes: null, reason: 'slide-missing' }
    }
    const list = bySlide.get(edit.slideIndex) ?? []
    list.push({ sourceIndex: edit.sourceIndex, delta: edit.delta })
    bySlide.set(edit.slideIndex, list)
    if (Number.isFinite(edit.delta) && edit.delta !== 0) {
      changedKeys.add(`${edit.slideIndex}:${edit.sourceIndex}`)
    }
  }
  try {
    const deck: PptxDeckSlide[] = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(bySlide.has(slideIndex) ? { shapeLayerMoves: bySlide.get(slideIndex) } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      return { bytes: null, reason: (result.reason as PptxShapeLayerReason) ?? 'zip-failed' }
    }
    return { bytes: result.bytes, changedShapes: changedKeys.size }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

/** 幻灯片页面尺寸（EMU；1 英寸 = 914400 EMU）。 */
export interface PptxSlideSize {
  readonly cx: number
  readonly cy: number
  readonly type?: string
}

export interface PptxSlideSizeSeed {
  readonly size: PptxSlideSize | null
  readonly reason?: PptxTextSeedReason | 'presentation-missing' | 'slide-size-missing'
}

export type PptxSlideSizePatchReason =
  PptxTextSeedReason | 'presentation-missing' | 'slide-size-missing' | 'invalid-size'

export interface PptxSlideSizePatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxSlideSizePatchReason
}

const PPTX_MAX_SLIDE_EMU = 51206400

/** 读取演示文稿页面尺寸：复用共享引擎的版式元数据。 */
export async function extractPptxSlideSizeSeed(data: Uint8Array): Promise<PptxSlideSizeSeed> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.presentationMissing) return { size: null, reason: 'presentation-missing' }
    if (seed.reason) return { size: null, reason: editorSeedReason(seed.reason) }
    if (seed.slideSizeMissing || seed.cx === undefined || seed.cy === undefined) {
      return { size: null, reason: 'slide-size-missing' }
    }
    return {
      size: {
        cx: seed.cx,
        cy: seed.cy,
        ...(seed.slideSizeType ? { type: seed.slideSizeType } : {}),
      },
    }
  } catch {
    return { size: null, reason: 'zip-failed' }
  }
}

/** 改写幻灯片页面尺寸：校验后委托共享引擎的整稿尺寸调整（按比例缩放页面内容）。 */
export async function patchPptxSlideSize(
  data: Uint8Array,
  size: { cx: number; cy: number },
): Promise<PptxSlideSizePatchResult> {
  const cx = Math.round(Number(size.cx))
  const cy = Math.round(Number(size.cy))
  if (
    !Number.isFinite(cx) ||
    !Number.isFinite(cy) ||
    cx <= 0 ||
    cy <= 0 ||
    cx > PPTX_MAX_SLIDE_EMU ||
    cy > PPTX_MAX_SLIDE_EMU
  ) {
    return { bytes: null, reason: 'invalid-size' }
  }
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.presentationMissing) return { bytes: null, reason: 'presentation-missing' }
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    if (seed.slides.length === 0) return { bytes: null, reason: 'no-slides' }
    const result = await patchPptxEdits(toArrayBuffer(data), { slideSize: { cx, cy } })
    if (!result.bytes) return { bytes: null, reason: 'zip-failed' }
    return { bytes: result.bytes }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

/** 幻灯片内一张图表的位置与缓存数据。 */
export interface PptxChartInfo {
  readonly chartIndex: number
  readonly chartPath: string
  readonly data: PptxChartData
}

export interface PptxChartSeedSlide {
  readonly slideIndex: number
  readonly charts: readonly PptxChartInfo[]
}

export interface PptxChartSeed {
  readonly slides: readonly PptxChartSeedSlide[]
  readonly reason?: PptxTextSeedReason
}

/** 读取每页图表部件（经共享引擎解析图表路径、标题、分类与系列缓存）。 */
export async function extractPptxChartSeed(data: Uint8Array): Promise<PptxChartSeed> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { slides: [], reason: editorSeedReason(seed.reason) }
    if (seed.slides.length === 0) return { slides: [], reason: 'no-slides' }
    const slides: PptxChartSeedSlide[] = seed.slides.map((slide, slideIndex) => ({
      slideIndex,
      charts: slide.charts.map((chart, chartIndex) => ({
        chartIndex,
        chartPath: chart.chartPath,
        data: {
          chartType: chart.data.chartType,
          title: chart.data.title,
          categories: [...chart.data.categories],
          series: chart.data.series.map((series) => ({
            name: series.name,
            values: [...series.values],
          })),
        },
      })),
    }))
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

export type PptxChartObjectOp =
  | {
      readonly kind: 'add'
      readonly slideIndex: number
      readonly data: PptxChartData
      readonly x?: number
      readonly y?: number
      readonly width?: number
      readonly height?: number
    }
  | { readonly kind: 'remove'; readonly slideIndex: number; readonly chartIndex: number }
  | {
      readonly kind: 'type'
      readonly slideIndex: number
      readonly chartIndex: number
      readonly chartType: PptxChartType
    }

export type PptxChartObjectReason =
  PptxTextSeedReason | 'slide-missing' | 'chart-missing' | 'invalid-data' | 'invalid-geometry'

export interface PptxChartObjectPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxChartObjectReason
  readonly changedCharts?: number
}

/** 新增/删除图表对象或切换图表类型：统一委托共享引擎的图表对象写回。 */
export async function patchPptxChartObjects(
  data: Uint8Array,
  ops: readonly PptxChartObjectOp[],
): Promise<PptxChartObjectPatchResult> {
  if (ops.length === 0) return { bytes: data, changedCharts: 0 }
  try {
    const result = await patchPptxEdits(toArrayBuffer(data), { chartObjectOps: ops })
    if (!result.bytes) {
      return { bytes: null, reason: (result.reason as PptxChartObjectReason) ?? 'zip-failed' }
    }
    return { bytes: result.bytes, changedCharts: result.changed }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export interface PptxSpeakerNotesSlide {
  readonly slideIndex: number
  readonly notesPath: string | null
  readonly text: string
}

export interface PptxSpeakerNotesSeed {
  readonly slides: readonly PptxSpeakerNotesSlide[]
  readonly reason?: PptxTextSeedReason
}

export interface PptxSpeakerNotesEdit {
  readonly slideIndex: number
  readonly text: string
}

export type PptxSpeakerNotesPatchReason = PptxTextSeedReason | 'slide-missing' | 'notes-failed'

export interface PptxSpeakerNotesPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxSpeakerNotesPatchReason
  readonly changedNotes?: number
}

/** 读取每页演讲者备注文本：直接复用共享引擎的备注路径与按段正文。 */
export async function extractPptxSpeakerNotesSeed(data: Uint8Array): Promise<PptxSpeakerNotesSeed> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { slides: [], reason: editorSeedReason(seed.reason) }
    if (seed.slides.length === 0) return { slides: [], reason: 'no-slides' }
    const slides: PptxSpeakerNotesSlide[] = seed.slides.map((slide, slideIndex) => ({
      slideIndex,
      notesPath: slide.notesPath ?? null,
      text: slide.notesText ?? slide.notes ?? '',
    }))
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 改写每页演讲者备注文本：校验后委托共享引擎的整稿备注写回。 */
export async function patchPptxSpeakerNotes(
  data: Uint8Array,
  edits: readonly PptxSpeakerNotesEdit[],
): Promise<PptxSpeakerNotesPatchResult> {
  if (edits.length === 0) return { bytes: data, changedNotes: 0 }
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    const current = seed.slides.map((slide) => slide.notesText ?? slide.notes ?? '')
    const hasNotes = seed.slides.map((slide) => Boolean(slide.notesPath))
    const changedSlides = new Set<number>()
    let changeCount = 0
    for (const edit of edits) {
      if (!Number.isInteger(edit.slideIndex) || edit.slideIndex < 0 || edit.slideIndex >= count) {
        return { bytes: null, reason: 'slide-missing' }
      }
      if (!hasNotes[edit.slideIndex] && edit.text === '') continue
      if (hasNotes[edit.slideIndex] && current[edit.slideIndex] === edit.text) continue
      current[edit.slideIndex] = edit.text
      hasNotes[edit.slideIndex] = true
      changedSlides.add(edit.slideIndex)
      changeCount += 1
    }
    if (changedSlides.size === 0) return { bytes: data, changedNotes: 0 }
    const deck = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(changedSlides.has(slideIndex) ? { notes: current[slideIndex] ?? '' } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      return {
        bytes: null,
        reason: result.reason === 'slide-missing' ? 'slide-missing' : 'notes-failed',
      }
    }
    return { bytes: result.bytes, changedNotes: changeCount }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxTableStructureOpKind = 'insertRow' | 'deleteRow' | 'insertCol' | 'deleteCol'

export interface PptxTableStructureOp {
  readonly kind: PptxTableStructureOpKind
  /** 插入时为插入位置（0..行/列数）；删除时为目标下标。 */
  readonly index: number
}

export interface PptxTableStructureEdit {
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly ops: readonly PptxTableStructureOp[]
}

export type PptxTableStructureReason =
  PptxTextSeedReason | 'slide-missing' | 'table-missing' | 'invalid-structure'

export interface PptxTableStructurePatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxTableStructureReason
  readonly changedTables?: number
}

/** 增删表格行列：校验后委托共享引擎的整稿表格结构计划。 */
export async function patchPptxTableStructure(
  data: Uint8Array,
  edits: readonly PptxTableStructureEdit[],
): Promise<PptxTableStructurePatchResult> {
  if (edits.length === 0) return { bytes: data, changedTables: 0 }
  if (edits.every((edit) => edit.ops.length === 0)) return { bytes: data, changedTables: 0 }
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    const changedKeys = new Set<string>()
    const bySlide = new Map<number, PptxTableStructureEdit[]>()
    for (const edit of edits) {
      if (!Number.isInteger(edit.slideIndex) || edit.slideIndex < 0 || edit.slideIndex >= count) {
        return { bytes: null, reason: 'slide-missing' }
      }
      const slide = seed.slides[edit.slideIndex]!
      const table = slide.tables.find((item) => item.sourceIndex === edit.sourceIndex)
      if (!table) return { bytes: null, reason: 'table-missing' }
      if (edit.ops.length === 0) continue
      changedKeys.add(`${edit.slideIndex}:${edit.sourceIndex}`)
      const list = bySlide.get(edit.slideIndex) ?? []
      list.push(edit)
      bySlide.set(edit.slideIndex, list)
    }
    if (bySlide.size === 0) return { bytes: data, changedTables: 0 }
    const deck = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(bySlide.has(slideIndex)
        ? {
            tableStructures: (bySlide.get(slideIndex) ?? []).map((edit) => ({
              sourceIndex: edit.sourceIndex,
              ops: edit.ops.map((op) => ({ kind: op.kind, index: op.index })),
            })),
          }
        : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      const reason = result.reason
      if (reason === 'slide-missing' || reason === 'table-missing') {
        return { bytes: null, reason }
      }
      if (reason === 'cell-missing' || reason === 'table-last-cell') {
        return { bytes: null, reason: 'invalid-structure' }
      }
      return { bytes: null, reason: 'zip-failed' }
    }
    return { bytes: result.bytes, changedTables: changedKeys.size }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxTableCellAlign = 'left' | 'center' | 'right'

export interface PptxTableCellStyleInfo {
  readonly row: number
  readonly col: number
  readonly fill?: string
  readonly align?: Exclude<PptxTableCellAlign, 'left'>
}

export interface PptxTableStyleSeedTable {
  readonly sourceIndex: number
  readonly cells: readonly PptxTableCellStyleInfo[]
}

export interface PptxTableStyleSeedSlide {
  readonly slideIndex: number
  readonly tables: readonly PptxTableStyleSeedTable[]
}

export interface PptxTableStyleSeed {
  readonly slides: readonly PptxTableStyleSeedSlide[]
  readonly reason?: PptxTextSeedReason
}

export interface PptxTableCellStyleEdit {
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly row: number
  readonly col: number
  /** RGB 六位十六进制；null 清除填充 */
  readonly fill?: string | null
  /** left/center/right；null 恢复默认左对齐 */
  readonly align?: PptxTableCellAlign | null
}

export type PptxTableCellStyleReason =
  PptxTextSeedReason | 'slide-missing' | 'table-missing' | 'cell-missing' | 'invalid-color'

export interface PptxTableCellStylePatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxTableCellStyleReason
  readonly changedCells?: number
}

/** 读取每页表格单元格的填充色与水平对齐设置（复用共享引擎单元格样式）。 */
export async function extractPptxTableCellStyleSeed(data: Uint8Array): Promise<PptxTableStyleSeed> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { slides: [], reason: editorSeedReason(seed.reason) }
    if (seed.slides.length === 0) return { slides: [], reason: 'no-slides' }
    const slides: PptxTableStyleSeedSlide[] = seed.slides.map((slide, slideIndex) => ({
      slideIndex,
      tables: slide.tables.map((table) => {
        const cells: PptxTableCellStyleInfo[] = []
        for (const cell of table.cells) {
          const fill = cell.style.fill ? cell.style.fill.replace(/^#/, '').toUpperCase() : undefined
          const align =
            cell.style.align === 'center' || cell.style.align === 'right'
              ? cell.style.align
              : undefined
          if (fill === undefined && align === undefined) continue
          cells.push({
            row: cell.row,
            col: cell.col,
            ...(fill ? { fill } : {}),
            ...(align ? { align } : {}),
          })
        }
        return { sourceIndex: table.sourceIndex, cells }
      }),
    }))
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 改写表格单元格填充色与水平对齐：校验后委托共享引擎的整稿表格样式计划。 */
export async function patchPptxTableCellStyles(
  data: Uint8Array,
  edits: readonly PptxTableCellStyleEdit[],
): Promise<PptxTableCellStylePatchResult> {
  if (edits.length === 0) return { bytes: data, changedCells: 0 }
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    const originals = new Map<string, { fill: string | null; align: PptxTableCellStyle['align'] }>()
    const resolved = new Map<
      string,
      {
        slideIndex: number
        sourceIndex: number
        row: number
        col: number
        base: PptxTableCellStyle
        fill: string | null
        align: PptxTableCellStyle['align']
      }
    >()
    for (const edit of edits) {
      if (!Number.isInteger(edit.slideIndex) || edit.slideIndex < 0 || edit.slideIndex >= count) {
        return { bytes: null, reason: 'slide-missing' }
      }
      const slide = seed.slides[edit.slideIndex]!
      const table = slide.tables.find((item) => item.sourceIndex === edit.sourceIndex)
      if (!table) return { bytes: null, reason: 'table-missing' }
      const cell = table.cells.find((item) => item.row === edit.row && item.col === edit.col)
      if (!cell) return { bytes: null, reason: 'cell-missing' }
      let fill = edit.fill
      if (fill !== undefined && fill !== null) {
        if (!/^[0-9A-Fa-f]{6}$/.test(fill)) return { bytes: null, reason: 'invalid-color' }
        fill = fill.toUpperCase()
      }
      const key = `${edit.slideIndex}:${edit.sourceIndex}:${edit.row}:${edit.col}`
      if (!originals.has(key)) {
        originals.set(key, {
          fill: cell.style.fill ? cell.style.fill.replace(/^#/, '').toUpperCase() : null,
          align: cell.style.align,
        })
      }
      let entry = resolved.get(key)
      if (!entry) {
        entry = {
          slideIndex: edit.slideIndex,
          sourceIndex: edit.sourceIndex,
          row: edit.row,
          col: edit.col,
          base: cell.style,
          fill: cell.style.fill ? `#${cell.style.fill.replace(/^#/, '').toUpperCase()}` : null,
          align: cell.style.align,
        }
        resolved.set(key, entry)
      }
      if (edit.fill !== undefined) {
        entry.fill = fill === null || fill === undefined ? null : `#${fill}`
      }
      if (edit.align !== undefined) {
        entry.align = edit.align === null ? 'left' : edit.align
      }
    }
    let changedCells = 0
    const bySlide = new Map<
      number,
      {
        sourceIndex: number
        row: number
        col: number
        style: PptxTableCellStyle
      }[]
    >()
    for (const [key, entry] of resolved) {
      const original = originals.get(key)!
      const originalFill = original.fill
      const nextFill = entry.fill ? entry.fill.replace(/^#/, '').toUpperCase() : null
      const originalAlign =
        original.align === 'left' || original.align === 'justify' ? 'left' : original.align
      const nextAlign = entry.align === 'center' || entry.align === 'right' ? entry.align : 'left'
      if (originalFill === nextFill && originalAlign === nextAlign) continue
      changedCells += 1
      const list = bySlide.get(entry.slideIndex) ?? []
      list.push({
        sourceIndex: entry.sourceIndex,
        row: entry.row,
        col: entry.col,
        style: { ...entry.base, fill: entry.fill, align: entry.align },
      })
      bySlide.set(entry.slideIndex, list)
    }
    if (changedCells === 0) return { bytes: data, changedCells: 0 }
    const deck = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(bySlide.has(slideIndex) ? { cellStyleEdits: bySlide.get(slideIndex) } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      const reason = result.reason
      if (reason === 'slide-missing' || reason === 'table-missing' || reason === 'cell-missing') {
        return { bytes: null, reason }
      }
      return { bytes: null, reason: 'zip-failed' }
    }
    return { bytes: result.bytes, changedCells }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxImageTransformReason =
  PptxTextSeedReason | 'slide-missing' | 'image-missing' | 'invalid-transform'

export interface PptxImageTransformEdit {
  readonly slideIndex: number
  readonly imageIndex: number
  /** 旋转角度（度，顺时针为正）；不传保持原值 */
  readonly rotation?: number
  /** 裁剪比例（按边，0..0.98，可只传需要调整的边，其余沿用当前值）；null 清除全部裁剪 */
  readonly crop?: Partial<PptxImageCrop> | null
}

export interface PptxImageTransformPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxImageTransformReason
  readonly changedImages?: number
}

function normalizeImageRotation(value: number): number {
  return Math.round(Math.min(360, Math.max(-360, value)) * 100) / 100
}

function normalizeImageCrop(
  crop: Partial<PptxImageCrop> | null | undefined,
  base: PptxImageCrop,
): PptxImageCrop {
  if (crop === null) return { left: 0, top: 0, right: 0, bottom: 0 }
  const side = (value: number | undefined, fallback: number): number => {
    if (value === undefined) return fallback
    if (!Number.isFinite(value)) return fallback
    return Math.round(Math.min(0.98, Math.max(0, value)) * 10000) / 10000
  }
  const left = side(crop?.left, base.left)
  const top = side(crop?.top, base.top)
  let right = side(crop?.right, base.right)
  let bottom = side(crop?.bottom, base.bottom)
  if (left + right > 0.98) right = Math.round((0.98 - left) * 10000) / 10000
  if (top + bottom > 0.98) bottom = Math.round((0.98 - top) * 10000) / 10000
  return { left, top, right: Math.max(0, right), bottom: Math.max(0, bottom) }
}

/** 改写指定图片的旋转角度与裁剪范围：校验后委托共享引擎的整稿图片调整计划。 */
export async function patchPptxImageTransform(
  data: Uint8Array,
  edits: readonly PptxImageTransformEdit[],
): Promise<PptxImageTransformPatchResult> {
  if (edits.length === 0) return { bytes: data, changedImages: 0 }
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    const states = new Map<
      string,
      {
        slideIndex: number
        sourceIndex: number
        initialRotation: number
        rotation: number
        initialCrop: PptxImageCrop
        crop: PptxImageCrop
      }
    >()
    for (const edit of edits) {
      if (!Number.isInteger(edit.slideIndex) || edit.slideIndex < 0 || edit.slideIndex >= count) {
        return { bytes: null, reason: 'slide-missing' }
      }
      const slide = seed.slides[edit.slideIndex]!
      const image = slide.images.find((item) => item.sourceIndex === edit.imageIndex)
      if (!image) return { bytes: null, reason: 'image-missing' }
      if (edit.rotation !== undefined && !Number.isFinite(edit.rotation)) {
        return { bytes: null, reason: 'invalid-transform' }
      }
      const key = `${edit.slideIndex}:${edit.imageIndex}`
      let state = states.get(key)
      if (!state) {
        const crop = image.crop
          ? {
              left: image.crop.left,
              top: image.crop.top,
              right: image.crop.right,
              bottom: image.crop.bottom,
            }
          : { left: 0, top: 0, right: 0, bottom: 0 }
        state = {
          slideIndex: edit.slideIndex,
          sourceIndex: edit.imageIndex,
          initialRotation: image.rotation,
          rotation: image.rotation,
          initialCrop: { ...crop },
          crop: { ...crop },
        }
        states.set(key, state)
      }
      if (edit.rotation !== undefined) {
        state.rotation = normalizeImageRotation(edit.rotation)
      }
      if (edit.crop !== undefined) {
        state.crop = normalizeImageCrop(edit.crop, state.crop)
      }
    }
    let changedImages = 0
    const bySlide = new Map<
      number,
      {
        sourceIndex: number
        rotation?: number
        crop?: PptxImageCrop
      }[]
    >()
    for (const state of states.values()) {
      const rotationChanged = state.rotation !== state.initialRotation
      const cropChanged =
        state.crop.left !== state.initialCrop.left ||
        state.crop.top !== state.initialCrop.top ||
        state.crop.right !== state.initialCrop.right ||
        state.crop.bottom !== state.initialCrop.bottom
      if (!rotationChanged && !cropChanged) continue
      changedImages += 1
      const list = bySlide.get(state.slideIndex) ?? []
      list.push({
        sourceIndex: state.sourceIndex,
        ...(rotationChanged ? { rotation: state.rotation } : {}),
        ...(cropChanged ? { crop: { ...state.crop } } : {}),
      })
      bySlide.set(state.slideIndex, list)
    }
    if (changedImages === 0) return { bytes: data, changedImages: 0 }
    const deck = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(bySlide.has(slideIndex) ? { imageBoxEdits: bySlide.get(slideIndex) } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      const reason = result.reason
      if (reason === 'slide-missing' || reason === 'image-missing') {
        return { bytes: null, reason }
      }
      return { bytes: null, reason: 'invalid-transform' }
    }
    return { bytes: result.bytes, changedImages }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxImageGeometryReason =
  PptxTextSeedReason | 'slide-missing' | 'image-missing' | 'invalid-geometry'

export interface PptxImageGeometryEdit {
  readonly slideIndex: number
  readonly imageIndex: number
  readonly x?: number
  readonly y?: number
  readonly width?: number
  readonly height?: number
}

export interface PptxImageGeometryPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxImageGeometryReason
  readonly changedImages?: number
}

/** 改写指定图片的位置与尺寸（EMU）：校验后委托共享引擎的整稿图片调整计划。 */
export async function patchPptxImageGeometry(
  data: Uint8Array,
  edits: readonly PptxImageGeometryEdit[],
): Promise<PptxImageGeometryPatchResult> {
  if (edits.length === 0) return { bytes: data, changedImages: 0 }
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    const cx = seed.cx ?? 12192000
    const cy = seed.cy ?? 6858000
    const states = new Map<
      string,
      {
        slideIndex: number
        sourceIndex: number
        initial: { x: number; y: number; width: number; height: number }
        current: { x: number; y: number; width: number; height: number }
      }
    >()
    for (const edit of edits) {
      if (!Number.isInteger(edit.slideIndex) || edit.slideIndex < 0 || edit.slideIndex >= count) {
        return { bytes: null, reason: 'slide-missing' }
      }
      const slide = seed.slides[edit.slideIndex]!
      const image = slide.images.find((item) => item.sourceIndex === edit.imageIndex)
      if (!image) return { bytes: null, reason: 'image-missing' }
      if (
        (edit.width !== undefined &&
          (!Number.isFinite(edit.width) || edit.width <= 0 || edit.width > 100000000)) ||
        (edit.height !== undefined &&
          (!Number.isFinite(edit.height) || edit.height <= 0 || edit.height > 100000000)) ||
        (edit.x !== undefined && (!Number.isFinite(edit.x) || Math.abs(edit.x) > 100000000)) ||
        (edit.y !== undefined && (!Number.isFinite(edit.y) || Math.abs(edit.y) > 100000000))
      ) {
        return { bytes: null, reason: 'invalid-geometry' }
      }
      const key = `${edit.slideIndex}:${edit.imageIndex}`
      let state = states.get(key)
      if (!state) {
        const initial = {
          x: Math.round(image.box.x * cx),
          y: Math.round(image.box.y * cy),
          width: Math.round(image.box.w * cx),
          height: Math.round(image.box.h * cy),
        }
        state = {
          slideIndex: edit.slideIndex,
          sourceIndex: edit.imageIndex,
          initial,
          current: { ...initial },
        }
        states.set(key, state)
      }
      if (edit.x !== undefined) state.current.x = Math.round(edit.x)
      if (edit.y !== undefined) state.current.y = Math.round(edit.y)
      if (edit.width !== undefined) state.current.width = Math.round(edit.width)
      if (edit.height !== undefined) state.current.height = Math.round(edit.height)
    }
    let changedImages = 0
    const bySlide = new Map<
      number,
      {
        sourceIndex: number
        box: { x: number; y: number; w: number; h: number }
      }[]
    >()
    for (const state of states.values()) {
      if (
        state.initial.x === state.current.x &&
        state.initial.y === state.current.y &&
        state.initial.width === state.current.width &&
        state.initial.height === state.current.height
      ) {
        continue
      }
      changedImages += 1
      const list = bySlide.get(state.slideIndex) ?? []
      list.push({
        sourceIndex: state.sourceIndex,
        box: {
          x: state.current.x / cx,
          y: state.current.y / cy,
          w: state.current.width / cx,
          h: state.current.height / cy,
        },
      })
      bySlide.set(state.slideIndex, list)
    }
    if (changedImages === 0) return { bytes: data, changedImages: 0 }
    const deck = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(bySlide.has(slideIndex) ? { imageBoxEdits: bySlide.get(slideIndex) } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      const reason = result.reason
      if (reason === 'slide-missing' || reason === 'image-missing') {
        return { bytes: null, reason }
      }
      return { bytes: null, reason: 'invalid-geometry' }
    }
    return { bytes: result.bytes, changedImages }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxShapeGroupReason = PptxTextSeedReason | 'slide-missing' | 'invalid-group'

export type PptxShapeGroupOp =
  | { readonly kind: 'group'; readonly sourceIndexes: readonly number[] }
  | { readonly kind: 'ungroup'; readonly groupIndex: number }

export interface PptxShapeGroupEdit {
  readonly slideIndex: number
  readonly ops: readonly PptxShapeGroupOp[]
}

export interface PptxShapeGroupPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxShapeGroupReason
  readonly changedGroups?: number
}

export interface PptxShapeGroupInfo {
  readonly groupIndex: number
  readonly name: string
  readonly childCount: number
}

export interface PptxShapeGroupSeedSlide {
  readonly slideIndex: number
  readonly groups: readonly PptxShapeGroupInfo[]
}

export interface PptxShapeGroupSeed {
  readonly slides: readonly PptxShapeGroupSeedSlide[]
  readonly reason?: PptxTextSeedReason
}

/** 读取每页第一层形状组合（p:grpSp）信息：复用共享编辑器种子摘要。 */
export async function extractPptxShapeGroupSeed(data: Uint8Array): Promise<PptxShapeGroupSeed> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { slides: [], reason: editorSeedReason(seed.reason) }
    if (seed.slides.length === 0) return { slides: [], reason: 'no-slides' }
    return {
      slides: seed.slides.map((slide, slideIndex) => ({
        slideIndex,
        groups: (slide.groups ?? []).map((group) => ({
          groupIndex: group.groupIndex,
          name: group.name,
          childCount: group.childCount,
        })),
      })),
    }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 组合/取消组合幻灯片第一层形状：校验后委托共享引擎的组合操作计划。 */
export async function patchPptxShapeGroup(
  data: Uint8Array,
  edits: readonly PptxShapeGroupEdit[],
): Promise<PptxShapeGroupPatchResult> {
  if (edits.length === 0) return { bytes: data, changedGroups: 0 }
  let seed
  try {
    seed = await extractPptxEditorSeed(toArrayBuffer(data))
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
  if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
  if (seed.slides.length === 0) return { bytes: null, reason: 'no-slides' }
  const bySlide = new Map<number, PptxShapeGroupOp[]>()
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.slideIndex) ||
      edit.slideIndex < 0 ||
      edit.slideIndex >= seed.slides.length
    ) {
      return { bytes: null, reason: 'slide-missing' }
    }
    const list = bySlide.get(edit.slideIndex) ?? []
    for (const op of edit.ops) {
      list.push(
        op.kind === 'group'
          ? { kind: 'group', sourceIndexes: op.sourceIndexes }
          : { kind: 'ungroup', groupIndex: op.groupIndex },
      )
    }
    bySlide.set(edit.slideIndex, list)
  }
  try {
    const deck: PptxDeckSlide[] = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(bySlide.has(slideIndex) ? { shapeGroupOps: bySlide.get(slideIndex) } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      return { bytes: null, reason: (result.reason as PptxShapeGroupReason) ?? 'zip-failed' }
    }
    return { bytes: result.bytes, changedGroups: edits.length }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxSlideTransitionEffect = 'fade' | 'push' | 'wipe' | 'cut'
export type PptxSlideTransitionSpeed = 'slow' | 'med' | 'fast'

export interface PptxSlideTransition {
  readonly effect: PptxSlideTransitionEffect
  readonly speed?: PptxSlideTransitionSpeed
  /** 自动换片时间（毫秒）；不传为手动换片 */
  readonly advanceMs?: number
}

export interface PptxSlideTransitionSeedSlide {
  readonly slideIndex: number
  readonly transition: PptxSlideTransition | null
}

export interface PptxSlideTransitionSeed {
  readonly slides: readonly PptxSlideTransitionSeedSlide[]
  readonly reason?: PptxTextSeedReason
}

export interface PptxSlideTransitionEdit {
  readonly slideIndex: number
  /** null 表示移除该页切换效果 */
  readonly transition: PptxSlideTransition | null
}

export type PptxSlideTransitionPatchReason =
  PptxTextSeedReason | 'slide-missing' | 'invalid-transition'

export interface PptxSlideTransitionPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxSlideTransitionPatchReason
  readonly changedSlides?: number
}

const PPTX_TRANSITION_EFFECTS: readonly PptxSlideTransitionEffect[] = [
  'fade',
  'push',
  'wipe',
  'cut',
]

/** 读取每页幻灯片切换效果：直接复用共享 pptx-revision 引擎。 */
export async function extractPptxSlideTransitionSeed(
  data: Uint8Array,
): Promise<PptxSlideTransitionSeed> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { slides: [], reason: editorSeedReason(seed.reason) }
    if (seed.slides.length === 0) return { slides: [], reason: 'no-slides' }
    return {
      slides: seed.slides.map((slide, slideIndex) => ({
        slideIndex,
        transition: slide.transition ? { ...slide.transition } : null,
      })),
    }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 写回或移除幻灯片切换效果：校验后委托共享引擎的整稿结构计划。 */
export async function patchPptxSlideTransitions(
  data: Uint8Array,
  edits: readonly PptxSlideTransitionEdit[],
): Promise<PptxSlideTransitionPatchResult> {
  if (edits.length === 0) return { bytes: data, changedSlides: 0 }
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    const current = new Map<number, PptxSlideTransition | null>(
      seed.slides.map((slide, slideIndex) => [slideIndex, slide.transition]),
    )
    const changedSlides = new Set<number>()
    let changeCount = 0
    for (const edit of edits) {
      if (!Number.isInteger(edit.slideIndex) || edit.slideIndex < 0 || edit.slideIndex >= count) {
        return { bytes: null, reason: 'slide-missing' }
      }
      if (
        edit.transition !== null &&
        (!edit.transition || !PPTX_TRANSITION_EFFECTS.includes(edit.transition.effect))
      ) {
        return { bytes: null, reason: 'invalid-transition' }
      }
      const previous = current.get(edit.slideIndex) ?? null
      const next: PptxSlideTransition | null =
        edit.transition === null
          ? null
          : {
              effect: edit.transition.effect,
              speed:
                edit.transition.speed === 'slow' || edit.transition.speed === 'fast'
                  ? edit.transition.speed
                  : 'med',
              ...(typeof edit.transition.advanceMs === 'number' &&
              Number.isFinite(edit.transition.advanceMs) &&
              edit.transition.advanceMs > 0
                ? { advanceMs: Math.round(edit.transition.advanceMs) }
                : {}),
            }
      const same =
        previous === next ||
        (previous !== null &&
          next !== null &&
          previous.effect === next.effect &&
          previous.speed === next.speed &&
          previous.advanceMs === next.advanceMs)
      if (same) continue
      current.set(edit.slideIndex, next)
      changedSlides.add(edit.slideIndex)
      changeCount += 1
    }
    if (changedSlides.size === 0) return { bytes: data, changedSlides: 0 }
    const deck: PptxDeckSlide[] = seed.slides.map((slide, slideIndex) => {
      const transition = current.get(slideIndex) ?? null
      return {
        kind: 'keep' as const,
        sourceIndex: slide.index,
        ...(changedSlides.has(slideIndex)
          ? {
              transition: transition
                ? {
                    effect: transition.effect,
                    speed: transition.speed ?? 'med',
                    ...(transition.advanceMs !== undefined
                      ? { advanceMs: transition.advanceMs }
                      : {}),
                  }
                : null,
            }
          : {}),
      }
    })
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      return {
        bytes: null,
        reason: result.reason === 'slide-missing' ? 'slide-missing' : 'zip-failed',
      }
    }
    return { bytes: result.bytes, changedSlides: changeCount }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export interface PptxTableMergeInfo {
  readonly row: number
  readonly col: number
  readonly rowSpan: number
  readonly colSpan: number
}

export type PptxTableMergeOp =
  | {
      readonly kind: 'merge'
      readonly row: number
      readonly col: number
      readonly rowSpan: number
      readonly colSpan: number
    }
  | { readonly kind: 'unmerge'; readonly row: number; readonly col: number }

export interface PptxTableMergeEdit {
  readonly slideIndex: number
  readonly sourceIndex: number
  readonly ops: readonly PptxTableMergeOp[]
}

export type PptxTableMergeReason =
  PptxTextSeedReason | 'slide-missing' | 'table-missing' | 'invalid-merge'

export interface PptxTableMergePatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxTableMergeReason
  readonly changedTables?: number
}

export interface PptxTableMergeSeedTable {
  readonly sourceIndex: number
  readonly merges: readonly PptxTableMergeInfo[]
}

export interface PptxTableMergeSeedSlide {
  readonly slideIndex: number
  readonly tables: readonly PptxTableMergeSeedTable[]
}

export interface PptxTableMergeSeed {
  readonly slides: readonly PptxTableMergeSeedSlide[]
  readonly reason?: PptxTextSeedReason
}

/** 读取每页表格的合并单元格区域：直接复用共享引擎的表格种子。 */
export async function extractPptxTableMergeSeed(data: Uint8Array): Promise<PptxTableMergeSeed> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { slides: [], reason: editorSeedReason(seed.reason) }
    if (seed.slides.length === 0) return { slides: [], reason: 'no-slides' }
    const slides: PptxTableMergeSeedSlide[] = seed.slides.map((slide, slideIndex) => ({
      slideIndex,
      tables: slide.tables
        .filter((table) => table.merges.length > 0)
        .map((table) => ({
          sourceIndex: table.sourceIndex,
          merges: table.merges.map((merge) => ({ ...merge })),
        })),
    }))
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 合并或取消合并表格单元格：换算为最终合并区域后委托共享引擎整稿写回。 */
export async function patchPptxTableMerges(
  data: Uint8Array,
  edits: readonly PptxTableMergeEdit[],
): Promise<PptxTableMergePatchResult> {
  if (edits.length === 0) return { bytes: data, changedTables: 0 }
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    const states = new Map<
      string,
      {
        slideIndex: number
        sourceIndex: number
        rowCount: number
        colCount: number
        initial: PptxTableMergeInfo[]
        merges: PptxTableMergeInfo[]
      }
    >()
    for (const edit of edits) {
      if (!Number.isInteger(edit.slideIndex) || edit.slideIndex < 0 || edit.slideIndex >= count) {
        return { bytes: null, reason: 'slide-missing' }
      }
      const slide = seed.slides[edit.slideIndex]!
      const table = slide.tables.find((item) => item.sourceIndex === edit.sourceIndex)
      if (!table) return { bytes: null, reason: 'table-missing' }
      const key = `${edit.slideIndex}:${edit.sourceIndex}`
      let state = states.get(key)
      if (!state) {
        const initial = table.merges.map((merge) => ({ ...merge }))
        state = {
          slideIndex: edit.slideIndex,
          sourceIndex: edit.sourceIndex,
          rowCount: table.rowCount,
          colCount: table.colCount,
          initial,
          merges: initial.map((merge) => ({ ...merge })),
        }
        states.set(key, state)
      }
      for (const op of edit.ops) {
        if (op.kind === 'merge') {
          if (
            !Number.isInteger(op.row) ||
            !Number.isInteger(op.col) ||
            !Number.isInteger(op.rowSpan) ||
            !Number.isInteger(op.colSpan) ||
            op.row < 0 ||
            op.col < 0 ||
            op.rowSpan < 1 ||
            op.colSpan < 1 ||
            (op.rowSpan === 1 && op.colSpan === 1) ||
            op.row + op.rowSpan > state.rowCount ||
            op.col + op.colSpan > state.colCount
          ) {
            return { bytes: null, reason: 'invalid-merge' }
          }
          const startRow = op.row
          const endRow = op.row + op.rowSpan
          const startCol = op.col
          const endCol = op.col + op.colSpan
          state.merges = state.merges.filter(
            (merge) =>
              merge.row + merge.rowSpan <= startRow ||
              merge.row >= endRow ||
              merge.col + merge.colSpan <= startCol ||
              merge.col >= endCol,
          )
          state.merges.push({
            row: op.row,
            col: op.col,
            rowSpan: op.rowSpan,
            colSpan: op.colSpan,
          })
        } else {
          if (!Number.isInteger(op.row) || !Number.isInteger(op.col)) {
            return { bytes: null, reason: 'invalid-merge' }
          }
          const index = state.merges.findIndex(
            (merge) =>
              op.row >= merge.row &&
              op.row < merge.row + merge.rowSpan &&
              op.col >= merge.col &&
              op.col < merge.col + merge.colSpan,
          )
          if (index < 0) return { bytes: null, reason: 'invalid-merge' }
          state.merges.splice(index, 1)
        }
      }
    }
    const canonical = (merges: readonly PptxTableMergeInfo[]): string =>
      JSON.stringify(
        [...merges].sort(
          (a, b) =>
            a.row - b.row || a.col - b.col || a.rowSpan - b.rowSpan || a.colSpan - b.colSpan,
        ),
      )
    let changedTables = 0
    const bySlide = new Map<number, { sourceIndex: number; merges: PptxTableMergeInfo[] }[]>()
    for (const state of states.values()) {
      if (canonical(state.initial) === canonical(state.merges)) continue
      changedTables += 1
      const list = bySlide.get(state.slideIndex) ?? []
      list.push({
        sourceIndex: state.sourceIndex,
        merges: state.merges.map((merge) => ({ ...merge })),
      })
      bySlide.set(state.slideIndex, list)
    }
    if (changedTables === 0) return { bytes: data, changedTables: 0 }
    const deck = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(bySlide.has(slideIndex) ? { tableMerges: bySlide.get(slideIndex) } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      const reason = result.reason
      if (reason === 'slide-missing' || reason === 'table-missing') {
        return { bytes: null, reason }
      }
      if (reason === 'cell-missing') return { bytes: null, reason: 'invalid-merge' }
      return { bytes: null, reason: 'zip-failed' }
    }
    return { bytes: result.bytes, changedTables }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

/** 写回或清除幻灯片隐藏状态：校验后委托共享引擎的整稿结构计划。 */
export async function patchPptxSlideHidden(
  data: Uint8Array,
  edits: readonly { readonly slideIndex: number; readonly hidden: boolean }[],
): Promise<{
  readonly bytes: Uint8Array | null
  readonly reason?: PptxTextSeedReason | 'slide-missing'
  readonly changedSlides?: number
}> {
  if (edits.length === 0) return { bytes: data, changedSlides: 0 }
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
    const count = seed.slides.length
    if (count === 0) return { bytes: null, reason: 'no-slides' }
    const current = seed.slides.map((slide) => slide.hidden)
    const changedSlides = new Set<number>()
    let changeCount = 0
    for (const edit of edits) {
      if (!Number.isInteger(edit.slideIndex) || edit.slideIndex < 0 || edit.slideIndex >= count) {
        return { bytes: null, reason: 'slide-missing' }
      }
      if (current[edit.slideIndex] === edit.hidden) continue
      current[edit.slideIndex] = edit.hidden
      changedSlides.add(edit.slideIndex)
      changeCount += 1
    }
    if (changedSlides.size === 0) return { bytes: data, changedSlides: 0 }
    const deck = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(changedSlides.has(slideIndex) ? { hidden: current[slideIndex] } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      return {
        bytes: null,
        reason: result.reason === 'slide-missing' ? 'slide-missing' : 'zip-failed',
      }
    }
    return { bytes: result.bytes, changedSlides: changeCount }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export interface PptxSlideHiddenSeedSlide {
  readonly slideIndex: number
  readonly hidden: boolean
}

export interface PptxSlideHiddenSeed {
  readonly slides: readonly PptxSlideHiddenSeedSlide[]
  readonly reason?: PptxTextSeedReason
}

/** 读取每页幻灯片隐藏状态（p:sld show="0"）。 */
export async function extractPptxSlideHiddenSeed(data: Uint8Array): Promise<PptxSlideHiddenSeed> {
  try {
    const buffer = data.buffer.slice(
      data.byteOffset,
      data.byteOffset + data.byteLength,
    ) as ArrayBuffer
    const seed = await extractPptxEditorSeed(buffer)
    if (seed.reason)
      return { slides: [], reason: seed.reason === 'zip-failed' ? 'not-pptx' : seed.reason }
    if (seed.slides.length === 0) return { slides: [], reason: 'no-slides' }
    return {
      slides: seed.slides.map((slide, slideIndex) => ({ slideIndex, hidden: slide.hidden })),
    }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

export interface PptxLayoutPlaceholderInfo {
  readonly type: string
  readonly name: string
  readonly x?: number
  readonly y?: number
  readonly width?: number
  readonly height?: number
}

export interface PptxLayoutInfo {
  readonly layoutPath: string
  readonly name: string
  /** 版式内占位符数量（p:ph），用于界面展示版式结构概览。 */
  readonly placeholderCount: number
  /** 占位符类型、名称与几何位置（EMU），供界面绘制版式结构概览。 */
  readonly placeholders: readonly PptxLayoutPlaceholderInfo[]
  readonly masterPath?: string
  /** 版式或母版纯色背景（6 位十六进制 RGB）。 */
  readonly background?: string
  /** 版式或母版渐变背景色标（从起点到终点，6 位十六进制 RGB）。 */
  readonly backgroundGradient?: readonly string[]
  /** 版式或母版背景图片 data URL（≤1.5MB 常见位图）。 */
  readonly backgroundImageDataUrl?: string
  /** 母版主题标题字体。 */
  readonly themeMajorFont?: string
  /** 母版主题正文字体。 */
  readonly themeMinorFont?: string
  /** 母版主题配色表（dk1/lt1/accent1... → 6 位十六进制 RGB）。 */
  readonly themeColors?: Readonly<Record<string, string>>
  /** 母版主题效果样式列表（外阴影/内阴影/发光/柔化边缘/倒影/模糊）。 */
  readonly themeEffectStyles?: readonly string[]
}

export interface PptxLayoutSeedSlide {
  readonly slideIndex: number
  readonly currentLayoutPath?: string
}

export interface PptxLayoutSeed {
  readonly layouts: readonly PptxLayoutInfo[]
  readonly slides: readonly PptxLayoutSeedSlide[]
  readonly reason?: PptxTextSeedReason
}

export interface PptxSlideLayoutEdit {
  readonly slideIndex: number
  readonly layoutPath: string
}

export type PptxSlideLayoutReason =
  PptxTextSeedReason | 'slide-missing' | 'layout-missing' | 'invalid-layout'

export interface PptxSlideLayoutPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxSlideLayoutReason
  readonly changedSlides?: number
}

/** 读取演示文稿可用版式与每页当前版式关系：复用共享编辑器种子的版式信息。 */
export async function extractPptxLayoutSeed(data: Uint8Array): Promise<PptxLayoutSeed> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { layouts: [], slides: [], reason: editorSeedReason(seed.reason) }
    if (seed.slides.length === 0) return { layouts: [], slides: [], reason: 'no-slides' }
    const layouts: PptxLayoutInfo[] = (seed.layouts ?? []).map((layout) => ({
      layoutPath: layout.layoutPath,
      name: layout.name,
      placeholderCount: layout.placeholderCount,
      placeholders: layout.placeholders.map((placeholder) => ({
        type: placeholder.type,
        name: placeholder.name,
        ...(placeholder.x !== undefined ? { x: placeholder.x } : {}),
        ...(placeholder.y !== undefined ? { y: placeholder.y } : {}),
        ...(placeholder.width !== undefined ? { width: placeholder.width } : {}),
        ...(placeholder.height !== undefined ? { height: placeholder.height } : {}),
      })),
      ...(layout.masterPath ? { masterPath: layout.masterPath } : {}),
      ...(layout.background ? { background: layout.background } : {}),
      ...(layout.backgroundGradient ? { backgroundGradient: [...layout.backgroundGradient] } : {}),
      ...(layout.backgroundImageDataUrl
        ? { backgroundImageDataUrl: layout.backgroundImageDataUrl }
        : {}),
      ...(layout.themeMajorFont ? { themeMajorFont: layout.themeMajorFont } : {}),
      ...(layout.themeMinorFont ? { themeMinorFont: layout.themeMinorFont } : {}),
      ...(layout.themeColors ? { themeColors: { ...layout.themeColors } } : {}),
      ...(layout.themeEffectStyles ? { themeEffectStyles: [...layout.themeEffectStyles] } : {}),
    }))
    const slides: PptxLayoutSeedSlide[] = seed.slides.map((slide, slideIndex) => ({
      slideIndex,
      ...(slide.layoutPath ? { currentLayoutPath: slide.layoutPath } : {}),
    }))
    return { layouts, slides }
  } catch {
    return { layouts: [], slides: [], reason: 'zip-failed' }
  }
}

/** 切换每页使用的版式：校验后委托共享引擎改写页与 slideLayout 的关系。 */
export async function patchPptxSlideLayouts(
  data: Uint8Array,
  edits: readonly PptxSlideLayoutEdit[],
): Promise<PptxSlideLayoutPatchResult> {
  if (edits.length === 0) return { bytes: data, changedSlides: 0 }
  let seed
  try {
    seed = await extractPptxEditorSeed(toArrayBuffer(data))
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
  if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
  if (seed.slides.length === 0) return { bytes: null, reason: 'no-slides' }
  const current = new Map<number, string | undefined>(
    seed.slides.map((slide, slideIndex) => [slideIndex, slide.layoutPath]),
  )
  const bySlide = new Map<number, string>()
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.slideIndex) ||
      edit.slideIndex < 0 ||
      edit.slideIndex >= seed.slides.length
    ) {
      return { bytes: null, reason: 'slide-missing' }
    }
    if (
      !/^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(edit.layoutPath) ||
      !(seed.layouts ?? []).some((layout) => layout.layoutPath === edit.layoutPath)
    ) {
      return { bytes: null, reason: 'layout-missing' }
    }
    if (current.get(edit.slideIndex) === edit.layoutPath) continue
    bySlide.set(edit.slideIndex, edit.layoutPath)
  }
  if (bySlide.size === 0) return { bytes: data, changedSlides: 0 }
  try {
    const deck: PptxDeckSlide[] = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(bySlide.has(slideIndex) ? { layoutPath: bySlide.get(slideIndex) } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      return { bytes: null, reason: (result.reason as PptxSlideLayoutReason) ?? 'zip-failed' }
    }
    return { bytes: result.bytes, changedSlides: bySlide.size }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}
export type PptxAnimationEffect =
  | 'appear'
  | 'fade'
  | 'flyIn'
  | 'zoom'
  | 'spin'
  | 'floatIn'
  | 'wipe'
  | 'dissolve'
  | 'wheel'
  | 'bounce'
  | 'path'
export type PptxAnimationTrigger = 'onClick' | 'withPrevious' | 'afterPrevious'

export interface PptxAnimationInfo {
  readonly sourceIndex: number
  readonly effect: PptxAnimationEffect
  readonly trigger: PptxAnimationTrigger
  readonly durationMs: number
  /** 额外延迟毫秒数（叠加在触发方式默认等待之后）。 */
  readonly delayMs?: number
  /** 重复次数（1 表示播放一次，最大 10）。 */
  readonly repeatCount?: number
  /** 路径动画终点相对起点的横向位移比例（0.25 表示页宽 25%）。 */
  readonly pathDx?: number
  /** 路径动画终点相对起点的纵向位移比例（0.25 表示页高 25%）。 */
  readonly pathDy?: number
  /** 缓动方式。 */
  readonly easing?: 'none' | 'easeIn' | 'easeOut' | 'easeInOut'
}

export interface PptxAnimationSeedSlide {
  readonly slideIndex: number
  readonly animations: readonly PptxAnimationInfo[]
}

export interface PptxAnimationSeed {
  readonly slides: readonly PptxAnimationSeedSlide[]
  readonly reason?: PptxTextSeedReason
}

export interface PptxAnimationEditItem {
  readonly sourceIndex: number
  readonly effect: PptxAnimationEffect
  readonly trigger: PptxAnimationTrigger
  readonly durationMs: number
  /** 额外延迟毫秒数（0-60000）。 */
  readonly delayMs?: number
  /** 重复次数（1-10）。 */
  readonly repeatCount?: number
  /** 路径动画终点横向比例（-2..2）。 */
  readonly pathDx?: number
  /** 路径动画终点纵向比例（-2..2）。 */
  readonly pathDy?: number
  /** 缓动方式。 */
  readonly easing?: 'none' | 'easeIn' | 'easeOut' | 'easeInOut'
}

export interface PptxAnimationEdit {
  readonly slideIndex: number
  readonly animations: readonly PptxAnimationEditItem[]
}

export type PptxAnimationReason =
  PptxTextSeedReason | 'slide-missing' | 'shape-missing' | 'invalid-animation'

export interface PptxAnimationPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxAnimationReason
  readonly changedSlides?: number
}

/** 读取每页对象动画：复用共享编辑器种子中的时间轴明细。 */
export async function extractPptxAnimationSeed(data: Uint8Array): Promise<PptxAnimationSeed> {
  try {
    const seed = await extractPptxEditorSeed(toArrayBuffer(data))
    if (seed.reason) return { slides: [], reason: editorSeedReason(seed.reason) }
    if (seed.slides.length === 0) return { slides: [], reason: 'no-slides' }
    return {
      slides: seed.slides.map((slide, slideIndex) => ({
        slideIndex,
        animations: (slide.animations ?? []).map((item) => ({
          sourceIndex: item.sourceIndex,
          effect: item.effect,
          trigger: item.trigger,
          durationMs: item.durationMs,
          ...(item.delayMs !== undefined ? { delayMs: item.delayMs } : {}),
          ...(item.repeatCount !== undefined ? { repeatCount: item.repeatCount } : {}),
          ...(item.pathDx !== undefined ? { pathDx: item.pathDx } : {}),
          ...(item.pathDy !== undefined ? { pathDy: item.pathDy } : {}),
          ...(item.easing !== undefined ? { easing: item.easing } : {}),
        })),
      })),
    }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 整页替换对象动画时间轴：校验后委托共享引擎写回（空列表清除本页动画）。 */
export async function patchPptxAnimations(
  data: Uint8Array,
  edits: readonly PptxAnimationEdit[],
): Promise<PptxAnimationPatchResult> {
  if (edits.length === 0) return { bytes: data, changedSlides: 0 }
  let seed
  try {
    seed = await extractPptxEditorSeed(toArrayBuffer(data))
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
  if (seed.reason) return { bytes: null, reason: editorSeedReason(seed.reason) }
  if (seed.slides.length === 0) return { bytes: null, reason: 'no-slides' }
  const bySlide = new Map<number, PptxTimelineEditItem[]>()
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.slideIndex) ||
      edit.slideIndex < 0 ||
      edit.slideIndex >= seed.slides.length
    ) {
      return { bytes: null, reason: 'slide-missing' }
    }
    bySlide.set(
      edit.slideIndex,
      edit.animations.map((item) => ({
        sourceIndex: item.sourceIndex,
        effect: item.effect,
        trigger: item.trigger,
        durationMs: item.durationMs,
        ...(item.delayMs !== undefined ? { delayMs: item.delayMs } : {}),
        ...(item.repeatCount !== undefined ? { repeatCount: item.repeatCount } : {}),
        ...(item.pathDx !== undefined ? { pathDx: item.pathDx } : {}),
        ...(item.pathDy !== undefined ? { pathDy: item.pathDy } : {}),
        ...(item.easing !== undefined ? { easing: item.easing } : {}),
      })),
    )
  }
  try {
    const deck: PptxDeckSlide[] = seed.slides.map((slide, slideIndex) => ({
      kind: 'keep' as const,
      sourceIndex: slide.index,
      ...(bySlide.has(slideIndex) ? { animations: bySlide.get(slideIndex) } : {}),
    }))
    const result = await patchPptxEdits(toArrayBuffer(data), { deck })
    if (!result.bytes) {
      return { bytes: null, reason: (result.reason as PptxAnimationReason) ?? 'zip-failed' }
    }
    return { bytes: result.bytes, changedSlides: bySlide.size }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}
