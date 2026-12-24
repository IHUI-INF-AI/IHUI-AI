// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// 统一办公链的 Word 附加能力：批注、脚注与目录域的读取和写回。
import type JSZip from 'jszip'

export interface DocxComment {
  readonly id: number
  readonly author: string
  readonly text: string
  /** 批注所在正文段落序号（仅统计非空段落）；找不到定位时为 null。 */
  readonly paragraphIndex: number | null
}

export interface DocxFootnote {
  readonly id: number
  readonly text: string
}

export interface DocxExtras {
  readonly comments: readonly DocxComment[]
  readonly footnotes: readonly DocxFootnote[]
  readonly hasToc: boolean
}

export interface DocxCommentDraft {
  readonly paragraphIndex: number
  readonly text: string
  readonly author?: string
}

export interface DocxFootnoteDraft {
  readonly paragraphIndex: number
  readonly text: string
}

export interface DocxCommentUpdate {
  readonly id: number
  readonly text: string
  readonly author?: string
}

export interface DocxFootnoteUpdate {
  readonly id: number
  readonly text: string
}

export interface DocxExtrasPatch {
  readonly commentsToAdd?: readonly DocxCommentDraft[]
  readonly commentsToUpdate?: readonly DocxCommentUpdate[]
  readonly deletedCommentIds?: readonly number[]
  readonly footnotesToAdd?: readonly DocxFootnoteDraft[]
  readonly footnotesToUpdate?: readonly DocxFootnoteUpdate[]
  readonly deletedFootnoteIds?: readonly number[]
  readonly insertToc?: boolean
  readonly removeToc?: boolean
  /** 按正文标题与页面估算重建目录缓存条目与页码。 */
  readonly updateToc?: boolean
}

export interface DocxExtrasPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: 'not-docx' | 'no-document' | 'zip-failed' | 'xml-failed'
  readonly changed?: boolean
  readonly changedComments?: number
  readonly changedFootnotes?: number
  readonly changedToc?: boolean
}

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const RELS_NS = 'http://schemas.openxmlformats.org/package/2006/relationships'
const COMMENTS_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments'
const FOOTNOTES_REL =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes'
const COMMENTS_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml'
const FOOTNOTES_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml'

function escapeXmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function escapeXmlAttr(value: string): string {
  return escapeXmlText(value).replace(/"/g, '&quot;')
}

function decodeXmlText(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function paragraphText(xml: string): string {
  const parts: string[] = []
  for (const match of xml.matchAll(/<w:t(?:\s+[^>]*)?>([\s\S]*?)<\/w:t>/g)) {
    parts.push(decodeXmlText(match[1] ?? ''))
  }
  return parts.join('').trim()
}

interface ParagraphSpan {
  readonly start: number
  readonly end: number
  readonly xml: string
  readonly text: string
}

function textboxRegions(xml: string): Array<{ start: number; end: number }> {
  const regions: Array<{ start: number; end: number }> = []
  for (const match of xml.matchAll(/<w:txbxContent(?:\s[^>]*)?>[\s\S]*?<\/w:txbxContent>/g)) {
    regions.push({ start: match.index ?? 0, end: (match.index ?? 0) + match[0].length })
  }
  return regions
}

function scanParagraphs(xml: string): ParagraphSpan[] {
  const textboxes = textboxRegions(xml)
  const spans: ParagraphSpan[] = []
  for (const match of xml.matchAll(/<w:p(?:\s[^>]*)?(?:\/>|>[\s\S]*?<\/w:p>)/g)) {
    const start = match.index ?? 0
    if (textboxes.some((region) => start >= region.start && start < region.end)) continue
    spans.push({
      start,
      end: start + match[0].length,
      xml: match[0],
      text: paragraphText(match[0]),
    })
  }
  return spans
}

function nonEmptyParagraphs(xml: string): ParagraphSpan[] {
  return scanParagraphs(xml).filter((paragraph) => paragraph.text.length > 0)
}

/** 展开自闭合的 `<w:p/>`，便于向段落内插入批注范围或脚注引用。 */
function expandedParagraph(paragraph: string): string {
  if (!/^<w:p(?:\s[^>]*)?\/>$/.test(paragraph)) return paragraph
  return `${paragraph.replace(/\/>$/, '>')}</w:p>`
}

function appendInsideParagraph(paragraph: string, suffix: string): string {
  const expanded = expandedParagraph(paragraph)
  const index = expanded.lastIndexOf('</w:p>')
  if (index < 0) return expanded
  return `${expanded.slice(0, index)}${suffix}${expanded.slice(index)}`
}

function prependInsideParagraph(paragraph: string, prefix: string): string {
  const expanded = expandedParagraph(paragraph)
  const open = /^<w:p(?:\s[^>]*)?>/.exec(expanded)
  if (!open) return expanded
  let insertAt = open[0].length
  const pPr = /^<w:pPr>[\s\S]*?<\/w:pPr>/.exec(expanded.slice(insertAt))
  if (pPr) insertAt += pPr[0].length
  return `${expanded.slice(0, insertAt)}${prefix}${expanded.slice(insertAt)}`
}

function maxRelationshipId(relsXml: string): number {
  let max = 0
  for (const match of relsXml.matchAll(/\bId="rId(\d+)"/g)) {
    const value = Number(match[1])
    if (Number.isFinite(value)) max = Math.max(max, value)
  }
  return max
}

function ensureRelationship(relsXml: string, type: string, target: string): string {
  const existing = new RegExp(
    `<Relationship\\b[^>]*Type="${type.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*/>`,
  )
  if (existing.test(relsXml)) return relsXml
  const id = `rId${maxRelationshipId(relsXml) + 1}`
  const entry = `<Relationship Id="${id}" Type="${type}" Target="${target}"/>`
  if (/<Relationships\b[^>]*>/.test(relsXml)) {
    if (/<\/Relationships>/.test(relsXml)) {
      return relsXml.replace(/<\/Relationships>/, `${entry}</Relationships>`)
    }
    return relsXml.replace(
      /<Relationships\b([^>]*)\/>/,
      `<Relationships$1>${entry}</Relationships>`,
    )
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${RELS_NS}">${entry}</Relationships>`
}

function removeRelationship(relsXml: string, type: string): string {
  const escaped = type.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return relsXml.replace(new RegExp(`<Relationship\\b[^>]*Type="${escaped}"[^>]*/>`, 'g'), '')
}

function ensureContentTypeOverride(
  typesXml: string,
  partName: string,
  contentType: string,
): string {
  if (typesXml.includes(`PartName="${partName}"`)) return typesXml
  const entry = `<Override PartName="${partName}" ContentType="${contentType}"/>`
  if (/<\/Types>/.test(typesXml)) return typesXml.replace(/<\/Types>/, `${entry}</Types>`)
  return typesXml
}

function removeContentTypeOverride(typesXml: string, partName: string): string {
  return typesXml.replace(
    new RegExp(
      `<Override\\b[^>]*PartName="${partName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*/>`,
      'g',
    ),
    '',
  )
}

function parseCommentEntries(xml: string): Array<{ id: number; author: string; text: string }> {
  const entries: Array<{ id: number; author: string; text: string }> = []
  for (const match of xml.matchAll(/<w:comment\b([^>]*)>([\s\S]*?)<\/w:comment>/g)) {
    const attrs = match[1] ?? ''
    const id = Number(/w:id="(-?\d+)"/.exec(attrs)?.[1])
    if (!Number.isInteger(id)) continue
    const author = decodeXmlText(/w:author="([^"]*)"/.exec(attrs)?.[1] ?? '')
    entries.push({ id, author, text: paragraphText(match[2] ?? '') })
  }
  return entries
}

function parseFootnoteEntries(xml: string): Array<{ id: number; text: string }> {
  const entries: Array<{ id: number; text: string }> = []
  for (const match of xml.matchAll(/<w:footnote\b([^>]*)>([\s\S]*?)<\/w:footnote>/g)) {
    const attrs = match[1] ?? ''
    const id = Number(/w:id="(-?\d+)"/.exec(attrs)?.[1])
    if (!Number.isInteger(id) || id < 1) continue
    if (/w:type="(?:separator|continuationSeparator)"/.test(attrs)) continue
    entries.push({ id, text: paragraphText(match[2] ?? '') })
  }
  return entries
}

interface SectionMetrics {
  readonly pageWidth: number
  readonly pageHeight: number
  readonly marginTop: number
  readonly marginBottom: number
  readonly marginLeft: number
  readonly marginRight: number
}

interface TocEntry {
  readonly level: number
  readonly text: string
  readonly page: number
}

const TOC_INSTR_TEXT = ' TOC \\o "1-3" \\h \\z \\u '

function readTwipAttr(xml: string, tag: string, attr: string, fallback: number): number {
  const block = new RegExp(`<w:${tag}\\b[^>]*>`).exec(xml)?.[0]
  const raw = block ? new RegExp(`\\bw:${attr}="(-?\\d+)"`).exec(block)?.[1] : undefined
  const value = raw === undefined ? NaN : Number(raw)
  return Number.isFinite(value) && value > 0 ? value : fallback
}

function parseSectionMetrics(sectPr: string | undefined): SectionMetrics {
  const xml = sectPr ?? ''
  const landscape = /<w:pgSz\b[^>]*\bw:orient="landscape"/.test(xml)
  const width = readTwipAttr(xml, 'pgSz', 'w', landscape ? 16838 : 11906)
  const height = readTwipAttr(xml, 'pgSz', 'h', landscape ? 11906 : 16838)
  return {
    pageWidth: width,
    pageHeight: height,
    marginTop: readTwipAttr(xml, 'pgMar', 'top', 1440),
    marginBottom: readTwipAttr(xml, 'pgMar', 'bottom', 1440),
    marginLeft: readTwipAttr(xml, 'pgMar', 'left', 1440),
    marginRight: readTwipAttr(xml, 'pgMar', 'right', 1440),
  }
}

function finalSectionMetrics(xml: string): SectionMetrics {
  const matches = [...xml.matchAll(/<w:sectPr\b[^>]*>[\s\S]*?<\/w:sectPr>/g)]
  return parseSectionMetrics(matches[matches.length - 1]?.[0])
}

function levelFromStyleName(value: string): number | null {
  const match =
    /(?:heading|标题|標題|titre|überschrift|見出し|제목)\s*([1-9])/i.exec(value.trim()) ??
    /^(?:Heading|标题|標題)([1-9])$/i.exec(value.trim())
  if (!match) return null
  const level = Number(match[1])
  return level >= 1 && level <= 9 ? level : null
}

function parseHeadingStyles(stylesXml: string): Map<string, number> {
  const map = new Map<string, number>()
  if (!stylesXml) return map
  for (const match of stylesXml.matchAll(/<w:style\b([^>]*)>([\s\S]*?)<\/w:style>/g)) {
    const attrs = match[1] ?? ''
    if (/w:type="(?:character|table|numbering)"/.test(attrs)) continue
    const styleId = /w:styleId="([^"]+)"/.exec(attrs)?.[1]
    if (!styleId) continue
    const body = match[2] ?? ''
    const name = decodeXmlText(/<w:name\b[^>]*w:val="([^"]+)"/.exec(body)?.[1] ?? '')
    const outlineRaw = /<w:outlineLvl\b[^>]*w:val="(\d)"/.exec(body)?.[1]
    const outlineLevel = outlineRaw === undefined ? null : Number(outlineRaw) + 1
    const level = levelFromStyleName(name) ?? levelFromStyleName(styleId) ?? outlineLevel
    if (level !== null && level >= 1 && level <= 9) map.set(styleId, level)
  }
  return map
}

