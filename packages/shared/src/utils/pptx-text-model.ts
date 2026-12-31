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
import { parseOfficeImageDataUrl, type ParsedOfficeImage } from './office-image'
import { arrayBufferToBase64 } from './base64'
import { parsePptxChartXml, buildPptxChartXml, patchPptxChartTypeXml, type PptxChartData, type PptxChartType } from './pptx-chart'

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
  | PptxTextSeedReason
  | 'slide-missing'
  | 'table-missing'
  | 'cell-missing'

export interface PptxCellPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxCellPatchReason
  readonly changedCells?: number
}

const P = '(?:[A-Za-z0-9_]+:)?'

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
  const re = new RegExp(`<${P}${tag}\\b[^>]*\\/>|<${P}${tag}\\b[^>]*>[\\s\\S]*?<\\/${P}${tag}>`, 'g')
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

/** 提取 txBody 内容里各段落的文本（多段落以换行连接）。 */
function txBodyParagraphText(body: string): string {
  return listParagraphs(body)
    .map((paragraph) => {
      let text = ''
      for (const match of paragraph.matchAll(
        new RegExp(`<${P}t\\b[^>]*>([\\s\\S]*?)<\\/${P}t>`, 'g'),
      )) {
        text += decodeXmlText(match[1] ?? '')
      }
      return text
    })
    .join('\n')
}

/** 提取一个 `<p:sp>` 的文本（无 txBody 的形状返回 null）。 */
function extractShapeText(block: string): string | null {
  const tx = findTxBody(block)
  if (!tx) return null
  return txBodyParagraphText(tx.body)
}

/** 提取 graphicFrame 中表格各单元格的文本；非表格的 graphicFrame（图表等）返回 null。仅支持一层表格。 */
function extractTableCells(frameBlock: string): PptxTextSeedTableCell[] | null {
  const tableMatch = new RegExp(`<${P}tbl\\b[^>]*>[\\s\\S]*?<\\/${P}tbl>`).exec(frameBlock)
  if (!tableMatch) return null
  const cells: PptxTextSeedTableCell[] = []
  const rows = listTagSpans(tableMatch[0], 'tr')
  for (let row = 0; row < rows.length; row += 1) {
    const cols = listTagSpans(rows[row]!.block, 'tc')
    for (let col = 0; col < cols.length; col += 1) {
      const tx = findTxBody(cols[col]!.block)
      cells.push({ row, col, text: tx ? txBodyParagraphText(tx.body) : '' })
    }
  }
  return cells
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
    new RegExp(`<${P}pPr\\b[^>]*\\/>|<${P}pPr\\b[^>]*>[\\s\\S]*?<\\/${P}pPr>`).exec(inner)?.[0] ?? ''
  const endParaRPr =
    new RegExp(`<${P}endParaRPr\\b[^>]*\\/>|<${P}endParaRPr\\b[^>]*>[\\s\\S]*?<\\/${P}endParaRPr>`).exec(
      inner,
    )?.[0] ?? ''
  const firstRun = new RegExp(`<${P}r\\b[^>]*>[\\s\\S]*?<\\/${P}r>`).exec(inner)?.[0] ?? ''
  const rPr = firstRun
    ? (new RegExp(`<${P}rPr\\b[^>]*\\/>|<${P}rPr\\b[^>]*>[\\s\\S]*?<\\/${P}rPr>`).exec(firstRun)?.[0] ??
      '')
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

function rewriteShapeTextBlock(block: string, text: string): string | null {
  const tx = findTxBody(block)
  if (!tx) return null
  const nextBody = rewriteShapeBody(tx.body, text)
  return block.slice(0, tx.index) + tx.openTag + nextBody + tx.closeTag + block.slice(tx.index + tx.length)
}

/** 读取 PPTX 每页的可编辑文本块（无 DOM 环境）。 */
export async function extractPptxTextSeed(data: Uint8Array): Promise<PptxTextSeed> {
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
    const slides: PptxTextSeedSlide[] = []
    for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex += 1) {
      const entry = zip.file(slidePaths[slideIndex]!)
      if (!entry) continue
      const xml = await entry.async('string')
      const spans = listShapeSpans(xml)
      const blocks: PptxTextSeedBlock[] = []
      for (let sourceIndex = 0; sourceIndex < spans.length; sourceIndex += 1) {
        const text = extractShapeText(spans[sourceIndex]!.block)
        if (text === null) continue
        blocks.push({ sourceIndex, text })
      }
      const tables: PptxTextSeedTable[] = []
      const frames = listTagSpans(xml, 'graphicFrame')
      for (let sourceIndex = 0; sourceIndex < frames.length; sourceIndex += 1) {
        const cells = extractTableCells(frames[sourceIndex]!.block)
        if (cells === null) continue
        tables.push({ sourceIndex, cells })
      }
      slides.push({ slideIndex, blocks, tables })
    }
    return { slides }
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
  let changed = 0
  try {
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
      const xml = await entry.async('string')
      const spans = listShapeSpans(xml)
      const span =
        Number.isInteger(edit.sourceIndex) && edit.sourceIndex >= 0
          ? spans[edit.sourceIndex]
          : undefined
      if (!span) return { bytes: null, reason: 'shape-missing' }
      const replaced = rewriteShapeTextBlock(span.block, edit.text)
      if (replaced === null) return { bytes: null, reason: 'shape-missing' }
      zip.file(path, xml.slice(0, span.start) + replaced + xml.slice(span.end))
      changed += 1
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedBlocks: changed }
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
  let changed = 0
  try {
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
      const xml = await entry.async('string')
      const frames = listTagSpans(xml, 'graphicFrame')
      const frame =
        Number.isInteger(edit.sourceIndex) && edit.sourceIndex >= 0
          ? frames[edit.sourceIndex]
          : undefined
      if (!frame) return { bytes: null, reason: 'table-missing' }
      const replaced = rewriteTableCell(frame.block, edit.row, edit.col, edit.text)
      if (replaced === null) return { bytes: null, reason: 'cell-missing' }
      zip.file(path, xml.slice(0, frame.start) + replaced + xml.slice(frame.end))
      changed += 1
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedCells: changed }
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

function buildTextBoxShape(
  id: number,
  text: string,
  position: { x: number; y: number; width: number; height: number },
  fontSizePt: number,
): string {
  const size = Math.max(6, Math.min(96, Math.round(fontSizePt))) * 100
  const runs = text
    .split('\n')
    .map((line) => {
      const preserve = /^\s|\s$/.test(line) ? ' xml:space="preserve"' : ''
      const run =
        line.length > 0
          ? `<a:r><a:rPr lang="zh-CN" sz="${size}"/><a:t${preserve}>${escapeXmlText(line)}</a:t></a:r>`
          : ''
      return `<a:p>${run}</a:p>`
    })
    .join('')
  return (
    '<p:sp><p:nvSpPr>' +
    `<p:cNvPr id="${id}" name="文本框 ${id}"/>` +
    '<p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>' +
    '<p:spPr><a:xfrm>' +
    `<a:off x="${Math.round(position.x)}" y="${Math.round(position.y)}"/>` +
    `<a:ext cx="${Math.round(position.width)}" cy="${Math.round(position.height)}"/>` +
    '</a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>' +
    `<p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>${runs}</p:txBody></p:sp>`
  )
}

/** 在指定页追加文本框（纯字符串插入 `<p:sp>`，不改动既有内容）。 */
export async function appendPptxTextBoxes(
  data: Uint8Array,
  boxes: readonly PptxTextBoxAppend[],
): Promise<PptxTextBoxAppendResult> {
  if (boxes.length === 0) return { bytes: data, addedBoxes: 0 }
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
  let added = 0
  try {
    const closeSpTree = new RegExp(`</${P}spTree>`)
    for (const box of boxes) {
      if (
        !Number.isInteger(box.slideIndex) ||
        box.slideIndex < 0 ||
        box.slideIndex >= slidePaths.length
      ) {
        return { bytes: null, reason: 'slide-missing' }
      }
      const path = slidePaths[box.slideIndex]!
      const entry = zip.file(path)
      if (!entry) return { bytes: null, reason: 'slide-missing' }
      const xml = await entry.async('string')
      const closeMatch = closeSpTree.exec(xml)
      if (!closeMatch || closeMatch.index === undefined) {
        return { bytes: null, reason: 'no-sp-tree' }
      }
      let maxId = 0
      for (const match of xml.matchAll(/\bid="(\d+)"/g)) {
        const value = Number(match[1])
        if (Number.isFinite(value) && value > maxId) maxId = value
      }
      const id = maxId + 1
      const shape = buildTextBoxShape(
        id,
        box.text,
        {
          x: box.x ?? 914400,
          y: box.y ?? 914400,
          width: box.width ?? 3657600,
          height: box.height ?? 914400,
        },
        box.fontSizePt ?? 18,
      )
      zip.file(path, xml.slice(0, closeMatch.index) + shape + xml.slice(closeMatch.index))
      added += 1
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, addedBoxes: added }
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

/** 按 slideIndex + sourceIndex 删除形状（`<p:sp>`，通常是文本块）；同页多个索引按种子里的原索引一起生效。 */
export async function removePptxShapes(
  data: Uint8Array,
  edits: readonly PptxShapeRemoveEdit[],
): Promise<PptxShapeRemoveResult> {
  if (edits.length === 0) return { bytes: data, removedShapes: 0 }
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
  const byPath = new Map<string, Set<number>>()
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.slideIndex) ||
      edit.slideIndex < 0 ||
      edit.slideIndex >= slidePaths.length
    ) {
      return { bytes: null, reason: 'slide-missing' }
    }
    if (!Number.isInteger(edit.sourceIndex) || edit.sourceIndex < 0) {
      return { bytes: null, reason: 'shape-missing' }
    }
    const path = slidePaths[edit.slideIndex]!
    const set = byPath.get(path) ?? new Set<number>()
    set.add(edit.sourceIndex)
    byPath.set(path, set)
  }
  let removed = 0
  try {
    for (const [path, indexes] of Array.from(byPath.entries())) {
      const entry = zip.file(path)
      if (!entry) return { bytes: null, reason: 'slide-missing' }
      const xml = await entry.async('string')
      const spans = listShapeSpans(xml)
      for (const index of Array.from(indexes)) {
        if (!spans[index]) return { bytes: null, reason: 'shape-missing' }
      }
      let nextXml = ''
      let cursor = 0
      for (let i = 0; i < spans.length; i += 1) {
        if (!indexes.has(i)) continue
        const span = spans[i]!
        nextXml += xml.slice(cursor, span.start)
        cursor = span.end
        removed += 1
      }
      nextXml += xml.slice(cursor)
      zip.file(path, nextXml)
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, removedShapes: removed }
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
  const presentationEntry = zip.file('ppt/presentation.xml')
  if (!presentationEntry) return { bytes: null, reason: 'no-slides' }
  try {
    const xml = await presentationEntry.async('string')
    const listMatch =
      /<(?:[A-Za-z0-9_]+:)?sldIdLst\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_]+:)?sldIdLst>/.exec(xml)
    if (!listMatch || listMatch.index === undefined) return { bytes: null, reason: 'no-slides' }
    const inner = listMatch[1] ?? ''
    const tags: string[] = []
    for (const match of inner.matchAll(/<(?:[A-Za-z0-9_]+:)?sldId\b[^>]*\/?>/g)) {
      tags.push(match[0])
    }
    const count = tags.length
    if (count !== slidePaths.length) return { bytes: null, reason: 'slide-missing' }
    if (order.length !== count) return { bytes: null, reason: 'slide-missing' }
    const seen = new Set<number>()
    for (const index of order) {
      if (!Number.isInteger(index) || index < 0 || index >= count || seen.has(index)) {
        return { bytes: null, reason: 'slide-missing' }
      }
      seen.add(index)
    }
    let changed = false
    for (let i = 0; i < count; i += 1) {
      if (order[i] !== i) {
        changed = true
        break
      }
    }
    if (!changed) return { bytes: data, reordered: false }
    const nextInner = order.map((index) => tags[index]).join('')
    const nextXml =
      xml.slice(0, listMatch.index) +
      listMatch[0].replace(inner, nextInner) +
      xml.slice(listMatch.index + listMatch[0].length)
    zip.file('ppt/presentation.xml', nextXml)
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, reordered: true }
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
  if (!Number.isInteger(slideIndex) || slideIndex < 0 || slideIndex >= slidePaths.length) {
    return { bytes: null, reason: 'slide-missing' }
  }
  try {
    const sourcePath = slidePaths[slideIndex]!
    const sourceEntry = zip.file(sourcePath)
    if (!sourceEntry) return { bytes: null, reason: 'slide-missing' }
    const sourceXml = await sourceEntry.async('string')
    let maxNumber = 0
    for (const name of Object.keys(zip.files)) {
      const m = /^ppt\/slides\/slide(\d+)\.xml$/.exec(name)
      if (m) {
        const num = Number(m[1])
        if (Number.isFinite(num) && num > maxNumber) maxNumber = num
      }
    }
    const newNumber = maxNumber + 1
    const newPath = `ppt/slides/slide${newNumber}.xml`
    zip.file(newPath, sourceXml)
    const relsMatch = /^(.*\/)([^/]+\.xml)$/.exec(sourcePath)
    if (relsMatch) {
      const sourceRels = zip.file(`${relsMatch[1]}_rels/${relsMatch[2]}.rels`)
      if (sourceRels) {
        zip.file(
          `ppt/slides/_rels/slide${newNumber}.xml.rels`,
          await sourceRels.async('string'),
        )
      }
    }
    const registered = await registerSlidePart(zip, newNumber)
    if (!registered.ok) return { bytes: null, reason: registered.reason }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, newSlideIndex: slidePaths.length }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

