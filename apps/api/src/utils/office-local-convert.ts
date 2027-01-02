// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 自研旧格式 → 可编辑 OOXML 本地转换（2027-01-02 立）。
 *
 * 目标：能不用外部二进制的格式全部在进程内完成，不依赖 LibreOffice：
 *  - docm / xlsm / pptm：OOXML 宏格式，去掉宏部件并改回普通主内容类型；
 *  - xls / xlsb / ods：复用仓库已有 @e965/xlsx 读入后写 xlsx；
 *  - rtf：自研轻量 RTF 解析（段落、加粗/斜体/下划线、字号、颜色、对齐）生成 docx；
 *  - odt / odp：解析 OpenDocument content.xml 文字，生成 docx / pptx。
 * 返回 null 表示该格式不在本地能力内或输入损坏，由上层决定是否回退 soffice。
 */
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import * as XLSX from '@e965/xlsx'
import PptxGenJS from 'pptxgenjs'
import { HARMONY_PPTX_THEME_FONT, applyHarmonyPptxThemeFont } from '@ihui/shared/design/pptx-theme-fonts'
import {
  HARMONY_DOCX_FONT,
  harmonyDocxDocumentRelsXml,
  harmonyDocxStylesXml,
} from './docx-builder.js'
import { HARMONY_EXCEL_FONT_NAME } from './excel-font.js'

export interface ZipEntryLike {
  readonly name: string
  readonly data: Buffer
}

const MAX_ZIP_TOTAL = 120 * 1024 * 1024

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i += 1) {
    let value = i
    for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    table[i] = value >>> 0
  }
  return table
})()

function crc32(data: Buffer): number {
  let crc = 0xffffffff
  for (const byte of data) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

/** 读取 store/deflate64 之外的常见 ZIP（method 0/8），损坏或加密返回 null。 */
export function unzipOfficeBuffer(buf: Buffer): Map<string, Buffer> | null {
  if (buf.length < 22) return null
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) return null
  const count = buf.readUInt16LE(eocd + 10)
  const cdOffset = buf.readUInt32LE(eocd + 16)
  let ptr = cdOffset
  let total = 0
  const entries = new Map<string, Buffer>()
  for (let i = 0; i < count; i += 1) {
    if (ptr + 46 > buf.length || buf.readUInt32LE(ptr) !== 0x02014b50) return null
    const flags = buf.readUInt16LE(ptr + 8)
    if (flags & 1) return null
    const method = buf.readUInt16LE(ptr + 10)
    const compressedSize = buf.readUInt32LE(ptr + 20)
    const uncompressedSize = buf.readUInt32LE(ptr + 24)
    const nameLen = buf.readUInt16LE(ptr + 28)
    const extraLen = buf.readUInt16LE(ptr + 30)
    const commentLen = buf.readUInt16LE(ptr + 32)
    const localOffset = buf.readUInt32LE(ptr + 42)
    if (ptr + 46 + nameLen > buf.length) return null
    const name = buf.toString('utf8', ptr + 46, ptr + 46 + nameLen)
    ptr += 46 + nameLen + extraLen + commentLen
    if (name.endsWith('/')) continue
    total += uncompressedSize
    if (total > MAX_ZIP_TOTAL) return null
    if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== 0x04034b50) return null
    const lName = buf.readUInt16LE(localOffset + 26)
    const lExtra = buf.readUInt16LE(localOffset + 28)
    const start = localOffset + 30 + lName + lExtra
    const raw = buf.subarray(start, start + compressedSize)
    if (method === 0) entries.set(name, Buffer.from(raw))
    else if (method === 8) {
      try {
        entries.set(name, inflateRawSync(raw, { maxOutputLength: MAX_ZIP_TOTAL }))
      } catch {
        return null
      }
    } else return null
  }
  return entries
}