function paragraphPropertiesOf(paragraphXml: string): string {
  return /<w:pPr(?:\s[^>]*)?>([\s\S]*?)<\/w:pPr>/.exec(paragraphXml)?.[1] ?? ''
}

function headingLevelOfParagraph(
  paragraphXml: string,
  styles: ReadonlyMap<string, number>,
): number | null {
  const pPr = paragraphPropertiesOf(paragraphXml)
  const styleId = /<w:pStyle\b[^>]*w:val="([^"]+)"/.exec(pPr)?.[1]
  if (styleId) {
    const level = styles.get(styleId) ?? levelFromStyleName(styleId)
    if (level !== null && level !== undefined) return level
  }
  const outlineRaw = /<w:outlineLvl\b[^>]*w:val="([0-8])"/.exec(pPr)?.[1]
  if (outlineRaw !== undefined) return Number(outlineRaw) + 1
  return null
}

function isOnElement(xml: string, tag: string): boolean {
  const block = new RegExp(`<w:${tag}\\b[^>]*/?>`).exec(xml)?.[0]
  if (!block) return false
  const val = /\bw:val="([^"]+)"/.exec(block)?.[1]
  return val !== '0' && val !== 'false' && val !== 'off'
}

function paragraphHeightTwips(paragraphXml: string, metrics: SectionMetrics): number {
  const pPr = paragraphPropertiesOf(paragraphXml)
  const szRaw = /<w:sz\b[^>]*w:val="(\d+)"/.exec(paragraphXml)?.[1]
  const sz = szRaw === undefined ? 21 : Math.max(8, Math.min(200, Number(szRaw)))
  const fontSizeTwips = sz * 10
  const spacingTag = /<w:spacing\b[^>]*>/.exec(pPr)?.[0] ?? ''
  const lineRaw = /\bw:line="(\d+)"/.exec(spacingTag)?.[1]
  const lineRule = /\bw:lineRule="([a-zA-Z]+)"/.exec(spacingTag)?.[1] ?? 'auto'
  let lineHeight = fontSizeTwips * 1.3
  if (lineRaw !== undefined) {
    const line = Number(lineRaw)
    if (lineRule === 'exact') lineHeight = line
    else if (lineRule === 'atLeast') lineHeight = Math.max(lineHeight, line)
    else lineHeight = fontSizeTwips * 1.3 * (line / 240)
  }
  const usableWidth = Math.max(2400, metrics.pageWidth - metrics.marginLeft - metrics.marginRight)
  const text = paragraphText(paragraphXml)
  let textWidth = 0
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    if (code >= 0x2e80) textWidth += fontSizeTwips
    else if (char === ' ' || char === '\t') textWidth += fontSizeTwips * 0.32
    else textWidth += fontSizeTwips * 0.55
  }
  const lines = Math.max(1, Math.ceil(textWidth / usableWidth))
  let imageTwips = 0
  for (const match of paragraphXml.matchAll(/<wp:extent\b[^>]*\bcy="(\d+)"/g)) {
    imageTwips += Number(match[1]) / 635
  }
  const before = Number(/\bw:before="(\d+)"/.exec(spacingTag)?.[1] ?? 0)
  const after = Number(/\bw:after="(\d+)"/.exec(spacingTag)?.[1] ?? 0)
  return (
    lines * lineHeight +
    imageTwips +
    (Number.isFinite(before) ? before : 0) +
    (Number.isFinite(after) ? after : 0)
  )
}

