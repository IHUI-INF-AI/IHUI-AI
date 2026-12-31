// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Word 修订读取、全部接受/拒绝与文档比较。
 * 比较基准为两份文档的可见正文段落：先接受各自已有修订，再按段落级差异
 * 在修订稿副本上写入 w:ins / w:del（删除段落保留原段落样式并转成 w:delText）。
 */

import { decodeHtmlEntities } from './html-entities'
import JSZip from 'jszip'
import { computeHunkDiff } from './hunk-diff'

export type DocxRevisionKind = 'insert' | 'delete'
export type DocxRevisionAction = 'accept' | 'reject'

export interface DocxRevision {
  readonly id: string
  readonly kind: DocxRevisionKind
  readonly author: string
  readonly date: string
  readonly text: string
  readonly paragraphIndex: number
}

export interface DocxRevisionSummary {
  readonly revisions: readonly DocxRevision[]
  readonly insertCount: number
  readonly deleteCount: number
  readonly authors: readonly string[]
}

export interface DocxRevisionPatchResult {
  readonly bytes: Uint8Array | null
  readonly applied: number
  readonly reason?: 'not-docx' | 'no-document' | 'zip-failed' | 'revision-not-found'
}

export type DocxCompareChangeKind = 'insert' | 'delete'

export interface DocxCompareChange {
  readonly id: string
  readonly kind: DocxCompareChangeKind
  readonly text: string
  readonly oldIndex?: number
  readonly newIndex?: number
}

export interface DocxCompareResult {
  readonly bytes: Uint8Array | null
  readonly changes: readonly DocxCompareChange[]
  readonly inserted: number
  readonly deleted: number
  readonly unchanged: number
  readonly author: string
  readonly date: string
  readonly reason?: 'not-docx' | 'no-document' | 'zip-failed' | 'empty-document'
}

export interface DocxCompareOptions {
  readonly author?: string
  readonly date?: string
}

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'

function escapeXmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function escapeXmlAttr(value: string): string {
  return escapeXmlText(value).replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

function decodeXmlText(value: string): string {
  return decodeHtmlEntities(value)
}

async function loadDocument(zip: JSZip): Promise<string | null> {
  const file = zip.file('word/document.xml')
  if (!file) return null
  try {
    return await file.async('string')
  } catch {
    return null
  }
}

function extractFragmentText(fragment: string): string {
  const cleaned = fragment.replace(
    /<w:(?:instrText|delInstrText)\b[^>]*>[\s\S]*?<\/w:(?:instrText|delInstrText)>/g,
    '',
  )
  let text = ''
  const re = /<w:(t|delText)\b[^>]*>([\s\S]*?)<\/w:\1>|<w:(tab|br|cr)\b[^>]*\/>/g
  let match: RegExpExecArray | null
  while ((match = re.exec(cleaned)) !== null) {
    if (match[3]) {
      if (match[3] === 'tab') text += '\t'
      continue
    }
    text += decodeXmlText(match[2] ?? '')
  }
  return text
}

function readAttr(attrs: string, name: string): string {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = attrs.match(new RegExp(`(?:^|\\s)${escaped}="([^"]*)"`, 'i'))
  return match ? decodeXmlText(match[1] ?? '') : ''
}

function paragraphIndexAt(xml: string, index: number): number {
  return (xml.slice(0, index).match(/<w:p\b/g) ?? []).length
}

interface TrackedRevisionOccurrence {
  readonly tag: 'ins' | 'del'
  readonly attrs: string
  readonly body: string
  readonly start: number
  readonly end: number
  readonly text: string
  readonly listed: boolean
}

/** 枚举文档 XML 中成对的 w:ins / w:del 修订标记；与读取、按条处理共用同一口径。 */
function enumerateTrackedRevisions(xml: string): TrackedRevisionOccurrence[] {
  const re = /<w:(ins|del)\b([^>]*)>([\s\S]*?)<\/w:\1>/g
  const occurrences: TrackedRevisionOccurrence[] = []
  let match: RegExpExecArray | null
  while ((match = re.exec(xml)) !== null) {
    const tag = match[1] as 'ins' | 'del'
    const attrs = match[2] ?? ''
    const body = match[3] ?? ''
    const text = extractFragmentText(body)
    const listed = text.length > 0 || /<w:(?:drawing|pict|object)\b/.test(body)
    occurrences.push({
      tag,
      attrs,
      body,
      start: match.index ?? 0,
      end: (match.index ?? 0) + match[0].length,
      text,
      listed,
    })
  }
  return occurrences
}

/** 读取文档中尚未处理的修订（插入与删除），仅统计包含文字或图片的修订。 */
export async function readDocxRevisions(data: Uint8Array): Promise<DocxRevisionSummary> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(data)
  } catch {
    return { revisions: [], insertCount: 0, deleteCount: 0, authors: [] }
  }
  const xml = await loadDocument(zip)
  if (!xml) return { revisions: [], insertCount: 0, deleteCount: 0, authors: [] }
  const revisions: DocxRevision[] = []
  let order = 0
  for (const occurrence of enumerateTrackedRevisions(xml)) {
    if (!occurrence.listed) continue
    revisions.push({
      id: `${occurrence.tag}-${order}`,
      kind: occurrence.tag === 'ins' ? 'insert' : 'delete',
      author: readAttr(occurrence.attrs, 'w:author') || '—',
      date: readAttr(occurrence.attrs, 'w:date'),
      text: occurrence.text || '[图片]',
      paragraphIndex: paragraphIndexAt(xml, occurrence.start),
    })
    order += 1
  }
  const authors = Array.from(
    new Set(revisions.map((item) => item.author).filter((author) => author && author !== '—')),
  )
  return {
    revisions,
    insertCount: revisions.filter((item) => item.kind === 'insert').length,
    deleteCount: revisions.filter((item) => item.kind === 'delete').length,
    authors,
  }
}

