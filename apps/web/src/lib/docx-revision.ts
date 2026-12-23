// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * DOCX 段落级写回(2026-11-28 立,AI 修订稿的「原格式落地」)。
 *
 * 目标:用户接受若干行修订后,导出的不是一个另存的 Markdown,而是**原 Word 文件本身**:
 * 样式、编号、页眉页脚、表格结构都保留,只把被接受的段落文字换掉。
 *
 * 做法:docx 本质是 zip + `word/document.xml`。按 `<w:p>` 节点顺序取出段落,
 * 与正文提取(mammoth raw text)的非空行做 1:1 校验;任何一处对不上就**放弃写回**,
 * 由调用方降级 Markdown —— 宁可少一个格式,不能把文章错位写进别人的合同。
 *
 * 明确不支持:文本框(`w:txbxContent`,段落嵌套会让正则切分失真)。同样走降级。
 */

import { escapeHtml } from '@ihui/shared/utils/escape-html'
import { decodeHtmlEntities } from '@ihui/shared/utils/html-entities'
import type JSZip from 'jszip'
import { computeHunkDiff } from './hunk-diff'

export type DocxPatchReason =
  | 'not-docx'
  | 'no-document'
  | 'zip-failed'
  | 'textbox-unsupported'
  | 'layout-mismatch'
  | 'empty-document'

interface DocxPatchResult {
  bytes: Uint8Array | null
  reason?: DocxPatchReason
  /** 改写文字的段落数 */
  replacedParagraphs?: number
  /** 新增段落数 */
  insertedParagraphs?: number
  /** 删除段落数 */
  deletedParagraphs?: number
}

interface ParagraphNode {
  /** 在 document.xml 中的起止下标(半开) */
  start: number
  end: number
  xml: string
  text: string
}

/** 匹配 `<w:p ...>...</w:p>` 与自闭合 `<w:p/>`;文本框已提前排除,不存在嵌套段落。 */
const PARAGRAPH_RE = /<w:p(?:\s+[^>]*)?(?:\/>|>[\s\S]*?<\/w:p>)/g

const TEXT_TOKEN_RE =
  /<w:t(?:\s+[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab(?:\s+[^>]*)?\/>|<w:br(?:\s+[^>]*)?\/>/g

function paragraphText(xml: string): string {
  const parts: string[] = []
  TEXT_TOKEN_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = TEXT_TOKEN_RE.exec(xml)) !== null) {
    if (match[1] !== undefined) parts.push(decodeHtmlEntities(match[1]))
    else if (match[0].startsWith('<w:tab')) parts.push('\t')
    else parts.push('\n')
  }
  return parts.join('')
}

function parseParagraphs(xml: string): ParagraphNode[] {
  const nodes: ParagraphNode[] = []
  PARAGRAPH_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = PARAGRAPH_RE.exec(xml)) !== null) {
    const value = match[0]
    nodes.push({
      start: match.index,
      end: match.index + value.length,
      xml: value,
      text: paragraphText(value),
    })
  }
  return nodes
}

/** 正文提取按“非空行”对齐 docx 的“非空段落”;空段落只可能是排版空行,不参与修订映射。 */
function nonEmptyLines(text: string): string[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((line) => line.trim().length > 0)
}

/**
 * 把一段文字写进段落 XML:保留 `<w:pPr>` 与首个 run 的 `<w:rPr>`,
 * 其余 `<w:t>` 清空(不删 run,避免把批注/书签等附属节点一起丢掉)。
 */
function setParagraphText(xml: string, text: string): string | null {
  const textRe = /<w:t(?:\s+[^>]*)?>[\s\S]*?<\/w:t>/g
  if (textRe.test(xml)) {
    let first = true
    return xml.replace(textRe, () => {
      const content = first ? escapeHtml(text) : ''
      first = false
      return `<w:t xml:space="preserve">${content}</w:t>`
    })
  }

  const runMatch = /<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/.exec(xml)
  if (runMatch) {
    const insertAt = runMatch.index + runMatch[0].lastIndexOf('</w:r>')
    return `${xml.slice(0, insertAt)}<w:t xml:space="preserve">${escapeHtml(
      text,
    )}</w:t>${xml.slice(insertAt)}`
  }

  const open = /^<w:p(?:\s+[^>]*)?>/.exec(xml)
  if (!open) return null
  const pPr = /<w:pPr>[\s\S]*?<\/w:pPr>/.exec(xml)?.[0] ?? ''
  return `${open[0]}${pPr}<w:r><w:t xml:space="preserve">${escapeHtml(text)}</w:t></w:r></w:p>`
}

