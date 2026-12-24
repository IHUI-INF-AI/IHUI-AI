// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Word 内容控件读取与写回：支持复选框、下拉列表、日期与纯文本控件。
 * 修改时按文档中控件出现顺序定位；新增控件以段落形式追加到正文末尾（正文节属性之前）。
 */

import { decodeHtmlEntities } from '@ihui/shared/utils/html-entities'
import JSZip from 'jszip'

export type DocxContentControlKind = 'checkbox' | 'dropdown' | 'date' | 'text'

export interface DocxContentControl {
  readonly index: number
  readonly kind: DocxContentControlKind
  readonly title: string
  readonly value: string
  readonly checked?: boolean
  readonly options?: readonly string[]
}

export interface DocxContentControlEdit {
  readonly index: number
  readonly value?: string
  readonly checked?: boolean
}

export interface DocxNewContentControl {
  readonly kind: DocxContentControlKind
  readonly title: string
  readonly value?: string
  readonly options?: readonly string[]
  readonly checked?: boolean
}

export interface DocxContentControlPatch {
  readonly edits?: readonly DocxContentControlEdit[]
  readonly inserts?: readonly DocxNewContentControl[]
}

export interface DocxContentControlPatchResult {
  readonly bytes: Uint8Array | null
  readonly applied: number
  readonly inserted: number
  readonly reason?: 'no-document' | 'zip-failed'
}

const W14_NS = 'http://schemas.microsoft.com/office/word/2010/wordml'

function escapeXmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function escapeXmlAttr(value: string): string {
  return escapeXmlText(value).replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

function decodeXmlText(value: string): string {
  return decodeHtmlEntities(value)
}

function attrOf(tag: string, name: string): string {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = tag.match(new RegExp(`\\b${escaped}="([^"]*)"`))
  return match ? decodeXmlText(match[1] ?? '') : ''
}

interface SdtSpan {
  readonly start: number
  readonly end: number
}

/** 扫描最外层 w:sdt 区间，避免把嵌套内容控件重复计入。 */
function sdtSpans(xml: string): SdtSpan[] {
  const re = /<w:sdt(?=[\s>])[^>]*>|<\/w:sdt>/g
  const stack: number[] = []
  const found: SdtSpan[] = []
  let match: RegExpExecArray | null
  while ((match = re.exec(xml)) !== null) {
    if (match[0].startsWith('</')) {
      const start = stack.pop()
      if (start !== undefined) found.push({ start, end: match.index + match[0].length })
    } else {
      stack.push(match.index)
    }
  }
  found.sort((left, right) => left.start - right.start)
  const outer: SdtSpan[] = []
  let cursor = -1
  for (const span of found) {
    if (span.start < cursor) continue
    outer.push(span)
    cursor = span.end
  }
  return outer
}

function sdtPrOf(spanXml: string): string {
  const match = /<w:sdtPr\b[^>]*>([\s\S]*?)<\/w:sdtPr>/.exec(spanXml)
  return match?.[1] ?? ''
}

function sdtContentRange(spanXml: string): { start: number; end: number } | null {
  const open = /<w:sdtContent\b[^>]*>/.exec(spanXml)
  const closeIndex = spanXml.lastIndexOf('</w:sdtContent>')
  if (!open || closeIndex < 0) return null
  return { start: open.index + open[0].length, end: closeIndex }
}

function contentTextOf(fragment: string): string {
  let text = ''
  const re = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g
  let match: RegExpExecArray | null
  while ((match = re.exec(fragment)) !== null) text += decodeXmlText(match[1] ?? '')
  return text
}

function dropdownItemsOf(prXml: string): Array<{ display: string; value: string }> {
  const items: Array<{ display: string; value: string }> = []
  const re = /<w:listItem\b[^>]*\/?>/g
  let match: RegExpExecArray | null
  while ((match = re.exec(prXml)) !== null) {
    const rawValue = attrOf(match[0], 'w:value')
    const display = attrOf(match[0], 'w:displayText') || rawValue
    if (!display) continue
    items.push({ display, value: rawValue || display })
  }
  return items
}

function checkboxChecked(prXml: string): boolean {
  const w14 = /<w14:checked\b([^>]*?)\/?>/.exec(prXml)
  if (w14) {
    const value = attrOf(w14[0], 'w14:val')
    return value === '' || value === '1' || value === 'true' || value === 'on'
  }
  const legacy = /<w:checked\b([^>]*?)\/?>/.exec(prXml)
  if (legacy) {
    const value = attrOf(legacy[0], 'w:val')
    return value === '' || value === '1' || value === 'true' || value === 'on'
  }
  return false
}

function kindOf(prXml: string): DocxContentControlKind {
  if (/<w14:checkbox\b|<w:checkBox\b/.test(prXml)) return 'checkbox'
  if (/<w:(dropDownList|comboBox)\b/.test(prXml)) return 'dropdown'
  if (/<w:date\b/.test(prXml)) return 'date'
  return 'text'
}

function controlTitleOf(prXml: string): string {
  const alias = /<w:alias\b[^>]*\/?>/.exec(prXml)
  if (alias) {
    const value = attrOf(alias[0], 'w:val')
    if (value) return value
  }
  const tag = /<w:tag\b[^>]*\/?>/.exec(prXml)
  return tag ? attrOf(tag[0], 'w:val') : ''
}

function readControl(spanXml: string, index: number): DocxContentControl {
  const pr = sdtPrOf(spanXml)
  const kind = kindOf(pr)
  const title = controlTitleOf(pr)
  const content = sdtContentRange(spanXml)
  const value = content ? contentTextOf(spanXml.slice(content.start, content.end)) : ''
  if (kind === 'checkbox') {
    return { index, kind, title, value, checked: checkboxChecked(pr) }
  }
  if (kind === 'dropdown') {
    const options = dropdownItemsOf(pr).map((item) => item.display)
    return { index, kind, title, value, options }
  }
  return { index, kind, title, value }
}

function documentXmlOf(xml: string): string | null {
  return xml.includes('<w:document') && xml.includes('<w:body') ? xml : null
}

/** 读取正文中的内容控件列表（按文档出现顺序）。 */
export async function readDocxContentControls(data: Uint8Array): Promise<DocxContentControl[]> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(data)
  } catch {
    return []
  }
  const file = zip.file('word/document.xml')
  if (!file) return []
  const xml = documentXmlOf(await file.async('string'))
  if (!xml) return []
  return sdtSpans(xml).map((span, index) => readControl(xml.slice(span.start, span.end), index))
}