/** 按接受/拒绝规则转换单条修订标记；批量与按条处理共用同一规则。 */
function transformTrackedOccurrence(tag: string, body: string, action: DocxRevisionAction): string {
  if (action === 'accept') return tag === 'ins' ? body : ''
  if (tag === 'del') {
    return body.replace(/<w:delText\b/g, '<w:t').replace(/<\/w:delText>/g, '</w:t>')
  }
  return ''
}

function transformTrackedRevisions(
  xml: string,
  action: DocxRevisionAction,
): { xml: string; applied: number } {
  let applied = 0
  let next = xml.replace(
    /<w:(ins|del)\b([^>]*)>([\s\S]*?)<\/w:\1>/g,
    (_match, tag: string, _attrs: string, body: string) => {
      applied += 1
      return transformTrackedOccurrence(tag, body, action)
    },
  )
  next = next.replace(/<w:(ins|del)\b[^>]*\/>/g, () => {
    applied += 1
    return ''
  })
  // 格式修订标记不参与文字接受/拒绝，直接清掉，避免 Word 继续显示待审状态。
  next = next.replace(/<w:(rPrChange|pPrChange|tblPrChange|trPrChange|tcPrChange)\b[^>]*\/>/g, '')
  next = next.replace(
    /<w:(rPrChange|pPrChange|tblPrChange|trPrChange|tcPrChange)\b[^>]*>[\s\S]*?<\/w:\1>/g,
    '',
  )
  return { xml: next, applied }
}

/**
 * 接受或拒绝全部修订。拒绝删除修订时把 w:delText 还原成 w:t；
 * 接受插入修订时展开 w:ins，接受删除修订时移除 w:del 内容。
 */
export async function applyAllDocxRevisions(
  data: Uint8Array,
  action: DocxRevisionAction,
): Promise<DocxRevisionPatchResult> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(data)
  } catch {
    return { bytes: null, applied: 0, reason: 'not-docx' }
  }
  const xml = await loadDocument(zip)
  if (!xml) return { bytes: null, applied: 0, reason: 'no-document' }
  const transformed = transformTrackedRevisions(xml, action)
  if (transformed.xml === xml) return { bytes: data, applied: transformed.applied }
  try {
    zip.file('word/document.xml', transformed.xml)
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, applied: transformed.applied }
  } catch {
    return { bytes: null, applied: 0, reason: 'zip-failed' }
  }
}

