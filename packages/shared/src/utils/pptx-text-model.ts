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
import { arrayBufferToBase64 } from './base64'
import {
  buildPptxChartXml,
  patchPptxChartTypeXml,
  type PptxChartData,
  type PptxChartType,
} from './pptx-chart'
import {
  extractPptxEditorSeed,
  patchPptxEdits,
  patchPptxText,
  type PptxDeckSlide,
  type PptxTableCellStyle,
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

function decodeXmlText(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (whole, hex: string) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16))
      } catch {
        return whole
      }
    })
    .replace(/&#(\d+);/g, (whole, dec: string) => {
      try {
        return String.fromCodePoint(Number(dec))
      } catch {
        return whole
      }
    })
    .replace(/&amp;/g, '&')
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

function runRPrStyleOf(rPrXml: string): Omit<PptxTextStyleInfo, 'sourceIndex'> {
  const szRaw = /\bsz="([0-9]+)"/.exec(rPrXml)?.[1]
  const fontSizePt = szRaw ? Number(szRaw) / 100 : undefined
  const boldRaw = /\bb="([^"]*)"/.exec(rPrXml)?.[1]
  const bold = boldRaw === undefined ? undefined : boldRaw === '1' || boldRaw === 'true'
  const colorRaw = new RegExp(`<${P}srgbClr\\b[^>]*\\bval="([0-9A-Fa-f]{6})"`).exec(rPrXml)?.[1]
  return {
    ...(fontSizePt && Number.isFinite(fontSizePt) ? { fontSizePt } : {}),
    ...(bold !== undefined ? { bold } : {}),
    ...(colorRaw ? { color: colorRaw.toUpperCase() } : {}),
  }
}

function shapeTextStyleOf(block: string): Omit<PptxTextStyleInfo, 'sourceIndex'> | null {
  const tx = findTxBody(block)
  if (!tx) return null
  for (const paragraph of listParagraphs(tx.body)) {
    for (const run of paragraph.matchAll(new RegExp(`<${P}r\\b[^>]*>[\\s\\S]*?<\\/${P}r>`, 'g'))) {
      if (!/<[A-Za-z0-9_]+:t\b/.test(run[0])) continue
      const rPr =
        new RegExp(`<${P}rPr\\b[^>]*\\/>|<${P}rPr\\b[^>]*>[\\s\\S]*?<\\/${P}rPr>`).exec(
          run[0],
        )?.[0] ?? ''
      return runRPrStyleOf(rPr)
    }
  }
  return null
}

/** 读取每页文本块的文字格式摘要（字号/加粗/颜色，取首个文字 run，无 DOM 环境）。 */
export async function extractPptxTextStyleSeed(data: Uint8Array): Promise<PptxTextStyleSeed> {
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { slides: [], reason: 'not-pptx' }
  }
  try {
    const slidePaths = await resolveSlidePaths(zip)
    if (slidePaths.length === 0) return { slides: [], reason: 'no-slides' }
    const slides: PptxTextStyleSeedSlide[] = []
    for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex += 1) {
      const entry = zip.file(slidePaths[slideIndex]!)
      if (!entry) continue
      const xml = await entry.async('string')
      const spans = listShapeSpans(xml)
      const shapes: PptxTextStyleInfo[] = []
      for (let sourceIndex = 0; sourceIndex < spans.length; sourceIndex += 1) {
        const style = shapeTextStyleOf(spans[sourceIndex]!.block)
        if (!style) continue
        shapes.push({ sourceIndex, ...style })
      }
      slides.push({ slideIndex, shapes })
    }
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

function setPptxXmlAttr(openTagWithoutEnd: string, name: string, value: string | null): string {
  const cleaned = openTagWithoutEnd.replace(new RegExp(`\\s${name}="[^"]*"`), '')
  if (value === null) return cleaned
  return `${cleaned} ${name}="${value}"`
}

function rewritePptxRPr(rPrXml: string | null, edit: PptxTextStyleEdit): string | null {
  if (rPrXml) {
    const openMatch = /^<[^>]+>/.exec(rPrXml)
    const openTag = openMatch?.[0] ?? ''
    const selfClosing = openTag.endsWith('/>')
    let inner = ''
    if (!selfClosing) {
      const closeStart = rPrXml.lastIndexOf('</')
      if (closeStart > openTag.length) inner = rPrXml.slice(openTag.length, closeStart)
    }
    let baseOpen = openTag.replace(/\s*\/?>$/, '')
    if (edit.fontSizePt !== undefined) {
      baseOpen = setPptxXmlAttr(
        baseOpen,
        'sz',
        edit.fontSizePt === null ? null : String(Math.round(edit.fontSizePt * 100)),
      )
    }
    if (edit.bold !== undefined) {
      baseOpen = setPptxXmlAttr(baseOpen, 'b', edit.bold === null ? null : edit.bold ? '1' : '0')
    }
    if (edit.color !== undefined) {
      inner = inner.replace(
        new RegExp(
          `<${P}solidFill\\b[^>]*>[\\s\\S]*?<\\/${P}solidFill>|<${P}solidFill\\b[^>]*\\/>`,
          'g',
        ),
        '',
      )
      if (edit.color) inner += `<a:solidFill><a:srgbClr val="${edit.color}"/></a:solidFill>`
    }
    if (!inner) return `${baseOpen}/>`
    return `${baseOpen}>${inner}</a:rPr>`
  }
  const attrs: string[] = []
  if (edit.fontSizePt !== undefined && edit.fontSizePt !== null) {
    attrs.push(`sz="${Math.round(edit.fontSizePt * 100)}"`)
  }
  if (edit.bold !== undefined && edit.bold !== null) {
    attrs.push(`b="${edit.bold ? '1' : '0'}"`)
  }
  let inner = ''
  if (edit.color !== undefined && edit.color) {
    inner = `<a:solidFill><a:srgbClr val="${edit.color}"/></a:solidFill>`
  }
  if (attrs.length === 0 && !inner) return null
  const open = `<a:rPr${attrs.length > 0 ? ` ${attrs.join(' ')}` : ''}`
  return inner ? `${open}>${inner}</a:rPr>` : `${open}/>`
}

function rewriteShapeTextStyles(block: string, edit: PptxTextStyleEdit): string | null {
  const tx = findTxBody(block)
  if (!tx) return null
  const nextBody = tx.body.replace(
    new RegExp(`<${P}r\\b[^>]*>[\\s\\S]*?<\\/${P}r>`, 'g'),
    (run) => {
      if (!/<[A-Za-z0-9_]+:t\b/.test(run)) return run
      const rPrMatch = new RegExp(
        `<${P}rPr\\b[^>]*\\/>|<${P}rPr\\b[^>]*>[\\s\\S]*?<\\/${P}rPr>`,
      ).exec(run)
      if (rPrMatch) {
        const nextRPr = rewritePptxRPr(rPrMatch[0], edit)
        return run.replace(rPrMatch[0], nextRPr ?? '')
      }
      const nextRPr = rewritePptxRPr(null, edit)
      if (!nextRPr) return run
      return run.replace(/^<[^>]+>/, (tag) => `${tag}${nextRPr}`)
    },
  )
  return (
    block.slice(0, tx.index) +
    tx.openTag +
    nextBody +
    tx.closeTag +
    block.slice(tx.index + tx.length)
  )
}

/** 改写指定文本形状内全部文字 run 的字号、加粗与颜色（无 DOM 环境）。 */
export async function patchPptxTextStyles(
  data: Uint8Array,
  edits: readonly PptxTextStyleEdit[],
): Promise<PptxTextStylePatchResult> {
  if (edits.length === 0) return { bytes: data, changedShapes: 0 }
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
  const normalized: PptxTextStyleEdit[] = []
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.slideIndex) ||
      edit.slideIndex < 0 ||
      edit.slideIndex >= slidePaths.length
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
    normalized.push({ ...edit, ...(color !== undefined ? { color } : {}) })
  }
  try {
    const xmlBySlide = new Map<number, string>()
    let changedShapes = 0
    for (const edit of normalized) {
      let xml = xmlBySlide.get(edit.slideIndex)
      if (xml === undefined) {
        const entry = zip.file(slidePaths[edit.slideIndex]!)
        if (!entry) return { bytes: null, reason: 'slide-missing' }
        xml = await entry.async('string')
      }
      const spans = listShapeSpans(xml)
      const span = spans[edit.sourceIndex]
      if (!span) return { bytes: null, reason: 'shape-missing' }
      const nextBlock = rewriteShapeTextStyles(span.block, edit)
      if (nextBlock === null) return { bytes: null, reason: 'shape-missing' }
      if (nextBlock !== span.block) {
        changedShapes += 1
        xml = xml.slice(0, span.start) + nextBlock + xml.slice(span.end)
      }
      xmlBySlide.set(edit.slideIndex, xml)
    }
    for (const [slideIndex, xml] of xmlBySlide) {
      zip.file(slidePaths[slideIndex]!, xml)
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedShapes }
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

function escapePptxAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function spansOf(xml: string, tag: 'p' | 'r'): ShapeSpan[] {
  const re = new RegExp(
    `<${P}${tag}\\b[^>]*\\/>|<${P}${tag}\\b[^>]*>[\\s\\S]*?<\\/${P}${tag}>`,
    'g',
  )
  const spans: ShapeSpan[] = []
  for (const match of xml.matchAll(re)) {
    if (match.index === undefined) continue
    spans.push({ start: match.index, end: match.index + match[0].length, block: match[0] })
  }
  return spans
}

function richRunStyleOf(
  runXml: string,
): Omit<PptxRichTextRunInfo, 'sourceIndex' | 'paragraphIndex' | 'runIndex' | 'text'> {
  const rPr =
    new RegExp(`<${P}rPr\\b[^>]*\\/>|<${P}rPr\\b[^>]*>[\\s\\S]*?<\\/${P}rPr>`).exec(runXml)?.[0] ??
    ''
  const open = /^<[^>]+>/.exec(rPr)?.[0] ?? ''
  const boolAttr = (name: string): boolean | undefined => {
    const raw = new RegExp(`\\b${name}="([^"]*)"`).exec(open)?.[1]
    if (raw === undefined) return undefined
    return raw === '1' || raw === 'true'
  }
  const uRaw = /\bu="([^"]*)"/.exec(open)?.[1]
  const szRaw = /\bsz="([0-9]+)"/.exec(open)?.[1]
  const color = new RegExp(`<${P}srgbClr\\b[^>]*\\bval="([0-9A-Fa-f]{6})"`).exec(rPr)?.[1]
  const face = new RegExp(`<${P}(?:latin|ea)\\b[^>]*\\btypeface="([^"]+)"`).exec(rPr)?.[1]
  const bold = boolAttr('b')
  const italic = boolAttr('i')
  const underline = uRaw === undefined ? undefined : uRaw !== 'none'
  const fontSizePt = szRaw ? Number(szRaw) / 100 : undefined
  return {
    ...(bold !== undefined ? { bold } : {}),
    ...(italic !== undefined ? { italic } : {}),
    ...(underline !== undefined ? { underline } : {}),
    ...(fontSizePt && Number.isFinite(fontSizePt) ? { fontSizePt } : {}),
    ...(color ? { color: color.toUpperCase() } : {}),
    ...(face ? { fontFace: decodeXmlText(face) } : {}),
  }
}