function replaceContentText(spanXml: string, value: string): string {
  const range = sdtContentRange(spanXml)
  if (!range) return spanXml
  const head = spanXml.slice(0, range.start)
  const content = spanXml.slice(range.start, range.end)
  const tail = spanXml.slice(range.end)
  const escaped = escapeXmlText(value)
  const re = /<w:t\b([^>]*)>([\s\S]*?)<\/w:t>/g
  let seen = false
  const nextContent = content.replace(re, (_match, attrs: string) => {
    if (seen) return `<w:t${attrs}></w:t>`
    seen = true
    return `<w:t${attrs} xml:space="preserve">${escaped}</w:t>`
  })
  if (seen) return `${head}${nextContent}${tail}`
  return `${head}<w:r><w:t xml:space="preserve">${escaped}</w:t></w:r>${content}${tail}`
}

function patchCheckboxSpan(spanXml: string, checked: boolean): string {
  const pr = sdtPrOf(spanXml)
  const flag = checked ? '1' : '0'
  let nextPr = pr
  const w14 = /<w14:checked\b[^>]*\/?>/.exec(pr)
  if (w14) {
    nextPr = nextPr.replace(w14[0], `<w14:checked w14:val="${flag}"/>`)
  } else {
    const legacy = /<w:checked\b[^>]*\/?>/.exec(pr)
    if (legacy) nextPr = nextPr.replace(legacy[0], `<w:checked w:val="${flag}"/>`)
    else nextPr = `${pr}<w14:checkbox><w14:checked w14:val="${flag}"/></w14:checkbox>`
  }
  const next = spanXml.replace(pr, nextPr)
  const range = sdtContentRange(next)
  if (!range) return next
  const glyph = checked ? '2612' : '2610'
  const content = next.slice(range.start, range.end)
  const nextContent = content.replace(/(w:char=")(?:2610|2612)(")/g, `$1${glyph}$2`)
  if (nextContent === content) return next
  return `${next.slice(0, range.start)}${nextContent}${next.slice(range.end)}`
}