async function registerSlidePart(
  zip: JSZip,
  slideNumber: number,
): Promise<{ ok: true } | { ok: false; reason: PptxTextSeedReason | 'zip-failed' }> {
  const relsEntry = zip.file('ppt/_rels/presentation.xml.rels')
  const presentationEntry = zip.file('ppt/presentation.xml')
  if (!relsEntry || !presentationEntry) return { ok: false, reason: 'no-slides' }
  const relsXml = await relsEntry.async('string')
  const presentationXml = await presentationEntry.async('string')
  let maxRelId = 0
  for (const m of relsXml.matchAll(/\bId="rId(\d+)"/g)) {
    const num = Number(m[1])
    if (Number.isFinite(num) && num > maxRelId) maxRelId = num
  }
  const newRelId = `rId${maxRelId + 1}`
  const relationship =
    `<Relationship Id="${newRelId}" ` +
    'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" ' +
    `Target="slides/slide${slideNumber}.xml"/>`
  let nextRelsXml: string
  if (relsXml.includes('</Relationships>')) {
    nextRelsXml = relsXml.replace('</Relationships>', `${relationship}</Relationships>`)
  } else if (/<Relationships\b[^>]*\/>/.test(relsXml)) {
    nextRelsXml = relsXml.replace(
      /<Relationships\b([^>]*)\/>/,
      `<Relationships$1>${relationship}</Relationships>`,
    )
  } else {
    return { ok: false, reason: 'zip-failed' }
  }
  const listMatch =
    /<(?:[A-Za-z0-9_]+:)?sldIdLst\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_]+:)?sldIdLst>/.exec(
      presentationXml,
    )
  if (!listMatch || listMatch.index === undefined) return { ok: false, reason: 'no-slides' }
  const inner = listMatch[1] ?? ''
  let sldIdPrefix = ''
  let relAttr = 'r:id'
  let maxSldId = 255
  let first = true
  for (const m of inner.matchAll(/<([A-Za-z0-9_]+:)?sldId\b[^>]*\/?>/g)) {
    const tag = m[0]
    if (first) {
      sldIdPrefix = m[1] ?? ''
      const attrMatch = /\b([A-Za-z0-9_]+:id)="[^"]*"/.exec(tag)
      if (attrMatch?.[1]) relAttr = attrMatch[1]
      first = false
    }
    const idMatch = /\bid="(\d+)"/.exec(tag)
    const num = Number(idMatch?.[1] ?? 0)
    if (Number.isFinite(num) && num > maxSldId) maxSldId = num
  }
  const newSldId = `<${sldIdPrefix}sldId id="${maxSldId + 1}" ${relAttr}="${newRelId}"/>`
  const closeTagMatch = /<\/([A-Za-z0-9_]+:)?sldIdLst>/.exec(listMatch[0])
  const closeTag = closeTagMatch?.[0] ?? '</p:sldIdLst>'
  const nextList =
    listMatch[0].slice(0, listMatch[0].length - closeTag.length) + newSldId + closeTag
  const nextPresentationXml =
    presentationXml.slice(0, listMatch.index) +
    nextList +
    presentationXml.slice(listMatch.index + listMatch[0].length)
  const ctEntry = zip.file('[Content_Types].xml')
  if (ctEntry) {
    const ctXml = await ctEntry.async('string')
    const partName = `/ppt/slides/slide${slideNumber}.xml`
    if (!ctXml.includes(`PartName="${partName}"`) && ctXml.includes('</Types>')) {
      const override =
        `<Override PartName="${partName}" ` +
        'ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>'
      zip.file('[Content_Types].xml', ctXml.replace('</Types>', `${override}</Types>`))
    }
  }
  zip.file('ppt/_rels/presentation.xml.rels', nextRelsXml)
  zip.file('ppt/presentation.xml', nextPresentationXml)
  return { ok: true }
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
  if (!Number.isInteger(slideIndex) || slideIndex < 0 || slideIndex >= slidePaths.length) {
    return { bytes: null, reason: 'slide-missing' }
  }
  if (slidePaths.length <= 1) return { bytes: null, reason: 'last-slide' }
  try {
    const relsEntry = zip.file('ppt/_rels/presentation.xml.rels')
    const presentationEntry = zip.file('ppt/presentation.xml')
    if (!relsEntry || !presentationEntry) return { bytes: null, reason: 'no-slides' }
    const relsXml = await relsEntry.async('string')
    const presentationXml = await presentationEntry.async('string')
    const tagPattern = /<(?:(?:[A-Za-z0-9_]+):)?sldId\b[^>]*\/?>/g
    let removeStart = -1
    let removeEnd = -1
    let targetRelId = ''
    let count = 0
    for (const match of presentationXml.matchAll(tagPattern)) {
      if (count !== slideIndex) {
        count += 1
        continue
      }
      const tag = match[0]
      const ridMatch = /\b[A-Za-z0-9_]+:id="(rId\d+)"/.exec(tag)
      if (ridMatch?.[1]) {
        targetRelId = ridMatch[1]
        removeStart = match.index
        removeEnd = match.index + tag.length
      }
      break
    }
    if (removeStart < 0 || removeEnd < 0 || !targetRelId) {
      return { bytes: null, reason: 'slide-missing' }
    }
    const nextPresentationXml =
      presentationXml.slice(0, removeStart) + presentationXml.slice(removeEnd)
    const relPattern = new RegExp(`<Relationship\\b[^>]*\\bId="${targetRelId}"[^>]*/>`)
    if (!relPattern.test(relsXml)) return { bytes: null, reason: 'slide-missing' }
    const nextRelsXml = relsXml.replace(relPattern, '')
    const slidePath = slidePaths[slideIndex]!
    zip.remove(slidePath)
    const relsMatch = /^(.*\/)([^/]+\.xml)$/.exec(slidePath)
    if (relsMatch) {
      const slideRelsPath = `${relsMatch[1]}_rels/${relsMatch[2]}.rels`
      if (zip.file(slideRelsPath)) zip.remove(slideRelsPath)
    }
    const ctEntry = zip.file('[Content_Types].xml')
    if (ctEntry) {
      const ctXml = await ctEntry.async('string')
      const partName = `/${slidePath}`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const overridePattern = new RegExp(`<Override\\b[^>]*PartName="${partName}"[^>]*/>`)
      const nextCtXml = ctXml.replace(overridePattern, '')
      if (nextCtXml !== ctXml) zip.file('[Content_Types].xml', nextCtXml)
    }
    zip.file('ppt/_rels/presentation.xml.rels', nextRelsXml)
    zip.file('ppt/presentation.xml', nextPresentationXml)
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, removedSlideIndex: slideIndex }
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

const PPTX_BLANK_SLIDE_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
  'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">' +
  '<p:cSld><p:spTree>' +
  '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
  '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/>' +
  '<a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
  '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>'

async function readSlideLayoutTarget(zip: JSZip): Promise<string | undefined> {
  for (const name of Object.keys(zip.files)) {
    if (!/^ppt\/slides\/_rels\/slide\d+\.xml\.rels$/.test(name)) continue
    const entry = zip.file(name)
    if (!entry) continue
    const rels = await entry.async('string')
    for (const match of rels.matchAll(/<Relationship\b[^>]*>/g)) {
      const tag = match[0]
      const type = /\bType="([^"]+)"/.exec(tag)?.[1] ?? ''
      if (!type.endsWith('/slideLayout')) continue
      const target = /\bTarget="([^"]+)"/.exec(tag)?.[1]
      if (target) return target
    }
  }
  return undefined
}

/**
 * 在演示文稿末尾新增一页空白幻灯片：写入最小空白页 XML，若现有页带版式关系则继承同一版式，
 * 并登记演示文稿关系、content-types 与 sldIdLst 条目。
 */
export async function addPptxBlankSlide(data: Uint8Array): Promise<PptxSlideAddResult> {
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
    let maxNumber = 0
    for (const name of Object.keys(zip.files)) {
      const m = /^ppt\/slides\/slide(\d+)\.xml$/.exec(name)
      if (m) {
        const num = Number(m[1])
        if (Number.isFinite(num) && num > maxNumber) maxNumber = num
      }
    }
    const newNumber = maxNumber + 1
    zip.file(`ppt/slides/slide${newNumber}.xml`, PPTX_BLANK_SLIDE_XML)
    const layoutTarget = await readSlideLayoutTarget(zip)
    if (layoutTarget) {
      zip.file(
        `ppt/slides/_rels/slide${newNumber}.xml.rels`,
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" ' +
          'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" ' +
          `Target="${layoutTarget}"/></Relationships>`,
      )
    }
    const registered = await registerSlidePart(zip, newNumber)
    if (!registered.ok) return { bytes: null, reason: registered.reason }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, newSlideIndex: slidePaths.length }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxTextStylePatchReason =
  | PptxTextSeedReason
  | 'slide-missing'
  | 'shape-missing'
  | 'invalid-style'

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
        new RegExp(`<${P}rPr\\b[^>]*\\/>|<${P}rPr\\b[^>]*>[\\s\\S]*?<\\/${P}rPr>`).exec(run[0])?.[0] ?? ''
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
        new RegExp(`<${P}solidFill\\b[^>]*>[\\s\\S]*?<\\/${P}solidFill>|<${P}solidFill\\b[^>]*\\/>`, 'g'),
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
  return block.slice(0, tx.index) + tx.openTag + nextBody + tx.closeTag + block.slice(tx.index + tx.length)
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
  | PptxTextSeedReason
  | 'slide-missing'
  | 'shape-missing'
  | 'run-missing'
  | 'invalid-style'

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