interface LoadedDocxXml {
  readonly zip: JSZip
  readonly xml: string
}

async function loadDocumentXml(
  data: Uint8Array,
): Promise<LoadedDocxXml | { readonly reason: DocxPatchReason }> {
  let zip: JSZip
  try {
    // 压缩包库只在用户真正接受修订写回 Word 时才需要，按需加载避免进全站首屏包。
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { reason: 'not-docx' }
  }

  const entry = zip.file('word/document.xml')
  if (!entry) return { reason: 'no-document' }

  try {
    const xml = await entry.async('string')
    return { zip, xml }
  } catch {
    return { reason: 'zip-failed' }
  }
}

interface ParagraphBuilderItem {
  readonly text: string
}

/**
 * 按段落对齐结果写回 document.xml：原实现（纯文本替换）与富文本编辑共用这一份
 * 校验、hunk 对齐与 zip 重组逻辑，避免两套写回算法漂移。
 */
async function patchDocxParagraphItems<T extends ParagraphBuilderItem>(
  data: Uint8Array,
  originalText: string,
  items: readonly T[],
  buildReplacement: (templateXml: string, item: T) => string | null,
): Promise<DocxPatchResult> {
  const loaded = await loadDocumentXml(data)
  if ('reason' in loaded) return { bytes: null, reason: loaded.reason }
  const { zip, xml } = loaded

  // 文本框里会出现嵌套 <w:p>,正则切分会把外层段落提前截断,直接放弃写回。
  if (xml.includes('<w:txbxContent')) {
    return { bytes: null, reason: 'textbox-unsupported' }
  }

  const docParagraphs = parseParagraphs(xml).filter((node) => node.text.trim().length > 0)
  const originalLines = nonEmptyLines(originalText)
  const mergedLines = items.map((item) => item.text).filter((line) => line.trim().length > 0)

  if (docParagraphs.length === 0 || mergedLines.length === 0) {
    return { bytes: null, reason: 'empty-document' }
  }
  if (docParagraphs.length !== originalLines.length) {
    return { bytes: null, reason: 'layout-mismatch' }
  }
  for (let index = 0; index < docParagraphs.length; index += 1) {
    if (docParagraphs[index]!.text.trim() !== originalLines[index]!.trim()) {
      return { bytes: null, reason: 'layout-mismatch' }
    }
  }

  // items 与 mergedLines 一一对应（parser 已滤掉空段）；按新行号取回对应的编辑块。
  const nonEmptyItems = items.filter((item) => item.text.trim().length > 0)
  const diff = computeHunkDiff(originalLines.join('\n'), mergedLines.join('\n'))
  if (diff.hunks.length === 0) {
    return {
      bytes: data,
      replacedParagraphs: 0,
      insertedParagraphs: 0,
      deletedParagraphs: 0,
    }
  }

  const finalXml = new Array<string | null>(docParagraphs.length).fill(null)
  const after: string[][] = docParagraphs.map(() => [])
  const before: string[] = []
  let replaced = 0
  let inserted = 0
  let deleted = 0

  for (const hunk of diff.hunks) {
    const oldCount = hunk.oldEnd - hunk.oldStart
    const newStart = Math.max(0, hunk.newStartLine - 1)
    const newLines = hunk.newLines.map((line) => line.text)
    const pairCount = Math.min(oldCount, newLines.length)

    for (let offset = 0; offset < pairCount; offset += 1) {
      const node = docParagraphs[hunk.oldStart + offset]
      const item = nonEmptyItems[newStart + offset]
      if (!node || !item) return { bytes: null, reason: 'layout-mismatch' }
      const next = buildReplacement(node.xml, item)
      if (next === null) return { bytes: null, reason: 'layout-mismatch' }
      finalXml[hunk.oldStart + offset] = next
      replaced += 1
    }

    for (let offset = pairCount; offset < oldCount; offset += 1) {
      finalXml[hunk.oldStart + offset] = null
      deleted += 1
    }

    const extraLines = newLines.slice(pairCount)
    if (extraLines.length > 0) {
      const anchor = pairCount > 0 ? hunk.oldStart + pairCount - 1 : hunk.oldStart - 1
      const template =
        (anchor >= 0 ? docParagraphs[anchor] : undefined) ??
        docParagraphs[hunk.oldStart] ??
        docParagraphs[docParagraphs.length - 1]
      if (!template) return { bytes: null, reason: 'layout-mismatch' }
      const insertedXml: string[] = []
      for (let offset = 0; offset < extraLines.length; offset += 1) {
        const item = nonEmptyItems[newStart + pairCount + offset]
        if (!item) return { bytes: null, reason: 'layout-mismatch' }
        const next = buildReplacement(template.xml, item)
        if (next === null) return { bytes: null, reason: 'layout-mismatch' }
        insertedXml.push(next)
      }
      if (anchor >= 0) after[anchor]!.push(...insertedXml)
      else before.push(...insertedXml)
      inserted += insertedXml.length
    }
  }

  // 未命中的段落原样保留(computeHunkDiff 保证 equal 行不被改写)。
  for (let index = 0; index < docParagraphs.length; index += 1) {
    if (finalXml[index] === null && !isDeletedIndex(diff, index)) {
      finalXml[index] = docParagraphs[index]!.xml
    }
    finalXml[index] ??= null
  }

  const segments: string[] = []
  let cursor = 0
  for (let index = 0; index < docParagraphs.length; index += 1) {
    const node = docParagraphs[index]!
    segments.push(xml.slice(cursor, node.start))
    if (index === 0 && before.length > 0) segments.push(before.join(''))
    const replacement = finalXml[index]
    if (replacement) segments.push(replacement)
    if (after[index]!.length > 0) segments.push(after[index]!.join(''))
    cursor = node.end
  }
  segments.push(xml.slice(cursor))

  try {
    zip.file('word/document.xml', segments.join(''))
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return {
      bytes,
      replacedParagraphs: replaced,
      insertedParagraphs: inserted,
      deletedParagraphs: deleted,
    }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

/**
 * 用修订后的行替换原段落。`originalText` 必须与 docx 正文提取结果一致
 * (即同一份文件、同一条提取链路),否则返回 `layout-mismatch`。
 */
export async function patchDocxParagraphTexts(
  data: Uint8Array,
  originalText: string,
  mergedText: string,
): Promise<DocxPatchResult> {
  return patchDocxParagraphItems(
    data,
    originalText,
    nonEmptyLines(mergedText).map((text) => ({ text })),
    (templateXml, item) => setParagraphText(templateXml, item.text),
  )
}

/** 文档编辑器里的一段内联文字；marks 与 Tiptap 工具栏的基础格式对齐。 */
export interface DocxEditorRun {
  readonly text: string
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
  readonly strike?: boolean
}

/** 文档编辑器里的一段块级正文。 */
export interface DocxEditorParagraph extends ParagraphBuilderItem {
  readonly runs: readonly DocxEditorRun[]
  readonly heading?: 1 | 2 | 3
  readonly align?: 'left' | 'center' | 'right'
  readonly list?: 'bullet' | 'ordered'
  readonly ordinal?: number
  readonly quote?: boolean
}

function tagPresent(xml: string, name: string): boolean {
  return new RegExp(`<w:${name}(?:\\s[^>]*)?/?>`, 'i').test(xml)
}

function headingLevelOf(pPr: string): 1 | 2 | 3 | undefined {
  const style = /<w:pStyle[^>]*w:val="([^"]*)"/.exec(pPr)?.[1] ?? ''
  const match = /(?:heading|标题)\s*([1-6])/i.exec(style)
  if (!match) return undefined
  return Math.min(3, Math.max(1, Number(match[1]))) as 1 | 2 | 3
}

