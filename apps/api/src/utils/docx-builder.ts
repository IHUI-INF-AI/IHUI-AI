// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 零依赖 DOCX 生成器(2026-12-13 立)。
 *
 * 只生成真正的 Office Open XML 文档,不返回 HTML 冒充 .doc。
 * API 侧所有需要 Word 产物的导出统一走这里;预览/AI 修订仍走统一办公链。
 * ZIP 采用 store(不压缩),避免引入 zip 依赖;DOCX 体积小,足够用。
 */

import { escapeXmlText } from './xml-escape.js'
import { Buffer } from 'node:buffer'

/** 新建 DOCX 的唯一项目字体；run、docDefaults 与旧格式转换共用这一份。 */
export const HARMONY_DOCX_FONT = 'HarmonyOS Sans SC'

interface DocxSection {
  heading: string
  content: string
}

interface BuildDocxOptions {
  title: string
  subtitle?: string
  brand?: string
  footer?: string
  sections: ReadonlyArray<DocxSection>
  accentColor?: string
  textColor?: string
  mutedColor?: string
  generatedAt?: Date
}

interface ZipEntry {
  name: string
  data: Buffer
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i += 1) {
    let value = i
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    }
    table[i] = value >>> 0
  }
  return table
})()

function crc32(data: Buffer): number {
  let crc = 0xffffffff
  for (const byte of data) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function dosDateTime(date: Date): { date: number; time: number } {
  const year = Math.max(1980, date.getFullYear())
  return {
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
  }
}

/**
 * 生成 ZIP(store,method=0)并返回 Buffer。
 * 只支持 UTF-8 文件名;DOCX 内部条目都是 ASCII,足够。
 */
function zipStore(entries: ReadonlyArray<ZipEntry>, generatedAt: Date): Buffer {
  const { date, time } = dosDateTime(generatedAt)
  const localParts: Buffer[] = []
  const centralParts: Buffer[] = []
  let offset = 0

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8')
    const crc = crc32(entry.data)
    const local = Buffer.alloc(30 + name.length + entry.data.length)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6)
    local.writeUInt16LE(0, 8)
    local.writeUInt16LE(time, 10)
    local.writeUInt16LE(date, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(entry.data.length, 18)
    local.writeUInt32LE(entry.data.length, 22)
    local.writeUInt16LE(name.length, 26)
    local.writeUInt16LE(0, 28)
    name.copy(local, 30)
    entry.data.copy(local, 30 + name.length)
    localParts.push(local)

    const central = Buffer.alloc(46 + name.length)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt16LE(0, 10)
    central.writeUInt16LE(time, 12)
    central.writeUInt16LE(date, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(entry.data.length, 20)
    central.writeUInt32LE(entry.data.length, 24)
    central.writeUInt16LE(name.length, 28)
    central.writeUInt16LE(0, 30)
    central.writeUInt16LE(0, 32)
    central.writeUInt16LE(0, 34)
    central.writeUInt16LE(0, 36)
    central.writeUInt32LE(0, 38)
    central.writeUInt32LE(offset, 42)
    name.copy(central, 46)
    centralParts.push(central)

    offset += local.length
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(0, 4)
  end.writeUInt16LE(0, 6)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(centralSize, 12)
  end.writeUInt32LE(offset, 16)
  end.writeUInt16LE(0, 20)

  return Buffer.concat([...localParts, ...centralParts, end])
}

function xmlText(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
}

function normalizeColor(value: string | undefined, fallback: string): string {
  const normalized = (value ?? '').replace(/^#/, '').toUpperCase()
  return /^[0-9A-F]{6}$/.test(normalized) ? normalized : fallback
}

interface RunOptions {
  bold?: boolean
  size?: number
  color?: string
}

function run(text: string, options: RunOptions = {}): string {
  const size = options.size ?? 22
  const color = options.color ? `<w:color w:val="${normalizeColor(options.color, '333333')}"/>` : ''
  return (
    `<w:r><w:rPr><w:rFonts w:ascii="${HARMONY_DOCX_FONT}" w:hAnsi="${HARMONY_DOCX_FONT}" w:eastAsia="${HARMONY_DOCX_FONT}" w:cs="${HARMONY_DOCX_FONT}"/>` +
    `${options.bold ? '<w:b/>' : ''}${color}<w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr>` +
    `<w:t xml:space="preserve">${escapeXmlText(text)}</w:t></w:r>`
  )
}

interface ParagraphOptions {
  align?: 'left' | 'center'
  before?: number
  after?: number
  line?: number
  keepNext?: boolean
  borderBottom?: string
  borderTop?: string
}

function paragraph(inner: string, options: ParagraphOptions = {}): string {
  const pPr = [
    options.keepNext ? '<w:keepNext/>' : '',
    options.borderTop
      ? `<w:pBdr><w:top w:val="single" w:sz="6" w:space="8" w:color="${normalizeColor(options.borderTop, 'CCCCCC')}"/></w:pBdr>`
      : '',
    options.borderBottom
      ? `<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="8" w:color="${normalizeColor(options.borderBottom, '1F7A5C')}"/></w:pBdr>`
      : '',
    `<w:spacing w:before="${options.before ?? 0}" w:after="${options.after ?? 0}"${
      options.line ? ` w:line="${options.line}" w:lineRule="auto"` : ''
    }/>`,
    options.align === 'center' ? '<w:jc w:val="center"/>' : '',
  ].join('')
  return `<w:p><w:pPr>${pPr}</w:pPr>${inner}</w:p>`
}

function contentParagraphs(content: string, color: string): string {
  const lines = xmlText(content).replace(/\r\n?/g, '\n').split('\n')
  return lines
    .map((line) =>
      line.trim()
        ? paragraph(run(line, { size: 22, color }), { after: 120, line: 360 })
        : paragraph('', { after: 0, line: 240 }),
    )
    .join('')
}

function sectionPropertiesXml(): string {
  return (
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>' +
    '<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/>' +
    '<w:cols w:space="708"/></w:sectPr>'
  )
}

function documentXml(options: BuildDocxOptions): string {
  const accent = normalizeColor(options.accentColor, '1F7A5C')
  const text = normalizeColor(options.textColor, '333333')
  const muted = normalizeColor(options.mutedColor, '777777')
  const parts: string[] = []

  parts.push(paragraph('', { after: 0, before: 1200 }))
  parts.push(paragraph(run(options.title, { bold: true, size: 56, color: accent }), { align: 'center', after: 240 }))
  if (options.subtitle) {
    parts.push(paragraph(run(options.subtitle, { size: 24, color: muted }), { align: 'center', after: 120 }))
  }
  if (options.brand) {
    parts.push(paragraph(run(options.brand, { size: 20, color: muted }), { align: 'center', after: 360, borderBottom: accent }))
  } else {
    parts.push(paragraph('', { after: 360, borderBottom: accent }))
  }

  for (const section of options.sections) {
    parts.push(paragraph(run(section.heading, { bold: true, size: 28, color: accent }), { before: 360, after: 120, keepNext: true }))
    parts.push(contentParagraphs(section.content, text))
  }

  if (options.footer) {
    parts.push(paragraph(run(options.footer, { size: 18, color: muted }), { align: 'center', before: 480, borderTop: muted }))
  }

  parts.push(sectionPropertiesXml())

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    parts.join('') +
    '</w:body></w:document>'
  )
}

/** 空白 Word 文档正文:仅一个可立即输入的空段落与标准 A4 页面。 */
function blankDocumentXml(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    '<w:p><w:pPr><w:spacing w:after="120" w:line="360" w:lineRule="auto"/></w:pPr></w:p>' +
    sectionPropertiesXml() +
    '</w:body></w:document>'
  )
}

/** 供旧格式 DOCX 转换复用同一 docDefaults 字体，不另写第二份 styles.xml。 */
export function harmonyDocxStylesXml(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:docDefaults><w:rPrDefault><w:rPr>' +
    `<w:rFonts w:ascii="${HARMONY_DOCX_FONT}" w:hAnsi="${HARMONY_DOCX_FONT}" w:eastAsia="${HARMONY_DOCX_FONT}" w:cs="${HARMONY_DOCX_FONT}"/>` +
    '<w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault>' +
    '<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="360" w:lineRule="auto"/></w:pPr></w:pPrDefault>' +
    '</w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
    '</w:styles>'
  )
}