interface TocRegion {
  readonly start: number
  readonly end: number
  readonly headingText: string
}

function findTocRegion(xml: string, spans: readonly ParagraphSpan[]): TocRegion | null {
  const fieldIndex = spans.findIndex((paragraph) => hasTocField(paragraph.xml))
  if (fieldIndex < 0) return null
  let regionStartIndex = fieldIndex
  let headingText = '目录'
  const previous = spans[fieldIndex - 1]
  if (previous && !hasTocField(previous.xml)) {
    const prevStyle = /<w:pStyle\b[^>]*w:val="([^"]+)"/.exec(previous.xml)?.[1]
    const prevText = previous.text.trim()
    if (
      prevStyle === 'TOCHeading' ||
      /^(?:目录|目錄|contents|table of contents)$/i.test(prevText)
    ) {
      regionStartIndex = fieldIndex - 1
      if (prevText) headingText = prevText
    }
  }
  let endIndex = fieldIndex
  if (!/<w:fldSimple\b/.test(spans[fieldIndex]!.xml)) {
    let depth = 0
    let started = false
    let found = false
    for (let index = fieldIndex; index < spans.length; index += 1) {
      const paragraph = spans[index]!.xml
      for (const match of paragraph.matchAll(
        /<w:fldChar\b[^>]*w:fldCharType="(begin|end|separate)"[^>]*\/?>/g,
      )) {
        const kind = match[1]
        if (kind === 'begin') {
          depth += 1
          started = true
        } else if (kind === 'end' && started) {
          depth -= 1
          if (depth <= 0) {
            endIndex = index
            found = true
            break
          }
        }
      }
      if (found) break
    }
    if (!found) endIndex = fieldIndex
  }
  return {
    start: spans[regionStartIndex]!.start,
    end: spans[endIndex]!.end,
    headingText,
  }
}

function buildTocMarkup(
  xml: string,
  stylesXml: string,
): { readonly markup: string; readonly entries: readonly TocEntry[] } {
  const spans = scanParagraphs(xml)
  const region = findTocRegion(xml, spans)
  const styles = parseHeadingStyles(stylesXml)
  let metrics = finalSectionMetrics(xml)
  let page = 1
  let used = 0
  const entries: TocEntry[] = []
  for (const span of spans) {
    if (region && span.start >= region.start && span.end <= region.end) continue
    const pPr = paragraphPropertiesOf(span.xml)
    const sectionBreak = /<w:sectPr\b[^>]*>[\s\S]*?<\/w:sectPr>/.exec(pPr)?.[0]
    if (isOnElement(pPr, 'pageBreakBefore') && used > 0) {
      page += 1
      used = 0
    }
    const level = headingLevelOfParagraph(span.xml, styles)
    if (level !== null && level <= 3 && span.text) {
      entries.push({ level, text: span.text, page })
    }
    const usableHeight = Math.max(
      2000,
      metrics.pageHeight - metrics.marginTop - metrics.marginBottom,
    )
    const height = paragraphHeightTwips(span.xml, metrics)
    if (used > 0 && used + height > usableHeight) {
      page += 1
      used = 0
    }
    used += height
    const pageBreaks = (span.xml.match(/<w:br\b[^>]*\bw:type="page"[^>]*\/>/g) ?? []).length
    if (pageBreaks > 0) {
      page += pageBreaks
      used = 0
    }
    if (sectionBreak) {
      const nextMetrics = parseSectionMetrics(sectionBreak)
      metrics = nextMetrics
      const type = /<w:type\b[^>]*w:val="([^"]+)"/.exec(sectionBreak)?.[1] ?? 'nextPage'
      if (type !== 'continuous' && type !== 'nextColumn') {
        page += 1
        used = 0
      }
    }
  }
  const headingText = region?.headingText || '目录'
  const headingParagraph = `<w:p><w:pPr><w:pStyle w:val="TOCHeading"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXmlText(headingText)}</w:t></w:r></w:p>`
  const beginRuns =
    '<w:r><w:fldChar w:fldCharType="begin"/></w:r>' +
    `<w:r><w:instrText xml:space="preserve">${TOC_INSTR_TEXT}</w:instrText></w:r>` +
    '<w:r><w:fldChar w:fldCharType="separate"/></w:r>'
  const endRun = '<w:r><w:fldChar w:fldCharType="end"/></w:r>'
  const tabPos = Math.max(
    4000,
    Math.round(metrics.pageWidth - metrics.marginLeft - metrics.marginRight),
  )
  if (entries.length === 0) {
    const fallback = `<w:p><w:pPr><w:pStyle w:val="TOC1"/></w:pPr>${beginRuns}<w:r><w:t>未找到标题，请先为正文段落设置标题样式后重新更新目录</w:t></w:r>${endRun}</w:p>`
    return { markup: `${headingParagraph}${fallback}`, entries }
  }
  const paragraphs = entries.map((entry, index) => {
    const first = index === 0
    const last = index === entries.length - 1
    return (
      `<w:p><w:pPr><w:pStyle w:val="TOC${entry.level}"/><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${tabPos}"/></w:tabs></w:pPr>` +
      `${first ? beginRuns : ''}` +
      `<w:r><w:t xml:space="preserve">${escapeXmlText(entry.text)}</w:t></w:r>` +
      '<w:r><w:tab/></w:r>' +
      `<w:r><w:t>${entry.page}</w:t></w:r>` +
      `${last ? endRun : ''}` +
      '</w:p>'
    )
  })
  return { markup: `${headingParagraph}${paragraphs.join('')}`, entries }
}