function alignmentOf(pPr: string): DocxEditorParagraph['align'] {
  const jc = /<w:jc[^>]*w:val="([^"]*)"/.exec(pPr)?.[1] ?? ''
  if (jc === 'center') return 'center'
  if (jc === 'right' || jc === 'end') return 'right'
  return undefined
}

/** 读出 docx 段落正文，生成可直接喂给现有富文本编辑器的初始 HTML。 */
export async function extractDocxEditorSeed(data: Uint8Array): Promise<{
  readonly html: string
  readonly paragraphs: string[]
  readonly reason?: DocxPatchReason
}> {
  const loaded = await loadDocumentXml(data)
  if ('reason' in loaded) return { html: '', paragraphs: [], reason: loaded.reason }
  const { xml } = loaded
  if (xml.includes('<w:txbxContent')) {
    return { html: '', paragraphs: [], reason: 'textbox-unsupported' }
  }
  const nodes = parseParagraphs(xml).filter((node) => node.text.trim().length > 0)
  if (nodes.length === 0) return { html: '', paragraphs: [], reason: 'empty-document' }

  const paragraphs = nodes.map((node) => node.text)
  const html = nodes
    .map((node) => {
      const pPr = /<w:pPr>[\s\S]*?<\/w:pPr>/.exec(node.xml)?.[0] ?? ''
      const run = /<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/.exec(node.xml)?.[0] ?? ''
      const rPr = /<w:rPr>[\s\S]*?<\/w:rPr>/.exec(run)?.[0] ?? ''
      const heading = headingLevelOf(pPr)
      const align = alignmentOf(pPr)
      const style = align ? ` style="text-align:${align}"` : ''
      let inner = escapeHtml(node.text).replace(/\n/g, '<br>')
      if (!heading) {
        if (tagPresent(rPr, 'i')) inner = `<em>${inner}</em>`
        if (tagPresent(rPr, 'b')) inner = `<strong>${inner}</strong>`
        if (tagPresent(rPr, 'u')) inner = `<u>${inner}</u>`
        if (tagPresent(rPr, 'strike')) inner = `<s>${inner}</s>`
      }
      const tag = heading ? `h${heading}` : 'p'
      return `<${tag}${style}>${inner}</${tag}>`
    })
    .join('')
  return { html, paragraphs }
}