function patchDropdownSpan(spanXml: string, requested: string): string {
  const pr = sdtPrOf(spanXml)
  const items = dropdownItemsOf(pr)
  const exactDisplay = items.find((item) => item.display === requested)
  const exactValue = items.find((item) => item.value === requested)
  const chosen = exactDisplay?.display ?? exactValue?.display ?? requested
  let nextPr = pr
  const lastValue = /<w:lastValue\b[^>]*\/?>/.exec(pr)
  if (lastValue) {
    nextPr = nextPr.replace(lastValue[0], `<w:lastValue w:val="${escapeXmlAttr(chosen)}"/>`)
  } else {
    nextPr = `${pr}<w:lastValue w:val="${escapeXmlAttr(chosen)}"/>`
  }
  const withPr = spanXml.replace(pr, nextPr)
  return replaceContentText(withPr, chosen)
}

function patchSpan(spanXml: string, edit: DocxContentControlEdit): string {
  const pr = sdtPrOf(spanXml)
  const kind = kindOf(pr)
  if (kind === 'checkbox') {
    if (typeof edit.checked !== 'boolean') return spanXml
    return patchCheckboxSpan(spanXml, edit.checked)
  }
  if (typeof edit.value !== 'string') return spanXml
  if (kind === 'dropdown') return patchDropdownSpan(spanXml, edit.value)
  const next = replaceContentText(spanXml, edit.value)
  if (kind === 'date') {
    const fullDate = /^\d{4}-\d{2}-\d{2}$/.test(edit.value.trim())
      ? `${edit.value.trim()}T00:00:00Z`
      : ''
    if (!fullDate) return next
    const nextPr = sdtPrOf(next)
    const dateTag = /<w:date\b([^>]*?)\/?>/.exec(nextPr)
    if (!dateTag) return next
    const replaced = nextPr.replace(dateTag[0], (match) =>
      match.replace(/\bw:fullDate="[^"]*"\s*/, '').replace('/>', ` w:fullDate="${fullDate}"/>`),
    )
    return next.replace(nextPr, replaced)
  }
  return next
}

function buildControlXml(control: DocxNewContentControl, serial: number): string {
  const title = control.title.trim()
  const tag = `ihui-cc-${serial}`
  const alias = title ? `<w:alias w:val="${escapeXmlAttr(title)}"/>` : ''
  if (control.kind === 'checkbox') {
    const checked = control.checked === true
    const flag = checked ? '1' : '0'
    const glyph = checked ? '2612' : '2610'
    return `<w:sdt><w:sdtPr xmlns:w14="${W14_NS}">${alias}<w:tag w:val="${tag}"/>${title ? '' : `<w:alias w:val="${tag}"/>`}<w14:checkbox><w14:checked w14:val="${flag}"/><w14:checkedState w14:val="2612" w14:font="MS Gothic"/><w14:uncheckedState w14:val="2610" w14:font="MS Gothic"/></w14:checkbox></w:sdtPr><w:sdtContent><w:r><w:sym w:font="MS Gothic" w:char="${glyph}"/></w:r></w:sdtContent></w:sdt>`
  }
  if (control.kind === 'dropdown') {
    const options = (control.options ?? []).map((option) => option.trim()).filter(Boolean)
    const fallback = control.value?.trim() || '选项 1'
    const list = options.length > 0 ? options : [fallback]
    const requested = control.value?.trim() || list[0]!
    const chosen = list.includes(requested) ? requested : list[0]!
    const itemsXml = list
      .map(
        (option) =>
          `<w:listItem w:displayText="${escapeXmlAttr(option)}" w:value="${escapeXmlAttr(option)}"/>`,
      )
      .join('')
    return `<w:sdt><w:sdtPr>${alias}<w:tag w:val="${tag}"/><w:dropDownList>${itemsXml}</w:dropDownList><w:lastValue w:val="${escapeXmlAttr(chosen)}"/></w:sdtPr><w:sdtContent><w:r><w:t xml:space="preserve">${escapeXmlText(chosen)}</w:t></w:r></w:sdtContent></w:sdt>`
  }
  if (control.kind === 'date') {
    const value = control.value?.trim() || new Date().toISOString().slice(0, 10)
    const fullDate = /^\d{4}-\d{2}-\d{2}$/.test(value) ? ` w:fullDate="${value}T00:00:00Z"` : ''
    return `<w:sdt><w:sdtPr>${alias}<w:tag w:val="${tag}"/><w:date${fullDate}/><w:dateFormat w:val="yyyy-MM-dd"/></w:sdtPr><w:sdtContent><w:r><w:t xml:space="preserve">${escapeXmlText(value)}</w:t></w:r></w:sdtContent></w:sdt>`
  }
  const value = control.value ?? ''
  return `<w:sdt><w:sdtPr>${alias}<w:tag w:val="${tag}"/><w:text/></w:sdtPr><w:sdtContent><w:r><w:t xml:space="preserve">${escapeXmlText(value)}</w:t></w:r></w:sdtContent></w:sdt>`
}