function hasTocField(xml: string): boolean {
  return (
    /<w:instrText\b[^>]*>\s*TOC\b/i.test(xml) ||
    /<w:fldSimple\b[^>]*w:instr="[^"]*\bTOC\b/i.test(xml)
  )
}

async function loadZip(data: Uint8Array): Promise<JSZip | null> {
  try {
    const { default: JSZipImpl } = await import('jszip')
    return await JSZipImpl.loadAsync(data)
  } catch {
    return null
  }
}

/** 读取批注、脚注与是否已有目录域。 */
export async function extractDocxExtras(data: Uint8Array): Promise<DocxExtras> {
  const zip = await loadZip(data)
  if (!zip) return { comments: [], footnotes: [], hasToc: false }
  const docEntry = zip.file('word/document.xml')
  if (!docEntry) return { comments: [], footnotes: [], hasToc: false }
  let xml: string
  try {
    xml = await docEntry.async('string')
  } catch {
    return { comments: [], footnotes: [], hasToc: false }
  }
  const paragraphs = nonEmptyParagraphs(xml)
  const commentsXml = await zip.file('word/comments.xml')?.async('string')
  const comments: DocxComment[] = (commentsXml ? parseCommentEntries(commentsXml) : []).map(
    (entry) => {
      const anchor = paragraphs.findIndex(
        (paragraph) =>
          paragraph.xml.includes(`<w:commentRangeStart w:id="${entry.id}"`) ||
          paragraph.xml.includes(`<w:commentReference w:id="${entry.id}"`),
      )
      return { ...entry, paragraphIndex: anchor >= 0 ? anchor : null }
    },
  )
  const footnotesXml = await zip.file('word/footnotes.xml')?.async('string')
  const footnotes = footnotesXml ? parseFootnoteEntries(footnotesXml) : []
  return { comments, footnotes, hasToc: hasTocField(xml) }
}

function validParagraphIndex(index: number, count: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < count
}