function styleMarkValue(el: Element, style: CSSStyleDeclaration): boolean | undefined {
  const tag = el.tagName.toLowerCase()
  if (tag === 'strong' || tag === 'b') return true
  const weight = style.fontWeight
  if (weight === 'bold' || Number(weight) >= 600) return true
  return undefined
}

function styleItalicValue(el: Element, style: CSSStyleDeclaration): boolean | undefined {
  const tag = el.tagName.toLowerCase()
  if (tag === 'em' || tag === 'i') return true
  if (style.fontStyle === 'italic' || style.fontStyle === 'oblique') return true
  return undefined
}

function styleDecoration(el: Element, style: CSSStyleDeclaration): boolean | undefined {
  const tag = el.tagName.toLowerCase()
  if (tag === 'u') return true
  if (
    style.textDecorationLine.includes('underline') ||
    style.textDecoration.includes('underline')
  ) {
    return true
  }
  return undefined
}

function styleStrike(el: Element, style: CSSStyleDeclaration): boolean | undefined {
  const tag = el.tagName.toLowerCase()
  if (tag === 's' || tag === 'strike' || tag === 'del') return true
  if (
    style.textDecorationLine.includes('line-through') ||
    style.textDecoration.includes('line-through')
  ) {
    return true
  }
  return undefined
}

const BLOCK_TAGS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'pre'])

/**
 * 把 Tiptap 产出的 HTML 解析成可写回 docx 的段落列表；只保留正文与基础格式，
 * 图片/链接等超出当前段落写回能力的节点按纯文字处理（不丢失文字）。
 */