/** 写出标准 ZIP（deflate 压缩），用于重建 OOXML 包。 */
export function zipOfficeEntries(entries: ReadonlyArray<ZipEntryLike>): Buffer {
  const locals: Buffer[] = []
  const centrals: Buffer[] = []
  let offset = 0
  const dosTime = 0
  const dosDate = ((2027 - 1980) << 9) | (1 << 5) | 1
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8')
    const raw = entry.data
    const deflated = deflateRawSync(raw)
    const useDeflate = deflated.length < raw.length
    const body = useDeflate ? deflated : raw
    const method = useDeflate ? 8 : 0
    const crc = crc32(raw)
    const local = Buffer.alloc(30 + name.length)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6)
    local.writeUInt16LE(method, 8)
    local.writeUInt16LE(dosTime, 10)
    local.writeUInt16LE(dosDate, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(body.length, 18)
    local.writeUInt32LE(raw.length, 22)
    local.writeUInt16LE(name.length, 26)
    local.writeUInt16LE(0, 28)
    name.copy(local, 30)
    locals.push(local, body)

    const central = Buffer.alloc(46 + name.length)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt16LE(method, 10)
    central.writeUInt16LE(dosTime, 12)
    central.writeUInt16LE(dosDate, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(body.length, 20)
    central.writeUInt32LE(raw.length, 24)
    central.writeUInt16LE(name.length, 28)
    central.writeUInt16LE(0, 30)
    central.writeUInt16LE(0, 32)
    central.writeUInt16LE(0, 34)
    central.writeUInt16LE(0, 36)
    central.writeUInt32LE(0, 38)
    central.writeUInt32LE(offset, 42)
    name.copy(central, 46)
    centrals.push(central)
    offset += local.length + body.length
  }
  const centralBuf = Buffer.concat(centrals)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(0, 4)
  end.writeUInt16LE(0, 6)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(centralBuf.length, 12)
  end.writeUInt32LE(offset, 16)
  end.writeUInt16LE(0, 20)
  return Buffer.concat([...locals, centralBuf, end])
}

function escXml(text: string): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function decodeXml(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&amp;/g, '&')
}

export interface SimpleRun {
  text: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  fontSize?: number
  color?: string
}

export interface SimpleParagraph {
  runs: SimpleRun[]
  align?: 'left' | 'center' | 'right' | 'both'
}

function buildRunXml(run: SimpleRun): string {
  if (!run.text) return ''
  const props: string[] = [
    `<w:rFonts w:ascii="${HARMONY_DOCX_FONT}" w:hAnsi="${HARMONY_DOCX_FONT}" w:eastAsia="${HARMONY_DOCX_FONT}" w:cs="${HARMONY_DOCX_FONT}"/>`,
  ]
  if (run.bold) props.push('<w:b/>')
  if (run.italic) props.push('<w:i/>')
  if (run.underline) props.push('<w:u w:val="single"/>')
  if (run.color && /^[0-9A-Fa-f]{6}$/.test(run.color)) props.push(`<w:color w:val="${run.color.toUpperCase()}"/>`)
  if (run.fontSize && run.fontSize > 0) {
    const half = Math.min(192, Math.max(2, Math.round(run.fontSize * 2)))
    props.push(`<w:sz w:val="${half}"/><w:szCs w:val="${half}"/>`)
  }
  return `<w:r><w:rPr>${props.join('')}</w:rPr>${run.text.split('\n').map((part) => `<w:t xml:space="preserve">${escXml(part)}</w:t>`).join('<w:br/>')}</w:r>`
}

export function buildSimpleDocx(paragraphs: ReadonlyArray<SimpleParagraph>): Buffer {
  const body = paragraphs
    .map((paragraph) => {
      const pPr = paragraph.align && paragraph.align !== 'left' ? `<w:pPr><w:jc w:val="${paragraph.align}"/></w:pPr>` : ''
      const runs = paragraph.runs.map(buildRunXml).join('')
      return `<w:p>${pPr}${runs}</w:p>`
    })
    .join('')
  const documentXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    body +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1800" w:bottom="1440" w:left="1800" w:header="851" w:footer="992" w:gutter="0"/></w:sectPr>' +
    '</w:body></w:document>'
  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
    '</Types>'
  const rootRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    '</Relationships>'
  return zipOfficeEntries([
    { name: '[Content_Types].xml', data: Buffer.from(contentTypes, 'utf8') },
    { name: '_rels/.rels', data: Buffer.from(rootRels, 'utf8') },
    { name: 'word/document.xml', data: Buffer.from(documentXml, 'utf8') },
    { name: 'word/styles.xml', data: Buffer.from(harmonyDocxStylesXml(), 'utf8') },
    { name: 'word/_rels/document.xml.rels', data: Buffer.from(harmonyDocxDocumentRelsXml(), 'utf8') },
  ])
}

