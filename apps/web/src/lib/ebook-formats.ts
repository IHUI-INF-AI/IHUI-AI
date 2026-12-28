// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 电子书补充解析(FB2 / MOBI / AZW / AZW3):
 * 统一返回 epub-reader.ts 的 EpubBook 模型,由 EpubPreview 复用同一套目录、翻章、净化与排版,
 * 不另起第二套阅读器。MOBI/AZW 只读正文记录(支持未压缩与 PalmDOC 压缩),DRM/HUFF 加密给出明确提示。
 */

import { openEpub, type EpubBook } from './epub-reader'

const MOBI_MAGIC = 'BOOKMOBI'
const PALMDOC_MAGIC = 'TEXtREAd'

function readU16(bytes: Uint8Array, offset: number): number {
  if (offset + 2 > bytes.length) return 0
  return ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0)
}

function readU32(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) return 0
  return (
    (((bytes[offset] ?? 0) << 24) |
      ((bytes[offset + 1] ?? 0) << 16) |
      ((bytes[offset + 2] ?? 0) << 8) |
      (bytes[offset + 3] ?? 0)) >>>
    0
  )
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  let out = ''
  for (let i = start; i < start + length && i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i] ?? 0)
  }
  return out
}

function decodeText(bytes: Uint8Array, encoding: 'utf-8' | 'windows-1252'): string {
  try {
    return new TextDecoder(encoding).decode(bytes).replace(/\u0000/g, '')
  } catch {
    return new TextDecoder('utf-8').decode(bytes).replace(/\u0000/g, '')
  }
}

function localNameOf(el: Element): string {
  return (el.localName || el.nodeName).toLowerCase().split(':').pop() ?? ''
}

function childrenByLocalName(parent: Element | Document, name: string): Element[] {
  const out: Element[] = []
  const all = parent.getElementsByTagName('*')
  for (let i = 0; i < all.length; i++) {
    const el = all[i]
    if (el && localNameOf(el) === name) out.push(el)
  }
  return out
}

function firstByLocalName(parent: Element | Document, name: string): Element | null {
  return childrenByLocalName(parent, name)[0] ?? null
}

function directChildrenByLocalName(parent: Element, name: string): Element[] {
  const out: Element[] = []
  for (const child of Array.from(parent.children)) {
    if (localNameOf(child) === name) out.push(child)
  }
  return out
}