function buildParagraphXml(control: DocxNewContentControl, serial: number): string {
  const title = control.title.trim()
  const controlXml = buildControlXml(control, serial)
  if (control.kind === 'checkbox') {
    const label = title ? `<w:r><w:t xml:space="preserve"> ${escapeXmlText(title)}</w:t></w:r>` : ''
    return `<w:p>${controlXml}${label}</w:p>`
  }
  const label = title
    ? `<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${escapeXmlText(title)} </w:t></w:r>`
    : ''
  return `<w:p>${label}${controlXml}</w:p>`
}

/** 修改现有内容控件并向正文末尾追加新控件，返回新的 docx 字节。 */
export async function patchDocxContentControls(
  data: Uint8Array,
  patch: DocxContentControlPatch,
): Promise<DocxContentControlPatchResult> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(data)
  } catch {
    return { bytes: null, applied: 0, inserted: 0, reason: 'zip-failed' }
  }
  const file = zip.file('word/document.xml')
  if (!file) return { bytes: null, applied: 0, inserted: 0, reason: 'no-document' }
  const originalXml = documentXmlOf(await file.async('string'))
  if (!originalXml) return { bytes: null, applied: 0, inserted: 0, reason: 'no-document' }
  let xml = originalXml
  const edits = [...(patch.edits ?? [])].sort((left, right) => left.index - right.index)
  let applied = 0
  let spans = sdtSpans(xml)
  for (const edit of edits) {
    const span = spans[edit.index]
    if (!span) continue
    const before = xml.slice(span.start, span.end)
    const after = patchSpan(before, edit)
    if (after === before) continue
    xml = `${xml.slice(0, span.start)}${after}${xml.slice(span.end)}`
    applied += 1
    spans = sdtSpans(xml)
  }
  const inserts = patch.inserts ?? []
  let inserted = 0
  if (inserts.length > 0) {
    const paragraphs = inserts
      .map((control, index) => buildParagraphXml(control, index + 1))
      .join('')
    const bodyClose = xml.lastIndexOf('</w:body>')
    if (bodyClose < 0) return { bytes: null, applied, inserted: 0, reason: 'no-document' }
    const sectPr = xml.lastIndexOf('<w:sectPr', bodyClose)
    const insertAt = sectPr > 0 ? sectPr : bodyClose
    xml = `${xml.slice(0, insertAt)}${paragraphs}${xml.slice(insertAt)}`
    inserted = inserts.length
  }
  zip.file('word/document.xml', xml)
  const bytes = await zip.generateAsync({ type: 'uint8array' })
  return { bytes, applied, inserted }
}