/**
 * 按条接受或拒绝指定序号的修订（序号口径与 readDocxRevisions 返回的 revisions 一致）；
 * 其余修订标记原样保留。序号越界时原样返回输入字节。
 */
export async function applyDocxRevisionAt(
  data: Uint8Array,
  action: DocxRevisionAction,
  revisionIndex: number,
): Promise<DocxRevisionPatchResult> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(data)
  } catch {
    return { bytes: null, applied: 0, reason: 'not-docx' }
  }
  const xml = await loadDocument(zip)
  if (!xml) return { bytes: null, applied: 0, reason: 'no-document' }
  const listed = enumerateTrackedRevisions(xml).filter((occurrence) => occurrence.listed)
  const target = listed[revisionIndex]
  if (!target) return { bytes: data, applied: 0, reason: 'revision-not-found' }
  const replacement = transformTrackedOccurrence(target.tag, target.body, action)
  const next = xml.slice(0, target.start) + replacement + xml.slice(target.end)
  try {
    zip.file('word/document.xml', next)
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, applied: 1 }
  } catch {
    return { bytes: null, applied: 0, reason: 'zip-failed' }
  }
}

interface ParagraphNode {
  readonly start: number
  readonly end: number
  readonly xml: string
  readonly text: string
}

function parseParagraphNodes(xml: string): ParagraphNode[] {
  const nodes: ParagraphNode[] = []
  const re = /<w:p\b[^>]*\/>|<w:p\b[^>]*>[\s\S]*?<\/w:p>/g
  let match: RegExpExecArray | null
  while ((match = re.exec(xml)) !== null) {
    const raw = match[0]
    const body = raw.replace(/<w:del\b[^>]*>[\s\S]*?<\/w:del>/g, '')
    nodes.push({
      start: match.index,
      end: match.index + raw.length,
      xml: raw,
      text: extractFragmentText(body),
    })
  }
  return nodes
}

function paragraphProperties(xml: string): string {
  const match = xml.match(/<w:pPr\b[^>]*>[\s\S]*?<\/w:pPr>/)
  if (!match) return ''
  return match[0]
    .replace(/<w:sectPr\b[^>]*>[\s\S]*?<\/w:sectPr>/g, '')
    .replace(/<w:sectPr\b[^>]*\/>/g, '')
}

function firstRunProperties(xml: string): string {
  const run = xml.match(/<w:r\b[^>]*>[\s\S]*?<\/w:r>/)
  if (!run) return ''
  return run[0].match(/<w:rPr\b[^>]*>[\s\S]*?<\/w:rPr>/)?.[0] ?? ''
}

function buildDeletedParagraph(
  node: ParagraphNode,
  revisionId: number,
  author: string,
  date: string,
): string {
  const open = node.xml.match(/^<w:p\b[^>]*>/)?.[0] ?? '<w:p>'
  const pPr = paragraphProperties(node.xml)
  const rPr = firstRunProperties(node.xml)
  const id = revisionId
  const preserve = /^\s|\s$/.test(node.text) ? ' xml:space="preserve"' : ''
  return (
    `${open}${pPr}<w:del w:id="${id}" w:author="${escapeXmlAttr(author)}" w:date="${escapeXmlAttr(date)}">` +
    `<w:r>${rPr}<w:delText${preserve}>${escapeXmlText(node.text)}</w:delText></w:r></w:del></w:p>`
  )
}

function buildInsertedParagraph(
  node: ParagraphNode,
  revisionId: number,
  author: string,
  date: string,
): string {
  const attrs = `w:author="${escapeXmlAttr(author)}" w:date="${escapeXmlAttr(date)}"`
  const wrapped = node.xml.replace(/<w:r\b[^>]*>[\s\S]*?<\/w:r>/g, (run) => {
    return `<w:ins w:id="${revisionId}" ${attrs}>${run}</w:ins>`
  })
  return wrapped === node.xml ? node.xml : wrapped
}

export interface DocxRevisionMark {
  readonly id: number
  readonly author: string
  readonly date: string
}