const MACRO_TYPES: Record<string, { readonly main: string; readonly normal: string }> = {
  docm: {
    main: 'application/vnd.ms-word.document.macroEnabled.main+xml',
    normal: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
  },
  xlsm: {
    main: 'application/vnd.ms-excel.sheet.macroEnabled.main+xml',
    normal: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml',
  },
  pptm: {
    main: 'application/vnd.ms-powerpoint.presentation.macroEnabled.main+xml',
    normal: 'application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml',
  },
}

function convertMacroOoxml(input: Buffer, kind: 'docm' | 'xlsm' | 'pptm'): Buffer | null {
  const entries = unzipOfficeBuffer(input)
  if (!entries) return null
  const typeInfo = MACRO_TYPES[kind]!
  const mainPart = kind === 'docm' ? 'word/document.xml' : kind === 'xlsm' ? 'xl/workbook.xml' : 'ppt/presentation.xml'
  if (!entries.has(mainPart) || !entries.has('[Content_Types].xml')) return null
  const removed: string[] = []
  const kept: ZipEntryLike[] = []
  const removeRe = /(^|\/)(vbaproject\.bin|vbadata\.xml)$|\/activex\//i
  for (const [name, data] of entries) {
    if (removeRe.test(name)) {
      removed.push(name)
      continue
    }
    let next = data
    if (name.endsWith('.rels')) {
      const xml = data.toString('utf8')
      const cleaned = xml.replace(/<Relationship\b[^>]*\/>/g, (tag) =>
        /vbaproject|vbadata|activex/i.test(tag) ? '' : tag,
      )
      if (cleaned !== xml) next = Buffer.from(cleaned, 'utf8')
    }
    if (name === '[Content_Types].xml') {
      let xml = data.toString('utf8')
      xml = xml.replace(new RegExp(typeInfo.main.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), typeInfo.normal)
      for (const gone of removed) {
        const part = gone.startsWith('/') ? gone : `/${gone}`
        xml = xml.replace(new RegExp(`<Override\\b[^>]*PartName="${part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*/>`, 'g'), '')
      }
      // 宏工程/数据部件的内容类型覆盖统一清掉，避免留下指向已删除部件的声明。
      xml = xml.replace(/<Override\b[^>]*PartName="[^"]*(vbaProject|vbaData|activeX)[^"]*"[^>]*\/>/gi, '')
      next = Buffer.from(xml, 'utf8')
    }
    kept.push({ name, data: next })
  }
  return zipOfficeEntries(kept)
}

/** SheetJS 写出的 xlsx 默认仍带 Calibri/Cambria 字体；只改字体槽，保留单元格数据与数字格式。 */
function applyHarmonyXlsxFontPackage(input: Buffer): Buffer | null {
  const entries = unzipOfficeBuffer(input)
  if (!entries) return null
  const styles = entries.get('xl/styles.xml')
  if (styles) {
    const xml = styles.toString('utf8')
    const patched = xml.replace(/(<fonts\b[^>]*>[\s\S]*?<\/fonts>)/, (block) =>
      block.replace(/<name\b[^>]*\bval="[^"]*"[^>]*\/>/g, `<name val="${HARMONY_EXCEL_FONT_NAME}"/>`),
    )
    if (patched !== xml) entries.set('xl/styles.xml', Buffer.from(patched, 'utf8'))
  }
  for (const [name, data] of entries) {
    if (!/^xl\/theme\/theme\d+\.xml$/.test(name)) continue
    const xml = data.toString('utf8')
    const patched = xml
      .replace(/<a:(latin|ea|cs)\b[^>]*\/>/g, `<a:$1 typeface="${HARMONY_EXCEL_FONT_NAME}"/>`)
      .replace(/<a:font\b([^>]*\bscript="(?:Hans|Hant)"[^>]*)\/>/g, (_match, attrs: string) => {
        const script = /\bscript="(Hans|Hant)"/.exec(attrs)?.[1] ?? 'Hans'
        return `<a:font script="${script}" typeface="${HARMONY_EXCEL_FONT_NAME}"/>`
      })
    if (patched !== xml) entries.set(name, Buffer.from(patched, 'utf8'))
  }
  return zipOfficeEntries([...entries.entries()].map(([name, data]) => ({ name, data })))
}