function xmlTextOf(el: Element | null): string {
  return el?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function fb2Attr(el: Element, name: string): string {
  for (const attr of Array.from(el.attributes)) {
    if (attr.name.toLowerCase() === name || attr.localName.toLowerCase() === name) return attr.value
  }
  return ''
}

function parseFb2Xml(raw: string): Document {
  const xml = new DOMParser().parseFromString(raw, 'application/xml')
  if (xml.getElementsByTagName('parsererror').length > 0) {
    throw new Error('FB2 文件 XML 解析失败')
  }
  return xml
}

function fb2InlineNode(node: Node, images: Map<string, string>): string {
  if (node.nodeType === Node.TEXT_NODE) return escapeHtml(node.textContent ?? '')
  if (node.nodeType !== Node.ELEMENT_NODE) return ''
  const el = node as Element
  const tag = localNameOf(el)
  const inner = Array.from(el.childNodes)
    .map((child) => fb2InlineNode(child, images))
    .join('')
  switch (tag) {
    case 'image': {
      const href = fb2Attr(el, 'href') || fb2Attr(el, 'l:href')
      const id = href.replace(/^#/, '')
      const src = images.get(id)
      return src ? `<img src="${escapeHtml(src)}" alt="">` : ''
    }
    case 'emphasis':
    case 'i':
      return `<em>${inner}</em>`
    case 'strong':
      return `<strong>${inner}</strong>`
    case 'strikethrough':
      return `<s>${inner}</s>`
    case 'sub':
      return `<sub>${inner}</sub>`
    case 'sup':
      return `<sup>${inner}</sup>`
    case 'code':
      return `<code>${inner}</code>`
    case 'a':
      return `<span>${inner}</span>`
    default:
      return inner
  }
}

function fb2BlockNode(node: Node, images: Map<string, string>): string {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? ''
    return text.trim() ? `<p>${escapeHtml(text)}</p>` : ''
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return ''
  const el = node as Element
  const tag = localNameOf(el)
  const blocks = () =>
    Array.from(el.childNodes)
      .map((child) => fb2BlockNode(child, images))
      .join('')
  const inline = () => fb2InlineNode(el, images)
  switch (tag) {
    case 'title':
      return `<h2>${Array.from(el.childNodes)
        .map((c) => fb2InlineNode(c, images))
        .join(' ')}</h2>`
    case 'subtitle':
      return `<h3>${inline()}</h3>`
    case 'p':
      return `<p>${Array.from(el.childNodes)
        .map((c) => fb2InlineNode(c, images))
        .join('')}</p>`
    case 'v':
      return `<p>${Array.from(el.childNodes)
        .map((c) => fb2InlineNode(c, images))
        .join('')}</p>`
    case 'text-author':
      return `<p><em>${inline()}</em></p>`
    case 'empty-line':
      return '<br>'
    case 'code':
      return `<pre><code>${escapeHtml(el.textContent ?? '')}</code></pre>`
    case 'table':
    case 'tr':
    case 'td':
    case 'th':
      return fb2TableNode(el, images)
    case 'image': {
      const href = fb2Attr(el, 'href') || fb2Attr(el, 'l:href')
      const src = images.get(href.replace(/^#/, ''))
      return src ? `<img src="${escapeHtml(src)}" alt="">` : ''
    }
    default:
      return blocks()
  }
}

function fb2TableNode(el: Element, images: Map<string, string>): string {
  const tag = localNameOf(el)
  if (tag === 'table') {
    const rows = Array.from(el.children)
      .filter((child) => localNameOf(child) === 'tr')
      .map((child) => fb2TableNode(child, images))
      .join('')
    return `<table>${rows}</table>`
  }
  if (tag === 'tr') {
    const cells = Array.from(el.children)
      .filter((child) => ['td', 'th'].includes(localNameOf(child)))
      .map((child) => fb2TableNode(child, images))
      .join('')
    return `<tr>${cells}</tr>`
  }
  const content = Array.from(el.childNodes)
    .map((child) =>
      child.nodeType === Node.ELEMENT_NODE
        ? fb2BlockNode(child as Element, images)
        : escapeHtml(child.textContent ?? ''),
    )
    .join('')
  return `<${tag === 'th' ? 'th' : 'td'}>${content}</${tag === 'th' ? 'th' : 'td'}>`
}

/** 解析 FB2 FictionBook XML 为统一电子书模型;章节取 body 下的顶层 section,内嵌图片转 data URL。 */
export function openFb2(input: Uint8Array | ArrayBuffer): EpubBook {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  const raw = decodeText(bytes, 'utf-8').replace(/^\uFEFF/, '')
  const doc = parseFb2Xml(raw)
  const root = doc.documentElement
  const images = new Map<string, string>()
  for (const binary of childrenByLocalName(doc, 'binary')) {
    const id = fb2Attr(binary, 'id')
    if (!id) continue
    const mime = fb2Attr(binary, 'content-type').toLowerCase().startsWith('image/')
      ? fb2Attr(binary, 'content-type')
      : 'image/jpeg'
    const base64 = (binary.textContent ?? '').replace(/\s+/g, '')
    if (base64) images.set(id, `data:${mime};base64,${base64}`)
  }

  const titleInfo = firstByLocalName(doc, 'title-info')
  const title =
    xmlTextOf(titleInfo ? firstByLocalName(titleInfo, 'book-title') : null) || '未命名电子书'
  const authorEl = titleInfo ? firstByLocalName(titleInfo, 'author') : null
  const author = authorEl
    ? ['first-name', 'middle-name', 'last-name', 'nickname']
        .map((name) => xmlTextOf(firstByLocalName(authorEl, name)))
        .filter(Boolean)
        .join(' ')
    : ''
  const language = xmlTextOf(titleInfo ? firstByLocalName(titleInfo, 'lang') : null)

  const chapters: { id: string; title: string; html: string }[] = []
  const bodies = childrenByLocalName(root, 'body')
  bodies.forEach((body, bodyIndex) => {
    const bodyName = fb2Attr(body, 'name')
    const bodyTitle =
      xmlTextOf(directChildrenByLocalName(body, 'title')[0] ?? null) ||
      (bodyName === 'notes' ? '注释' : bodyName === 'comments' ? '评论' : '')
    const sections = directChildrenByLocalName(body, 'section')
    if (sections.length > 0) {
      sections.forEach((section, sectionIndex) => {
        if (localNameOf(section) === 'image') return
        const sectionTitle =
          xmlTextOf(directChildrenByLocalName(section, 'title')[0] ?? null) ||
          (bodyTitle ? `${bodyTitle} · 第 ${sectionIndex + 1} 节` : `第 ${chapters.length + 1} 节`)
        const html = fb2BlockNode(section, images)
        if (html.trim()) {
          chapters.push({
            id: `fb2-${bodyIndex}-${sectionIndex}`,
            title: sectionTitle,
            html,
          })
        }
      })
    } else {
      const html = fb2BlockNode(body, images)
      if (html.trim()) {
        chapters.push({
          id: `fb2-${bodyIndex}`,
          title: bodyTitle || title,
          html,
        })
      }
    }
  })

  if (chapters.length === 0) throw new Error('FB2 文件中没有可显示的正文')
  const htmlById = new Map(chapters.map((c) => [c.id, c.html]))
  return {
    title,
    author,
    language,
    chapters: chapters.map((c) => ({ id: c.id, title: c.title, path: c.id })),
    readChapterText: async (path: string) => {
      const html = htmlById.get(path)
      if (html === undefined) throw new Error('FB2 章节不存在')
      return html
    },
    readResource: async () => null,
  }
}

/** PalmDOC 压缩解压:支持 0x00 字面量、1..8 字节复制、0x09..0x7f 原样、0x80..0xbf LZ77 回引、0xc0..0xff 空格压缩。 */
export function decompressPalmDoc(data: Uint8Array, limit: number): Uint8Array {
  const out = new Uint8Array(Math.max(0, limit))
  let outLen = 0
  let i = 0
  const push = (byte: number) => {
    if (outLen < out.length) out[outLen++] = byte
  }
  while (i < data.length && outLen < out.length) {
    const c = data[i++] ?? 0
    if (c === 0) {
      push(0)
    } else if (c <= 8) {
      for (let n = 0; n < c && i < data.length && outLen < out.length; n++) push(data[i++] ?? 0)
    } else if (c <= 0x7f) {
      push(c)
    } else if (c <= 0xbf) {
      if (i >= data.length) break
      const pair = (c << 8) | (data[i++] ?? 0)
      const distance = (pair >> 3) & 0x07ff
      const length = (pair & 0x07) + 3
      if (distance <= 0 || distance > outLen) break
      for (let n = 0; n < length && outLen < out.length; n++) {
        out[outLen] = out[outLen - distance] ?? 0
        outLen++
      }
    } else {
      push(0x20)
      push(c ^ 0x80)
    }
  }
  return out.subarray(0, outLen)
}

function parseExthAuthor(rec0: Uint8Array): string {
  if (rec0.length < 132) return ''
  const exthFlags = readU32(rec0, 128)
  if ((exthFlags & 0x40) === 0) return ''
  const headerLength = readU32(rec0, 20)
  const exthStart = 16 + headerLength
  if (rec0.length < exthStart + 12 || ascii(rec0, exthStart, 4) !== 'EXTH') return ''
  const count = readU32(rec0, exthStart + 8)
  let pos = exthStart + 12
  let author = ''
  for (let i = 0; i < count && pos + 8 <= rec0.length; i++) {
    const type = readU32(rec0, pos)
    const len = readU32(rec0, pos + 4)
    if (len < 8 || pos + len > rec0.length) break
    if (type === 100 && !author) {
      author = decodeText(rec0.subarray(pos + 8, pos + len), 'utf-8').trim()
    }
    pos += len
  }
  return author
}

/** 解析 MOBI/AZW/AZW3(PalmDB 容器):取书名/作者与 PalmDOC 正文,合并为单章 HTML 交给统一阅读器。 */
export function openMobi(input: Uint8Array | ArrayBuffer): EpubBook {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  if (bytes.length < 78) throw new Error('MOBI 文件过短或已损坏')
  const numRecords = readU16(bytes, 76)
  if (numRecords <= 0 || 78 + numRecords * 8 > bytes.length) {
    throw new Error('MOBI 记录表损坏')
  }
  const magic = ascii(bytes, 60, 8)
  const isPalmDoc = magic.startsWith(PALMDOC_MAGIC)
  if (!magic.startsWith(MOBI_MAGIC) && !isPalmDoc) {
    throw new Error('不是有效的 MOBI/AZW 电子书文件')
  }
  const offsets: number[] = []
  for (let i = 0; i < numRecords; i++) offsets.push(readU32(bytes, 78 + i * 8))
  for (let i = 1; i < offsets.length; i++) {
    if ((offsets[i] ?? 0) < (offsets[i - 1] ?? 0)) throw new Error('MOBI 记录偏移无效')
  }
  const record = (index: number): Uint8Array => {
    const start = offsets[index]
    if (start === undefined || start >= bytes.length) return new Uint8Array(0)
    const end = index + 1 < offsets.length ? offsets[index + 1] : bytes.length
    return bytes.subarray(start, Math.min(end ?? bytes.length, bytes.length))
  }

  const rec0 = record(0)
  if (rec0.length < 16) throw new Error('MOBI 文件头损坏')
  const compression = readU16(rec0, 0)
  const textLength = readU32(rec0, 4)
  const textRecords = readU16(rec0, 8)
  const encryption = readU16(rec0, 12)
  if (encryption !== 0) throw new Error('该电子书带有 DRM 加密，暂不支持预览正文')
  if (compression !== 1 && compression !== 2) {
    throw new Error('该电子书使用 HUFF/CDIC 压缩，暂不支持在线预览')
  }
  if (textLength <= 0 || textRecords <= 0) throw new Error('MOBI 正文记录为空')

  const hasMobiHeader = rec0.length >= 24 && ascii(rec0, 16, 4) === 'MOBI'
  const textEncoding: 'utf-8' | 'windows-1252' =
    hasMobiHeader && readU32(rec0, 28) === 65001 ? 'utf-8' : 'windows-1252'
  const pdbTitle = (() => {
    const raw = rec0.length >= 32 ? rec0.subarray(0, 32) : bytes.subarray(0, 32)
    return decodeText(raw, textEncoding)
      .replace(/\u0000+$/g, '')
      .trim()
  })()
  let title = pdbTitle
  if (hasMobiHeader) {
    const fullNameOffset = readU32(rec0, 84)
    const fullNameLength = readU32(rec0, 88)
    if (
      fullNameLength > 0 &&
      fullNameOffset + fullNameLength <= rec0.length &&
      fullNameLength <= 4096
    ) {
      const candidate = decodeText(
        rec0.subarray(fullNameOffset, fullNameOffset + fullNameLength),
        textEncoding,
      ).trim()
      if (candidate) title = candidate
    }
  }
  const author = hasMobiHeader ? parseExthAuthor(rec0) : ''

  const textChunks: Uint8Array[] = []
  let collected = 0
  for (let i = 1; i <= textRecords && i < numRecords && collected < textLength; i++) {
    const raw = record(i)
    if (raw.length === 0) continue
    const remaining = textLength - collected
    const chunk =
      compression === 1
        ? raw.subarray(0, Math.min(raw.length, remaining))
        : decompressPalmDoc(raw, remaining)
    if (chunk.length > 0) {
      textChunks.push(chunk)
      collected += chunk.length
    }
  }
  const merged = new Uint8Array(Math.min(collected, textLength))
  let cursor = 0
  for (const chunk of textChunks) {
    const take = Math.min(chunk.length, merged.length - cursor)
    if (take <= 0) break
    merged.set(chunk.subarray(0, take), cursor)
    cursor += take
  }
  let plain = decodeText(merged, textEncoding)
    .replace(/\u0000/g, '')
    .trim()
  if (!plain) throw new Error('MOBI 正文为空或无法解码')
  plain = plain
    .replace(/<mbp:pagebreak\s*\/?>/gi, '<hr>')
    .replace(/<[^>]*filepos=["'][^"']*["'][^>]*>/gi, (tag) =>
      tag.replace(/\s+filepos=["'][^"']*["']/gi, ''),
    )
  const html = /<[a-z!/]/i.test(plain)
    ? plain
    : `<p>${escapeHtml(plain).replace(/\r?\n/g, '<br>')}</p>`
  const bookTitle = title || '未命名电子书'
  return {
    title: bookTitle,
    author,
    language: '',
    chapters: [{ id: 'mobi-0', title: '正文', path: 'mobi:0' }],
    readChapterText: async () => html,
    readResource: async () => null,
  }
}

/** 按扩展名分派电子书解析器(EPUB 复用原 openEpub,不复制路径)。 */
export async function openEbook(input: Uint8Array | ArrayBuffer, ext: string): Promise<EpubBook> {
  const normalized = ext.replace(/^\./, '').toLowerCase()
  if (normalized === 'epub') return openEpub(input)
  if (normalized === 'fb2') return openFb2(input)
  if (normalized === 'mobi' || normalized === 'azw' || normalized === 'azw3') {
    return openMobi(input)
  }
  throw new Error(`不支持的电子书格式:${normalized || '未知'}`)
}