function richRunStyleOf(runXml: string): Omit<PptxRichTextRunInfo, 'sourceIndex' | 'paragraphIndex' | 'runIndex' | 'text'> {
  const rPr =
    new RegExp(`<${P}rPr\\b[^>]*\\/>|<${P}rPr\\b[^>]*>[\\s\\S]*?<\\/${P}rPr>`).exec(runXml)?.[0] ?? ''
  const open = /^<[^>]+>/.exec(rPr)?.[0] ?? ''
  const boolAttr = (name: string): boolean | undefined => {
    const raw = new RegExp(`\\b${name}="([^"]*)"`).exec(open)?.[1]
    if (raw === undefined) return undefined
    return raw === '1' || raw === 'true'
  }
  const uRaw = /\bu="([^"]*)"/.exec(open)?.[1]
  const szRaw = /\bsz="([0-9]+)"/.exec(open)?.[1]
  const color = new RegExp(`<${P}srgbClr\\b[^>]*\\bval="([0-9A-Fa-f]{6})"`).exec(rPr)?.[1]
  const face =
    new RegExp(`<${P}(?:latin|ea)\\b[^>]*\\btypeface="([^"]+)"`).exec(rPr)?.[1]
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
      new RegExp(`<${P}solidFill\\b[^>]*>[\\s\\S]*?<\\/${P}solidFill>|<${P}solidFill\\b[^>]*\\/>`, 'g'),
      '',
    )
    if (edit.color) inner += `<a:solidFill><a:srgbClr val="${edit.color}"/></a:solidFill>`
  }
  if (edit.fontFace !== undefined) {
    inner = inner.replace(
      new RegExp(`<${P}(?:latin|ea|cs)\\b[^>]*\\/>|<${P}(?:latin|ea|cs)\\b[^>]*>[\\s\\S]*?<\\/${P}(?:latin|ea|cs)>`, 'g'),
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
      (edit.color !== undefined &&
        edit.color !== null &&
        !/^[0-9A-Fa-f]{6}$/.test(edit.color)) ||
      (edit.fontFace !== undefined &&
        edit.fontFace !== null &&
        (!edit.fontFace.trim() || edit.fontFace.length > 80 || /[<>"]/.test(edit.fontFace)))
    ) {
      return { bytes: null, reason: 'invalid-style' }
    }
    normalized.push({
      ...edit,
      ...(edit.color !== undefined && edit.color !== null ? { color: edit.color.toUpperCase() } : {}),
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
        shape.block.slice(0, tx.index) + tx.openTag + nextBody + tx.closeTag + shape.block.slice(tx.index + tx.length)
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
  | PptxTextSeedReason  | 'slide-missing'
  | 'shape-missing'
  | 'invalid-geometry'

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

/** 读取每页形状的位置与尺寸（无 DOM 环境）。 */
export async function extractPptxShapeGeometrySeed(
  data: Uint8Array,
): Promise<PptxShapeGeometrySeed> {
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
    const slides: PptxShapeGeometrySeedSlide[] = []
    for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex += 1) {
      const entry = zip.file(slidePaths[slideIndex]!)
      if (!entry) continue
      const xml = await entry.async('string')
      const spans = listShapeSpans(xml)
      const shapes: PptxShapeGeometry[] = []
      for (let sourceIndex = 0; sourceIndex < spans.length; sourceIndex += 1) {
        const geometry = readShapeGeometry(spans[sourceIndex]!.block)
        if (!geometry) continue
        shapes.push({ sourceIndex, ...geometry })
      }
      slides.push({ slideIndex, shapes })
    }
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

function setPptxAttrValue(openTag: string, name: string, value: string): string {
  const self = openTag.endsWith('/>')
  const base = openTag.replace(/\s*\/?>$/, '').replace(new RegExp(`\\s${name}="[^"]*"`), '')
  return `${base} ${name}="${value}"${self ? '/>' : '>'}`
}

function rewriteShapeGeometry(block: string, edit: PptxShapeGeometryEdit): string | null {
  const spPr = new RegExp(`<${P}spPr\\b[^>]*>[\\s\\S]*?<\\/${P}spPr>`).exec(block)?.[0]
  const scope = spPr ?? block
  const xfrm = new RegExp(`<${P}xfrm\\b[^>]*>[\\s\\S]*?<\\/${P}xfrm>`).exec(scope)?.[0]
  if (!xfrm) return null
  const off = new RegExp(`<${P}off\\b[^>]*\\/>`).exec(xfrm)?.[0]
  const ext = new RegExp(`<${P}ext\\b[^>]*\\/>`).exec(xfrm)?.[0]
  if (!off || !ext) return null
  const curX = parsePptxTagNumber(off, 'x')
  const curY = parsePptxTagNumber(off, 'y')
  const curW = parsePptxTagNumber(ext, 'cx')
  const curH = parsePptxTagNumber(ext, 'cy')
  if (curX === undefined || curY === undefined || curW === undefined || curH === undefined) return null
  const nextX = setPptxAttrValue(off, 'x', String(Math.round(edit.x ?? curX)))
  const nextY = setPptxAttrValue(nextX, 'y', String(Math.round(edit.y ?? curY)))
  const nextW = setPptxAttrValue(ext, 'cx', String(Math.round(edit.width ?? curW)))
  const nextH = setPptxAttrValue(nextW, 'cy', String(Math.round(edit.height ?? curH)))
  const nextXfrm = xfrm.replace(off, nextY).replace(ext, nextH)
  const nextScope = scope.replace(xfrm, nextXfrm)
  if (!spPr) return nextScope
  return block.replace(spPr, nextScope)
}

/** 改写指定形状的位置与尺寸（单位 EMU，无 DOM 环境）。 */
export async function patchPptxShapeGeometry(
  data: Uint8Array,
  edits: readonly PptxShapeGeometryEdit[],
): Promise<PptxShapeGeometryPatchResult> {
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
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.slideIndex) ||
      edit.slideIndex < 0 ||
      edit.slideIndex >= slidePaths.length
    ) {
      return { bytes: null, reason: 'slide-missing' }
    }
    for (const key of ['x', 'y', 'width', 'height'] as const) {
      const value = edit[key]
      if (value === undefined) continue
      const limit = 100000000
      if (!Number.isFinite(value) || value < -limit || value > limit) {
        return { bytes: null, reason: 'invalid-geometry' }
      }
      if ((key === 'width' || key === 'height') && value <= 0) {
        return { bytes: null, reason: 'invalid-geometry' }
      }
    }
  }
  try {
    const xmlBySlide = new Map<number, string>()
    let changedShapes = 0
    for (const edit of edits) {
      let xml = xmlBySlide.get(edit.slideIndex)
      if (xml === undefined) {
        const entry = zip.file(slidePaths[edit.slideIndex]!)
        if (!entry) return { bytes: null, reason: 'slide-missing' }
        xml = await entry.async('string')
      }
      const spans = listShapeSpans(xml)
      const span = spans[edit.sourceIndex]
      if (!span) return { bytes: null, reason: 'shape-missing' }
      const nextBlock = rewriteShapeGeometry(span.block, edit)
      if (nextBlock === null) return { bytes: null, reason: 'shape-missing' }
      if (nextBlock !== span.block) {
        changedShapes += 1
        xml = xml.slice(0, span.start) + nextBlock + xml.slice(span.end)
      }
      xmlBySlide.set(edit.slideIndex, xml)
    }
    for (const [slideIndex, xml] of xmlBySlide) zip.file(slidePaths[slideIndex]!, xml)
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedShapes }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxShapeColorPatchReason =
  | PptxTextSeedReason
  | 'slide-missing'
  | 'shape-missing'
  | 'invalid-color'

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

function shapeSpPrOf(block: string): string | null {
  return new RegExp(`<${P}spPr\\b[^>]*>[\\s\\S]*?<\\/${P}spPr>`).exec(block)?.[0] ?? null
}

function readShapeColors(block: string): Omit<PptxShapeColorInfo, 'sourceIndex'> | null {
  const spPr = shapeSpPrOf(block)
  if (!spPr) return null
  const openEnd = spPr.indexOf('>') + 1
  const closeStart = spPr.lastIndexOf('</')
  if (openEnd <= 0 || closeStart < openEnd) return null
  let inner = spPr.slice(openEnd, closeStart)
  const lnMatch = new RegExp(`<${P}ln\\b[^>]*>[\\s\\S]*?<\\/${P}ln>|<${P}ln\\b[^>]*\\/>`).exec(inner)
  const ln = lnMatch?.[0] ?? ''
  if (ln) inner = inner.replace(ln, '')
  const fillMatch = new RegExp(
    `<${P}solidFill\\b[^>]*>[\\s\\S]*?<${P}srgbClr\\b[^>]*\\bval="([0-9A-Fa-f]{6})"`,
  ).exec(inner)?.[1]
  const lineMatch = ln
    ? new RegExp(
        `<${P}solidFill\\b[^>]*>[\\s\\S]*?<${P}srgbClr\\b[^>]*\\bval="([0-9A-Fa-f]{6})"`,
      ).exec(ln)?.[1]
    : undefined
  if (!fillMatch && !lineMatch) return {}
  return {
    ...(fillMatch ? { fill: fillMatch.toUpperCase() } : {}),
    ...(lineMatch ? { line: lineMatch.toUpperCase() } : {}),
  }
}

/** 读取每页形状的填充与轮廓颜色（仅返回显式设置了填充或轮廓的形状）。 */
export async function extractPptxShapeColorSeed(data: Uint8Array): Promise<PptxShapeColorSeed> {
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
    const slides: PptxShapeColorSeedSlide[] = []
    for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex += 1) {
      const entry = zip.file(slidePaths[slideIndex]!)
      if (!entry) continue
      const xml = await entry.async('string')
      const spans = listShapeSpans(xml)
      const shapes: PptxShapeColorInfo[] = []
      for (let sourceIndex = 0; sourceIndex < spans.length; sourceIndex += 1) {
        const colors = readShapeColors(spans[sourceIndex]!.block)
        if (!colors || (colors.fill === undefined && colors.line === undefined)) continue
        shapes.push({ sourceIndex, ...colors })
      }
      slides.push({ slideIndex, shapes })
    }
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

function rewriteShapeColors(block: string, edit: PptxShapeColorEdit): string | null {
  const spPr = shapeSpPrOf(block)
  if (!spPr) return null
  const openEnd = spPr.indexOf('>') + 1
  const closeStart = spPr.lastIndexOf('</')
  if (openEnd <= 0 || closeStart < openEnd) return null
  const openTag = spPr.slice(0, openEnd)
  const closeTag = spPr.slice(closeStart)
  let inner = spPr.slice(openEnd, closeStart)
  const lnRe = new RegExp(`<${P}ln\\b[^>]*>[\\s\\S]*?<\\/${P}ln>|<${P}ln\\b[^>]*\\/>`)
  const lnMatch = lnRe.exec(inner)
  let lnXml = lnMatch?.[0] ?? ''
  if (lnXml) inner = inner.replace(lnXml, '@@LN@@')
  if (edit.fill !== undefined) {
    const fillRe = new RegExp(
      `<${P}solidFill\\b[^>]*>[\\s\\S]*?<\\/${P}solidFill>|<${P}noFill\\b[^>]*\\/>|<${P}gradFill\\b[^>]*>[\\s\\S]*?<\\/${P}gradFill>|<${P}pattFill\\b[^>]*>[\\s\\S]*?<\\/${P}pattFill>`,
      'g',
    )
    inner = inner.replace(fillRe, '')
    if (edit.fill) {
      const fillXml = `<a:solidFill><a:srgbClr val="${edit.fill}"/></a:solidFill>`
      if (inner.includes('@@LN@@')) inner = inner.replace('@@LN@@', `${fillXml}@@LN@@`)
      else inner += fillXml
    }
  }
  if (edit.line !== undefined) {
    if (edit.line === null) {
      lnXml = ''
    } else {
      if (!lnXml) lnXml = '<a:ln w="12700"></a:ln>'
      const lnOpen = /^<[^>]+>/.exec(lnXml)?.[0] ?? ''
      if (!lnOpen) lnXml = ''
      else if (lnOpen.endsWith('/>')) {
        lnXml = `${lnOpen.replace(/\/>$/, '>')}<a:solidFill><a:srgbClr val="${edit.line}"/></a:solidFill></a:ln>`
      } else {
        const body = lnXml.slice(lnOpen.length, lnXml.lastIndexOf('</'))
        const cleaned = body.replace(
          new RegExp(
            `<${P}solidFill\\b[^>]*>[\\s\\S]*?<\\/${P}solidFill>|<${P}noFill\\b[^>]*\\/>`,
            'g',
          ),
          '',
        )
        lnXml = `${lnOpen}<a:solidFill><a:srgbClr val="${edit.line}"/></a:solidFill>${cleaned}</a:ln>`
      }
    }
  }
  const hadLnPlaceholder = inner.includes('@@LN@@')
  inner = inner.replace('@@LN@@', lnXml)
  if (!hadLnPlaceholder && lnXml) inner += lnXml
  return block.replace(spPr, `${openTag}${inner}${closeTag}`)
}

/** 改写指定形状的填充与轮廓颜色（无 DOM 环境）。 */
export async function patchPptxShapeColors(
  data: Uint8Array,
  edits: readonly PptxShapeColorEdit[],
): Promise<PptxShapeColorPatchResult> {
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
  const normalized: PptxShapeColorEdit[] = []
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.slideIndex) ||
      edit.slideIndex < 0 ||
      edit.slideIndex >= slidePaths.length
    ) {
      return { bytes: null, reason: 'slide-missing' }
    }
    const next: { slideIndex: number; sourceIndex: number; fill?: string | null; line?: string | null } = {
      slideIndex: edit.slideIndex,
      sourceIndex: edit.sourceIndex,
    }
    for (const key of ['fill', 'line'] as const) {
      const value = edit[key]
      if (value === undefined) continue
      if (value === null) {
        next[key] = null
      } else {
        if (!/^[0-9A-Fa-f]{6}$/.test(value)) return { bytes: null, reason: 'invalid-color' }
        next[key] = value.toUpperCase()
      }
    }
    normalized.push(next)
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
      const nextBlock = rewriteShapeColors(span.block, edit)
      if (nextBlock === null) return { bytes: null, reason: 'shape-missing' }
      if (nextBlock !== span.block) {
        changedShapes += 1
        xml = xml.slice(0, span.start) + nextBlock + xml.slice(span.end)
      }
      xmlBySlide.set(edit.slideIndex, xml)
    }
    for (const [slideIndex, xml] of xmlBySlide) zip.file(slidePaths[slideIndex]!, xml)
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedShapes }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxImagePatchReason =
  | PptxTextSeedReason
  | 'slide-missing'
  | 'image-missing'
  | 'invalid-image'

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

async function readSlideRelTargets(
  zip: JSZip,
  slidePath: string,
): Promise<Map<string, string>> {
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

function listPictureSpans(xml: string): ShapeSpan[] {
  return listTagSpans(xml, 'pic')
}

function readPictureName(block: string, imageIndex: number): string {
  const cNvPr = /<[A-Za-z0-9_:]*cNvPr\b[^>]*>/.exec(block)?.[0] ?? ''
  const name = /\bname="([^"]*)"/.exec(cNvPr)?.[1]
  return name && name.trim() ? name : `图片 ${imageIndex + 1}`
}

function readPictureBlipTag(block: string): string | null {
  return new RegExp(`<${P}blip\\b[^>]*\\/?>`).exec(block)?.[0] ?? null
}

function rewritePictureEmbed(block: string, rid: string): string | null {
  const blip = readPictureBlipTag(block)
  if (!blip) return null
  const updated = /\br:embed="[^"]*"/.test(blip)
    ? blip.replace(/\br:embed="[^"]*"/, `r:embed="${rid}"`)
    : blip.replace(/\/?>$/, (end) => (end === '/>' ? ` r:embed="${rid}"/>` : ` r:embed="${rid}">`))
  return block.replace(blip, updated)
}

function readPictureRotation(block: string): number | undefined {
  const xfrm = new RegExp(`<${P}xfrm\\b[^>]*>`).exec(block)?.[0]
  if (!xfrm) return undefined
  const raw = parsePptxTagNumber(xfrm, 'rot')
  if (raw === undefined || raw === 0) return undefined
  const degrees = Math.round((raw / 60000) * 100) / 100
  return degrees === 0 ? undefined : degrees
}