function convertSpreadsheet(input: Buffer, ext: 'xls' | 'xlsb' | 'ods'): Buffer | null {
  if (ext === 'ods') {
    if (input.length < 4 || input[0] !== 0x50 || input[1] !== 0x4b) return null
    const entries = unzipOfficeBuffer(input)
    if (!entries?.has('content.xml')) return null
  } else if (ext === 'xlsb') {
    // xlsb 仍是 ZIP 包，工作簿主体是 xl/workbook.bin。
    if (input.length < 4 || input[0] !== 0x50 || input[1] !== 0x4b) return null
    const entries = unzipOfficeBuffer(input)
    if (!entries?.has('xl/workbook.bin')) return null
  } else {
    // xls 为 OLE 复合文档；纯文本改名文件不能被 SheetJS 当 CSV 误读。
    if (
      input.length < 8 ||
      input.readUInt32LE(0) !== 0xe011cfd0 ||
      input.readUInt32LE(4) !== 0xe11ab1a1
    ) {
      return null
    }
  }
  try {
    const workbook = XLSX.read(input, { type: 'buffer', cellDates: false })
    if (!workbook || workbook.SheetNames.length === 0) return null
    const out = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer
    if (!Buffer.isBuffer(out) || out.length === 0) return null
    return applyHarmonyXlsxFontPackage(out)
  } catch {
    return null
  }
}

interface RtfState {
  bold: boolean
  italic: boolean
  underline: boolean
  fontSize?: number
  colorIndex: number
  align?: 'left' | 'center' | 'right' | 'both'
}

function decodeCodepage(bytes: number[], codepage: number): string {
  if (bytes.length === 0) return ''
  const map: Record<number, string> = {
    936: 'gbk',
    950: 'big5',
    932: 'shift_jis',
    949: 'euc-kr',
    65001: 'utf-8',
  }
  try {
    return new TextDecoder(map[codepage] ?? 'windows-1252').decode(Uint8Array.from(bytes))
  } catch {
    return Buffer.from(bytes).toString('latin1')
  }
}