function coreXml(title: string, generatedAt: Date): string {
  const timestamp = generatedAt.toISOString()
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"' +
    ' xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/"' +
    ' xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    `<dc:title>${escapeXmlText(title)}</dc:title>` +
    '<dc:creator>IHUI AI</dc:creator><cp:lastModifiedBy>IHUI AI</cp:lastModifiedBy>' +
    `<dcterms:created xsi:type="dcterms:W3CDTF">${timestamp}</dcterms:created>` +
    `<dcterms:modified xsi:type="dcterms:W3CDTF">${timestamp}</dcterms:modified>` +
    '</cp:coreProperties>'
  )
}

function appXml(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"' +
    ' xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' +
    '<Application>IHUI AI</Application><AppVersion>1.0</AppVersion></Properties>'
  )
}

function contentTypesXml(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
    '</Types>'
  )
}

function packageRelsXml(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
    '</Relationships>'
  )
}

/** 供旧格式 DOCX 转换复用同一 styles 关系声明。 */
export function harmonyDocxDocumentRelsXml(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    '</Relationships>'
  )
}

function packDocx(document: string, title: string, generatedAt: Date): Buffer {
  const entries: ZipEntry[] = [
    { name: '[Content_Types].xml', data: Buffer.from(contentTypesXml(), 'utf8') },
    { name: '_rels/.rels', data: Buffer.from(packageRelsXml(), 'utf8') },
    { name: 'docProps/app.xml', data: Buffer.from(appXml(), 'utf8') },
    { name: 'docProps/core.xml', data: Buffer.from(coreXml(title, generatedAt), 'utf8') },
    { name: 'word/document.xml', data: Buffer.from(document, 'utf8') },
    { name: 'word/styles.xml', data: Buffer.from(harmonyDocxStylesXml(), 'utf8') },
    { name: 'word/_rels/document.xml.rels', data: Buffer.from(harmonyDocxDocumentRelsXml(), 'utf8') },
  ]
  return zipStore(entries, generatedAt)
}

/** 生成真正的 .docx(Buffer)。 */
export function buildDocx(options: BuildDocxOptions): Buffer {
  const generatedAt = options.generatedAt ?? new Date()
  return packDocx(documentXml(options), options.title, generatedAt)
}

/** 生成空白 .docx(Buffer):复用同一 OOXML 包装与样式,正文仅留一个空段落。 */
export function buildEmptyDocx(title = '未命名文档', generatedAt = new Date()): Buffer {
  return packDocx(blankDocumentXml(), title, generatedAt)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