/** 读取每页全部文字 run 的格式（段落/run 下标与 patchPptxRichTextRuns 一致）。 */
export async function extractPptxRichTextSeed(data: Uint8Array): Promise<PptxRichTextSeed> {
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { slides: [], reason: 'not-pptx' }
  }
  try {
    const slidePaths = await resolveSlidePaths(zip)
    if (slidePaths.length === 0) return { slides: [], reason: 'no-slides' }
    const slides: PptxRichTextSeedSlide[] = []
    for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex += 1) {
      const entry = zip.file(slidePaths[slideIndex]!)
      if (!entry) continue
      const xml = await entry.async('string')
      const shapes = listShapeSpans(xml)
      const runs: PptxRichTextRunInfo[] = []
      for (let sourceIndex = 0; sourceIndex < shapes.length; sourceIndex += 1) {
        const tx = findTxBody(shapes[sourceIndex]!.block)
        if (!tx) continue
        const paragraphs = spansOf(tx.body, 'p')
        for (let paragraphIndex = 0; paragraphIndex < paragraphs.length; paragraphIndex += 1) {
          const runSpans = spansOf(paragraphs[paragraphIndex]!.block, 'r')
          let runIndex = -1
          for (const runSpan of runSpans) {
            const t = new RegExp(`<${P}t\\b[^>]*>([\\s\\S]*?)<\\/${P}t>`).exec(runSpan.block)
            if (!t) continue
            runIndex += 1
            runs.push({
              sourceIndex,
              paragraphIndex,
              runIndex,
              text: decodeXmlText(t[1] ?? ''),
              ...richRunStyleOf(runSpan.block),
            })
          }
        }
      }
      slides.push({ slideIndex, runs })
    }
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

function rewriteRichRunRPr(rPrXml: string | null, edit: PptxRichTextRunEdit): string | null {
  let openTag = rPrXml ? (/^<[^>]+>/.exec(rPrXml)?.[0] ?? '') : ''
  let inner = ''
  if (rPrXml && openTag) {
    if (!openTag.endsWith('/>')) {
      const closeStart = rPrXml.lastIndexOf('</')
      if (closeStart > openTag.length) inner = rPrXml.slice(openTag.length, closeStart)
    }
  } else {
    openTag = '<a:rPr/>'
  }
  let baseOpen = openTag.endsWith('/>') ? openTag.slice(0, -2) : openTag.replace(/>$/, '')
  baseOpen = baseOpen.replace(/\s+(?:b|i|u|sz)="[^"]*"/g, '')
  if (edit.bold !== undefined) {
    if (edit.bold !== null) baseOpen += ` b="${edit.bold ? '1' : '0'}"`
  }
  if (edit.italic !== undefined) {
    if (edit.italic !== null) baseOpen += ` i="${edit.italic ? '1' : '0'}"`
  }
  if (edit.underline !== undefined) {
    if (edit.underline !== null) baseOpen += ` u="${edit.underline ? 'sng' : 'none'}"`
  }
  if (edit.fontSizePt !== undefined) {
    if (edit.fontSizePt !== null) baseOpen += ` sz="${Math.round(edit.fontSizePt * 100)}"`
  }
  if (edit.color !== undefined) {
    inner = inner.replace(
      new RegExp(
        `<${P}solidFill\\b[^>]*>[\\s\\S]*?<\\/${P}solidFill>|<${P}solidFill\\b[^>]*\\/>`,
        'g',
      ),
      '',
    )
    if (edit.color) inner += `<a:solidFill><a:srgbClr val="${edit.color}"/></a:solidFill>`
  }
  if (edit.fontFace !== undefined) {
    inner = inner.replace(
      new RegExp(
        `<${P}(?:latin|ea|cs)\\b[^>]*\\/>|<${P}(?:latin|ea|cs)\\b[^>]*>[\\s\\S]*?<\\/${P}(?:latin|ea|cs)>`,
        'g',
      ),
      '',
    )
    if (edit.fontFace) {
      const face = escapePptxAttr(edit.fontFace)
      inner += `<a:latin typeface="${face}"/><a:ea typeface="${face}"/>`
    }
  }
  return inner ? `${baseOpen}>${inner}</a:rPr>` : `${baseOpen}/>`
}

/** 改写指定文字 run 的加粗/斜体/下划线/字号/颜色/字体，不影响同段其他 run。 */
export async function patchPptxRichTextRuns(
  data: Uint8Array,
  edits: readonly PptxRichTextRunEdit[],
): Promise<PptxRichTextPatchResult> {
  if (edits.length === 0) return { bytes: data, changedRuns: 0 }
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
  const normalized: PptxRichTextRunEdit[] = []
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.slideIndex) ||
      edit.slideIndex < 0 ||
      edit.slideIndex >= slidePaths.length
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
    normalized.push({
      ...edit,
      ...(edit.color !== undefined && edit.color !== null
        ? { color: edit.color.toUpperCase() }
        : {}),
    })
  }
  try {
    const xmlBySlide = new Map<number, string>()
    let changedRuns = 0
    for (const edit of normalized) {
      let xml = xmlBySlide.get(edit.slideIndex)
      if (xml === undefined) {
        const entry = zip.file(slidePaths[edit.slideIndex]!)
        if (!entry) return { bytes: null, reason: 'slide-missing' }
        xml = await entry.async('string')
      }
      const shapes = listShapeSpans(xml)
      const shape = shapes[edit.sourceIndex]
      if (!shape) return { bytes: null, reason: 'shape-missing' }
      const tx = findTxBody(shape.block)
      if (!tx) return { bytes: null, reason: 'shape-missing' }
      const paragraphs = spansOf(tx.body, 'p')
      const paragraph = paragraphs[edit.paragraphIndex]
      if (!paragraph) return { bytes: null, reason: 'run-missing' }
      const runSpans = spansOf(paragraph.block, 'r').filter((span) =>
        new RegExp(`<${P}t\\b`).test(span.block),
      )
      const runSpan = runSpans[edit.runIndex]
      if (!runSpan) return { bytes: null, reason: 'run-missing' }
      const rPrMatch = new RegExp(
        `<${P}rPr\\b[^>]*\\/>|<${P}rPr\\b[^>]*>[\\s\\S]*?<\\/${P}rPr>`,
      ).exec(runSpan.block)
      const nextRPr = rewriteRichRunRPr(rPrMatch?.[0] ?? null, edit)
      if (!nextRPr) continue
      const nextRun = rPrMatch
        ? runSpan.block.replace(rPrMatch[0], nextRPr)
        : runSpan.block.replace(/^<[^>]+>/, (tag) => `${tag}${nextRPr}`)
      if (nextRun === runSpan.block) continue
      const nextParagraph =
        paragraph.block.slice(0, runSpan.start) + nextRun + paragraph.block.slice(runSpan.end)
      const nextBody =
        tx.body.slice(0, paragraph.start) + nextParagraph + tx.body.slice(paragraph.end)
      const nextShapeBlock =
        shape.block.slice(0, tx.index) +
        tx.openTag +
        nextBody +
        tx.closeTag +
        shape.block.slice(tx.index + tx.length)
      xml = xml.slice(0, shape.start) + nextShapeBlock + xml.slice(shape.end)
      xmlBySlide.set(edit.slideIndex, xml)
      changedRuns += 1
    }
    for (const [slideIndex, xml] of xmlBySlide) zip.file(slidePaths[slideIndex]!, xml)
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedRuns }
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

function parsePptxTagNumber(tag: string, name: string): number | undefined {
  const raw = new RegExp(`\\s${name}="(-?[0-9.]+)"`).exec(tag)?.[1]
  if (raw === undefined) return undefined
  const value = Number(raw)
  return Number.isFinite(value) ? value : undefined
}

function setPptxAttrValue(openTag: string, name: string, value: string): string {
  const self = openTag.endsWith('/>')
  const base = openTag.replace(/\s*\/?>$/, '').replace(new RegExp(`\\s${name}="[^"]*"`), '')
  return `${base} ${name}="${value}"${self ? '/>' : '>'}`
}