function readPictureCrop(block: string): PptxImageCrop | undefined {
  const blipFill = new RegExp(`<${P}blipFill\\b[^>]*>[\\s\\S]*?<\\/${P}blipFill>`).exec(block)?.[0]
  if (!blipFill) return undefined
  const tag = new RegExp(`<${P}srcRect\\b[^>]*\\/?>`).exec(blipFill)?.[0]
  if (!tag) return undefined
  const side = (name: string): number => {
    const value = parsePptxTagNumber(tag, name)
    if (value === undefined || !Number.isFinite(value) || value === 0) return 0
    return Math.round(Math.min(0.98, Math.max(0, value / 100000)) * 10000) / 10000
  }
  const crop = { left: side('l'), top: side('t'), right: side('r'), bottom: side('b') }
  if (crop.left === 0 && crop.top === 0 && crop.right === 0 && crop.bottom === 0) return undefined
  return crop
}

/** 读取每页图片的元信息（名称、媒体路径、格式与位置尺寸）。 */
export async function extractPptxImageSeed(data: Uint8Array): Promise<PptxImageSeed> {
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
    const slides: PptxImageSeedSlide[] = []
    const previewCache = new Map<string, string | undefined>()
    let previewBudget = 8 * 1024 * 1024
    const previewMimeByFormat: Record<string, string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      gif: 'image/gif',
      webp: 'image/webp',
      bmp: 'image/bmp',
    }
    for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex += 1) {
      const slidePath = slidePaths[slideIndex]!
      const entry = zip.file(slidePath)
      if (!entry) continue
      const xml = await entry.async('string')
      const spans = listPictureSpans(xml)
      const targets = await readSlideRelTargets(zip, slidePath)
      const images: PptxImageInfo[] = []
      for (let imageIndex = 0; imageIndex < spans.length; imageIndex += 1) {
        const block = spans[imageIndex]!.block
        const blip = readPictureBlipTag(block) ?? ''
        const rid = /\br:embed="([^"]+)"/.exec(blip)?.[1]
        const mediaPath = rid ? (targets.get(rid) ?? '') : ''
        const format = mediaPath.includes('.')
          ? (mediaPath.split('.').pop() ?? '').toLowerCase()
          : 'unknown'
        const geometry = readShapeGeometry(block)
        const rotation = readPictureRotation(block)
        const crop = readPictureCrop(block)
        let previewDataUrl = mediaPath ? previewCache.get(mediaPath) : undefined
        if (mediaPath && !previewCache.has(mediaPath)) {
          const mime = previewMimeByFormat[format]
          const mediaFile = mime ? zip.file(mediaPath) : null
          if (mime && mediaFile) {
            const buffer = await mediaFile.async('arraybuffer')
            if (buffer.byteLength <= 1.5 * 1024 * 1024 && buffer.byteLength <= previewBudget) {
              previewBudget -= buffer.byteLength
              previewDataUrl = `data:${mime};base64,${arrayBufferToBase64(buffer)}`
            }
          }
          previewCache.set(mediaPath, previewDataUrl)
        }
        images.push({
          imageIndex,
          name: readPictureName(block, imageIndex),
          mediaPath,
          format,
          ...(geometry ?? {}),
          ...(rotation !== undefined ? { rotation } : {}),
          ...(crop ? { crop } : {}),
          ...(previewDataUrl ? { previewDataUrl } : {}),
        })
      }
      slides.push({ slideIndex, images })
    }
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 替换指定图片：写入新媒体文件并为该图片新建独立关系（不影响共用同一媒体的其他图片）。 */
export async function patchPptxImages(
  data: Uint8Array,
  edits: readonly PptxImageReplaceEdit[],
): Promise<PptxImagePatchResult> {
  if (edits.length === 0) return { bytes: data, changedImages: 0 }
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
  const parsedEdits: {
    slideIndex: number
    imageIndex: number
    image: ParsedOfficeImage
  }[] = []
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.slideIndex) ||
      edit.slideIndex < 0 ||
      edit.slideIndex >= slidePaths.length
    ) {
      return { bytes: null, reason: 'slide-missing' }
    }
    const image = parseOfficeImageDataUrl(edit.dataUrl)
    if (!image) return { bytes: null, reason: 'invalid-image' }
    parsedEdits.push({ slideIndex: edit.slideIndex, imageIndex: edit.imageIndex, image })
  }
  try {
    let maxMedia = 0
    for (const name of Object.keys(zip.files)) {
      const match = /^ppt\/media\/image(\d+)\./.exec(name)
      if (match) maxMedia = Math.max(maxMedia, Number(match[1]))
    }
    const xmlBySlide = new Map<number, string>()
    const relsBySlide = new Map<number, string>()
    let changedImages = 0
    for (const edit of parsedEdits) {
      const slidePath = slidePaths[edit.slideIndex]!
      let xml = xmlBySlide.get(edit.slideIndex)
      if (xml === undefined) {
        const entry = zip.file(slidePath)
        if (!entry) return { bytes: null, reason: 'slide-missing' }
        xml = await entry.async('string')
      }
      const spans = listPictureSpans(xml)
      const span = spans[edit.imageIndex]
      if (!span) return { bytes: null, reason: 'image-missing' }
      maxMedia += 1
      const mediaPath = `ppt/media/image${maxMedia}.${edit.image.ext}`
      zip.file(mediaPath, edit.image.bytes)
      const relsPath = slideRelsPathOf(slidePath)
      let relsXml = relsBySlide.get(edit.slideIndex)
      if (relsXml === undefined) {
        relsXml =
          (await zip.file(relsPath)?.async('string')) ??
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>'
      }
      let maxRid = 0
      for (const match of relsXml.matchAll(/\bId="rId(\d+)"/g)) {
        maxRid = Math.max(maxRid, Number(match[1]))
      }
      const newRid = `rId${maxRid + 1}`
      const target = relativeTargetFromSlide(slidePath, mediaPath)
      const relation = `<Relationship Id="${newRid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${target}"/>`
      relsXml = relsXml.includes('</Relationships>')
        ? relsXml.replace('</Relationships>', `${relation}</Relationships>`)
        : `${relsXml}${relation}`
      zip.file(relsPath, relsXml)
      relsBySlide.set(edit.slideIndex, relsXml)
      const nextBlock = rewritePictureEmbed(span.block, newRid)
      if (nextBlock === null) return { bytes: null, reason: 'image-missing' }
      if (nextBlock !== span.block) {
        changedImages += 1
        xml = xml.slice(0, span.start) + nextBlock + xml.slice(span.end)
      }
      xmlBySlide.set(edit.slideIndex, xml)
    }
    for (const [slideIndex, xml] of xmlBySlide) zip.file(slidePaths[slideIndex]!, xml)
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedImages }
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
  | PptxTextSeedReason
  | 'slide-missing'
  | 'image-missing'
  | 'invalid-image'
  | 'invalid-geometry'

export interface PptxImageLifecycleResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxImageLifecycleReason
  readonly changedImages?: number
}

const PPTX_IMAGE_CONTENT_TYPES: Record<string, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  tiff: 'image/tiff',
  svg: 'image/svg+xml',
}

async function ensureDefaultContentType(zip: JSZip, ext: string): Promise<void> {
  const contentType = PPTX_IMAGE_CONTENT_TYPES[ext]
  if (!contentType) return
  const entry = zip.file('[Content_Types].xml')
  if (!entry) return
  const xml = await entry.async('string')
  if (new RegExp(`<Default\\b[^>]*Extension="${ext}"`, 'i').test(xml)) return
  const def = `<Default Extension="${ext}" ContentType="${contentType}"/>`
  const next = xml.includes('</Types>') ? xml.replace('</Types>', `${def}</Types>`) : `${xml}${def}`
  zip.file('[Content_Types].xml', next)
}

/** 新增或删除幻灯片图片（新增写入独立媒体文件与关系，删除只移除图片节点）。 */
export async function patchPptxImageLifecycle(
  data: Uint8Array,
  ops: readonly PptxImageLifecycleOp[],
): Promise<PptxImageLifecycleResult> {
  if (ops.length === 0) return { bytes: data, changedImages: 0 }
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
  let maxMedia = 0
  for (const name of Object.keys(zip.files)) {
    const match = /^ppt\/media\/image(\d+)\./.exec(name)
    if (match) maxMedia = Math.max(maxMedia, Number(match[1]))
  }
  try {
    let changedImages = 0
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
        const spans = listPictureSpans(xml)
        const span = spans[op.imageIndex]
        if (!span) return { bytes: null, reason: 'image-missing' }
        zip.file(slidePath, xml.slice(0, span.start) + xml.slice(span.end))
        changedImages += 1
        continue
      }
      const image = parseOfficeImageDataUrl(op.dataUrl)
      if (!image) return { bytes: null, reason: 'invalid-image' }
      maxMedia += 1
      const mediaPath = `ppt/media/image${maxMedia}.${image.ext}`
      zip.file(mediaPath, image.bytes)
      await ensureDefaultContentType(zip, image.ext)
      const relsPath = slideRelsPathOf(slidePath)
      const relsXml =
        (await zip.file(relsPath)?.async('string')) ??
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>'
      const added = await addRelationshipToXml(
        relsXml,
        'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image',
        relativeTargetFromSlide(slidePath, mediaPath),
      )
      zip.file(relsPath, added.relsXml)
      let maxId = 1
      for (const match of xml.matchAll(/<[A-Za-z0-9_:]*cNvPr\b[^>]*\bid="(\d+)"/g)) {
        maxId = Math.max(maxId, Number(match[1]))
      }
      const pictureId = maxId + 1
      const x = op.x ?? 914400
      const y = op.y ?? 914400
      const width = op.width ?? Math.max(1, image.width * 9525)
      const height = op.height ?? Math.max(1, image.height * 9525)
      if (![x, y, width, height].every((n) => Number.isFinite(n)) || width <= 0 || height <= 0) {
        return { bytes: null, reason: 'invalid-geometry' }
      }
      const name = escapePptxAttr(op.name?.trim() || `图片 ${pictureId}`)
      const pic = `<p:pic><p:nvPicPr><p:cNvPr id="${pictureId}" name="${name}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${added.rid}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${Math.round(x)}" y="${Math.round(y)}"/><a:ext cx="${Math.round(width)}" cy="${Math.round(height)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`
      const close = new RegExp(`<\\/${P}spTree>`).exec(xml)
      if (!close || close.index === undefined) return { bytes: null, reason: 'slide-missing' }
      zip.file(slidePath, xml.slice(0, close.index) + pic + xml.slice(close.index))
      changedImages += 1
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedImages }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxShapeLayerReason =
  | PptxTextSeedReason
  | 'slide-missing'
  | 'shape-missing'
  | 'shape-not-movable'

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

function parentGroupSpanOf(
  xml: string,
  shapeStart: number,
  shapeEnd: number,
): ShapeSpan | null {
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
    (child) => localXmlName(child.name) === 'sp' && child.start === shape.start && child.end === shape.end,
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
      const nestedGroups = new Map<
        number,
        { group: ShapeSpan; edits: PptxShapeLayerEdit[] }
      >()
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
  | PptxTextSeedReason
  | 'presentation-missing'
  | 'slide-size-missing'
  | 'invalid-size'

export interface PptxSlideSizePatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxSlideSizePatchReason
}

const PPTX_MAX_SLIDE_EMU = 51206400

function readPresentationSlideSizeTag(xml: string): string | null {
  return new RegExp(`<${P}sldSz\\b[^>]*\\/?>`).exec(xml)?.[0] ?? null
}

/** 读取演示文稿页面尺寸。 */
export async function extractPptxSlideSizeSeed(data: Uint8Array): Promise<PptxSlideSizeSeed> {
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { size: null, reason: 'not-pptx' }
  }
  try {
    const entry = zip.file('ppt/presentation.xml')
    if (!entry) return { size: null, reason: 'presentation-missing' }
    const xml = await entry.async('string')
    const tag = readPresentationSlideSizeTag(xml)
    if (!tag) return { size: null, reason: 'slide-size-missing' }
    const cx = parsePptxTagNumber(tag, 'cx')
    const cy = parsePptxTagNumber(tag, 'cy')
    if (cx === undefined || cy === undefined || cx <= 0 || cy <= 0) {
      return { size: null, reason: 'slide-size-missing' }
    }
    const type = /\btype="([^"]+)"/.exec(tag)?.[1]
    return { size: { cx, cy, ...(type ? { type } : {}) } }
  } catch {
    return { size: null, reason: 'zip-failed' }
  }
}

/** 改写幻灯片页面尺寸（只改 presentation.xml 的 sldSz，与 Web 端口径一致，不缩放已有形状）。 */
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
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { bytes: null, reason: 'not-pptx' }
  }
  try {
    const entry = zip.file('ppt/presentation.xml')
    if (!entry) return { bytes: null, reason: 'presentation-missing' }
    const xml = await entry.async('string')
    const tag = readPresentationSlideSizeTag(xml)
    let nextXml: string
    if (tag) {
      let nextTag = setPptxAttrValue(tag, 'cx', String(cx))
      nextTag = setPptxAttrValue(nextTag, 'cy', String(cy))
      nextXml = xml.replace(tag, nextTag)
    } else {
      const openMatch = new RegExp(`<${P}presentation\\b[^>]*>`).exec(xml)
      if (!openMatch) return { bytes: null, reason: 'presentation-missing' }
      const sldSz = `<p:sldSz cx="${cx}" cy="${cy}"/>`
      const closeIndex = xml.lastIndexOf('</')
      const notesIndex = xml.search(new RegExp(`<${P}notesSz\\b`))
      const sldIdLstClose = new RegExp(`<\\/${P}sldIdLst>`).exec(xml)
      if (sldIdLstClose && sldIdLstClose.index !== undefined) {
        const insertAt = sldIdLstClose.index + sldIdLstClose[0].length
        nextXml = `${xml.slice(0, insertAt)}${sldSz}${xml.slice(insertAt)}`
      } else if (notesIndex >= 0) {
        nextXml = `${xml.slice(0, notesIndex)}${sldSz}${xml.slice(notesIndex)}`
      } else if (closeIndex > 0) {
        nextXml = `${xml.slice(0, closeIndex)}${sldSz}${xml.slice(closeIndex)}`
      } else return { bytes: null, reason: 'presentation-missing' }
    }
    zip.file('ppt/presentation.xml', nextXml)
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes }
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