/** 将整段文字标记为插入修订（包裹段内的文本运行）。 */
export function markDocxParagraphInserted(paragraphXml: string, mark: DocxRevisionMark): string {
  const node = parseParagraphNodes(paragraphXml)[0]
  if (!node) return paragraphXml
  return buildInsertedParagraph(node, mark.id, mark.author, mark.date)
}

/** 将整段文字标记为删除修订（保留段落属性与首个文本运行的样式）。 */
export function markDocxParagraphDeleted(paragraphXml: string, mark: DocxRevisionMark): string {
  const node = parseParagraphNodes(paragraphXml)[0]
  if (!node) return paragraphXml
  return buildDeletedParagraph(node, mark.id, mark.author, mark.date)
}

function stripExistingRevisionsForCompare(bytes: Uint8Array): Promise<Uint8Array> {
  return applyAllDocxRevisions(bytes, 'accept').then((result) => result.bytes ?? bytes)
}

/**
 * 比较两份 Word 文档并生成带修订标记的比较稿。
 * 以修订稿（revisedBytes）为版式底稿，原稿（originalBytes）中被删除或替换的段落
 * 以 w:del 插到对应位置；新增或替换后的段落以 w:ins 包裹其中的文本运行。
 */
export async function compareDocxDocuments(
  originalBytes: Uint8Array,
  revisedBytes: Uint8Array,
  options: DocxCompareOptions = {},
): Promise<DocxCompareResult> {
  const author = options.author?.trim() || 'IHUI 文档比较'
  const date = options.date?.trim() || new Date().toISOString()
  const empty = (reason: NonNullable<DocxCompareResult['reason']>): DocxCompareResult => ({
    bytes: null,
    changes: [],
    inserted: 0,
    deleted: 0,
    unchanged: 0,
    author,
    date,
    reason,
  })

  let originalZip: JSZip
  let revisedZip: JSZip
  try {
    originalZip = await JSZip.loadAsync(originalBytes)
  } catch {
    return empty('not-docx')
  }
  try {
    revisedZip = await JSZip.loadAsync(revisedBytes)
  } catch {
    return empty('not-docx')
  }
  if (!(await loadDocument(originalZip)) || !(await loadDocument(revisedZip))) {
    return empty('no-document')
  }

  const [cleanOriginal, cleanRevised] = await Promise.all([
    stripExistingRevisionsForCompare(originalBytes),
    stripExistingRevisionsForCompare(revisedBytes),
  ])
  let originalDocXml: string
  let revisedDocXml: string
  let finalZip: JSZip
  try {
    finalZip = await JSZip.loadAsync(cleanRevised)
    const originalZipClean = await JSZip.loadAsync(cleanOriginal)
    const originalXml = await loadDocument(originalZipClean)
    const revisedXml = await loadDocument(finalZip)
    if (!originalXml || !revisedXml) return empty('no-document')
    originalDocXml = originalXml
    revisedDocXml = revisedXml
  } catch {
    return empty('zip-failed')
  }

  const oldNodes = parseParagraphNodes(originalDocXml).filter((node) => node.text.trim().length > 0)
  const allNewNodes = parseParagraphNodes(revisedDocXml)
  const diffableNewIndices = allNewNodes
    .map((node, index) => ({ node, index }))
    .filter((entry) => entry.node.text.trim().length > 0)
  const newNodes = diffableNewIndices.map((entry) => entry.node)
  if (oldNodes.length === 0 && newNodes.length === 0) return empty('empty-document')
  if (newNodes.length === 0) return empty('empty-document')

  const diff = computeHunkDiff(
    oldNodes.map((node) => node.text).join('\n'),
    newNodes.map((node) => node.text).join('\n'),
  )

  const leadingByNew = new Map<number, ParagraphNode[]>()
  const insertedNew = new Set<number>()
  const trailingDeleted: ParagraphNode[] = []
  const changes: DocxCompareChange[] = []
  let insertCount = 0
  let deleteCount = 0
  const pending = (index: number): ParagraphNode[] => {
    const existing = leadingByNew.get(index)
    if (existing) return existing
    const created: ParagraphNode[] = []
    leadingByNew.set(index, created)
    return created
  }

  for (const hunk of diff.hunks) {
    const removedNodes = oldNodes.slice(hunk.oldStart, hunk.oldEnd)
    const addedStart = hunk.newLines.length > 0 ? hunk.newStartLine - 1 : hunk.newStartLine
    for (let offset = 0; offset < removedNodes.length; offset += 1) {
      const node = removedNodes[offset]!
      deleteCount += 1
      changes.push({
        id: `delete-${changes.length}`,
        kind: 'delete',
        text: node.text,
        oldIndex: hunk.oldStart + offset,
      })
    }
    for (let offset = 0; offset < hunk.newLines.length; offset += 1) {
      const newIndex = addedStart + offset
      const node = newNodes[newIndex]
      if (!node) continue
      insertedNew.add(newIndex)
      insertCount += 1
      changes.push({
        id: `insert-${changes.length}`,
        kind: 'insert',
        text: node.text,
        newIndex,
      })
    }
    if (removedNodes.length > 0) {
      if (addedStart < newNodes.length) {
        pending(addedStart).push(...removedNodes)
      } else {
        trailingDeleted.push(...removedNodes)
      }
    }
  }

  const nextRevisionId = (() => {
    let id = 9000
    return () => {
      id += 1
      return id
    }
  })()

  const replacementByNewIndex = new Map<number, string>()
  for (let index = 0; index < newNodes.length; index += 1) {
    const node = newNodes[index]!
    const leading = leadingByNew.get(index) ?? []
    const leadingXml = leading
      .map((item) => buildDeletedParagraph(item, nextRevisionId(), author, date))
      .join('')
    const ownXml = insertedNew.has(index)
      ? buildInsertedParagraph(node, nextRevisionId(), author, date)
      : node.xml
    replacementByNewIndex.set(index, leadingXml + ownXml)
  }
  if (trailingDeleted.length > 0) {
    const lastNewIndex = newNodes.length - 1
    const tail = trailingDeleted
      .map((item) => buildDeletedParagraph(item, nextRevisionId(), author, date))
      .join('')
    replacementByNewIndex.set(lastNewIndex, (replacementByNewIndex.get(lastNewIndex) ?? '') + tail)
  }

  // 把“可比较段落序号”还原成全部段落序号；非文字段（图片、空段）原样保留。
  const replacementByAllIndex = new Map<number, string>()
  for (let diffIndex = 0; diffIndex < diffableNewIndices.length; diffIndex += 1) {
    const allIndex = diffableNewIndices[diffIndex]!.index
    const replacement = replacementByNewIndex.get(diffIndex)
    if (replacement !== undefined) replacementByAllIndex.set(allIndex, replacement)
  }

  const segments: string[] = []
  let cursor = 0
  for (let index = 0; index < allNewNodes.length; index += 1) {
    const node = allNewNodes[index]!
    segments.push(revisedDocXml.slice(cursor, node.start))
    segments.push(replacementByAllIndex.get(index) ?? node.xml)
    cursor = node.end
  }
  segments.push(revisedDocXml.slice(cursor))
  let outputXml = segments.join('')

  // 纯插入/删除以外什么都没有时，保持原字节可避免无意义重打包；但格式修订清理可能已重写。
  if (changes.length === 0) {
    const bytes = cleanRevised === revisedBytes ? revisedBytes : cleanRevised
    return {
      bytes,
      changes: [],
      inserted: 0,
      deleted: 0,
      unchanged: newNodes.length,
      author,
      date,
    }
  }

  if (!outputXml.includes(`xmlns:w="${W_NS}"`) && outputXml.includes('<w:document')) {
    outputXml = outputXml.replace('<w:document', `<w:document xmlns:w="${W_NS}"`)
  }

  try {
    finalZip.file('word/document.xml', outputXml)
    const bytes = await finalZip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return {
      bytes,
      changes,
      inserted: insertCount,
      deleted: deleteCount,
      unchanged: newNodes.length - insertCount,
      author,
      date,
    }
  } catch {
    return empty('zip-failed')
  }
}