function readShapeGeometry(block: string): Omit<PptxShapeGeometry, 'sourceIndex'> | null {
  const spPr = new RegExp(`<${P}spPr\\b[^>]*>[\\s\\S]*?<\\/${P}spPr>`).exec(block)?.[0] ?? block
  const xfrm = new RegExp(`<${P}xfrm\\b[^>]*>[\\s\\S]*?<\\/${P}xfrm>`).exec(spPr)?.[0]
  if (!xfrm) return null
  const off = new RegExp(`<${P}off\\b[^>]*\\/>`).exec(xfrm)?.[0]
  const ext = new RegExp(`<${P}ext\\b[^>]*\\/>`).exec(xfrm)?.[0]
  if (!off || !ext) return null
  const x = parsePptxTagNumber(off, 'x')
  const y = parsePptxTagNumber(off, 'y')
  const width = parsePptxTagNumber(ext, 'cx')
  const height = parsePptxTagNumber(ext, 'cy')
  if (x === undefined || y === undefined || width === undefined || height === undefined) return null
  return { x, y, width, height }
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

function slideRelsPathOf(slidePath: string): string {
  const slash = slidePath.lastIndexOf('/')
  const dir = slash >= 0 ? slidePath.slice(0, slash) : ''
  const file = slash >= 0 ? slidePath.slice(slash + 1) : slidePath
  return dir ? `${dir}/_rels/${file}.rels` : `_rels/${file}.rels`
}

function slideDirOf(slidePath: string): string {
  const slash = slidePath.lastIndexOf('/')
  return slash >= 0 ? slidePath.slice(0, slash) : ''
}

function resolveRelTarget(slidePath: string, target: string): string {
  if (target.startsWith('/')) return normalizeZipPath(target.slice(1))
  const dir = slideDirOf(slidePath)
  return normalizeZipPath(dir ? `${dir}/${target}` : target)
}

function relativeTargetFromSlide(slidePath: string, mediaPath: string): string {
  const from = slideDirOf(slidePath).split('/').filter(Boolean)
  const to = mediaPath.split('/').filter(Boolean)
  let same = 0
  while (same < from.length && same < to.length - 1 && from[same] === to[same]) same += 1
  return [...Array(from.length - same).fill('..'), ...to.slice(same)].join('/')
}

async function readSlideRelTargets(zip: JSZip, slidePath: string): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  const file = zip.file(slideRelsPathOf(slidePath))
  if (!file) return map
  const xml = await file.async('string')
  for (const match of xml.matchAll(/<Relationship\b[^>]*>/g)) {
    const tag = match[0]
    const id = /\bId="([^"]+)"/.exec(tag)?.[1]
    const target = /\bTarget="([^"]+)"/.exec(tag)?.[1]
    if (id && target) map.set(id, resolveRelTarget(slidePath, target.replace(/&amp;/g, '&')))
  }
  return map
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

interface PptxDirectChild extends ShapeSpan {
  readonly name: string
}

const PPTX_DRAWABLE_TAGS = new Set(['sp', 'pic', 'graphicFrame', 'cxnSp', 'grpSp', 'contentPart'])

function localXmlName(name: string): string {
  const colon = name.indexOf(':')
  return colon >= 0 ? name.slice(colon + 1) : name
}

/** 扫描一个容器内部的第一层子元素范围（基于字符串，不依赖 DOM）。 */
function listDirectChildren(inner: string, offset: number): PptxDirectChild[] {
  const children: PptxDirectChild[] = []
  const re = /<(\/?)([A-Za-z_][\w:.-]*)\b[^>]*?(\/?)>/g
  let depth = 0
  let start = 0
  let name = ''
  let match: RegExpExecArray | null
  while ((match = re.exec(inner)) !== null) {
    const closing = match[1] === '/'
    const selfClosing = match[3] === '/'
    const tagName = match[2] ?? ''
    const index = match.index
    if (!closing) {
      if (depth === 0) {
        if (selfClosing) {
          children.push({
            start: offset + index,
            end: offset + index + match[0].length,
            name: tagName,
            block: match[0],
          })
        } else {
          start = index
          name = tagName
          depth = 1
        }
      } else if (!selfClosing) {
        depth += 1
      }
    } else if (depth === 1) {
      children.push({
        start: offset + start,
        end: offset + index + match[0].length,
        name,
        block: inner.slice(start, index + match[0].length),
      })
      depth = 0
    } else if (depth > 1) {
      depth -= 1
    }
  }
  return children
}

function reshuffleContainer(
  xml: string,
  openEnd: number,
  closeIndex: number,
  shapeSpans: readonly ShapeSpan[],
  edits: readonly PptxShapeLayerEdit[],
): string | null {
  const inner = xml.slice(openEnd, closeIndex)
  const children = listDirectChildren(inner, openEnd)
  const drawableSlots: number[] = []
  const drawableItems: { childIndex: number; sourceIndex?: number; xmlBlock: string }[] = []
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index]!
    if (!PPTX_DRAWABLE_TAGS.has(localXmlName(child.name))) continue
    drawableSlots.push(index)
    let sourceIndex: number | undefined
    if (localXmlName(child.name) === 'sp') {
      const found = shapeSpans.findIndex(
        (span) => span.start === child.start && span.end === child.end,
      )
      if (found >= 0) sourceIndex = found
    }
    drawableItems.push({ childIndex: index, sourceIndex, xmlBlock: child.block })
  }
  const order = drawableItems.map((_, index) => index)
  let changed = false
  for (const edit of edits) {
    if (!Number.isFinite(edit.delta) || edit.delta === 0) continue
    const itemIndex = drawableItems.findIndex((item) => item.sourceIndex === edit.sourceIndex)
    if (itemIndex < 0) return null
    const currentPos = order.indexOf(itemIndex)
    if (currentPos < 0) return null
    const steps = Math.trunc(edit.delta)
    const nextPos = Math.max(0, Math.min(order.length - 1, currentPos + steps))
    if (nextPos === currentPos) continue
    order.splice(currentPos, 1)
    order.splice(nextPos, 0, itemIndex)
    changed = true
  }
  if (!changed) return xml
  let rebuilt = ''
  let cursor = 0
  let orderCursor = 0
  let slotCursor = 0
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index]!
    rebuilt += inner.slice(cursor, child.start - openEnd)
    if (slotCursor < drawableSlots.length && drawableSlots[slotCursor] === index) {
      const itemIndex = order[orderCursor] ?? orderCursor
      rebuilt += drawableItems[itemIndex]?.xmlBlock ?? child.block
      orderCursor += 1
      slotCursor += 1
    } else {
      rebuilt += child.block
    }
    cursor = child.end - openEnd
  }
  rebuilt += inner.slice(cursor)
  return xml.slice(0, openEnd) + rebuilt + xml.slice(closeIndex)
}

function reshuffleSpTree(xml: string, edits: readonly PptxShapeLayerEdit[]): string | null {
  const openMatch = new RegExp(`<${P}spTree\\b[^>]*>`).exec(xml)
  if (!openMatch || openMatch.index === undefined) return null
  const openEnd = openMatch.index + openMatch[0].length
  const closeStart = xml.lastIndexOf('</')
  const closeTagMatch = new RegExp(`<\\/${P}spTree>`).exec(xml.slice(openEnd))
  if (!closeTagMatch || closeTagMatch.index === undefined) return null
  const closeIndex = openEnd + closeTagMatch.index
  if (closeIndex > closeStart) return null
  return reshuffleContainer(xml, openEnd, closeIndex, listShapeSpans(xml), edits)
}

function parentGroupSpanOf(xml: string, shapeStart: number, shapeEnd: number): ShapeSpan | null {
  const groups = listTagSpans(xml, 'grpSp')
    .filter((group) => group.start <= shapeStart && group.end >= shapeEnd)
    .sort((a, b) => a.block.length - b.block.length)
  for (const group of groups) {
    const openEnd = group.block.indexOf('>') + 1
    const closeStart = group.block.lastIndexOf('</')
    if (openEnd <= 0 || closeStart <= openEnd) continue
    const inner = group.block.slice(openEnd, closeStart)
    const children = listDirectChildren(inner, group.start + openEnd)
    if (children.some((child) => child.start === shapeStart && child.end === shapeEnd)) {
      return group
    }
  }
  return null
}

function reshuffleNestedGroup(
  xml: string,
  group: ShapeSpan,
  edits: readonly PptxShapeLayerEdit[],
): string | null {
  const openEnd = group.start + group.block.indexOf('>') + 1
  const closeStart = group.start + group.block.lastIndexOf('</')
  if (closeStart <= openEnd) return null
  return reshuffleContainer(xml, openEnd, closeStart, listShapeSpans(xml), edits)
}

function isTopLevelShapeSpan(xml: string, shape: ShapeSpan): boolean {
  const info = spTreeInfoOf(xml)
  if (!info) return false
  return info.children.some(
    (child) =>
      localXmlName(child.name) === 'sp' && child.start === shape.start && child.end === shape.end,
  )
}