/** 写入批注、脚注与目录域，并按需清理已有批注。 */
export async function patchDocxExtras(
  data: Uint8Array,
  patch: DocxExtrasPatch,
): Promise<DocxExtrasPatchResult> {
  if ((patch.insertToc && patch.removeToc) || (patch.updateToc && patch.removeToc)) {
    return { bytes: null, reason: 'xml-failed' }
  }
  const commentsToAdd = patch.commentsToAdd ?? []
  const deletedCommentIds = patch.deletedCommentIds ?? []
  const footnotesToAdd = patch.footnotesToAdd ?? []
  for (const draft of commentsToAdd) {
    if (
      typeof draft.text !== 'string' ||
      draft.text.trim().length === 0 ||
      draft.text.length > 2000
    ) {
      return { bytes: null, reason: 'xml-failed' }
    }
    if (
      draft.author !== undefined &&
      (typeof draft.author !== 'string' || draft.author.length > 80)
    ) {
      return { bytes: null, reason: 'xml-failed' }
    }
  }
  for (const draft of footnotesToAdd) {
    if (
      typeof draft.text !== 'string' ||
      draft.text.trim().length === 0 ||
      draft.text.length > 2000
    ) {
      return { bytes: null, reason: 'xml-failed' }
    }
  }
  if (deletedCommentIds.some((id) => !Number.isInteger(id) || id < 0)) {
    return { bytes: null, reason: 'xml-failed' }
  }
  for (const update of patch.commentsToUpdate ?? []) {
    if (
      !Number.isInteger(update.id) ||
      update.id < 0 ||
      typeof update.text !== 'string' ||
      update.text.trim().length === 0 ||
      update.text.length > 2000 ||
      (update.author !== undefined &&
        (typeof update.author !== 'string' || update.author.length > 80))
    ) {
      return { bytes: null, reason: 'xml-failed' }
    }
  }
  const deletedFootnoteIds = patch.deletedFootnoteIds ?? []
  if (deletedFootnoteIds.some((id) => !Number.isInteger(id) || id < 1)) {
    return { bytes: null, reason: 'xml-failed' }
  }
  for (const update of patch.footnotesToUpdate ?? []) {
    if (
      !Number.isInteger(update.id) ||
      update.id < 1 ||
      typeof update.text !== 'string' ||
      update.text.trim().length === 0 ||
      update.text.length > 2000
    ) {
      return { bytes: null, reason: 'xml-failed' }
    }
  }
  const zip = await loadZip(data)
  if (!zip) return { bytes: null, reason: 'not-docx' }
  const docEntry = zip.file('word/document.xml')
  if (!docEntry) return { bytes: null, reason: 'no-document' }
  let xml: string
  try {
    xml = await docEntry.async('string')
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }

  let changed = false
  let changedComments = 0
  let changedFootnotes = 0
  let changedToc = false

  const commentsXmlPath = 'word/comments.xml'
  const footnotesXmlPath = 'word/footnotes.xml'
  let commentsXml = (await zip.file(commentsXmlPath)?.async('string')) ?? ''
  let footnotesXml = (await zip.file(footnotesXmlPath)?.async('string')) ?? ''
  const stylesXml = (await zip.file('word/styles.xml')?.async('string')) ?? ''

  // 1. 清理指定批注：正文范围标记 + comments.xml 条目。
  const removedIds = new Set<number>()
  if (deletedCommentIds.length > 0) {
    const existingIds = new Set(parseCommentEntries(commentsXml).map((entry) => entry.id))
    for (const id of new Set(deletedCommentIds)) {
      if (!existingIds.has(id)) continue
      removedIds.add(id)
      changedComments += 1
    }
    if (removedIds.size > 0) {
      for (const id of removedIds) {
        const startRe = new RegExp(`<w:commentRangeStart w:id="${id}"/>`, 'g')
        const endRe = new RegExp(`<w:commentRangeEnd w:id="${id}"/>`, 'g')
        const refRe = new RegExp(
          `<w:r\\b[^>]*>\\s*<w:rPr>[\\s\\S]*?</w:rPr>\\s*<w:commentReference w:id="${id}"/>\\s*</w:r>|<w:r\\b[^>]*>\\s*<w:commentReference w:id="${id}"/>\\s*</w:r>|<w:commentReference w:id="${id}"/>`,
          'g',
        )
        xml = xml.replace(startRe, '').replace(endRe, '').replace(refRe, '')
      }
      commentsXml = commentsXml.replace(
        new RegExp(
          `<w:comment\\b[^>]*w:id="(?:${[...removedIds].join('|')})"[^>]*>[\\s\\S]*?</w:comment>`,
          'g',
        ),
        '',
      )
      changed = true
    }
  }

  // 1b. 编辑已有批注内容与作者。
  if (patch.commentsToUpdate && patch.commentsToUpdate.length > 0 && commentsXml) {
    for (const update of patch.commentsToUpdate) {
      const pattern = new RegExp(
        `<w:comment\\b([^>]*\\bw:id="${update.id}"[^>]*)>([\\s\\S]*?)<\\/w:comment>`,
      )
      const match = pattern.exec(commentsXml)
      if (!match) continue
      let attrs = match[1] ?? ''
      if (update.author !== undefined) {
        const author = update.author.trim() || '作者'
        if (/w:author="[^"]*"/.test(attrs)) {
          attrs = attrs.replace(/w:author="[^"]*"/, `w:author="${escapeXmlAttr(author)}"`)
        } else {
          attrs += ` w:author="${escapeXmlAttr(author)}"`
        }
        if (/w:initials="[^"]*"/.test(attrs)) {
          attrs = attrs.replace(
            /w:initials="[^"]*"/,
            `w:initials="${escapeXmlAttr(author.slice(0, 2))}"`,
          )
        }
      }
      const rebuilt = `<w:comment${attrs}><w:p><w:r><w:t xml:space="preserve">${escapeXmlText(update.text)}</w:t></w:r></w:p></w:comment>`
      commentsXml = commentsXml.replace(match[0], rebuilt)
      changedComments += 1
      changed = true
    }
  }

  // 2. 新增批注。
  if (commentsToAdd.length > 0) {
    let paragraphs = nonEmptyParagraphs(xml)
    for (const draft of commentsToAdd) {
      if (!validParagraphIndex(draft.paragraphIndex, paragraphs.length)) {
        return { bytes: null, reason: 'xml-failed' }
      }
    }
    const existingEntries = parseCommentEntries(commentsXml)
    let maxId = existingEntries.reduce((max, entry) => Math.max(max, entry.id), -1)
    const entries: string[] = []
    for (const draft of commentsToAdd) {
      const id = maxId + 1
      maxId = id
      const paragraph = paragraphs[draft.paragraphIndex]!
      const author = draft.author?.trim() || '作者'
      let next = prependInsideParagraph(paragraph.xml, `<w:commentRangeStart w:id="${id}"/>`)
      next = appendInsideParagraph(
        next,
        `<w:commentRangeEnd w:id="${id}"/><w:r><w:commentReference w:id="${id}"/></w:r>`,
      )
      xml = `${xml.slice(0, paragraph.start)}${next}${xml.slice(paragraph.end)}`
      entries.push(
        `<w:comment w:id="${id}" w:author="${escapeXmlAttr(author)}" w:date="2026-12-25T00:00:00Z" w:initials="${escapeXmlAttr(author.slice(0, 2))}"><w:p><w:r><w:t xml:space="preserve">${escapeXmlText(draft.text)}</w:t></w:r></w:p></w:comment>`,
      )
      changedComments += 1
      changed = true
      // 重新扫描后续段落位置；段落下标不变（只插入行内标记，不增删段落）。
      paragraphs = nonEmptyParagraphs(xml)
    }
    const commentBody = entries.join('')
    if (!commentsXml) {
      commentsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:comments xmlns:w="${W_NS}" xmlns:r="${R_NS}">${commentBody}</w:comments>`
    } else if (/<\/w:comments>/.test(commentsXml)) {
      commentsXml = commentsXml.replace(/<\/w:comments>/, `${commentBody}</w:comments>`)
    } else {
      return { bytes: null, reason: 'xml-failed' }
    }
  }

  if (deletedFootnoteIds.length > 0 && footnotesXml) {
    const existing = parseFootnoteEntries(footnotesXml)
    for (const id of new Set(deletedFootnoteIds)) {
      if (!existing.some((entry) => entry.id === id)) continue
      const refPattern = new RegExp(
        `<w:r\\b[^>]*>\\s*<w:rPr>[\\s\\S]*?<\\/w:rPr>\\s*<w:footnoteReference w:id="${id}"\\s*\\/>\\s*<\\/w:r>|<w:r\\b[^>]*>\\s*<w:footnoteReference w:id="${id}"\\s*\\/>\\s*<\\/w:r>|<w:footnoteReference w:id="${id}"\\s*\\/>`,
        'g',
      )
      xml = xml.replace(refPattern, '')
      footnotesXml = footnotesXml.replace(
        new RegExp(`<w:footnote\\b[^>]*\\bw:id="${id}"[^>]*>[\\s\\S]*?<\\/w:footnote>`, 'g'),
        '',
      )
      changedFootnotes += 1
      changed = true
    }
  }

  // 2c. 编辑已有脚注内容。
  if (patch.footnotesToUpdate && patch.footnotesToUpdate.length > 0 && footnotesXml) {
    for (const update of patch.footnotesToUpdate) {
      const pattern = new RegExp(
        `<w:footnote\\b([^>]*\\bw:id="${update.id}"[^>]*)>[\\s\\S]*?<\\/w:footnote>`,
      )
      const match = pattern.exec(footnotesXml)
      if (!match) continue
      const rebuilt = `<w:footnote${match[1]}><w:p><w:pPr><w:pStyle w:val="FootnoteText"/></w:pPr><w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteRef/></w:r><w:r><w:t xml:space="preserve">${escapeXmlText(update.text)}</w:t></w:r></w:p></w:footnote>`
      footnotesXml = footnotesXml.replace(match[0], rebuilt)
      changedFootnotes += 1
      changed = true
    }
  }

  // 3. 新增脚注。
  if (footnotesToAdd.length > 0) {
    const paragraphs = nonEmptyParagraphs(xml)
    for (const draft of footnotesToAdd) {
      if (!validParagraphIndex(draft.paragraphIndex, paragraphs.length)) {
        return { bytes: null, reason: 'xml-failed' }
      }
    }
    const existingEntries = parseFootnoteEntries(footnotesXml)
    let maxId = existingEntries.reduce((max, entry) => Math.max(max, entry.id), 0)
    if (!footnotesXml) {
      footnotesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:footnotes xmlns:w="${W_NS}" xmlns:r="${R_NS}"><w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:type="continuationSeparator" w:id="0"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:footnote></w:footnotes>`
    }
    const entries: string[] = []
    for (const draft of footnotesToAdd) {
      const id = maxId + 1
      maxId = id
      const paragraph = nonEmptyParagraphs(xml)[draft.paragraphIndex]!
      const next = appendInsideParagraph(
        paragraph.xml,
        `<w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteReference w:id="${id}"/></w:r>`,
      )
      xml = `${xml.slice(0, paragraph.start)}${next}${xml.slice(paragraph.end)}`
      entries.push(
        `<w:footnote w:id="${id}"><w:p><w:pPr><w:pStyle w:val="FootnoteText"/></w:pPr><w:r><w:rPr><w:rStyle w:val="FootnoteReference"/></w:rPr><w:footnoteRef/></w:r><w:r><w:t xml:space="preserve">${escapeXmlText(draft.text)}</w:t></w:r></w:p></w:footnote>`,
      )
      changedFootnotes += 1
      changed = true
    }
    if (!/<\/w:footnotes>/.test(footnotesXml)) return { bytes: null, reason: 'xml-failed' }
    footnotesXml = footnotesXml.replace(/<\/w:footnotes>/, `${entries.join('')}</w:footnotes>`)
  }

  // 4. 目录域：生成或刷新带标题条目与估算页码的目录缓存；或移除整个目录域区域。
  const insertBuiltToc = (): boolean => {
    const bodyOpen = /<w:body(?:\s[^>]*)?>/.exec(xml)
    if (!bodyOpen) return false
    const { markup } = buildTocMarkup(xml, stylesXml)
    const insertAt = bodyOpen.index + bodyOpen[0].length
    xml = `${xml.slice(0, insertAt)}${markup}${xml.slice(insertAt)}`
    changedToc = true
    changed = true
    return true
  }
  if (patch.insertToc && !hasTocField(xml)) {
    if (!insertBuiltToc()) return { bytes: null, reason: 'xml-failed' }
  }
  if (patch.updateToc) {
    if (!hasTocField(xml)) {
      if (!insertBuiltToc()) return { bytes: null, reason: 'xml-failed' }
    } else {
      const spans = scanParagraphs(xml)
      const region = findTocRegion(xml, spans)
      if (!region) return { bytes: null, reason: 'xml-failed' }
      const { markup } = buildTocMarkup(xml, stylesXml)
      xml = `${xml.slice(0, region.start)}${markup}${xml.slice(region.end)}`
      changedToc = true
      changed = true
    }
  }
  if (patch.removeToc && hasTocField(xml)) {
    const spans = scanParagraphs(xml)
    const region = findTocRegion(xml, spans)
    if (region) {
      xml = `${xml.slice(0, region.start)}${xml.slice(region.end)}`
    } else {
      const tocSpans = spans.filter((paragraph) => hasTocField(paragraph.xml))
      for (const span of [...tocSpans].reverse()) {
        xml = `${xml.slice(0, span.start)}${xml.slice(span.end)}`
      }
    }
    changedToc = true
    changed = true
  }

  if (!changed) return { bytes: data, changed: false }

  const docRelsPath = 'word/_rels/document.xml.rels'
  let relsXml =
    (await zip.file(docRelsPath)?.async('string')) ??
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${RELS_NS}"></Relationships>`
  const typesPath = '[Content_Types].xml'
  let typesXml = (await zip.file(typesPath)?.async('string')) ?? ''

  const remainingComments = parseCommentEntries(commentsXml)
  if (remainingComments.length > 0 || (commentsXml && commentsToAdd.length > 0)) {
    if (commentsXml) {
      zip.file(commentsXmlPath, commentsXml)
      relsXml = ensureRelationship(relsXml, COMMENTS_REL, 'comments.xml')
      if (typesXml)
        typesXml = ensureContentTypeOverride(typesXml, '/word/comments.xml', COMMENTS_TYPE)
    }
  } else if (commentsXml) {
    zip.remove(commentsXmlPath)
    relsXml = removeRelationship(relsXml, COMMENTS_REL)
    if (typesXml) typesXml = removeContentTypeOverride(typesXml, '/word/comments.xml')
  }

  const remainingFootnotes = parseFootnoteEntries(footnotesXml)
  if (remainingFootnotes.length > 0) {
    zip.file(footnotesXmlPath, footnotesXml)
    relsXml = ensureRelationship(relsXml, FOOTNOTES_REL, 'footnotes.xml')
    if (typesXml) {
      typesXml = ensureContentTypeOverride(typesXml, '/word/footnotes.xml', FOOTNOTES_TYPE)
    }
  } else if (footnotesXml) {
    zip.remove(footnotesXmlPath)
    relsXml = removeRelationship(relsXml, FOOTNOTES_REL)
    if (typesXml) typesXml = removeContentTypeOverride(typesXml, '/word/footnotes.xml')
  }

  // 让 Word 打开文档时自动更新目录域。
  if (changedToc && (patch.insertToc || patch.updateToc)) {
    const settingsPath = 'word/settings.xml'
    const settings = await zip.file(settingsPath)?.async('string')
    if (settings && /<w:settings\b/.test(settings) && !/<w:updateFields\b/.test(settings)) {
      const nextSettings = settings.replace(
        /<\/w:settings>/,
        '<w:updateFields w:val="true"/></w:settings>',
      )
      zip.file(settingsPath, nextSettings)
    }
  }

  zip.file('word/document.xml', xml)
  zip.file(docRelsPath, relsXml)
  if (typesXml) zip.file(typesPath, typesXml)
  try {
    const bytes = await zip.generateAsync({ type: 'uint8array' })
    return {
      bytes,
      changed: true,
      changedComments,
      changedFootnotes,
      changedToc,
    }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}