/** 读取每页图表部件（经幻灯片关系解析图表路径）并解析其标题、分类与系列缓存。 */
export async function extractPptxChartSeed(data: Uint8Array): Promise<PptxChartSeed> {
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
    const slides: PptxChartSeedSlide[] = []
    for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex += 1) {
      const slidePath = slidePaths[slideIndex]!
      const entry = zip.file(slidePath)
      if (!entry) continue
      const xml = await entry.async('string')
      const targets = await readSlideRelTargets(zip, slidePath)
      const frames = listTagSpans(xml, 'graphicFrame')
      const charts: PptxChartInfo[] = []
      for (const frame of frames) {
        const chartTag = new RegExp(`<${P}chart\\b[^>]*\\/?>`).exec(frame.block)?.[0]
        if (!chartTag) continue
        const rid = /\br:id="([^"]+)"/.exec(chartTag)?.[1]
        if (!rid) continue
        const chartPath = targets.get(rid)
        if (!chartPath) continue
        const chartFile = zip.file(chartPath)
        if (!chartFile) continue
        const chartXml = await chartFile.async('string')
        const parsed = parsePptxChartXml(chartXml)
        if (!parsed) continue
        charts.push({ chartIndex: charts.length, chartPath, data: parsed })
      }
      slides.push({ slideIndex, charts })
    }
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
  | PptxTextSeedReason
  | 'slide-missing'
  | 'chart-missing'
  | 'invalid-data'
  | 'invalid-geometry'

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

export type PptxSpeakerNotesPatchReason =
  | PptxTextSeedReason
  | 'slide-missing'
  | 'notes-failed'

export interface PptxSpeakerNotesPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxSpeakerNotesPatchReason
  readonly changedNotes?: number
}

async function findSlideNotesRel(
  zip: JSZip,
  slidePath: string,
): Promise<{ path: string; relsXml: string } | null> {
  const relsFile = zip.file(slideRelsPathOf(slidePath))
  if (!relsFile) return null
  const relsXml = await relsFile.async('string')
  for (const match of relsXml.matchAll(/<Relationship\b[^>]*>/g)) {
    const tag = match[0]
    const type = /\bType="([^"]+)"/.exec(tag)?.[1] ?? ''
    if (!type.endsWith('/notesSlide')) continue
    const target = /\bTarget="([^"]+)"/.exec(tag)?.[1]
    if (!target) continue
    return { path: resolveRelTarget(slidePath, target.replace(/&amp;/g, '&')), relsXml }
  }
  return null
}

function notesBodyBlockOf(xml: string): ShapeSpan | null {
  const spans = listShapeSpans(xml)
  let fallback: ShapeSpan | null = null
  for (const span of spans) {
    if (!findTxBody(span.block)) continue
    const phTag = new RegExp(`<${P}ph\\b[^>]*>`).exec(span.block)?.[0] ?? ''
    const type = /\btype="([^"]+)"/.exec(phTag)?.[1] ?? ''
    if (['sldNum', 'hdr', 'ftr', 'dt', 'sldImg'].includes(type)) continue
    if (type === 'body') return span
    if (!fallback) fallback = span
  }
  return fallback
}

function notesShapeXml(id: number, text: string): string {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="备注占位符 ${id - 1}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${rewriteShapeBody('', text)}</p:txBody></p:sp>`
}

function buildNotesSlideXml(text: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${notesShapeXml(2, text)}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`
}

function buildNotesMasterXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:notesMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:notesStyle/></p:notesMaster>`
}

function rewriteNotesXml(notesXml: string, text: string): string | null {
  const span = notesBodyBlockOf(notesXml)
  if (span) {
    const nextBlock = rewriteShapeTextBlock(span.block, text)
    if (nextBlock === null) return null
    return notesXml.slice(0, span.start) + nextBlock + notesXml.slice(span.end)
  }
  const spTreeClose = new RegExp(`<\\/${P}spTree>`).exec(notesXml)
  if (!spTreeClose || spTreeClose.index === undefined) return buildNotesSlideXml(text)
  let maxId = 1
  for (const match of notesXml.matchAll(/<[A-Za-z0-9_:]*cNvPr\b[^>]*\bid="(\d+)"/g)) {
    maxId = Math.max(maxId, Number(match[1]))
  }
  return `${notesXml.slice(0, spTreeClose.index)}${notesShapeXml(maxId + 1, text)}${notesXml.slice(spTreeClose.index)}`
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

async function ensureNotesMasterPath(zip: JSZip): Promise<{ path: string; created: boolean }> {
  const existing = Object.keys(zip.files).find((path) =>
    /^ppt\/notesMasters\/notesMaster\d+\.xml$/.test(path),
  )
  if (existing) return { path: existing, created: false }
  const path = 'ppt/notesMasters/notesMaster1.xml'
  zip.file(path, buildNotesMasterXml())
  await ensureContentTypeOverride(
    zip,
    '/ppt/notesMasters/notesMaster1.xml',
    'application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml',
  )
  return { path, created: true }
}

async function registerNotesMasterInPresentation(zip: JSZip, masterPath: string): Promise<void> {
  const presEntry = zip.file('ppt/presentation.xml')
  const relsEntry = zip.file('ppt/_rels/presentation.xml.rels')
  if (!presEntry || !relsEntry) return
  const relsXml = await relsEntry.async('string')
  if (relsXml.includes('notesMaster')) return
  const target = relativeTargetFromSlide('ppt/presentation.xml', masterPath)
  const added = await addRelationshipToXml(
    relsXml,
    'http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesMaster',
    target,
  )
  zip.file('ppt/_rels/presentation.xml.rels', added.relsXml)
  const presXml = await presEntry.async('string')
  if (presXml.includes('notesMasterIdLst')) return
  const list = `<p:notesMasterIdLst><p:notesMasterId r:id="${added.rid}"/></p:notesMasterIdLst>`
  const sldMasterClose = new RegExp(`<\\/${P}sldMasterIdLst>`).exec(presXml)
  if (sldMasterClose && sldMasterClose.index !== undefined) {
    const at = sldMasterClose.index + sldMasterClose[0].length
    zip.file('ppt/presentation.xml', `${presXml.slice(0, at)}${list}${presXml.slice(at)}`)
    return
  }
  const open = new RegExp(`<${P}presentation\\b[^>]*>`).exec(presXml)
  if (!open || open.index === undefined) return
  const at = open.index + open[0].length
  zip.file('ppt/presentation.xml', `${presXml.slice(0, at)}${list}${presXml.slice(at)}`)
}

/** 读取每页演讲者备注文本（无备注页时返回空字符串）。 */
export async function extractPptxSpeakerNotesSeed(
  data: Uint8Array,
): Promise<PptxSpeakerNotesSeed> {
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
    const slides: PptxSpeakerNotesSlide[] = []
    for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex += 1) {
      const slidePath = slidePaths[slideIndex]!
      const rel = await findSlideNotesRel(zip, slidePath)
      let notesPath: string | null = null
      let text = ''
      if (rel) {
        const notesFile = zip.file(rel.path)
        if (notesFile) {
          notesPath = rel.path
          const notesXml = await notesFile.async('string')
          const body = notesBodyBlockOf(notesXml)
          if (body) {
            const tx = findTxBody(body.block)
            if (tx) text = txBodyParagraphText(tx.body)
          }
        }
      }
      slides.push({ slideIndex, notesPath, text })
    }
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 改写每页演讲者备注文本；无备注页时自动创建 notesSlide、relationships 与 notesMaster。 */
export async function patchPptxSpeakerNotes(
  data: Uint8Array,
  edits: readonly PptxSpeakerNotesEdit[],
): Promise<PptxSpeakerNotesPatchResult> {
  if (edits.length === 0) return { bytes: data, changedNotes: 0 }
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
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.slideIndex) ||
      edit.slideIndex < 0 ||
      edit.slideIndex >= slidePaths.length
    ) {
      return { bytes: null, reason: 'slide-missing' }
    }
  }
  try {
    let changedNotes = 0
    let nextNotesNum = 0
    for (const name of Object.keys(zip.files)) {
      const match = /^ppt\/notesSlides\/notesSlide(\d+)\.xml$/.exec(name)
      if (match) nextNotesNum = Math.max(nextNotesNum, Number(match[1]))
    }
    for (const edit of edits) {
      const slidePath = slidePaths[edit.slideIndex]!
      const rel = await findSlideNotesRel(zip, slidePath)
      if (rel) {
        const notesFile = zip.file(rel.path)
        if (!notesFile) return { bytes: null, reason: 'notes-failed' }
        const notesXml = await notesFile.async('string')
        const nextXml = rewriteNotesXml(notesXml, edit.text)
        if (nextXml === null) return { bytes: null, reason: 'notes-failed' }
        if (nextXml !== notesXml) {
          zip.file(rel.path, nextXml)
          changedNotes += 1
        }
        continue
      }
      const master = await ensureNotesMasterPath(zip)
      if (master.created) await registerNotesMasterInPresentation(zip, master.path)
      nextNotesNum += 1
      const notesPath = `ppt/notesSlides/notesSlide${nextNotesNum}.xml`
      zip.file(notesPath, buildNotesSlideXml(edit.text))
      await ensureContentTypeOverride(
        zip,
        `/${notesPath}`,
        'application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml',
      )
      const notesRelsPath = `ppt/notesSlides/_rels/notesSlide${nextNotesNum}.xml.rels`
      const slideTarget = relativeTargetFromSlide(notesPath, slidePath)
      const masterTarget = relativeTargetFromSlide(notesPath, master.path)
      zip.file(
        notesRelsPath,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="${slideTarget}"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesMaster" Target="${masterTarget}"/></Relationships>`,
      )
      const slideRelsPath = slideRelsPathOf(slidePath)
      const slideRelsXml =
        (await zip.file(slideRelsPath)?.async('string')) ??
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>'
      const added = await addRelationshipToXml(
        slideRelsXml,
        'http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide',
        relativeTargetFromSlide(slidePath, notesPath),
      )
      zip.file(slideRelsPath, added.relsXml)
      changedNotes += 1
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedNotes }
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
  | PptxTextSeedReason
  | 'slide-missing'
  | 'table-missing'
  | 'invalid-structure'

export interface PptxTableStructurePatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxTableStructureReason
  readonly changedTables?: number
}

function findTableMatch(text: string): { index: number; length: number; table: string } | null {
  const match = new RegExp(`<${P}tbl\\b[^>]*>[\\s\\S]*?<\\/${P}tbl>`).exec(text)
  if (!match || match.index === undefined) return null
  return { index: match.index, length: match[0].length, table: match[0] }
}

function stripCellMergeAttrs(openTag: string): string {
  return openTag
    .replace(/\s(?:gridSpan|rowSpan|hMerge|vMerge)="[^"]*"/g, '')
    .replace(/\s+/g, ' ')
    .replace(' >', '>')
}

function clearTableCell(cellBlock: string): string {
  const tx = findTxBody(cellBlock)
  let next = cellBlock
  if (tx) {
    next =
      cellBlock.slice(0, tx.index) +
      tx.openTag +
      rewriteShapeBody(tx.body, '') +
      tx.closeTag +
      cellBlock.slice(tx.index + tx.length)
  }
  const tcOpen = new RegExp(`<${P}tc\\b[^>]*>`).exec(next)?.[0]
  if (tcOpen) next = next.replace(tcOpen, stripCellMergeAttrs(tcOpen))
  return next
}

function clearTableRow(rowBlock: string): string {
  const rowOpen = new RegExp(`<${P}tr\\b[^>]*>`).exec(rowBlock)?.[0]
  let next = rowBlock
  if (rowOpen) next = next.replace(rowOpen, stripCellMergeAttrs(rowOpen))
  const cells = listTagSpans(next, 'tc')
  for (let i = cells.length - 1; i >= 0; i -= 1) {
    const cell = cells[i]!
    const cleared = clearTableCell(cell.block)
    next = next.slice(0, cell.start) + cleared + next.slice(cell.end)
  }
  return next
}