/** 调整形状层级顺序：重排幻灯片 spTree 第一层绘图元素（含普通形状、图片、表格等）。 */
export async function patchPptxShapeLayer(
  data: Uint8Array,
  edits: readonly PptxShapeLayerEdit[],
): Promise<PptxShapeLayerPatchResult> {
  if (edits.length === 0) return { bytes: data, changedShapes: 0 }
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
    const bySlide = new Map<number, PptxShapeLayerEdit[]>()
    for (const edit of edits) {
      if (
        !Number.isInteger(edit.slideIndex) ||
        edit.slideIndex < 0 ||
        edit.slideIndex >= slidePaths.length
      ) {
        return { bytes: null, reason: 'slide-missing' }
      }
      const list = bySlide.get(edit.slideIndex) ?? []
      list.push(edit)
      bySlide.set(edit.slideIndex, list)
    }
    let changedShapes = 0
    for (const [slideIndex, slideEdits] of bySlide) {
      const slidePath = slidePaths[slideIndex]!
      const entry = zip.file(slidePath)
      if (!entry) return { bytes: null, reason: 'slide-missing' }
      const xml = await entry.async('string')
      let nextXml = xml
      const initialSpans = listShapeSpans(nextXml)
      const topEdits: PptxShapeLayerEdit[] = []
      const nestedGroups = new Map<number, { group: ShapeSpan; edits: PptxShapeLayerEdit[] }>()
      for (const edit of slideEdits) {
        const span = initialSpans[edit.sourceIndex]
        if (!span) return { bytes: null, reason: 'shape-missing' }
        if (isTopLevelShapeSpan(nextXml, span)) {
          topEdits.push(edit)
          continue
        }
        const group = parentGroupSpanOf(nextXml, span.start, span.end)
        if (!group) return { bytes: null, reason: 'shape-not-movable' }
        const bucket = nestedGroups.get(group.start) ?? { group, edits: [] }
        bucket.edits.push(edit)
        nestedGroups.set(group.start, bucket)
      }
      for (const { group, edits: groupEdits } of nestedGroups.values()) {
        const updated = reshuffleNestedGroup(nextXml, group, groupEdits)
        if (updated === null) return { bytes: null, reason: 'shape-not-movable' }
        nextXml = updated
      }
      if (topEdits.length > 0) {
        for (const edit of topEdits) {
          const spans = listShapeSpans(nextXml)
          if (!spans[edit.sourceIndex]) return { bytes: null, reason: 'shape-missing' }
          const check = reshuffleSpTree(nextXml, [
            { slideIndex, sourceIndex: edit.sourceIndex, delta: 1 },
          ])
          if (check === null) return { bytes: null, reason: 'shape-not-movable' }
        }
        const topUpdated = reshuffleSpTree(nextXml, topEdits)
        if (topUpdated === null) return { bytes: null, reason: 'shape-not-movable' }
        nextXml = topUpdated
      }
      if (nextXml !== xml) {
        changedShapes += new Set(slideEdits.map((edit) => edit.sourceIndex)).size
        zip.file(slidePath, nextXml)
      }
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedShapes }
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

function chartFrameSpanOf(xml: string, chartIndex: number): ShapeSpan | null {
  const frames = listTagSpans(xml, 'graphicFrame').filter((span) =>
    new RegExp(`<${P}chart\\b`).test(span.block),
  )
  return frames[chartIndex] ?? null
}

function chartRidOfFrame(block: string): string | undefined {
  const tag = new RegExp(`<${P}chart\\b[^>]*\\/?>`).exec(block)?.[0] ?? ''
  return /\br:id="([^"]+)"/.exec(tag)?.[1]
}