function parseRtfColors(source: string): string[] {
  const match = /\{\\colortbl\s*;?([\s\S]*?)\}/.exec(source)
  if (!match) return []
  const colors: string[] = []
  for (const item of (match[1] ?? '').split(';')) {
    const r = /\bred(\d+)/.exec(item)?.[1]
    const g = /\bgreen(\d+)/.exec(item)?.[1]
    const b = /\bblue(\d+)/.exec(item)?.[1]
    if (r !== undefined && g !== undefined && b !== undefined) {
      const toHex = (value: string) => Math.min(255, Math.max(0, Number(value))).toString(16).padStart(2, '0')
      colors.push(`${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase())
    } else colors.push('')
  }
  return colors
}

function convertRtf(input: Buffer): Buffer | null {
  const raw = input.toString('latin1')
  if (!raw.trimStart().startsWith('{\\rtf')) return null
  const codepage = Number(/\\(?:ansicpg)(\d+)/.exec(raw)?.[1] ?? 1252)
  const colors = parseRtfColors(raw)
  const skipDestinations = new Set([
    'fonttbl', 'colortbl', 'stylesheet', 'info', 'pict', 'object', 'header', 'footer', 'headerl',
    'headerr', 'footerl', 'footerr', 'listtable', 'listoverridetable', 'rsidtbl', 'generator',
    'xmlnstbl', 'themedata', 'colorschememapping', 'latentstyles', 'datastore', 'mmathPr',
    'filetbl', 'revtbl', 'pgdsctbl', 'operator', 'author', 'company', 'title',
  ])
  const paragraphs: SimpleParagraph[] = []
  let currentRuns: SimpleRun[] = []
  let state: RtfState = { bold: false, italic: false, underline: false, colorIndex: 0 }
  let pendingBytes: number[] = []
  let skipDepth: number | null = null
  let groupDepth = 0
  let unicodeSkipNext = false

  const flushBytes = (): void => {
    if (pendingBytes.length === 0) return
    const text = decodeCodepage(pendingBytes, codepage)
    pendingBytes = []
    if (text) pushText(text)
  }
  const pushText = (text: string): void => {
    if (!text) return
    const color = state.colorIndex > 0 ? colors[state.colorIndex - 1] : undefined
    const style = {
      ...(state.bold ? { bold: true } : {}),
      ...(state.italic ? { italic: true } : {}),
      ...(state.underline ? { underline: true } : {}),
      ...(state.fontSize ? { fontSize: state.fontSize } : {}),
      ...(color ? { color } : {}),
    }
    const last = currentRuns[currentRuns.length - 1]
    if (last) {
      const lastStyle: Partial<SimpleRun> = { ...last }
      delete lastStyle.text
      if (JSON.stringify(lastStyle) === JSON.stringify(style)) {
        last.text += text
        return
      }
    }
    currentRuns.push({ text, ...style })
  }
  const flushParagraph = (): void => {
    flushBytes()
    paragraphs.push({ runs: currentRuns, ...(state.align ? { align: state.align } : {}) })
    currentRuns = []
  }

  let i = 0
  while (i < raw.length) {
    const ch = raw[i]!
    if (ch === '{') {
      groupDepth += 1
      let j = i + 1
      while (j < raw.length && /\s/.test(raw[j]!)) j += 1
      let dest = ''
      if (raw[j] === '\\') {
        const m = /^\\([a-zA-Z]+)/.exec(raw.slice(j, j + 40))
        if (m) dest = m[1]!
        if (raw[j + 1] === '*') dest = dest || '*'
      }
      if (skipDepth === null && (skipDestinations.has(dest) || dest === '*')) skipDepth = groupDepth
      i += 1
      continue
    }
    if (ch === '}') {
      flushBytes()
      if (skipDepth === groupDepth) skipDepth = null
      groupDepth = Math.max(0, groupDepth - 1)
      i += 1
      continue
    }
    if (skipDepth !== null) {
      i += 1
      continue
    }
    if (ch === '\\') {
      const next = raw[i + 1]
      if (next === undefined) break
      if (next === "'") {
        const hex = raw.slice(i + 2, i + 4)
        if (/^[0-9a-fA-F]{2}$/.test(hex)) pendingBytes.push(parseInt(hex, 16))
        i += 4
        continue
      }
      if (next === '\\' || next === '{' || next === '}') {
        flushBytes()
        if (unicodeSkipNext) unicodeSkipNext = false
        else pushText(next)
        i += 2
        continue
      }
      if (next === '~') {
        flushBytes()
        pushText('\u00a0')
        i += 2
        continue
      }
      if (next === '-' || next === '_') {
        i += 2
        continue
      }
      if (next === '*') {
        i += 2
        continue
      }
      const m = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(raw.slice(i, i + 40))
      if (m) {
        const word = m[1]!
        const num = m[2] !== undefined ? Number(m[2]) : undefined
        i += m[0].length
        flushBytes()
        if (unicodeSkipNext) {
          unicodeSkipNext = false
          if (word === 'u') continue
        }
        if (word === 'u' && num !== undefined) {
          const code = num < 0 ? num + 65536 : num
          pushText(String.fromCharCode(code))
          unicodeSkipNext = true
        } else if (word === 'par') flushParagraph()
        else if (word === 'line') pushText('\n')
        else if (word === 'tab') pushText('\t')
        else if (word === 'pard') state = { ...state, align: undefined }
        else if (word === 'plain') state = { bold: false, italic: false, underline: false, colorIndex: 0, align: state.align }
        else if (word === 'b') state.bold = num !== 0
        else if (word === 'i') state.italic = num !== 0
        else if (word === 'ul') state.underline = num !== 0
        else if (word === 'fs' && num !== undefined) state.fontSize = num > 0 ? num / 2 : undefined
        else if (word === 'cf' && num !== undefined) state.colorIndex = num
        else if (word === 'qc') state.align = 'center'
        else if (word === 'qr') state.align = 'right'
        else if (word === 'qj') state.align = 'both'
        else if (word === 'ql') state.align = 'left'
        continue
      }
      i += 2
      continue
    }
    if (ch === '\r' || ch === '\n') {
      i += 1
      continue
    }
    if (unicodeSkipNext) {
      unicodeSkipNext = false
      i += 1
      continue
    }
    // 普通 ASCII 与 UTF-8 以外的字节按当前代码页累积
    pendingBytes.push(ch.charCodeAt(0) & 0xff)
    i += 1
  }
  flushParagraph()
  const meaningful = paragraphs.filter((p) => p.runs.some((r) => r.text.trim().length > 0))
  return buildSimpleDocx(meaningful.length > 0 ? meaningful : paragraphs.length > 0 ? paragraphs : [{ runs: [] }])
}

function odfTextOf(fragment: string): string {
  return decodeXml(
    fragment
      .replace(/<text:tab\b[^>]*\/>/g, '\t')
      .replace(/<text:line-break\b[^>]*\/>/g, '\n')
      .replace(/<text:s\b[^>]*\/>/g, ' ')
      .replace(/<text:note\b[\s\S]*?<\/text:note>/g, '')
      .replace(/<[^>]+>/g, ''),
  )
}

function convertOdt(input: Buffer): Buffer | null {
  const entries = unzipOfficeBuffer(input)
  const content = entries?.get('content.xml')?.toString('utf8')
  if (!content) return null
  const paragraphs: SimpleParagraph[] = []
  const re = /<text:(h|p)\b([^>]*)>([\s\S]*?)<\/text:\1>/g
  let match: RegExpExecArray | null
  while ((match = re.exec(content)) !== null) {
    const kind = match[1]
    const text = odfTextOf(match[3] ?? '')
    if (!text.trim()) continue
    paragraphs.push({
      runs: [{ text, ...(kind === 'h' ? { bold: true, fontSize: 16 } : {}) }],
    })
  }
  if (paragraphs.length === 0) return null
  return buildSimpleDocx(paragraphs)
}

/** 旧格式演示文稿转换共用的 PPTX 构建：文字显式指定项目字体，主题默认字体同步改为 HarmonyOS。 */
async function buildSimplePptx(slides: readonly (readonly string[])[]): Promise<Buffer | null> {
  const pptx = new PptxGenJS()
  for (const lines of slides) {
    const slide = pptx.addSlide()
    slide.addText(lines.join('\n'), {
      x: 0.5,
      y: 0.5,
      w: 9,
      h: 6.5,
      fontSize: 18,
      color: '222222',
      fontFace: HARMONY_PPTX_THEME_FONT,
      valign: 'top',
      fit: 'shrink',
    })
  }
  const out = (await pptx.write({ outputType: 'nodebuffer' })) as Buffer | ArrayBuffer | Uint8Array
  const raw = Buffer.isBuffer(out) ? out : Buffer.from(out instanceof ArrayBuffer ? new Uint8Array(out) : out)
  return Buffer.from(await applyHarmonyPptxThemeFont(raw))
}

async function convertOdp(input: Buffer): Promise<Buffer | null> {
  const entries = unzipOfficeBuffer(input)
  const content = entries?.get('content.xml')?.toString('utf8')
  if (!content) return null
  const slides: string[][] = []
  const pageRe = /<draw:page\b[^>]*>([\s\S]*?)<\/draw:page>/g
  let page: RegExpExecArray | null
  while ((page = pageRe.exec(content)) !== null) {
    const lines: string[] = []
    const textRe = /<text:(?:p|h)\b[^>]*>([\s\S]*?)<\/text:(?:p|h)>/g
    let m: RegExpExecArray | null
    while ((m = textRe.exec(page[1] ?? '')) !== null) {
      const text = odfTextOf(m[1] ?? '').trim()
      if (text) lines.push(text)
    }
    if (lines.length > 0) slides.push(lines)
  }
  if (slides.length === 0) return null
  return buildSimplePptx(slides)
}

export interface AnydocInline {
  kind?: string
  text?: string
  alt?: string
  style?: { bold?: boolean; italic?: boolean }
  content?: AnydocInline[]
}
export interface AnydocBlock {
  kind?: string
  level?: number
  content?: AnydocInline[]
  text?: string
  blocks?: AnydocBlock[]
  table?: { grid: Array<Array<{ content?: AnydocInline[]; covered?: unknown }>> }
}

function anydocInlineRuns(inlines?: AnydocInline[]): SimpleRun[] {
  const runs: SimpleRun[] = []
  for (const inline of inlines ?? []) {
    if (inline.kind === 'lineBreak') {
      runs.push({ text: '\n' })
      continue
    }
    if (inline.kind === 'image') {
      if (inline.alt) runs.push({ text: inline.alt })
      continue
    }
    if (inline.kind === 'link' && inline.content) {
      runs.push(...anydocInlineRuns(inline.content))
      continue
    }
    if (inline.kind === 'text') {
      runs.push({
        text: inline.text ?? '',
        ...(inline.style?.bold ? { bold: true } : {}),
        ...(inline.style?.italic ? { italic: true } : {}),
      })
    } else if (inline.kind === 'math' && inline.text) {
      runs.push({ text: inline.text })
    }
  }
  return runs
}

export function anydocBlocksToParagraphs(blocks: ReadonlyArray<AnydocBlock>): SimpleParagraph[] {
  const paragraphs: SimpleParagraph[] = []
  for (const block of blocks) {
    if (block.kind === 'heading') {
      const level = Math.min(6, Math.max(1, block.level ?? 1))
      paragraphs.push({
        runs: anydocInlineRuns(block.content).map((run) => ({
          ...run,
          bold: true,
          fontSize: Math.max(12, 24 - level * 2),
        })),
      })
    } else if (block.kind === 'paragraph') {
      const runs = anydocInlineRuns(block.content)
      if (runs.some((run) => run.text.trim())) paragraphs.push({ runs })
    } else if (block.kind === 'table' && block.table) {
      for (const row of block.table.grid) {
        const text = row
          .map((cell) => (cell.content ? anydocInlineRuns(cell.content).map((run) => run.text).join('') : ''))
          .join('\t')
        if (text.trim()) paragraphs.push({ runs: [{ text }] })
      }
    } else if (block.blocks && block.blocks.length > 0) {
      paragraphs.push(...anydocBlocksToParagraphs(block.blocks))
    } else if (block.text?.trim()) {
      for (const line of block.text.split('\n')) {
        if (line.trim()) paragraphs.push({ runs: [{ text: line }] })
      }
    }
  }
  return paragraphs.filter((paragraph) => paragraph.runs.some((run) => run.text.trim()))
}

async function convertLegacyWord(input: Buffer): Promise<Buffer | null> {
  try {
    const mod = await import('@firecrawl/anydoc')
    const doc = await mod.toDocument(
      new Uint8Array(input),
      'doc' as unknown as Parameters<typeof mod.toDocument>[1],
    )
    const paragraphs = anydocBlocksToParagraphs(doc.blocks as unknown as AnydocBlock[])
    return paragraphs.length > 0 ? buildSimpleDocx(paragraphs) : null
  } catch {
    return null
  }
}

async function convertLegacyPresentation(input: Buffer): Promise<Buffer | null> {
  try {
    const mod = await import('@firecrawl/anydoc')
    const doc = await mod.toDocument(
      new Uint8Array(input),
      'ppt' as unknown as Parameters<typeof mod.toDocument>[1],
    )
    const blocks = doc.blocks as unknown as AnydocBlock[]
    const slides: string[][] = []
    let current: string[] = []
    for (const block of blocks) {
      const lines = anydocBlocksToParagraphs([block]).flatMap((paragraph) =>
        paragraph.runs.map((run) => run.text).join('').split('\n'),
      ).map((line) => line.trim()).filter(Boolean)
      if (lines.length === 0) continue
      if (block.kind === 'heading' && current.length > 0) {
        slides.push(current)
        current = []
      }
      current.push(...lines)
    }
    if (current.length > 0) slides.push(current)
    if (slides.length === 0) return null
    return await buildSimplePptx(slides)
  } catch {
    return null
  }
}

/** 本地转换入口：返回 null 表示不支持/损坏，由调用方决定是否回退 soffice。 */
export async function convertEditableCopyLocally(
  input: Buffer,
  ext: string,
): Promise<Buffer | null> {
  try {
    switch (ext) {
      case 'doc':
        return await convertLegacyWord(input)
      case 'ppt':
        return await convertLegacyPresentation(input)
      case 'docm':
        return convertMacroOoxml(input, 'docm')
      case 'xlsm':
        return convertMacroOoxml(input, 'xlsm')
      case 'pptm':
        return convertMacroOoxml(input, 'pptm')
      case 'xls':
      case 'xlsb':
      case 'ods':
        return convertSpreadsheet(input, ext)
      case 'rtf':
        return convertRtf(input)
      case 'odt':
        return convertOdt(input)
      case 'odp':
        return await convertOdp(input)
      default:
        return null
    }
  } catch {
    return null
  }
}

/** 本地转换支持的输入扩展名（LibreOffice 仅保留为 PDF 预览等剩余场景的后备）。 */
export const LOCAL_EDITABLE_COPY_EXTS = [
  'doc', 'ppt', 'docm', 'xlsm', 'pptm', 'xls', 'xlsb', 'ods', 'rtf', 'odt', 'odp',
] as const