function rewriteTableStructure(
  frameBlock: string,
  ops: readonly PptxTableStructureOp[],
): string | null {
  let current = frameBlock
  for (const op of ops) {
    const found = findTableMatch(current)
    if (!found) return null
    const table = found.table
    const rows = listTagSpans(table, 'tr')
    if (rows.length === 0) return null
    let nextTable: string | null = null
    if (op.kind === 'insertRow') {
      if (!Number.isInteger(op.index) || op.index < 0 || op.index > rows.length) return null
      const template =
        op.index < rows.length ? rows[op.index]!.block : rows[rows.length - 1]!.block
      const inserted = clearTableRow(template)
      const at = op.index < rows.length ? rows[op.index]!.start : rows[rows.length - 1]!.end
      nextTable = table.slice(0, at) + inserted + table.slice(at)
    } else if (op.kind === 'deleteRow') {
      if (rows.length <= 1) return null
      if (!Number.isInteger(op.index) || op.index < 0 || op.index >= rows.length) return null
      const target = rows[op.index]!
      nextTable = table.slice(0, target.start) + table.slice(target.end)
    } else if (op.kind === 'insertCol') {
      const gridMatch = new RegExp(`<${P}tblGrid\\b[^>]*>[\\s\\S]*?<\\/${P}tblGrid>`).exec(table)
      if (!gridMatch) return null
      const gridCols = listTagSpans(gridMatch[0], 'gridCol')
      if (!Number.isInteger(op.index) || op.index < 0 || op.index > gridCols.length) return null
      const width =
        /\bw="([^"]+)"/.exec(
          (op.index < gridCols.length ? gridCols[op.index] : gridCols[gridCols.length - 1])
            ?.block ?? '',
        )?.[1] ?? '1000000'
      const newGridCol = `<a:gridCol w="${width}"/>`
      const gridAt =
        op.index < gridCols.length ? gridCols[op.index]!.start : gridCols[gridCols.length - 1]!.end
      const nextGrid =
        gridMatch[0].slice(0, gridAt) + newGridCol + gridMatch[0].slice(gridAt)
      let modified = table.slice(0, gridMatch.index) + nextGrid + table.slice(gridMatch.index + gridMatch[0].length)
      const rowCount = listTagSpans(modified, 'tr').length
      for (let r = 0; r < rowCount; r += 1) {
        const rowSpans = listTagSpans(modified, 'tr')
        const row = rowSpans[r]
        if (!row) return null
        const cells = listTagSpans(row.block, 'tc')
        if (cells.length === 0) continue
        const cellAt =
          op.index < cells.length ? op.index : cells.length
        const templateCell = cells[Math.min(cellAt, cells.length - 1)]!.block
        const insertedCell = clearTableCell(templateCell)
        const at = cellAt < cells.length ? cells[cellAt]!.start : cells[cells.length - 1]!.end
        const nextRow = row.block.slice(0, at) + insertedCell + row.block.slice(at)
        modified = modified.slice(0, row.start) + nextRow + modified.slice(row.end)
      }
      nextTable = modified
    } else if (op.kind === 'deleteCol') {
      const gridMatch = new RegExp(`<${P}tblGrid\\b[^>]*>[\\s\\S]*?<\\/${P}tblGrid>`).exec(table)
      if (!gridMatch) return null
      const gridCols = listTagSpans(gridMatch[0], 'gridCol')
      if (gridCols.length <= 1) return null
      if (!Number.isInteger(op.index) || op.index < 0 || op.index >= gridCols.length) return null
      const targetCol = gridCols[op.index]!
      const nextGrid =
        gridMatch[0].slice(0, targetCol.start) + gridMatch[0].slice(targetCol.end)
      let modified = table.slice(0, gridMatch.index) + nextGrid + table.slice(gridMatch.index + gridMatch[0].length)
      const rowCount = listTagSpans(modified, 'tr').length
      for (let r = 0; r < rowCount; r += 1) {
        const rowSpans = listTagSpans(modified, 'tr')
        const row = rowSpans[r]
        if (!row) return null
        const cells = listTagSpans(row.block, 'tc')
        if (op.index >= cells.length) return null
        const target = cells[op.index]!
        const nextRow = row.block.slice(0, target.start) + row.block.slice(target.end)
        modified = modified.slice(0, row.start) + nextRow + modified.slice(row.end)
      }
      nextTable = modified
    } else {
      return null
    }
    current =
      current.slice(0, found.index) + nextTable + current.slice(found.index + found.length)
  }
  return current
}

/** 增删表格行列；保留单元格/行模板样式并清空新单元格文字。 */
export async function patchPptxTableStructure(
  data: Uint8Array,
  edits: readonly PptxTableStructureEdit[],
): Promise<PptxTableStructurePatchResult> {
  if (edits.length === 0) return { bytes: data, changedTables: 0 }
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
    let changedTables = 0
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
      const xml = await entry.async('string')
      const frames = listTagSpans(xml, 'graphicFrame')
      const frame =
        Number.isInteger(edit.sourceIndex) && edit.sourceIndex >= 0
          ? frames[edit.sourceIndex]
          : undefined
      if (!frame) return { bytes: null, reason: 'table-missing' }
      const replaced = rewriteTableStructure(frame.block, edit.ops)
      if (replaced === null) return { bytes: null, reason: 'invalid-structure' }
      if (replaced !== frame.block) {
        zip.file(path, xml.slice(0, frame.start) + replaced + xml.slice(frame.end))
        changedTables += 1
      }
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedTables }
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
  | PptxTextSeedReason
  | 'slide-missing'
  | 'table-missing'
  | 'cell-missing'
  | 'invalid-color'

export interface PptxTableCellStylePatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: PptxTableCellStyleReason
  readonly changedCells?: number
}

function readTableCellStyle(cellBlock: string): { fill?: string; align?: 'center' | 'right' } {
  const result: { fill?: string; align?: 'center' | 'right' } = {}
  const tcPr = new RegExp(`<${P}tcPr\\b[^>]*>[\\s\\S]*?<\\/${P}tcPr>`).exec(cellBlock)?.[0]
  if (tcPr) {
    const openEnd = tcPr.indexOf('>') + 1
    const closeStart = tcPr.lastIndexOf('</')
    let inner = tcPr.slice(openEnd, closeStart)
    inner = inner.replace(
      new RegExp(
        `<${P}(?:lnL|lnR|lnT|lnB|lnTlToBr|lnBlToTr)\\b[^>]*>[\\s\\S]*?<\\/${P}(?:lnL|lnR|lnT|lnB|lnTlToBr|lnBlToTr)>`,
        'g',
      ),
      '',
    )
    const fill = new RegExp(
      `<${P}solidFill\\b[^>]*>[\\s\\S]*?<${P}srgbClr\\b[^>]*\\bval="([0-9A-Fa-f]{6})"`,
    ).exec(inner)?.[1]
    if (fill) result.fill = fill.toUpperCase()
  }
  const tx = findTxBody(cellBlock)
  if (tx) {
    for (const paragraph of listParagraphs(tx.body)) {
      const pPr = new RegExp(`<${P}pPr\\b[^>]*\\/?>`).exec(paragraph)?.[0]
      if (!pPr) continue
      const algn = /\balgn="([^"]+)"/.exec(pPr)?.[1]
      if (algn === 'ctr') result.align = 'center'
      else if (algn === 'r') result.align = 'right'
      break
    }
  }
  return result
}

function mapTableCell(
  frameBlock: string,
  row: number,
  col: number,
  transform: (cellBlock: string) => string | null,
): string | null {
  const found = findTableMatch(frameBlock)
  if (!found) return null
  const table = found.table
  const rows = listTagSpans(table, 'tr')
  const targetRow = Number.isInteger(row) && row >= 0 ? rows[row] : undefined
  if (!targetRow) return null
  const cols = listTagSpans(targetRow.block, 'tc')
  const targetCell = Number.isInteger(col) && col >= 0 ? cols[col] : undefined
  if (!targetCell) return null
  const nextCell = transform(targetCell.block)
  if (nextCell === null) return null
  const nextRow =
    targetRow.block.slice(0, targetCell.start) + nextCell + targetRow.block.slice(targetCell.end)
  const nextTable = table.slice(0, targetRow.start) + nextRow + table.slice(targetRow.end)
  return (
    frameBlock.slice(0, found.index) + nextTable + frameBlock.slice(found.index + found.length)
  )
}

function rewriteCellStyle(
  cellBlock: string,
  style: { fill?: string | null; align?: PptxTableCellAlign | null },
): string | null {
  let next = cellBlock
  if (style.fill !== undefined) {
    const tcPrMatch = new RegExp(`<${P}tcPr\\b[^>]*\\/>|<${P}tcPr\\b[^>]*>[\\s\\S]*?<\\/${P}tcPr>`).exec(
      next,
    )
    const fillXml = `<a:solidFill><a:srgbClr val="${style.fill}"/></a:solidFill>`
    if (!tcPrMatch) {
      const close = next.lastIndexOf('</')
      if (close < 0) return null
      const tcPrXml = style.fill ? `<a:tcPr>${fillXml}</a:tcPr>` : `<a:tcPr/>`
      next = `${next.slice(0, close)}${tcPrXml}${next.slice(close)}`
    } else if (tcPrMatch[0].endsWith('/>')) {
      if (style.fill) {
        const open = tcPrMatch[0].replace(/\/>$/, '>')
        next = next.replace(tcPrMatch[0], `${open}${fillXml}</a:tcPr>`)
      }
    } else {
      const whole = tcPrMatch[0]
      const openTag = whole.slice(0, whole.indexOf('>') + 1)
      const closeTag = whole.slice(whole.lastIndexOf('</'))
      let inner = whole.slice(openTag.length, whole.length - closeTag.length)
      const borders: string[] = []
      const borderRe = new RegExp(
        `<${P}(?:lnL|lnR|lnT|lnB|lnTlToBr|lnBlToTr)\\b[^>]*>[\\s\\S]*?<\\/${P}(?:lnL|lnR|lnT|lnB|lnTlToBr|lnBlToTr)>`,
        'g',
      )
      inner = inner.replace(borderRe, (border) => {
        borders.push(border)
        return `@@B${borders.length - 1}@@`
      })
      const fillRe = new RegExp(
        `<${P}(?:solidFill|noFill|gradFill|pattFill|blipFill)\\b[^>]*\\/>|<${P}(?:solidFill|gradFill|pattFill|blipFill)\\b[^>]*>[\\s\\S]*?<\\/${P}(?:solidFill|gradFill|pattFill|blipFill)>`,
        'g',
      )
      inner = inner.replace(fillRe, '')
      if (style.fill) {
        const ext = new RegExp(`<${P}extLst\\b`).exec(inner)
        if (ext && ext.index !== undefined) inner = `${inner.slice(0, ext.index)}${fillXml}${inner.slice(ext.index)}`
        else inner += fillXml
      }
      inner = inner.replace(/@@B(\d+)@@/g, (_, index: string) => borders[Number(index)] ?? '')
      next = next.replace(whole, `${openTag}${inner}${closeTag}`)
    }
  }
  if (style.align !== undefined) {
    const tx = findTxBody(next)
    if (!tx) return null
    const raw = style.align === 'center' ? 'ctr' : style.align === 'right' ? 'r' : style.align === 'left' ? 'l' : null
    const paragraphs = listParagraphs(tx.body)
    let nextBody = tx.body
    for (let i = paragraphs.length - 1; i >= 0; i -= 1) {
      const paragraph = paragraphs[i]!
      const matchIndex = nextBody.lastIndexOf(paragraph)
      if (matchIndex < 0) continue
      let nextParagraph = paragraph
      const pPr = new RegExp(`<${P}pPr\\b[^>]*\\/?>`).exec(paragraph)?.[0]
      if (pPr) {
        if (raw === null) {
          const stripped = pPr.replace(/\s+algn="[^"]*"/, '')
          nextParagraph = paragraph.replace(pPr, stripped)
        } else {
          nextParagraph = paragraph.replace(pPr, setPptxAttrValue(pPr, 'algn', raw))
        }
      } else if (raw !== null) {
        const openTag = new RegExp(`^<${P}p\\b[^>]*?(\\/?)>`).exec(paragraph)?.[0]
        if (!openTag) continue
        if (openTag.endsWith('/>')) {
          const paired = openTag.replace(/\/>$/, '>')
          nextParagraph = `${paired}<a:pPr algn="${raw}"/></a:p>`
        } else {
          nextParagraph = `${openTag}<a:pPr algn="${raw}"/>${paragraph.slice(openTag.length)}`
        }
      }
      nextBody =
        nextBody.slice(0, matchIndex) + nextParagraph + nextBody.slice(matchIndex + paragraph.length)
    }
    next =
      next.slice(0, tx.index) + tx.openTag + nextBody + tx.closeTag + next.slice(tx.index + tx.length)
  }
  return next
}