/** 新增/删除图表对象或切换图表类型（新增图表写入独立图表部件与关系）。 */
export async function patchPptxChartObjects(
  data: Uint8Array,
  ops: readonly PptxChartObjectOp[],
): Promise<PptxChartObjectPatchResult> {
  if (ops.length === 0) return { bytes: data, changedCharts: 0 }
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
    let changedCharts = 0
    for (const op of ops) {
      if (
        !Number.isInteger(op.slideIndex) ||
        op.slideIndex < 0 ||
        op.slideIndex >= slidePaths.length
      ) {
        return { bytes: null, reason: 'slide-missing' }
      }
      const slidePath = slidePaths[op.slideIndex]!
      const entry = zip.file(slidePath)
      if (!entry) return { bytes: null, reason: 'slide-missing' }
      const xml = await entry.async('string')
      if (op.kind === 'remove') {
        const span = chartFrameSpanOf(xml, op.chartIndex)
        if (!span) return { bytes: null, reason: 'chart-missing' }
        zip.file(slidePath, xml.slice(0, span.start) + xml.slice(span.end))
        changedCharts += 1
        continue
      }
      if (op.kind === 'type') {
        const span = chartFrameSpanOf(xml, op.chartIndex)
        if (!span) return { bytes: null, reason: 'chart-missing' }
        const rid = chartRidOfFrame(span.block)
        const targets = await readSlideRelTargets(zip, slidePath)
        const chartPath = rid ? targets.get(rid) : undefined
        if (!chartPath) return { bytes: null, reason: 'chart-missing' }
        const chartEntry = zip.file(chartPath)
        if (!chartEntry) return { bytes: null, reason: 'chart-missing' }
        const chartXml = await chartEntry.async('string')
        const nextChart = patchPptxChartTypeXml(chartXml, op.chartType)
        if (!nextChart) return { bytes: null, reason: 'invalid-data' }
        if (nextChart !== chartXml) {
          zip.file(chartPath, nextChart)
          changedCharts += 1
        }
        continue
      }
      const chartXml = buildPptxChartXml(op.data)
      if (!chartXml) return { bytes: null, reason: 'invalid-data' }
      let maxChart = 0
      for (const name of Object.keys(zip.files)) {
        const match = /^ppt\/charts\/chart(\d+)\.xml$/.exec(name)
        if (match) maxChart = Math.max(maxChart, Number(match[1]))
      }
      const chartNo = maxChart + 1
      const chartPath = `ppt/charts/chart${chartNo}.xml`
      zip.file(chartPath, chartXml)
      await ensureContentTypeOverride(
        zip,
        `/${chartPath}`,
        'application/vnd.openxmlformats-officedocument.drawingml.chart+xml',
      )
      const relsPath = slideRelsPathOf(slidePath)
      const relsXml =
        (await zip.file(relsPath)?.async('string')) ??
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>'
      const added = await addRelationshipToXml(
        relsXml,
        'http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart',
        relativeTargetFromSlide(slidePath, chartPath),
      )
      zip.file(relsPath, added.relsXml)
      let maxId = 1
      for (const match of xml.matchAll(/<[A-Za-z0-9_:]*cNvPr\b[^>]*\bid="(\d+)"/g)) {
        maxId = Math.max(maxId, Number(match[1]))
      }
      const frameId = maxId + 1
      const x = op.x ?? 914400
      const y = op.y ?? 914400
      const width = op.width ?? 5486400
      const height = op.height ?? 3200400
      if (![x, y, width, height].every((n) => Number.isFinite(n)) || width <= 0 || height <= 0) {
        return { bytes: null, reason: 'invalid-geometry' }
      }
      const frame = `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${frameId}" name="图表 ${chartNo}"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="${Math.round(x)}" y="${Math.round(y)}"/><a:ext cx="${Math.round(width)}" cy="${Math.round(height)}"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="${added.rid}"/></a:graphicData></a:graphic></p:graphicFrame>`
      const close = new RegExp(`<\\/${P}spTree>`).exec(xml)
      if (!close || close.index === undefined) return { bytes: null, reason: 'slide-missing' }
      zip.file(slidePath, xml.slice(0, close.index) + frame + xml.slice(close.index))
      changedCharts += 1
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedCharts }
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

async function ensureContentTypeOverride(
  zip: JSZip,
  partName: string,
  contentType: string,
): Promise<void> {
  const entry = zip.file('[Content_Types].xml')
  if (!entry) return
  const xml = await entry.async('string')
  if (xml.includes(`PartName="${partName}"`)) return
  const override = `<Override PartName="${partName}" ContentType="${contentType}"/>`
  const next = xml.includes('</Types>')
    ? xml.replace('</Types>', `${override}</Types>`)
    : `${xml}${override}`
  zip.file('[Content_Types].xml', next)
}

async function addRelationshipToXml(
  relsXml: string,
  type: string,
  target: string,
): Promise<{ relsXml: string; rid: string }> {
  let maxRid = 0
  const used = new Set<string>()
  for (const match of relsXml.matchAll(/\bId="([^"]+)"/g)) {
    const id = match[1] ?? ''
    used.add(id)
    const numeric = /^rId(\d+)$/.exec(id)
    if (numeric?.[1]) maxRid = Math.max(maxRid, Number(numeric[1]))
  }
  let next = maxRid + 1
  while (used.has(`rId${next}`)) next += 1
  const rid = `rId${next}`
  const relation = `<Relationship Id="${rid}" Type="${type}" Target="${target}"/>`
  const nextXml = relsXml.includes('</Relationships>')
    ? relsXml.replace('</Relationships>', `${relation}</Relationships>`)
    : `${relsXml}${relation}`
  return { relsXml: nextXml, rid }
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

interface SpTreeInfo {
  readonly openEnd: number
  readonly closeIndex: number
  readonly children: readonly PptxDirectChild[]
}

function spTreeInfoOf(xml: string): SpTreeInfo | null {
  const openMatch = new RegExp(`<${P}spTree\\b[^>]*>`).exec(xml)
  if (!openMatch || openMatch.index === undefined) return null
  const openEnd = openMatch.index + openMatch[0].length
  const closeMatch = new RegExp(`<\\/${P}spTree>`).exec(xml.slice(openEnd))
  if (!closeMatch || closeMatch.index === undefined) return null
  const closeIndex = openEnd + closeMatch.index
  return {
    openEnd,
    closeIndex,
    children: listDirectChildren(xml.slice(openEnd, closeIndex), openEnd),
  }
}

function rebuildSpTree(
  xml: string,
  info: SpTreeInfo,
  emit: (child: PptxDirectChild, index: number) => readonly string[],
): string {
  const inner = xml.slice(info.openEnd, info.closeIndex)
  let rebuilt = ''
  let cursor = 0
  for (let index = 0; index < info.children.length; index += 1) {
    const child = info.children[index]!
    rebuilt += inner.slice(cursor, child.start - info.openEnd)
    rebuilt += emit(child, index).join('')
    cursor = child.end - info.openEnd
  }
  rebuilt += inner.slice(cursor)
  return xml.slice(0, info.openEnd) + rebuilt + xml.slice(info.closeIndex)
}

function topLevelShapeMap(
  xml: string,
  info: SpTreeInfo,
): Map<
  number,
  { childIndex: number; block: string; geometry: Omit<PptxShapeGeometry, 'sourceIndex'> }
> {
  const spans = listShapeSpans(xml)
  const map = new Map<
    number,
    { childIndex: number; block: string; geometry: Omit<PptxShapeGeometry, 'sourceIndex'> }
  >()
  for (let index = 0; index < info.children.length; index += 1) {
    const child = info.children[index]!
    if (localXmlName(child.name) !== 'sp') continue
    const sourceIndex = spans.findIndex(
      (span) => span.start === child.start && span.end === child.end,
    )
    if (sourceIndex < 0) continue
    const geometry = readShapeGeometry(child.block)
    if (!geometry) continue
    map.set(sourceIndex, { childIndex: index, block: child.block, geometry })
  }
  return map
}

function groupShapesInXml(xml: string, sourceIndexes: readonly number[]): string | null {
  const info = spTreeInfoOf(xml)
  if (!info) return null
  const unique = Array.from(new Set(sourceIndexes))
  if (unique.length < 2) return null
  const shapeMap = topLevelShapeMap(xml, info)
  const selected: {
    childIndex: number
    block: string
    geometry: Omit<PptxShapeGeometry, 'sourceIndex'>
  }[] = []
  for (const sourceIndex of unique) {
    const item = shapeMap.get(sourceIndex)
    if (!item) return null
    selected.push(item)
  }
  selected.sort((a, b) => a.childIndex - b.childIndex)
  const minX = Math.min(...selected.map((item) => item.geometry.x))
  const minY = Math.min(...selected.map((item) => item.geometry.y))
  const maxX = Math.max(...selected.map((item) => item.geometry.x + item.geometry.width))
  const maxY = Math.max(...selected.map((item) => item.geometry.y + item.geometry.height))
  const width = maxX - minX
  const height = maxY - minY
  if (width <= 0 || height <= 0) return null
  let maxId = 1
  for (const match of xml.matchAll(/<[A-Za-z0-9_:]*cNvPr\b[^>]*\bid="(\d+)"/g)) {
    maxId = Math.max(maxId, Number(match[1]))
  }
  const groupId = maxId + 1
  const groupXml = `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="${groupId}" name="组合 ${groupId}"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="${minX}" y="${minY}"/><a:ext cx="${width}" cy="${height}"/><a:chOff x="${minX}" y="${minY}"/><a:chExt cx="${width}" cy="${height}"/></a:xfrm></p:grpSpPr>${selected.map((item) => item.block).join('')}</p:grpSp>`
  const selectedChildIndexes = new Set(selected.map((item) => item.childIndex))
  const firstChildIndex = selected[0]!.childIndex
  return rebuildSpTree(xml, info, (child, index) => {
    if (!selectedChildIndexes.has(index)) return [child.block]
    return index === firstChildIndex ? [groupXml] : []
  })
}

function transformChildXfrmForUngroup(
  block: string,
  offX: number,
  offY: number,
  scaleX: number,
  scaleY: number,
  chOffX: number,
  chOffY: number,
): string {
  const xfrmRe = new RegExp(`<${P}xfrm\\b[^>]*>[\\s\\S]*?<\\/${P}xfrm>`)
  const xfrm = xfrmRe.exec(block)?.[0]
  if (!xfrm) return block
  let next = xfrm
  const offTag = new RegExp(`<${P}off\\b[^>]*\\/>`).exec(next)?.[0]
  if (offTag) {
    const x = parsePptxTagNumber(offTag, 'x')
    const y = parsePptxTagNumber(offTag, 'y')
    if (x !== undefined && y !== undefined) {
      let updated = setPptxAttrValue(offTag, 'x', String(Math.round(offX + (x - chOffX) * scaleX)))
      updated = setPptxAttrValue(updated, 'y', String(Math.round(offY + (y - chOffY) * scaleY)))
      next = next.replace(offTag, updated)
    }
  }
  const extTag = new RegExp(`<${P}ext\\b[^>]*\\/>`).exec(next)?.[0]
  if (extTag) {
    const cx = parsePptxTagNumber(extTag, 'cx')
    const cy = parsePptxTagNumber(extTag, 'cy')
    if (cx !== undefined && cy !== undefined) {
      let updated = setPptxAttrValue(extTag, 'cx', String(Math.round(cx * scaleX)))
      updated = setPptxAttrValue(updated, 'cy', String(Math.round(cy * scaleY)))
      next = next.replace(extTag, updated)
    }
  }
  return block.replace(xfrm, next)
}

function flattenGroupLeaves(groupBlock: string): string[] {
  const openEnd = groupBlock.indexOf('>') + 1
  const closeStart = groupBlock.lastIndexOf('</')
  if (openEnd <= 0 || closeStart <= openEnd) return []
  const xfrm = new RegExp(`<${P}xfrm\\b[^>]*>[\\s\\S]*?<\\/${P}xfrm>`).exec(groupBlock)?.[0] ?? ''
  const offTag = new RegExp(`<${P}off\\b[^>]*\\/>`).exec(xfrm)?.[0] ?? ''
  const extTag = new RegExp(`<${P}ext\\b[^>]*\\/>`).exec(xfrm)?.[0] ?? ''
  const chOffTag = new RegExp(`<${P}chOff\\b[^>]*\\/>`).exec(xfrm)?.[0] ?? ''
  const chExtTag = new RegExp(`<${P}chExt\\b[^>]*\\/>`).exec(xfrm)?.[0] ?? ''
  const offX = parsePptxTagNumber(offTag, 'x') ?? 0
  const offY = parsePptxTagNumber(offTag, 'y') ?? 0
  const extCx = parsePptxTagNumber(extTag, 'cx') ?? 0
  const extCy = parsePptxTagNumber(extTag, 'cy') ?? 0
  const chOffX = parsePptxTagNumber(chOffTag, 'x') ?? 0
  const chOffY = parsePptxTagNumber(chOffTag, 'y') ?? 0
  const chExtCx = parsePptxTagNumber(chExtTag, 'cx') ?? extCx
  const chExtCy = parsePptxTagNumber(chExtTag, 'cy') ?? extCy
  const scaleX = chExtCx > 0 && extCx > 0 ? extCx / chExtCx : 1
  const scaleY = chExtCy > 0 && extCy > 0 ? extCy / chExtCy : 1
  const inner = groupBlock.slice(openEnd, closeStart)
  const children = listDirectChildren(inner, 0)
  const flattened: string[] = []
  for (const child of children) {
    if (!PPTX_DRAWABLE_TAGS.has(localXmlName(child.name))) continue
    if (localXmlName(child.name) === 'grpSp') {
      for (const leaf of flattenGroupLeaves(child.block)) {
        flattened.push(
          transformChildXfrmForUngroup(leaf, offX, offY, scaleX, scaleY, chOffX, chOffY),
        )
      }
      continue
    }
    flattened.push(
      transformChildXfrmForUngroup(child.block, offX, offY, scaleX, scaleY, chOffX, chOffY),
    )
  }
  return flattened
}

function ungroupInXml(xml: string, groupIndex: number): string | null {
  const info = spTreeInfoOf(xml)
  if (!info) return null
  const groupEntries = info.children
    .map((child, index) => ({ child, index }))
    .filter((entry) => localXmlName(entry.child.name) === 'grpSp')
  if (!Number.isInteger(groupIndex) || groupIndex < 0 || groupIndex >= groupEntries.length) {
    return null
  }
  const target = groupEntries[groupIndex]!
  const flattened = flattenGroupLeaves(target.child.block)
  if (flattened.length === 0) return null
  return rebuildSpTree(xml, info, (child, index) =>
    index === target.index ? flattened : [child.block],
  )
}

/** 读取每页第一层形状组合（p:grpSp）信息。 */
export async function extractPptxShapeGroupSeed(data: Uint8Array): Promise<PptxShapeGroupSeed> {
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { slides: [], reason: 'not-pptx' }
  }
  try {
    const slidePaths = await resolveSlidePaths(zip)
    if (slidePaths.length === 0) return { slides: [], reason: 'no-slides' }
    const slides: PptxShapeGroupSeedSlide[] = []
    for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex += 1) {
      const entry = zip.file(slidePaths[slideIndex]!)
      if (!entry) continue
      const xml = await entry.async('string')
      const info = spTreeInfoOf(xml)
      const groups: PptxShapeGroupInfo[] = []
      if (info) {
        for (const child of info.children) {
          if (localXmlName(child.name) !== 'grpSp') continue
          const cNvPr = /<[A-Za-z0-9_:]*cNvPr\b[^>]*>/.exec(child.block)?.[0] ?? ''
          const rawName = /\bname="([^"]*)"/.exec(cNvPr)?.[1] ?? ''
          const name = rawName ? decodeXmlText(rawName) : `组合 ${groups.length + 1}`
          const openEnd = child.block.indexOf('>') + 1
          const closeStart = child.block.lastIndexOf('</')
          const subChildren =
            openEnd > 0 && closeStart > openEnd
              ? listDirectChildren(child.block.slice(openEnd, closeStart), 0)
              : []
          const childCount = subChildren.filter((item) =>
            PPTX_DRAWABLE_TAGS.has(localXmlName(item.name)),
          ).length
          groups.push({ groupIndex: groups.length, name, childCount })
        }
      }
      slides.push({ slideIndex, groups })
    }
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 组合/取消组合幻灯片第一层形状（无 DOM 环境）。 */
export async function patchPptxShapeGroup(
  data: Uint8Array,
  edits: readonly PptxShapeGroupEdit[],
): Promise<PptxShapeGroupPatchResult> {
  if (edits.length === 0) return { bytes: data, changedGroups: 0 }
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
    let changedGroups = 0
    for (const edit of edits) {
      if (
        !Number.isInteger(edit.slideIndex) ||
        edit.slideIndex < 0 ||
        edit.slideIndex >= slidePaths.length
      ) {
        return { bytes: null, reason: 'slide-missing' }
      }
      const path = slidePaths[edit.slideIndex]!
      const entry = zip.file(path)
      if (!entry) return { bytes: null, reason: 'slide-missing' }
      let xml = await entry.async('string')
      const original = xml
      for (const op of edit.ops) {
        const next =
          op.kind === 'group'
            ? groupShapesInXml(xml, op.sourceIndexes)
            : ungroupInXml(xml, op.groupIndex)
        if (next === null) return { bytes: null, reason: 'invalid-group' }
        xml = next
      }
      if (xml !== original) {
        zip.file(path, xml)
        changedGroups += 1
      }
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedGroups }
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

function xmlAttrValue(tag: string, name: string): string | undefined {
  return new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1]
}

