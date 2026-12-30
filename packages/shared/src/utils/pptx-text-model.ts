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

export type PptxTextSeedReason = 'not-pptx' | 'zip-failed' | 'no-slides'

export interface PptxTextSeedBlock {
  /** 该页内第几个 `<p:sp>`（0 基，与 Web 端 pptx-revision 的 sourceIndex 同口径）。 */
  readonly sourceIndex: number
  readonly text: string
}

export interface PptxTextSeedSlide {
  readonly slideIndex: number
  readonly blocks: readonly PptxTextSeedBlock[]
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

function listShapeSpans(xml: string): ShapeSpan[] {
  const spans: ShapeSpan[] = []
  const re = new RegExp(`<${P}sp\\b[^>]*\\/>|<${P}sp\\b[^>]*>[\\s\\S]*?<\\/${P}sp>`, 'g')
  for (const match of xml.matchAll(re)) {
    if (match.index === undefined) continue
    spans.push({ start: match.index, end: match.index + match[0].length, block: match[0] })
  }
  return spans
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

/** 提取一个 `<p:sp>` 的文本（无 txBody 的形状返回 null；多段落以换行连接）。 */
function extractShapeText(block: string): string | null {
  const tx = findTxBody(block)
  if (!tx) return null
  return listParagraphs(tx.body)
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
      slides.push({ slideIndex, blocks })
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