/** 读取每页表格单元格的填充色与水平对齐设置（仅返回显式设置过的单元格）。 */
export async function extractPptxTableCellStyleSeed(data: Uint8Array): Promise<PptxTableStyleSeed> {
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
    const slides: PptxTableStyleSeedSlide[] = []
    for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex += 1) {
      const entry = zip.file(slidePaths[slideIndex]!)
      if (!entry) continue
      const xml = await entry.async('string')
      const frames = listTagSpans(xml, 'graphicFrame')
      const tables: PptxTableStyleSeedTable[] = []
      for (let sourceIndex = 0; sourceIndex < frames.length; sourceIndex += 1) {
        const tableMatch = findTableMatch(frames[sourceIndex]!.block)
        if (!tableMatch) continue
        const rows = listTagSpans(tableMatch.table, 'tr')
        const cells: PptxTableCellStyleInfo[] = []
        for (let row = 0; row < rows.length; row += 1) {
          const cols = listTagSpans(rows[row]!.block, 'tc')
          for (let col = 0; col < cols.length; col += 1) {
            const style = readTableCellStyle(cols[col]!.block)
            if (style.fill === undefined && style.align === undefined) continue
            cells.push({ row, col, ...(style.fill ? { fill: style.fill } : {}), ...(style.align ? { align: style.align } : {}) })
          }
        }
        tables.push({ sourceIndex, cells })
      }
      slides.push({ slideIndex, tables })
    }
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 改写表格单元格填充色与水平对齐（无 DOM 环境）。 */
export async function patchPptxTableCellStyles(
  data: Uint8Array,
  edits: readonly PptxTableCellStyleEdit[],
): Promise<PptxTableCellStylePatchResult> {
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
    let changedCells = 0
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
      const xml = await entry.async('string')
      const frames = listTagSpans(xml, 'graphicFrame')
      const frame =
        Number.isInteger(edit.sourceIndex) && edit.sourceIndex >= 0
          ? frames[edit.sourceIndex]
          : undefined
      if (!frame) return { bytes: null, reason: 'table-missing' }
      let fill = edit.fill
      if (fill !== undefined && fill !== null) {
        if (!/^[0-9A-Fa-f]{6}$/.test(fill)) return { bytes: null, reason: 'invalid-color' }
        fill = fill.toUpperCase()
      }
      const replaced = mapTableCell(frame.block, edit.row, edit.col, (cell) =>
        rewriteCellStyle(cell, {
          ...(edit.fill !== undefined ? { fill } : {}),
          ...(edit.align !== undefined ? { align: edit.align } : {}),
        }),
      )
      if (replaced === null) return { bytes: null, reason: 'cell-missing' }
      if (replaced !== frame.block) {
        zip.file(path, xml.slice(0, frame.start) + replaced + xml.slice(frame.end))
        changedCells += 1
      }
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedCells }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxImageTransformReason =
  | PptxTextSeedReason
  | 'slide-missing'
  | 'image-missing'
  | 'invalid-transform'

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

function normalizeImageCrop(crop: Partial<PptxImageCrop> | null | undefined, base: PptxImageCrop): PptxImageCrop {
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

function rewritePictureTransform(
  block: string,
  edit: PptxImageTransformEdit,
): string | null {
  let next = block
  if (edit.rotation !== undefined) {
    if (!Number.isFinite(edit.rotation)) return null
    const rotation = normalizeImageRotation(edit.rotation)
    const spPrMatch = new RegExp(`<${P}spPr\\b[^>]*\\/>|<${P}spPr\\b[^>]*>[\\s\\S]*?<\\/${P}spPr>`).exec(
      next,
    )
    if (!spPrMatch) return null
    const spPr = spPrMatch[0]
    if (spPr.endsWith('/>')) {
      if (rotation !== 0) {
        const open = spPr.replace(/\/>$/, '>')
        next = next.replace(spPr, `${open}<a:xfrm rot="${Math.round(rotation * 60000)}"/></p:spPr>`)
      }
    } else {
      const xfrmTag = new RegExp(`<${P}xfrm\\b[^>]*>`).exec(spPr)?.[0]
      if (xfrmTag) {
        const updatedXfrm =
          rotation === 0
            ? xfrmTag.replace(/\s+rot="[^"]*"/, '')
            : setPptxAttrValue(xfrmTag, 'rot', String(Math.round(rotation * 60000)))
        next = next.replace(spPr, spPr.replace(xfrmTag, updatedXfrm))
      } else if (rotation !== 0) {
        const openEnd = spPr.indexOf('>') + 1
        next = next.replace(
          spPr,
          `${spPr.slice(0, openEnd)}<a:xfrm rot="${Math.round(rotation * 60000)}"/>${spPr.slice(openEnd)}`,
        )
      }
    }
  }
  if (edit.crop !== undefined) {
    const blipFill = new RegExp(`<${P}blipFill\\b[^>]*>[\\s\\S]*?<\\/${P}blipFill>`).exec(next)?.[0]
    if (!blipFill) return null
    const current = readPictureCrop(next) ?? { left: 0, top: 0, right: 0, bottom: 0 }
    const crop = normalizeImageCrop(edit.crop, current)
    const empty = crop.left === 0 && crop.top === 0 && crop.right === 0 && crop.bottom === 0
    const existing = new RegExp(`<${P}srcRect\\b[^>]*\\/?>`).exec(blipFill)?.[0]
    let nextFill = blipFill
    if (empty) {
      if (existing) nextFill = blipFill.replace(existing, '')
    } else {
      const tag = `<a:srcRect l="${Math.round(crop.left * 100000)}" t="${Math.round(crop.top * 100000)}" r="${Math.round(crop.right * 100000)}" b="${Math.round(crop.bottom * 100000)}"/>`
      if (existing) {
        nextFill = blipFill.replace(existing, tag)
      } else {
        const blip = new RegExp(`<${P}blip\\b[^>]*\\/?>`).exec(blipFill)?.[0]
        if (blip) nextFill = blipFill.replace(blip, `${blip}${tag}`)
        else {
          const openEnd = blipFill.indexOf('>') + 1
          nextFill = `${blipFill.slice(0, openEnd)}${tag}${blipFill.slice(openEnd)}`
        }
      }
    }
    if (nextFill !== blipFill) next = next.replace(blipFill, nextFill)
  }
  return next
}

/** 改写指定图片的旋转角度与裁剪范围（无 DOM 环境）。 */
export async function patchPptxImageTransform(
  data: Uint8Array,
  edits: readonly PptxImageTransformEdit[],
): Promise<PptxImageTransformPatchResult> {
  if (edits.length === 0) return { bytes: data, changedImages: 0 }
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
    let changedImages = 0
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
      const xml = await entry.async('string')
      const spans = listPictureSpans(xml)
      const span =
        Number.isInteger(edit.imageIndex) && edit.imageIndex >= 0
          ? spans[edit.imageIndex]
          : undefined
      if (!span) return { bytes: null, reason: 'image-missing' }
      const replaced = rewritePictureTransform(span.block, edit)
      if (replaced === null) return { bytes: null, reason: 'invalid-transform' }
      if (replaced !== span.block) {
        zip.file(path, xml.slice(0, span.start) + replaced + xml.slice(span.end))
        changedImages += 1
      }
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedImages }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxImageGeometryReason =
  | PptxTextSeedReason
  | 'slide-missing'
  | 'image-missing'
  | 'invalid-geometry'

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

function rewritePictureGeometry(block: string, edit: PptxImageGeometryEdit): string | null {
  if (
    (edit.width !== undefined && (!Number.isFinite(edit.width) || edit.width <= 0 || edit.width > 100000000)) ||
    (edit.height !== undefined && (!Number.isFinite(edit.height) || edit.height <= 0 || edit.height > 100000000)) ||
    (edit.x !== undefined && (!Number.isFinite(edit.x) || Math.abs(edit.x) > 100000000)) ||
    (edit.y !== undefined && (!Number.isFinite(edit.y) || Math.abs(edit.y) > 100000000))
  ) {
    return null
  }
  const xfrmMatch = new RegExp(`<${P}xfrm\\b[^>]*>[\\s\\S]*?<\\/${P}xfrm>`).exec(block)?.[0]
  if (!xfrmMatch) return null
  const offTag = new RegExp(`<${P}off\\b[^>]*\\/>`).exec(xfrmMatch)?.[0]
  const extTag = new RegExp(`<${P}ext\\b[^>]*\\/>`).exec(xfrmMatch)?.[0]
  if (!offTag || !extTag) return null
  let nextXfrm = xfrmMatch
  if (edit.x !== undefined || edit.y !== undefined) {
    let updated = offTag
    if (edit.x !== undefined) updated = setPptxAttrValue(updated, 'x', String(Math.round(edit.x)))
    if (edit.y !== undefined) updated = setPptxAttrValue(updated, 'y', String(Math.round(edit.y)))
    nextXfrm = nextXfrm.replace(offTag, updated)
  }
  if (edit.width !== undefined || edit.height !== undefined) {
    let updated = extTag
    if (edit.width !== undefined) updated = setPptxAttrValue(updated, 'cx', String(Math.round(edit.width)))
    if (edit.height !== undefined) updated = setPptxAttrValue(updated, 'cy', String(Math.round(edit.height)))
    nextXfrm = nextXfrm.replace(extTag, updated)
  }
  return nextXfrm === xfrmMatch ? block : block.replace(xfrmMatch, nextXfrm)
}

/** 改写指定图片的位置与尺寸（EMU），保留旋转角度与裁剪。 */
export async function patchPptxImageGeometry(
  data: Uint8Array,
  edits: readonly PptxImageGeometryEdit[],
): Promise<PptxImageGeometryPatchResult> {
  if (edits.length === 0) return { bytes: data, changedImages: 0 }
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
    let changedImages = 0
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
      const xml = await entry.async('string')
      const spans = listPictureSpans(xml)
      const span = Number.isInteger(edit.imageIndex) && edit.imageIndex >= 0 ? spans[edit.imageIndex] : undefined
      if (!span) return { bytes: null, reason: 'image-missing' }
      const replaced = rewritePictureGeometry(span.block, edit)
      if (replaced === null) return { bytes: null, reason: 'invalid-geometry' }
      if (replaced !== span.block) {
        zip.file(path, xml.slice(0, span.start) + replaced + xml.slice(span.end))
        changedImages += 1
      }
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedImages }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type PptxShapeGroupReason =
  | PptxTextSeedReason
  | 'slide-missing'
  | 'invalid-group'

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
): Map<number, { childIndex: number; block: string; geometry: Omit<PptxShapeGeometry, 'sourceIndex'> }> {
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
  const selected: { childIndex: number; block: string; geometry: Omit<PptxShapeGeometry, 'sourceIndex'> }[] = []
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
  | PptxTextSeedReason
  | 'slide-missing'
  | 'invalid-transition'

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

function readSlideTransition(xml: string): PptxSlideTransition | null {
  const tag = new RegExp(
    `<${P}transition\\b[^>]*>[\\s\\S]*?<\\/${P}transition>|<${P}transition\\b[^>]*\\/>`,
  ).exec(xml)?.[0]
  if (!tag) return null
  const effectMatch = new RegExp(
    `<${P}(fade|push|wipe|cut)\\b[^>]*\\/?>`,
  ).exec(tag)?.[1] as PptxSlideTransitionEffect | undefined
  if (!effectMatch) return null
  const rawSpeed = /\bspd="([^"]+)"/.exec(tag)?.[1]
  const speed: PptxSlideTransitionSpeed =
    rawSpeed === 'slow' || rawSpeed === 'fast' ? rawSpeed : 'med'
  const rawAdvance = /\badvTm="([^"]+)"/.exec(tag)?.[1]
  const advance = rawAdvance !== undefined ? Number(rawAdvance) : undefined
  return {
    effect: effectMatch,
    speed,
    ...(advance !== undefined && Number.isFinite(advance) && advance > 0
      ? { advanceMs: Math.round(advance) }
      : {}),
  }
}

function buildSlideTransitionXml(transition: PptxSlideTransition): string {
  const speed: PptxSlideTransitionSpeed =
    transition.speed === 'slow' || transition.speed === 'fast' ? transition.speed : 'med'
  const dir = transition.effect === 'push' || transition.effect === 'wipe' ? ' dir="l"' : ''
  const advance =
    typeof transition.advanceMs === 'number' &&
    Number.isFinite(transition.advanceMs) &&
    transition.advanceMs > 0
      ? ` advTm="${Math.round(transition.advanceMs)}"`
      : ''
  return `<p:transition spd="${speed}"${advance}><p:${transition.effect}${dir}/></p:transition>`
}

/** 读取每页幻灯片切换效果（无 DOM 环境）。 */
export async function extractPptxSlideTransitionSeed(
  data: Uint8Array,
): Promise<PptxSlideTransitionSeed> {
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
    const slides: PptxSlideTransitionSeedSlide[] = []
    for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex += 1) {
      const entry = zip.file(slidePaths[slideIndex]!)
      if (!entry) continue
      const xml = await entry.async('string')
      slides.push({ slideIndex, transition: readSlideTransition(xml) })
    }
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 写回或移除幻灯片切换效果（无 DOM 环境，与 Web 端 slideTransitionXml 口径一致）。 */
export async function patchPptxSlideTransitions(
  data: Uint8Array,
  edits: readonly PptxSlideTransitionEdit[],
): Promise<PptxSlideTransitionPatchResult> {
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
        edit.transition !== null &&
        (!edit.transition || !PPTX_TRANSITION_EFFECTS.includes(edit.transition.effect))
      ) {
        return { bytes: null, reason: 'invalid-transition' }
      }
      const path = slidePaths[edit.slideIndex]!
      const entry = zip.file(path)
      if (!entry) return { bytes: null, reason: 'slide-missing' }
      const xml = await entry.async('string')
      const existing = new RegExp(
        `<${P}transition\\b[^>]*>[\\s\\S]*?<\\/${P}transition>|<${P}transition\\b[^>]*\\/>`,
      ).exec(xml)?.[0]
      let next: string
      if (edit.transition === null) {
        next = existing ? xml.replace(existing, '') : xml
      } else {
        const tag = buildSlideTransitionXml(edit.transition)
        if (existing) {
          next = xml.replace(existing, tag)
        } else {
          const clrMap = new RegExp(`<\\/${P}clrMapOvr>`).exec(xml)
          if (clrMap && clrMap.index !== undefined) {
            const at = clrMap.index + clrMap[0].length
            next = `${xml.slice(0, at)}${tag}${xml.slice(at)}`
          } else {
            const closeRe = new RegExp(`<\\/${P}sld>`, 'g')
            let closeIndex = -1
            let match: RegExpExecArray | null
            while ((match = closeRe.exec(xml)) !== null) closeIndex = match.index
            if (closeIndex < 0) return { bytes: null, reason: 'slide-missing' }
            next = `${xml.slice(0, closeIndex)}${tag}${xml.slice(closeIndex)}`
          }
        }
      }
      if (next !== xml) {
        zip.file(path, next)
        changedSlides += 1
      }
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedSlides }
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
  | PptxTextSeedReason
  | 'slide-missing'
  | 'table-missing'
  | 'invalid-merge'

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