/** 读取演示文稿可用版式与每页当前版式关系。 */
export async function extractPptxLayoutSeed(data: Uint8Array): Promise<PptxLayoutSeed> {
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { layouts: [], slides: [], reason: 'not-pptx' }
  }
  try {
    const slidePaths = await resolveSlidePaths(zip)
    if (slidePaths.length === 0) return { layouts: [], slides: [], reason: 'no-slides' }
    const layoutPaths = Object.keys(zip.files)
      .filter((name) => /^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(name))
      .sort(
        (a, b) => Number(/(\d+)\.xml$/.exec(a)?.[1] ?? 0) - Number(/(\d+)\.xml$/.exec(b)?.[1] ?? 0),
      )
    const layouts: PptxLayoutInfo[] = []
    const themeByMaster = new Map<
      string,
      {
        majorFont?: string
        minorFont?: string
        colors?: Record<string, string>
        effectStyles?: string[]
        masterBackground?: string
        masterBackgroundGradient?: string[]
        masterBackgroundImagePath?: string
      }
    >()
    const backgroundImageRelIdOf = (xml: string): string | undefined => {
      const bg = /<[A-Za-z0-9_:]*bg\b[^>]*>[\s\S]*?<\/[A-Za-z0-9_:]*bg>/.exec(xml)?.[0]
      if (!bg) return undefined
      const blip = /<[A-Za-z0-9_:]*blip\b[^>]*>/.exec(bg)?.[0]
      return blip ? /\br:embed="([^"]+)"/.exec(blip)?.[1] : undefined
    }
    const backgroundImageCache = new Map<string, string | undefined>()
    const backgroundImageMime: Record<string, string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      gif: 'image/gif',
      webp: 'image/webp',
      bmp: 'image/bmp',
    }
    const readBackgroundImageDataUrl = async (
      mediaPath: string | undefined,
    ): Promise<string | undefined> => {
      if (!mediaPath) return undefined
      if (backgroundImageCache.has(mediaPath)) return backgroundImageCache.get(mediaPath)
      const ext = mediaPath.includes('.') ? (mediaPath.split('.').pop() ?? '').toLowerCase() : ''
      const mime = backgroundImageMime[ext]
      let dataUrl: string | undefined
      if (mime) {
        const file = zip.file(mediaPath)
        if (file) {
          const buffer = await file.async('arraybuffer')
          if (buffer.byteLength <= 1.5 * 1024 * 1024) {
            dataUrl = `data:${mime};base64,${arrayBufferToBase64(buffer)}`
          }
        }
      }
      backgroundImageCache.set(mediaPath, dataUrl)
      return dataUrl
    }
    const normalizeRgb = (raw: string | undefined): string | undefined => {
      const value = (raw ?? '').trim().replace(/^#/, '').toUpperCase()
      return /^[0-9A-F]{6}$/.test(value) ? value : undefined
    }
    const gradientBackgroundOf = (
      xml: string,
      colors: Readonly<Record<string, string>> | undefined,
    ): string[] | undefined => {
      const bg = /<[A-Za-z0-9_:]*bg\b[^>]*>[\s\S]*?<\/[A-Za-z0-9_:]*bg>/.exec(xml)?.[0]
      if (!bg || !/<[A-Za-z0-9_:]*gradFill\b/.test(bg)) return undefined
      const stops: string[] = []
      for (const stop of bg.matchAll(/<[A-Za-z0-9_:]*gs\b[^>]*>([\s\S]*?)<\/[A-Za-z0-9_:]*gs>/g)) {
        const body = stop[1] ?? ''
        const rgb = /\bsrgbClr\b[^>]*\bval="([0-9A-Fa-f]{6})"/.exec(body)?.[1]
        if (rgb) {
          const normalized = normalizeRgb(rgb)
          if (normalized) stops.push(normalized)
          continue
        }
        const scheme = /\bschemeClr\b[^>]*\bval="([A-Za-z0-9]+)"/.exec(body)?.[1]
        const mapped = scheme ? colors?.[scheme] : undefined
        const normalized = normalizeRgb(mapped)
        if (normalized) stops.push(normalized)
      }
      return stops.length >= 2 ? stops : undefined
    }
    const solidBackgroundOf = (
      xml: string,
      colors: Readonly<Record<string, string>> | undefined,
    ): string | undefined => {
      const bg = /<[A-Za-z0-9_:]*bg\b[^>]*>[\s\S]*?<\/[A-Za-z0-9_:]*bg>/.exec(xml)?.[0]
      if (!bg) return undefined
      const rgb = /\bsrgbClr\b[^>]*\bval="([0-9A-Fa-f]{6})"/.exec(bg)?.[1]
      if (rgb) return normalizeRgb(rgb)
      const scheme = /\bschemeClr\b[^>]*\bval="([A-Za-z0-9]+)"/.exec(bg)?.[1]
      if (!scheme || !colors) return undefined
      const key =
        scheme === 'bg1'
          ? 'lt1'
          : scheme === 'tx1'
            ? 'dk1'
            : scheme === 'bg2'
              ? 'lt2'
              : scheme === 'tx2'
                ? 'dk2'
                : scheme
      return normalizeRgb(colors[key])
    }
    for (let index = 0; index < layoutPaths.length; index += 1) {
      const layoutPath = layoutPaths[index]!
      const xml = await zip.file(layoutPath)!.async('string')
      const cSld = /<[A-Za-z0-9_:]*cSld\b[^>]*>/.exec(xml)?.[0] ?? ''
      const rawName = xmlAttrValue(cSld, 'name')
      const name = rawName ? decodeXmlText(rawName) : ''
      let masterPath: string | undefined
      const relEntry = zip.file(slideRelsPathOf(layoutPath))
      if (relEntry) {
        const relsXml = await relEntry.async('string')
        for (const match of relsXml.matchAll(/<Relationship\b[^>]*>/g)) {
          const type = xmlAttrValue(match[0], 'Type') ?? ''
          if (!type.endsWith('/slideMaster')) continue
          const target = xmlAttrValue(match[0], 'Target')
          if (target) masterPath = resolveRelTarget(layoutPath, target.replace(/&amp;/g, '&'))
          break
        }
      }
      const layoutShapes = listShapeSpans(xml)
      const placeholders: PptxLayoutPlaceholderInfo[] = []
      for (const span of layoutShapes) {
        const ph = new RegExp(`<${P}ph\\b[^>]*>`).exec(span.block)?.[0]
        if (!ph) continue
        const cNvPr = /<[A-Za-z0-9_:]*cNvPr\b[^>]*>/.exec(span.block)?.[0] ?? ''
        const rawPhName = xmlAttrValue(cNvPr, 'name') ?? ''
        const geometry = readShapeGeometry(span.block)
        placeholders.push({
          type: xmlAttrValue(ph, 'type') ?? 'body',
          name: rawPhName ? decodeXmlText(rawPhName) : `占位符 ${placeholders.length + 1}`,
          ...(geometry ?? {}),
        })
      }
      let themeInfo = masterPath ? themeByMaster.get(masterPath) : undefined
      if (masterPath && !themeInfo) {
        themeInfo = {}
        const masterXml = (await zip.file(masterPath)?.async('string')) ?? ''
        const masterRels = (await zip.file(slideRelsPathOf(masterPath))?.async('string')) ?? ''
        let themePath: string | undefined
        for (const match of masterRels.matchAll(/<Relationship\b[^>]*>/g)) {
          const type = xmlAttrValue(match[0], 'Type') ?? ''
          if (!type.endsWith('/theme')) continue
          const target = xmlAttrValue(match[0], 'Target')
          if (target) themePath = resolveRelTarget(masterPath, target.replace(/&amp;/g, '&'))
          break
        }
        const themeXml = themePath ? ((await zip.file(themePath)?.async('string')) ?? '') : ''
        if (themeXml) {
          const major =
            /<[A-Za-z0-9_:]*majorFont\b[^>]*>[\s\S]*?<[A-Za-z0-9_:]*latin\b[^>]*\btypeface="([^"]*)"/.exec(
              themeXml,
            )?.[1]
          const minor =
            /<[A-Za-z0-9_:]*minorFont\b[^>]*>[\s\S]*?<[A-Za-z0-9_:]*latin\b[^>]*\btypeface="([^"]*)"/.exec(
              themeXml,
            )?.[1]
          if (major) themeInfo.majorFont = decodeXmlText(major)
          if (minor) themeInfo.minorFont = decodeXmlText(minor)
          const schemeBlock =
            /<[A-Za-z0-9_:]*clrScheme\b[^>]*>([\s\S]*?)<\/[A-Za-z0-9_:]*clrScheme>/.exec(
              themeXml,
            )?.[1] ?? ''
          const colors: Record<string, string> = {}
          for (const entry of schemeBlock.matchAll(/<([A-Za-z0-9_:]+)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
            const tag = (entry[1]?.split(':').pop() ?? '').trim()
            const body = entry[2] ?? ''
            if (!tag || tag === 'extLst') continue
            const hex =
              /<[A-Za-z0-9_:]*srgbClr\b[^>]*\bval="([0-9A-Fa-f]{6})"/.exec(body)?.[1] ??
              /<[A-Za-z0-9_:]*sysClr\b[^>]*\blastClr="([0-9A-Fa-f]{6})"/.exec(body)?.[1]
            const rgb = normalizeRgb(hex)
            if (rgb) colors[tag] = rgb
          }
          if (Object.keys(colors).length > 0) themeInfo.colors = colors
          const effectBlock =
            /<[A-Za-z0-9_:]*effectStyleLst\b[^>]*>([\s\S]*?)<\/[A-Za-z0-9_:]*effectStyleLst>/.exec(
              themeXml,
            )?.[1] ?? ''
          if (effectBlock) {
            const effects: string[] = []
            const tags: [RegExp, string][] = [
              [/\bouterShdw\b/, '外阴影'],
              [/\binnerShdw\b/, '内阴影'],
              [/\bglow\b/, '发光'],
              [/\bsoftEdge\b/, '柔化边缘'],
              [/\breflection\b/, '倒影'],
              [/\bblur\b/, '模糊'],
            ]
            for (const [pattern, label] of tags) {
              if (pattern.test(effectBlock)) effects.push(label)
            }
            if (effects.length > 0) themeInfo.effectStyles = effects
          }
        }
        themeInfo.masterBackground = solidBackgroundOf(masterXml, themeInfo.colors)
        themeInfo.masterBackgroundGradient = gradientBackgroundOf(masterXml, themeInfo.colors)
        const masterBgRid = backgroundImageRelIdOf(masterXml)
        if (masterBgRid && masterPath) {
          const masterTargets = await readSlideRelTargets(zip, masterPath)
          themeInfo.masterBackgroundImagePath = masterTargets.get(masterBgRid)
        }
        themeByMaster.set(masterPath, themeInfo)
      }
      const layoutBackground =
        solidBackgroundOf(xml, themeInfo?.colors) ?? themeInfo?.masterBackground
      const layoutGradient =
        gradientBackgroundOf(xml, themeInfo?.colors) ?? themeInfo?.masterBackgroundGradient
      const layoutBgRid = backgroundImageRelIdOf(xml)
      const layoutBgPath = layoutBgRid
        ? (await readSlideRelTargets(zip, layoutPath)).get(layoutBgRid)
        : themeInfo?.masterBackgroundImagePath
      const backgroundImageDataUrl = await readBackgroundImageDataUrl(layoutBgPath)
      layouts.push({
        layoutPath,
        name: name || `版式 ${index + 1}`,
        placeholderCount: placeholders.length,
        placeholders,
        ...(masterPath ? { masterPath } : {}),
        ...(layoutBackground ? { background: layoutBackground } : {}),
        ...(layoutGradient ? { backgroundGradient: layoutGradient } : {}),
        ...(backgroundImageDataUrl ? { backgroundImageDataUrl } : {}),
        ...(themeInfo?.majorFont ? { themeMajorFont: themeInfo.majorFont } : {}),
        ...(themeInfo?.minorFont ? { themeMinorFont: themeInfo.minorFont } : {}),
        ...(themeInfo?.colors ? { themeColors: themeInfo.colors } : {}),
        ...(themeInfo?.effectStyles ? { themeEffectStyles: themeInfo.effectStyles } : {}),
      })
    }
    const slides: PptxLayoutSeedSlide[] = []
    for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex += 1) {
      const slidePath = slidePaths[slideIndex]!
      let currentLayoutPath: string | undefined
      const relEntry = zip.file(slideRelsPathOf(slidePath))
      if (relEntry) {
        const relsXml = await relEntry.async('string')
        for (const match of relsXml.matchAll(/<Relationship\b[^>]*>/g)) {
          const type = xmlAttrValue(match[0], 'Type') ?? ''
          if (!type.endsWith('/slideLayout')) continue
          const target = xmlAttrValue(match[0], 'Target')
          if (target) currentLayoutPath = resolveRelTarget(slidePath, target.replace(/&amp;/g, '&'))
          break
        }
      }
      slides.push({ slideIndex, ...(currentLayoutPath ? { currentLayoutPath } : {}) })
    }
    return { layouts, slides }
  } catch {
    return { layouts: [], slides: [], reason: 'zip-failed' }
  }
}