export function parseEditorHtmlToParagraphs(html: string): DocxEditorParagraph[] {
  if (typeof DOMParser === 'undefined') return []
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const paragraphs: DocxEditorParagraph[] = []

  const collectRuns = (el: Element): DocxEditorRun[] => {
    const runs: DocxEditorRun[] = []
    const push = (text: string, marks: Partial<DocxEditorRun>): void => {
      if (!text) return
      const prev = runs[runs.length - 1]
      if (
        prev &&
        !!prev.bold === !!marks.bold &&
        !!prev.italic === !!marks.italic &&
        !!prev.underline === !!marks.underline &&
        !!prev.strike === !!marks.strike
      ) {
        runs[runs.length - 1] = { ...prev, text: prev.text + text }
      } else {
        runs.push({ text, ...marks })
      }
    }

    const walk = (node: Node, inherited: Omit<DocxEditorRun, 'text'>): void => {
      if (node.nodeType === Node.TEXT_NODE) {
        push(node.textContent ?? '', inherited)
        return
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return
      const element = node as Element
      const tag = element.tagName.toLowerCase()
      if (tag === 'br') {
        push('\n', inherited)
        return
      }
      if (tag === 'img') return
      const style = (element as HTMLElement).style
      const next = {
        bold: inherited.bold || styleMarkValue(element, style) || undefined,
        italic: inherited.italic || styleItalicValue(element, style) || undefined,
        underline: inherited.underline || styleDecoration(element, style) || undefined,
        strike: inherited.strike || styleStrike(element, style) || undefined,
      }
      for (const child of Array.from(element.childNodes)) walk(child, next)
    }
    for (const child of Array.from(el.childNodes)) walk(child, {})
    return runs
  }

  interface BlockContext {
    heading?: 1 | 2 | 3
    align?: DocxEditorParagraph['align']
    list?: 'bullet' | 'ordered'
    ordinal?: number
    quote?: boolean
  }

  const addBlock = (el: Element, options: BlockContext = {}): void => {
    const runs = collectRuns(el)
    const text = runs.map((run) => run.text).join('')
    if (!text.trim()) return
    let align = options.align
    const rawAlign = (el as HTMLElement).style.textAlign
    if (!align && (rawAlign === 'center' || rawAlign === 'right' || rawAlign === 'left')) {
      align = rawAlign
    }
    paragraphs.push({
      text,
      runs,
      heading: options.heading,
      align,
      list: options.list,
      ordinal: options.ordinal,
      quote: options.quote,
    })
  }

  const visit = (el: Element, context: BlockContext = {}): void => {
    const tag = el.tagName.toLowerCase()
    if (tag === 'ul' || tag === 'ol') {
      let ordinal = 0
      for (const child of Array.from(el.children)) {
        ordinal += 1
        visit(child, {
          ...context,
          list: tag === 'ol' ? 'ordered' : 'bullet',
          ordinal: tag === 'ol' ? ordinal : undefined,
        })
      }
      return
    }
    if (tag === 'li' || tag === 'blockquote' || tag === 'div') {
      const nextContext: BlockContext = tag === 'blockquote' ? { ...context, quote: true } : context
      const innerBlocks = Array.from(el.children).filter((child) =>
        BLOCK_TAGS.has(child.tagName.toLowerCase()),
      )
      if (innerBlocks.length > 0) {
        for (const child of innerBlocks) visit(child, nextContext)
      } else {
        addBlock(el, nextContext)
      }
      return
    }
    if (BLOCK_TAGS.has(tag)) {
      const headingMatch = /^h([1-6])$/.exec(tag)
      const heading = headingMatch ? (Math.min(3, Number(headingMatch[1])) as 1 | 2 | 3) : undefined
      addBlock(el, { ...context, heading: heading ?? context.heading })
      return
    }
    if (tag === 'table') {
      for (const cell of Array.from(el.querySelectorAll('td,th'))) {
        const cellBlocks = Array.from(cell.children).filter((child) =>
          BLOCK_TAGS.has(child.tagName.toLowerCase()),
        )
        if (cellBlocks.length > 0) {
          for (const child of cellBlocks) visit(child, context)
        } else {
          addBlock(cell, context)
        }
      }
      return
    }
    for (const child of Array.from(el.children)) visit(child, context)
  }

  for (const child of Array.from(doc.body.children)) visit(child)
  return paragraphs
}

function removeWordTag(xml: string, name: string): string {
  const pattern = new RegExp(
    `<w:${name}(?:\\s[^>]*)?/>|<w:${name}(?:\\s[^>]*)?>[\\s\\S]*?</w:${name}>`,
    'g',
  )
  return xml.replace(pattern, '')
}

function applyMark(xml: string, name: string, enabled: boolean, extra = ''): string {
  const cleaned = removeWordTag(xml, name)
  if (!enabled) return cleaned
  return `${cleaned}<w:${name}${extra}/>`
}

function prefixRuns(runs: readonly DocxEditorRun[], prefix: string): readonly DocxEditorRun[] {
  const first = runs[0]
  if (!prefix || !first) return runs
  return [{ ...first, text: prefix + first.text }, ...runs.slice(1)]
}

function buildRichParagraphXml(templateXml: string, paragraph: DocxEditorParagraph): string | null {
  if (paragraph.runs.length === 0) return setParagraphText(templateXml, paragraph.text)
  if (templateXml.trimStart().startsWith('<w:p/>') || !/^<w:p(?:\s+[^>]*)?>/.test(templateXml)) {
    return setParagraphText(`<w:p>${templateXml.replace(/^<w:p\s*\/>/, '')}</w:p>`, paragraph.text)
  }

  let pPr = /<w:pPr>[\s\S]*?<\/w:pPr>/.exec(templateXml)?.[0] ?? ''
  if (paragraph.align) {
    const jcValue = paragraph.align === 'left' ? 'left' : paragraph.align
    if (pPr) {
      pPr = `${removeWordTag(pPr, 'jc')}<w:jc w:val="${jcValue}"/></w:pPr>`
    } else {
      pPr = `<w:pPr><w:jc w:val="${jcValue}"/></w:pPr>`
    }
  }

  if (paragraph.quote || paragraph.list) {
    if (pPr) {
      pPr = `${removeWordTag(pPr, 'ind')}<w:ind w:left="720"/></w:pPr>`
    } else {
      pPr = '<w:pPr><w:ind w:left="720"/></w:pPr>'
    }
  }

  const firstRun = /<w:r(?:\s+[^>]*)?>[\s\S]*?<\/w:r>/.exec(templateXml)?.[0] ?? ''
  const baseRPr = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(firstRun)?.[1] ?? ''
  const headingSize = paragraph.heading
    ? paragraph.heading === 1
      ? 32
      : paragraph.heading === 2
        ? 28
        : 24
    : 0
  const prefix =
    paragraph.list === 'bullet'
      ? '• '
      : paragraph.list === 'ordered'
        ? `${paragraph.ordinal ?? 1}. `
        : ''
  const displayRuns = prefixRuns(paragraph.runs, prefix)

  const runXml = displayRuns
    .map((run) => {
      let rPr = baseRPr
      rPr = applyMark(rPr, 'b', paragraph.heading !== undefined || !!run.bold)
      rPr = applyMark(rPr, 'i', !!run.italic)
      rPr = applyMark(rPr, 'u', !!run.underline, ' w:val="single"')
      rPr = applyMark(rPr, 'strike', !!run.strike)
      if (headingSize > 0) {
        rPr = removeWordTag(rPr, 'sz')
        rPr = removeWordTag(rPr, 'szCs')
        rPr += `<w:sz w:val="${headingSize}"/><w:szCs w:val="${headingSize}"/>`
      }
      const rPrXml = rPr ? `<w:rPr>${rPr}</w:rPr>` : ''
      const pieces = run.text.split('\n').map((piece) => escapeHtml(piece))
      const textXml = pieces
        .map(
          (piece, index) => `${index > 0 ? '<w:br/>' : ''}<w:t xml:space="preserve">${piece}</w:t>`,
        )
        .join('')
      return `<w:r>${rPrXml}${textXml}</w:r>`
    })
    .join('')

  const open = /^<w:p(?:\s+[^>]*)?>/.exec(templateXml)?.[0] ?? '<w:p>'
  return `${open}${pPr}${runXml}</w:p>`
}

/** 用编辑器里的富文本段落写回原 docx（保留原段落样式与结构，只改被编辑的段落）。 */
export async function patchDocxRichParagraphs(
  data: Uint8Array,
  originalText: string,
  paragraphs: readonly DocxEditorParagraph[],
): Promise<DocxPatchResult> {
  const nonEmpty = paragraphs.filter((paragraph) => paragraph.text.trim().length > 0)
  return patchDocxParagraphItems(data, originalText, nonEmpty, buildRichParagraphXml)
}

/** 该段落是否属于某个 hunk 的删除区间。 */
function isDeletedIndex(diff: ReturnType<typeof computeHunkDiff>, index: number): boolean {
  return diff.hunks.some((hunk) => index >= hunk.oldStart && index < hunk.oldEnd)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