function setTableCellAttrs(
  cellBlock: string,
  attrs: ReadonlyArray<readonly [string, string | null]>,
): string {
  const open = new RegExp(`^<${P}tc\\b[^>]*>`).exec(cellBlock)?.[0]
  if (!open) return cellBlock
  let tag = open
  for (const [name, value] of attrs) {
    if (value === null) {
      tag = tag.replace(new RegExp(`\\s${name}="[^"]*"`), '')
    } else {
      tag = setPptxAttrValue(tag, name, value)
    }
  }
  return tag + cellBlock.slice(open.length)
}

function readTableCellSpan(cellBlock: string, name: string): number {
  const open = new RegExp(`^<${P}tc\\b[^>]*>`).exec(cellBlock)?.[0] ?? ''
  const raw = new RegExp(`\\s${name}="(\\d+)"`).exec(open)?.[1]
  const value = raw !== undefined ? Number(raw) : 1
  return Number.isFinite(value) && value >= 1 ? value : 1
}

function rewriteTableCells(
  frameBlock: string,
  mutate: (row: number, col: number, cellBlock: string) => string | null,
): string | null {
  const found = findTableMatch(frameBlock)
  if (!found) return null
  let table = found.table
  const rows = listTagSpans(table, 'tr')
  for (let r = rows.length - 1; r >= 0; r -= 1) {
    const row = rows[r]!
    const cells = listTagSpans(row.block, 'tc')
    let nextRow = row.block
    for (let c = cells.length - 1; c >= 0; c -= 1) {
      const cell = cells[c]!
      const next = mutate(r, c, cell.block)
      if (next === null) return null
      nextRow = nextRow.slice(0, cell.start) + next + nextRow.slice(cell.end)
    }
    table = table.slice(0, row.start) + nextRow + table.slice(row.end)
  }
  return (
    frameBlock.slice(0, found.index) + table + frameBlock.slice(found.index + found.length)
  )
}

function readTableMerges(table: string): PptxTableMergeInfo[] {
  const merges: PptxTableMergeInfo[] = []
  const rows = listTagSpans(table, 'tr')
  for (let r = 0; r < rows.length; r += 1) {
    const cells = listTagSpans(rows[r]!.block, 'tc')
    for (let c = 0; c < cells.length; c += 1) {
      const colSpan = readTableCellSpan(cells[c]!.block, 'gridSpan')
      const rowSpan = readTableCellSpan(cells[c]!.block, 'rowSpan')
      if (colSpan > 1 || rowSpan > 1) {
        merges.push({ row: r, col: c, rowSpan, colSpan })
      }
    }
  }
  return merges
}

function applyTableMergeOps(frameBlock: string, ops: readonly PptxTableMergeOp[]): string | null {
  let current = frameBlock
  for (const op of ops) {
    const found = findTableMatch(current)
    if (!found) return null
    const rows = listTagSpans(found.table, 'tr')
    const rowCount = rows.length
    const colCount = rows.reduce(
      (max, row) => Math.max(max, listTagSpans(row.block, 'tc').length),
      0,
    )
    let replaced: string | null = null
    if (op.kind === 'merge') {
      if (
        !Number.isInteger(op.rowSpan) ||
        !Number.isInteger(op.colSpan) ||
        op.rowSpan < 1 ||
        op.colSpan < 1 ||
        (op.rowSpan === 1 && op.colSpan === 1) ||
        op.rowSpan > rowCount ||
        op.colSpan > colCount
      ) {
        return null
      }
      if (op.row < 0 || op.col < 0 || op.row + op.rowSpan > rowCount || op.col + op.colSpan > colCount) {
        return null
      }
      replaced = rewriteTableCells(found.table, (r, c, cell) => {
        if (r < op.row || r >= op.row + op.rowSpan || c < op.col || c >= op.col + op.colSpan) {
          return cell
        }
        if (r === op.row && c === op.col) {
          return setTableCellAttrs(cell, [
            ['gridSpan', op.colSpan > 1 ? String(op.colSpan) : null],
            ['rowSpan', op.rowSpan > 1 ? String(op.rowSpan) : null],
            ['hMerge', null],
            ['vMerge', null],
          ])
        }
        const cleared = clearTableCell(cell)
        return setTableCellAttrs(cleared, [
          ['gridSpan', null],
          ['rowSpan', null],
          ['hMerge', c > op.col ? '1' : null],
          ['vMerge', r > op.row ? '1' : null],
        ])
      })
    } else {
      const target = { row: op.row, col: op.col }
      let origin: PptxTableMergeInfo | null = null
      for (const merge of readTableMerges(found.table)) {
        if (
          target.row >= merge.row &&
          target.row < merge.row + merge.rowSpan &&
          target.col >= merge.col &&
          target.col < merge.col + merge.colSpan
        ) {
          origin = merge
          break
        }
      }
      if (!origin) return null
      const region = origin
      replaced = rewriteTableCells(found.table, (r, c, cell) => {
        if (
          r < region.row ||
          r >= region.row + region.rowSpan ||
          c < region.col ||
          c >= region.col + region.colSpan
        ) {
          return cell
        }
        return setTableCellAttrs(cell, [
          ['gridSpan', null],
          ['rowSpan', null],
          ['hMerge', null],
          ['vMerge', null],
        ])
      })
    }
    if (replaced === null) return null
    current =
      current.slice(0, found.index) + replaced + current.slice(found.index + found.length)
  }
  return current
}

/** 读取每页表格的合并单元格区域。 */
export async function extractPptxTableMergeSeed(data: Uint8Array): Promise<PptxTableMergeSeed> {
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
    const slides: PptxTableMergeSeedSlide[] = []
    for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex += 1) {
      const entry = zip.file(slidePaths[slideIndex]!)
      if (!entry) continue
      const xml = await entry.async('string')
      const frames = listTagSpans(xml, 'graphicFrame')
      const tables: PptxTableMergeSeedTable[] = []
      for (let sourceIndex = 0; sourceIndex < frames.length; sourceIndex += 1) {
        const found = findTableMatch(frames[sourceIndex]!.block)
        if (!found) continue
        const merges = readTableMerges(found.table)
        if (merges.length > 0) tables.push({ sourceIndex, merges })
      }
      slides.push({ slideIndex, tables })
    }
    return { slides }
  } catch {
    return { slides: [], reason: 'zip-failed' }
  }
}

/** 合并或取消合并表格单元格（无 DOM 环境）。 */
export async function patchPptxTableMerges(
  data: Uint8Array,
  edits: readonly PptxTableMergeEdit[],
): Promise<PptxTableMergePatchResult> {
  if (edits.length === 0) return { bytes: data, changedTables: 0 }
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
    let changedTables = 0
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
      const xml = await entry.async('string')
      const frames = listTagSpans(xml, 'graphicFrame')
      const frame =
        Number.isInteger(edit.sourceIndex) && edit.sourceIndex >= 0
          ? frames[edit.sourceIndex]
          : undefined
      if (!frame) return { bytes: null, reason: 'table-missing' }
      const replaced = applyTableMergeOps(frame.block, edit.ops)
      if (replaced === null) return { bytes: null, reason: 'invalid-merge' }
      if (replaced !== frame.block) {
        zip.file(path, xml.slice(0, frame.start) + replaced + xml.slice(frame.end))
        changedTables += 1
      }
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedTables }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

/** 写回或清除幻灯片隐藏状态（sld@show="0" 表示隐藏）。 */
export async function patchPptxSlideHidden(
  data: Uint8Array,
  edits: readonly { readonly slideIndex: number; readonly hidden: boolean }[],
): Promise<{ readonly bytes: Uint8Array | null; readonly reason?: PptxTextSeedReason | 'slide-missing'; readonly changedSlides?: number }> {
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
      const path = slidePaths[edit.slideIndex]!
      const entry = zip.file(path)
      if (!entry) return { bytes: null, reason: 'slide-missing' }
      const xml = await entry.async('string')
      const open = new RegExp(`^<${P}sld\\b[^>]*>`).exec(xml)?.[0]
      if (!open) return { bytes: null, reason: 'slide-missing' }
      const nextOpen = edit.hidden
        ? setPptxAttrValue(open, 'show', '0')
        : setPptxAttrValue(open.replace(/\sshow="[^"]*"/, ''), 'show', '1')
      const next = edit.hidden
        ? xml.replace(open, nextOpen)
        : xml.replace(open, open.replace(/\sshow="[^"]*"/, ''))
      if (next !== xml) {
        zip.file(path, next)
        changedSlides += 1
      }
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedSlides }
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
    const slides: PptxSlideHiddenSeedSlide[] = []
    for (let slideIndex = 0; slideIndex < slidePaths.length; slideIndex += 1) {
      const entry = zip.file(slidePaths[slideIndex]!)
      if (!entry) continue
      const xml = await entry.async('string')
      const open = new RegExp(`^<${P}sld\\b[^>]*>`).exec(xml)?.[0] ?? ''
      slides.push({ slideIndex, hidden: /\bshow="0"/.test(open) })
    }
    return { slides }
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
  | PptxTextSeedReason
  | 'slide-missing'
  | 'layout-missing'
  | 'invalid-layout'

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
      .sort((a, b) => Number(/(\d+)\.xml$/.exec(a)?.[1] ?? 0) - Number(/(\d+)\.xml$/.exec(b)?.[1] ?? 0))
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
    const readBackgroundImageDataUrl = async (mediaPath: string | undefined): Promise<string | undefined> => {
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
        scheme === 'bg1' ? 'lt1' : scheme === 'tx1' ? 'dk1' : scheme === 'bg2' ? 'lt2' : scheme === 'tx2' ? 'dk2' : scheme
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
          const major = /<[A-Za-z0-9_:]*majorFont\b[^>]*>[\s\S]*?<[A-Za-z0-9_:]*latin\b[^>]*\btypeface="([^"]*)"/.exec(themeXml)?.[1]
          const minor = /<[A-Za-z0-9_:]*minorFont\b[^>]*>[\s\S]*?<[A-Za-z0-9_:]*latin\b[^>]*\btypeface="([^"]*)"/.exec(themeXml)?.[1]
          if (major) themeInfo.majorFont = decodeXmlText(major)
          if (minor) themeInfo.minorFont = decodeXmlText(minor)
          const schemeBlock = /<[A-Za-z0-9_:]*clrScheme\b[^>]*>([\s\S]*?)<\/[A-Za-z0-9_:]*clrScheme>/.exec(themeXml)?.[1] ?? ''
          const colors: Record<string, string> = {}
          for (const entry of schemeBlock.matchAll(/<([A-Za-z0-9_:]+)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
            const tag = (entry[1]?.split(':').pop() ?? '').trim()
            const body = entry[2] ?? ''
            if (!tag || tag === 'extLst') continue
            const hex = /<[A-Za-z0-9_:]*srgbClr\b[^>]*\bval="([0-9A-Fa-f]{6})"/.exec(body)?.[1]
              ?? /<[A-Za-z0-9_:]*sysClr\b[^>]*\blastClr="([0-9A-Fa-f]{6})"/.exec(body)?.[1]
            const rgb = normalizeRgb(hex)
            if (rgb) colors[tag] = rgb
          }
          if (Object.keys(colors).length > 0) themeInfo.colors = colors
          const effectBlock =
            /<[A-Za-z0-9_:]*effectStyleLst\b[^>]*>([\s\S]*?)<\/[A-Za-z0-9_:]*effectStyleLst>/.exec(themeXml)?.[1] ?? ''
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
      const layoutBackground = solidBackgroundOf(xml, themeInfo?.colors) ?? themeInfo?.masterBackground
      const layoutGradient = gradientBackgroundOf(xml, themeInfo?.colors) ?? themeInfo?.masterBackgroundGradient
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
      if (!/^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(edit.layoutPath) || !zip.file(edit.layoutPath)) {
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
  | PptxTextSeedReason
  | 'slide-missing'
  | 'shape-missing'
  | 'invalid-animation'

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
  return trigger === 'withPrevious' ? 'withEffect' : trigger === 'afterPrevious' ? 'afterEffect' : 'clickEffect'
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
    const outerDelayRaw = delayMatches.length > 0 ? delayMatches[delayMatches.length - 1]![1] : undefined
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