/** 切换每页使用的版式：改写幻灯片与 slideLayout 的关系 Target，保留页面内容。 */
export async function patchPptxSlideLayouts(
  data: Uint8Array,
  edits: readonly PptxSlideLayoutEdit[],
): Promise<PptxSlideLayoutPatchResult> {
  if (edits.length === 0) return { bytes: data, changedSlides: 0 }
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
    let changedSlides = 0
    for (const edit of edits) {
      if (
        !Number.isInteger(edit.slideIndex) ||
        edit.slideIndex < 0 ||
        edit.slideIndex >= slidePaths.length
      ) {
        return { bytes: null, reason: 'slide-missing' }
      }
      if (
        !/^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(edit.layoutPath) ||
        !zip.file(edit.layoutPath)
      ) {
        return { bytes: null, reason: 'layout-missing' }
      }
      const slidePath = slidePaths[edit.slideIndex]!
      const relsPath = slideRelsPathOf(slidePath)
      const relsEntry = zip.file(relsPath)
      let relsXml =
        (await relsEntry?.async('string')) ??
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>'
      const target = relativeTargetFromSlide(slidePath, edit.layoutPath)
      let updated = false
      relsXml = relsXml.replace(/<Relationship\b[^>]*>/g, (tag) => {
        const type = xmlAttrValue(tag, 'Type') ?? ''
        if (!type.endsWith('/slideLayout')) return tag
        if (xmlAttrValue(tag, 'Target') === target) return tag
        updated = true
        return tag.replace(/\bTarget="[^"]*"/, `Target="${target}"`)
      })
      if (!/\/slideLayout"/.test(relsXml)) {
        const added = await addRelationshipToXml(
          relsXml,
          'http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout',
          target,
        )
        relsXml = added.relsXml
        updated = true
      }
      if (updated) {
        zip.file(relsPath, relsXml)
        changedSlides += 1
      }
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedSlides }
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

const PPTX_ANIMATION_PRESET: Record<PptxAnimationEffect, { id: number; cls: string }> = {
  appear: { id: 1, cls: 'entr' },
  flyIn: { id: 2, cls: 'entr' },
  spin: { id: 8, cls: 'emph' },
  fade: { id: 10, cls: 'entr' },
  wipe: { id: 22, cls: 'entr' },
  zoom: { id: 23, cls: 'entr' },
  floatIn: { id: 42, cls: 'entr' },
  dissolve: { id: 9, cls: 'entr' },
  wheel: { id: 21, cls: 'entr' },
  bounce: { id: 26, cls: 'entr' },
  path: { id: 1, cls: 'path' },
}

function animationEffectOfPreset(id: number, cls?: string): PptxAnimationEffect | null {
  for (const [effect, preset] of Object.entries(PPTX_ANIMATION_PRESET) as [
    PptxAnimationEffect,
    { id: number; cls: string },
  ][]) {
    if (preset.id === id && (!cls || preset.cls === cls)) return effect
  }
  if (cls) return null
  for (const [effect, preset] of Object.entries(PPTX_ANIMATION_PRESET) as [
    PptxAnimationEffect,
    { id: number; cls: string },
  ][]) {
    if (preset.id === id) return effect
  }
  return null
}

function triggerOfNodeType(nodeType: string): PptxAnimationTrigger {
  if (nodeType === 'withEffect') return 'withPrevious'
  if (nodeType === 'afterEffect') return 'afterPrevious'
  return 'onClick'
}

function nodeTypeOfTrigger(trigger: PptxAnimationTrigger): string {
  return trigger === 'withPrevious'
    ? 'withEffect'
    : trigger === 'afterPrevious'
      ? 'afterEffect'
      : 'clickEffect'
}

function buildAnimationTimingXml(
  animations: readonly (PptxAnimationEditItem & { shapeId: number })[],
): string {
  let id = 2
  const children = animations
    .map((item) => {
      const preset = PPTX_ANIMATION_PRESET[item.effect]
      const outerId = ++id
      const effectId = ++id
      const behaviorId = ++id
      const extraDelayMs = Math.max(0, Math.min(60000, Math.round(item.delayMs ?? 0)))
      const delay = (item.trigger === 'afterPrevious' ? 0 : 200000) + extraDelayMs
      const repeatCount = Math.max(1, Math.min(10, Math.round(item.repeatCount ?? 1)))
      const repeatAttr = repeatCount > 1 ? ` repeatCount="${repeatCount * 1000}"` : ''
      const easing = item.easing ?? 'none'
      const easingAttr =
        easing === 'easeIn'
          ? ' accel="50000"'
          : easing === 'easeOut'
            ? ' decel="50000"'
            : easing === 'easeInOut'
              ? ' accel="50000" decel="50000"'
              : ''
      const nextCond =
        item.trigger === 'onClick'
          ? '<p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond>'
          : '<p:cond delay="0"/>'
      const pathDx = Math.max(-2, Math.min(2, Math.round((item.pathDx ?? 0.25) * 1000) / 1000))
      const pathDy = Math.max(-2, Math.min(2, Math.round((item.pathDy ?? 0) * 1000) / 1000))
      const behavior =
        preset.cls === 'path'
          ? `<p:animMotion origin="layout" path="M 0 0 L ${pathDx} ${pathDy} E" pathEditMode="relative" rAng="0" ptsTypes=""><p:cBhvr additive="base"><p:cTn id="${behaviorId}" dur="${item.durationMs}" fill="hold"/><p:tgtEl><p:spTgt spid="${item.shapeId}"/></p:tgtEl><p:attrNameLst><p:attrName>ppt_x</p:attrName><p:attrName>ppt_y</p:attrName></p:attrNameLst></p:cBhvr></p:animMotion>`
          : preset.cls !== 'emph'
            ? `<p:set><p:cBhvr><p:cTn id="${behaviorId}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="${item.shapeId}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>`
            : `<p:animRot by="21600000"><p:cBhvr><p:cTn id="${behaviorId}" dur="${item.durationMs}" fill="hold"/><p:tgtEl><p:spTgt spid="${item.shapeId}"/></p:tgtEl><p:attrNameLst><p:attrName>r</p:attrName></p:attrNameLst></p:cBhvr></p:animRot>`
      return `<p:par><p:cTn id="${outerId}" fill="hold"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="${effectId}" presetID="${preset.id}" presetClass="${preset.cls}" presetSubtype="0" dur="${item.durationMs}"${repeatAttr}${easingAttr} fill="hold" nodeType="${nodeTypeOfTrigger(item.trigger)}"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>${behavior}</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn><p:prevCondLst>${nextCond}</p:prevCondLst></p:par>`
    })
    .join('')
  return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${children}</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>`
}

function readAnimationsOfSlideXml(xml: string): PptxAnimationInfo[] {
  const timing = new RegExp(`<${P}timing\\b[^>]*>[\\s\\S]*?<\\/${P}timing>`).exec(xml)?.[0] ?? ''
  if (!timing) return []
  const spans = listShapeSpans(xml)
  const sourceByShapeId = new Map<number, number>()
  for (let sourceIndex = 0; sourceIndex < spans.length; sourceIndex += 1) {
    const cNvPr = /<[A-Za-z0-9_:]*cNvPr\b[^>]*>/.exec(spans[sourceIndex]!.block)?.[0] ?? ''
    const idRaw = xmlAttrValue(cNvPr, 'id')
    if (idRaw && Number.isFinite(Number(idRaw))) sourceByShapeId.set(Number(idRaw), sourceIndex)
  }
  const openRe = new RegExp(`<${P}cTn\\b[^>]*\\bpresetID="(\\d+)"[^>]*>`, 'g')
  const matches: { index: number; effectId: number; tag: string }[] = []
  for (const match of timing.matchAll(openRe)) {
    if (match.index === undefined) continue
    matches.push({ index: match.index, effectId: Number(match[1]), tag: match[0] })
  }
  const animations: PptxAnimationInfo[] = []
  for (let i = 0; i < matches.length; i += 1) {
    const current = matches[i]!
    const end = i + 1 < matches.length ? matches[i + 1]!.index : timing.length
    const segment = timing.slice(current.index, end)
    const spidRaw = /\bspid="(\d+)"/.exec(segment)?.[1]
    const presetClass = xmlAttrValue(current.tag, 'presetClass')
    const effect = animationEffectOfPreset(current.effectId, presetClass)
    if (!spidRaw || !effect) continue
    const sourceIndex = sourceByShapeId.get(Number(spidRaw))
    if (sourceIndex === undefined) continue
    const nodeType = xmlAttrValue(current.tag, 'nodeType') ?? 'clickEffect'
    const durationRaw = xmlAttrValue(current.tag, 'dur')
    const durationMs =
      durationRaw && Number.isFinite(Number(durationRaw)) ? Math.max(100, Number(durationRaw)) : 500
    const trigger = triggerOfNodeType(nodeType)
    const repeatRaw = xmlAttrValue(current.tag, 'repeatCount')
    const repeatCount =
      repeatRaw && Number.isFinite(Number(repeatRaw))
        ? Math.max(1, Math.min(10, Math.round(Number(repeatRaw) / 1000)))
        : 1
    const prefix = timing.slice(Math.max(0, current.index - 400), current.index)
    const delayMatches = [...prefix.matchAll(/<[A-Za-z0-9_:]*cond\b[^>]*\bdelay="(\d+)"[^>]*\/>/g)]
    const outerDelayRaw =
      delayMatches.length > 0 ? delayMatches[delayMatches.length - 1]![1] : undefined
    const baseDelay = trigger === 'afterPrevious' ? 0 : 200000
    const delayMs =
      outerDelayRaw && Number.isFinite(Number(outerDelayRaw))
        ? Math.max(0, Math.min(60000, Number(outerDelayRaw) - baseDelay))
        : 0
    const pathRaw =
      effect === 'path'
        ? /\bpath="M\s+0\s+0\s+L\s+(-?[\d.]+)\s+(-?[\d.]+)\s+E"/i.exec(segment)
        : null
    const pathDx = pathRaw ? Math.max(-2, Math.min(2, Number(pathRaw[1]))) : undefined
    const pathDy = pathRaw ? Math.max(-2, Math.min(2, Number(pathRaw[2]))) : undefined
    const accelRaw = xmlAttrValue(current.tag, 'accel')
    const decelRaw = xmlAttrValue(current.tag, 'decel')
    const hasAccel = Boolean(accelRaw && Number(accelRaw) > 0)
    const hasDecel = Boolean(decelRaw && Number(decelRaw) > 0)
    const easing =
      hasAccel && hasDecel ? 'easeInOut' : hasAccel ? 'easeIn' : hasDecel ? 'easeOut' : undefined
    animations.push({
      sourceIndex,
      effect,
      trigger,
      durationMs,
      ...(delayMs > 0 ? { delayMs } : {}),
      ...(repeatCount > 1 ? { repeatCount } : {}),
      ...(easing ? { easing } : {}),
      ...(effect === 'path' && pathDx !== undefined && Number.isFinite(pathDx)
        ? { pathDx }
        : effect === 'path'
          ? { pathDx: 0.25 }
          : {}),
      ...(effect === 'path' && pathDy !== undefined && Number.isFinite(pathDy)
        ? { pathDy }
        : effect === 'path'
          ? { pathDy: 0 }
          : {}),
    })
  }
  return animations
}

/** 读取每页对象动画（按形状 sourceIndex 定位；支持 appear/fade/flyIn/zoom/spin/floatIn/wipe/dissolve/wheel/bounce/path）。 */
export async function extractPptxAnimationSeed(data: Uint8Array): Promise<PptxAnimationSeed> {
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { slides: [], reason: 'not-pptx' }
  }
  try {
    const slidePaths = await resolveSlidePaths(zip)
    if (slidePaths.length === 0) return { slides: [], reason: 'no-slides' }
    const slides: PptxAnimationSeedSlide[] = []
    for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex += 1) {
      const entry = zip.file(slidePaths[slideIndex]!)
      if (!entry) continue
      const xml = await entry.async('string')
      slides.push({ slideIndex, animations: readAnimationsOfSlideXml(xml) })
    }
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 整页替换对象动画时间轴（传空列表清除本页动画）。 */
export async function patchPptxAnimations(
  data: Uint8Array,
  edits: readonly PptxAnimationEdit[],
): Promise<PptxAnimationPatchResult> {
  if (edits.length === 0) return { bytes: data, changedSlides: 0 }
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
    let changedSlides = 0
    for (const edit of edits) {
      if (
        !Number.isInteger(edit.slideIndex) ||
        edit.slideIndex < 0 ||
        edit.slideIndex >= slidePaths.length
      ) {
        return { bytes: null, reason: 'slide-missing' }
      }
      const slidePath = slidePaths[edit.slideIndex]!
      const entry = zip.file(slidePath)
      if (!entry) return { bytes: null, reason: 'slide-missing' }
      const xml = await entry.async('string')
      const spans = listShapeSpans(xml)
      const shapeIdBySource = new Map<number, number>()
      for (let sourceIndex = 0; sourceIndex < spans.length; sourceIndex += 1) {
        const cNvPr = /<[A-Za-z0-9_:]*cNvPr\b[^>]*>/.exec(spans[sourceIndex]!.block)?.[0] ?? ''
        const idRaw = xmlAttrValue(cNvPr, 'id')
        if (idRaw && Number.isFinite(Number(idRaw))) shapeIdBySource.set(sourceIndex, Number(idRaw))
      }
      const resolved: (PptxAnimationEditItem & { shapeId: number })[] = []
      for (const item of edit.animations) {
        if (
          !PPTX_ANIMATION_PRESET[item.effect] ||
          !['onClick', 'withPrevious', 'afterPrevious'].includes(item.trigger) ||
          !Number.isFinite(item.durationMs) ||
          item.durationMs < 100 ||
          item.durationMs > 60000
        ) {
          return { bytes: null, reason: 'invalid-animation' }
        }
        const shapeId = shapeIdBySource.get(item.sourceIndex)
        if (shapeId === undefined) return { bytes: null, reason: 'shape-missing' }
        resolved.push({ ...item, shapeId })
      }
      const timingRe = new RegExp(`<${P}timing\\b[^>]*>[\\s\\S]*?<\\/${P}timing>`)
      let next = xml.replace(timingRe, '')
      if (resolved.length > 0) {
        const timing = buildAnimationTimingXml(resolved)
        const extLst = new RegExp(`<${P}extLst\\b`).exec(next)
        const insertAt = extLst?.index ?? next.lastIndexOf('</')
        if (insertAt < 0) return { bytes: null, reason: 'slide-missing' }
        next = next.slice(0, insertAt) + timing + next.slice(insertAt)
      }
      if (next !== xml) {
        zip.file(slidePath, next)
        changedSlides += 1
      }
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedSlides }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}
