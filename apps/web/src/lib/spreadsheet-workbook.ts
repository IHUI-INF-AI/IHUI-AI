// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type * as XlsxTypes from 'xlsx'
import { loadXlsx, xlsxColumnRef } from '@/components/media/office-preview-helpers'
import { isSpreadsheetEditExt, previewExtOf } from './file-preview-kind'
import { classifyCellInput, decodeXlsxTextRotation, type XlsxCellInput } from './xlsx-revision'
import type {
  XlsxBorderLineStyle,
  XlsxBorderSide,
  XlsxBorderSides,
  XlsxConditionalRule,
  XlsxDataValidationRule,
  XlsxSparklineRule,
} from './xlsx-revision'
import type { SpreadsheetPrintInput } from './spreadsheet-print'
import { patchOdsWorkbookInPlace } from './ods-style-writeback'
import { patchXlsWorkbookInPlace } from './xls-style-writeback'

export type SpreadsheetEditExt = 'xlsx' | 'xls' | 'csv' | 'tsv' | 'ods'

/** 可走表格打印稿的扩展名：编辑面五种之外，二进制工作簿 xlsb 只读（SheetJS）也能出打印输入。 */
export type SpreadsheetPrintExt = SpreadsheetEditExt | 'xlsb'

export interface SpreadsheetCellStyle {
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
  readonly strike?: boolean
  readonly fontSize?: number
  readonly fontFamily?: string
  readonly color?: string
  readonly fill?: string
  readonly align?: 'left' | 'center' | 'right' | 'justify'
  readonly vertical?: 'top' | 'center' | 'bottom'
  readonly wrap?: boolean
  /** 单元格文字缩进级别（0–3）。 */
  readonly indent?: number
  /** 单元格文字旋转角度（-90–90 度，正数逆时针）。 */
  readonly rotation?: number
  readonly numFmt?: string
  readonly borders?: XlsxBorderSides
}

export interface SpreadsheetSheetModel {
  readonly id: string
  readonly name: string
  readonly originalName?: string
  readonly rows: readonly (readonly string[])[]
  readonly raws: readonly (readonly string[])[]
  readonly startRow: number
  readonly startCol: number
  readonly styles: Readonly<Record<string, SpreadsheetCellStyle>>
  readonly merges: readonly string[]
  readonly colWidths: Readonly<Record<number, number>>
  readonly rowHeights: Readonly<Record<number, number>>
  /** 冻结行数（从首行起算）与冻结列数（从首列起算），仅 xlsx 持久化。 */
  readonly frozenRows?: number
  readonly frozenCols?: number
  /** 自动筛选区域（如 A1:D10），仅 xlsx 持久化。 */
  readonly autoFilter?: string
  /** 隐藏行（从 1 开始的绝对行号）。 */
  readonly hiddenRows?: readonly number[]
  /** 隐藏列（从 0 开始的绝对列号）。 */
  readonly hiddenCols?: readonly number[]
  /** 工作表是否开启保护。 */
  readonly protected?: boolean
  /** 工作表标签颜色（#RRGGBB）。 */
  readonly tabColor?: string
  /** 工作表是否被隐藏。 */
  readonly hidden?: boolean
  /** 条件格式高亮规则。 */
  readonly conditionalFormats?: readonly XlsxConditionalRule[]
  /** 数据验证规则。 */
  readonly dataValidations?: readonly XlsxDataValidationRule[]
  /** 单元格内迷你图。 */
  readonly sparklines?: readonly XlsxSparklineRule[]
  /** 单元格超链接，键为单元格坐标（如 A1），值为外部网址或 #Sheet!A1 站内跳转。 */
  readonly hyperlinks?: Readonly<Record<string, string>>
  readonly truncated: boolean
}

export const SPREADSHEET_MAX_EDIT_ROWS = 300
export const SPREADSHEET_MAX_EDIT_COLS = 50
export const SPREADSHEET_MIN_ROWS = 12
export const SPREADSHEET_MIN_COLS = 6

let nextSheetIdCounter = 1
// 每个客户端会话带独立前缀,多人同时新增工作表时不会生成相同 id 互相覆盖。
const sheetIdSessionPrefix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
export function nextSheetId(): string {
  const id = `sheet-${sheetIdSessionPrefix}-${nextSheetIdCounter}`
  nextSheetIdCounter += 1
  return id
}

export function spreadsheetExtOf(name: string): SpreadsheetEditExt {
  const ext = previewExtOf(name)
  return isSpreadsheetEditExt(ext) ? ext : 'xlsx'
}

export function spreadsheetMimeOf(ext: SpreadsheetEditExt): string {
  switch (ext) {
    case 'xls':
      return 'application/vnd.ms-excel'
    case 'csv':
      return 'text/csv;charset=utf-8'
    case 'tsv':
      return 'text/tab-separated-values;charset=utf-8'
    case 'ods':
      return 'application/vnd.oasis.opendocument.spreadsheet'
    default:
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  }
}

export function editedSpreadsheetName(name: string, ext: SpreadsheetEditExt): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? `${name.slice(0, dot)}-编辑稿.${ext}` : `${name}-编辑稿.${ext}`
}

export function supportsSpreadsheetStyles(ext: SpreadsheetEditExt): boolean {
  return ext === 'xlsx'
}

export function supportsSpreadsheetSheets(ext: SpreadsheetEditExt): boolean {
  return ext !== 'csv' && ext !== 'tsv'
}

export function supportsSpreadsheetMerges(ext: SpreadsheetEditExt): boolean {
  return ext !== 'csv' && ext !== 'tsv'
}

function decodeDelimitedText(bytes: Uint8Array): string {
  const utf8 = new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '')
  if (!utf8.includes('\uFFFD')) return utf8
  try {
    return new TextDecoder('gb18030').decode(bytes).replace(/^\uFEFF/, '')
  } catch {
    return utf8
  }
}

export type SpreadsheetXlsxModule = typeof XlsxTypes

/** SheetJS 读 ODS 时把 `[$目标.A1]` / `[$'我的 表'.A1]` 留成 `[目标.A1]` / `['我的 表'.A1]`，还原为界面统一的 `目标!A1` / `'我的 表'!A1`。 */
function normalizeOdsFormulaText(formula: string): string {
  return formula.replace(
    /\[\$?('(?:[^']|'')+'|[^\[\].]+?)\.(\$?[A-Za-z]{1,3}\$?\d+)(?::\.(\$?[A-Za-z]{1,3}\$?\d+))?\]/g,
    (_match, sheet: string, start: string, end: string | undefined) =>
      `${sheet}!${start}${end ? `:${end}` : ''}`,
  )
}

function normalizeOdsWorkbookFormulas(book: XlsxTypes.WorkBook): XlsxTypes.WorkBook {
  const restoreSheetName = (formula: string, sheetName: string): string => {
    if (!/[$;]/.test(sheetName)) return formula
    const corrupted = sheetName.replace(/\$/g, '').replace(/;/g, ',')
    if (book.SheetNames.includes(corrupted)) return formula
    const quotedFrom = `'${corrupted.replace(/'/g, "''")}'!`
    const quotedTo = `'${sheetName.replace(/'/g, "''")}'!`
    return formula.includes(quotedFrom) ? formula.split(quotedFrom).join(quotedTo) : formula
  }
  for (const name of book.SheetNames) {
    const sheet = book.Sheets[name]
    if (!sheet) continue
    for (const cell of Object.values(sheet)) {
      if (!cell || typeof cell !== 'object' || !('f' in cell) || typeof cell.f !== 'string') continue
      let normalized = normalizeOdsFormulaText(cell.f)
      for (const sheetName of book.SheetNames) normalized = restoreSheetName(normalized, sheetName)
      if (normalized !== cell.f) cell.f = normalized
    }
  }
  return book
}

export async function readSpreadsheetWorkbook(
  bytes: Uint8Array,
  ext: SpreadsheetPrintExt,
): Promise<XlsxTypes.WorkBook> {
  const mod = await loadXlsx()
  if (ext === 'csv' || ext === 'tsv') {
    return mod.read(decodeDelimitedText(bytes), {
      type: 'string',
      FS: ext === 'tsv' ? '\t' : ',',
      raw: true,
    } as XlsxTypes.ParsingOptions)
  }
  if (ext === 'xlsx' || ext === 'ods') {
    const isZip =
      bytes.length >= 4 &&
      bytes[0] === 0x50 &&
      bytes[1] === 0x4b &&
      bytes[2] === 0x03 &&
      bytes[3] === 0x04
    if (!isZip) throw new Error('invalid-spreadsheet')
  } else if (ext === 'xls') {
    const ole2 = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]
    const isOle2 = bytes.length >= 8 && ole2.every((value, index) => bytes[index] === value)
    if (!isOle2) throw new Error('invalid-spreadsheet')
  }
  const book = mod.read(bytes, { type: 'array', cellStyles: true, cellDates: true })
  return ext === 'ods' ? normalizeOdsWorkbookFormulas(book) : book
}

function normalizeHexColor(value: string | undefined): string | undefined {
  if (!value) return undefined
  const raw = value.trim().replace(/^#/, '')
  if (/^[0-9a-f]{6}$/i.test(raw)) return `#${raw.toUpperCase()}`
  if (/^[0-9a-f]{8}$/i.test(raw)) return `#${raw.slice(-6).toUpperCase()}`
  return undefined
}

function styleFromSheetCell(cell: XlsxTypes.CellObject | undefined): SpreadsheetCellStyle | null {
  if (!cell) return null
  const raw = cell.s as
    | {
        font?: {
          bold?: boolean
          italic?: boolean
          underline?: boolean
          strike?: boolean
          sz?: number
          name?: string
          color?: { rgb?: string }
        }
        fill?: { fgColor?: { rgb?: string }; patternType?: string }
        alignment?: {
          horizontal?: string
          vertical?: string
          wrapText?: boolean
          indent?: number
          textRotation?: number | string
        }
        patternType?: string
        fgColor?: { rgb?: string }
      }
    | undefined
  const style: Record<string, unknown> = {}
  const font = raw?.font
  if (font?.bold) style.bold = true
  if (font?.italic) style.italic = true
  if (font?.underline) style.underline = true
  if (font?.strike) style.strike = true
  if (typeof font?.sz === 'number' && font.sz > 0) style.fontSize = font.sz
  if (font?.name) style.fontFamily = font.name
  const fontColor = normalizeHexColor(font?.color?.rgb)
  if (fontColor) style.color = fontColor
  const flatPattern = raw?.patternType
  const nestedPattern = raw?.fill?.patternType
  if ((nestedPattern ?? flatPattern) !== 'none' && (nestedPattern ?? flatPattern) !== 'gray125') {
    const fill = normalizeHexColor(raw?.fill?.fgColor?.rgb ?? raw?.fgColor?.rgb)
    if (fill) style.fill = fill
  }
  const horizontal = raw?.alignment?.horizontal
  if (horizontal === 'left' || horizontal === 'center' || horizontal === 'right') {
    style.align = horizontal
  } else if (horizontal === 'justify' || horizontal === 'distributed') {
    style.align = 'justify'
  } else if (horizontal === 'justify' || horizontal === 'distributed') {
    style.align = 'justify'
  }
  const vertical = raw?.alignment?.vertical
  if (vertical === 'top' || vertical === 'center' || vertical === 'bottom') {
    style.vertical = vertical
  }
  if (raw?.alignment?.wrapText) style.wrap = true
  if (typeof raw?.alignment?.indent === 'number' && raw.alignment.indent > 0) {
    style.indent = Math.max(1, Math.min(3, Math.round(raw.alignment.indent)))
  }
  const rotation = decodeXlsxTextRotation(raw?.alignment?.textRotation)
  if (rotation !== undefined) style.rotation = rotation
  if (typeof cell.z === 'string' && cell.z.trim().length > 0 && cell.z !== 'General') {
    style.numFmt = cell.z
  }
  return Object.keys(style).length > 0 ? (style as unknown as SpreadsheetCellStyle) : null
}

function decodeXml(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

function xmlAttr(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\b${name}="([^"]*)"`).exec(tag)
  return match ? decodeXml(match[1]!) : undefined
}

function xmlContainer(xml: string, tag: string): string | null {
  const re = new RegExp(`<${tag}\\b[^>]*?(?:\\/>|>[\\s\\S]*?<\\/${tag}>)`)
  const match = re.exec(xml)
  if (!match) return null
  const token = match[0]
  const gt = token.indexOf('>')
  if (token[gt - 1] === '/') return ''
  return token.slice(gt + 1, token.length - `</${tag}>`.length)
}

function xmlChildTokens(inner: string, tag: string): string[] {
  const re = new RegExp(`<${tag}\\b[^>]*?(?:\\/>|>[\\s\\S]*?<\\/${tag}>)`, 'g')
  return [...inner.matchAll(re)].map((match) => match[0])
}

function xmlOnOff(token: string, tag: string): boolean {
  const match = new RegExp(`<${tag}\\b[^>]*?\\/?>`).exec(token)
  if (!match) return false
  const value = xmlAttr(match[0], 'val')
  return value !== '0' && value !== 'false' && value !== 'none'
}

function xmlColorRgb(token: string | undefined): string | undefined {
  if (!token) return undefined
  const rgb = xmlAttr(token, 'rgb')
  return normalizeHexColor(rgb)
}

function parseFontToken(token: string): SpreadsheetCellStyle {
  const style: Record<string, unknown> = {}
  if (xmlOnOff(token, 'b')) style.bold = true
  if (xmlOnOff(token, 'i')) style.italic = true
  if (xmlOnOff(token, 'u')) style.underline = true
  if (xmlOnOff(token, 'strike')) style.strike = true
  const szTag = /<sz\b[^>]*?\/?>/.exec(token)?.[0]
  const sz = Number(szTag ? xmlAttr(szTag, 'val') : NaN)
  if (Number.isFinite(sz) && sz > 0) style.fontSize = sz
  const nameTag = /<name\b[^>]*?\/?>/.exec(token)?.[0]
  const name = nameTag ? xmlAttr(nameTag, 'val') : undefined
  if (name) style.fontFamily = name
  const colorTag = /<color\b[^>]*?\/?>/.exec(token)?.[0]
  const color = xmlColorRgb(colorTag)
  if (color) style.color = color
  return style as SpreadsheetCellStyle
}

function parseFillToken(token: string): string | undefined {
  const patternTag = /<patternFill\b[^>]*?\/?>/.exec(token)?.[0]
  if (!patternTag) return undefined
  const patternType = xmlAttr(patternTag, 'patternType')
  if (!patternType || patternType === 'none' || patternType === 'gray125') return undefined
  const fgTag = /<fgColor\b[^>]*?\/?>/.exec(token)?.[0]
  return xmlColorRgb(fgTag)
}

function borderLineStyleOf(raw: string): XlsxBorderLineStyle {
  if (raw === 'medium') return 'medium'
  if (raw === 'thick') return 'thick'
  if (raw === 'double') return 'double'
  if (raw === 'dotted') return 'dotted'
  if (raw !== 'thin' && raw !== 'hair') return 'dashed'
  return 'thin'
}

function parseBorderSideToken(token: string | undefined): XlsxBorderSide | undefined {
  if (!token) return undefined
  const open = /^<\w+\b([^>]*?)\/?>/.exec(token.trim())?.[0] ?? ''
  const style = xmlAttr(open, 'style')
  if (!style || style === 'none') return undefined
  const colorTag = /<color\b[^>]*?\/?>/.exec(token)?.[0]
  return { style: borderLineStyleOf(style), color: xmlColorRgb(colorTag) ?? '#000000' }
}

function parseBorderToken(token: string): XlsxBorderSides | undefined {
  const sides: Record<string, XlsxBorderSide> = {}
  for (const edge of ['top', 'right', 'bottom', 'left'] as const) {
    const child = xmlChildTokens(token, edge)[0]
    const side = parseBorderSideToken(child)
    if (side) sides[edge] = side
  }
  return Object.keys(sides).length > 0 ? (sides as XlsxBorderSides) : undefined
}

const BUILTIN_NUM_FMT: Readonly<Record<number, string>> = {
  1: '0',
  2: '0.00',
  3: '#,##0',
  4: '#,##0.00',
  9: '0%',
  10: '0.00%',
  14: 'yyyy-mm-dd',
  15: 'yyyy-mm-dd',
  16: 'yyyy-mm-dd',
  17: 'yyyy-mm-dd',
  22: 'yyyy-mm-dd',
  49: '@',
}

function parseXlsxStylesXml(stylesXml: string): SpreadsheetCellStyle[] {
  const numFmts = new Map<number, string>()
  const numFmtsInner = xmlContainer(stylesXml, 'numFmts')
  if (numFmtsInner) {
    for (const token of xmlChildTokens(numFmtsInner, 'numFmt')) {
      const id = Number(xmlAttr(token, 'numFmtId') ?? NaN)
      const code = xmlAttr(token, 'formatCode')
      if (Number.isFinite(id) && code) numFmts.set(id, code)
    }
  }
  const fontsInner = xmlContainer(stylesXml, 'fonts') ?? ''
  const fillsInner = xmlContainer(stylesXml, 'fills') ?? ''
  const bordersInner = xmlContainer(stylesXml, 'borders') ?? ''
  const xfsInner = xmlContainer(stylesXml, 'cellXfs') ?? ''
  const fonts = xmlChildTokens(fontsInner, 'font').map(parseFontToken)
  const fills = xmlChildTokens(fillsInner, 'fill').map(parseFillToken)
  const borders = xmlChildTokens(bordersInner, 'border').map(parseBorderToken)
  const xfs = xmlChildTokens(xfsInner, 'xf')
  return xfs.map((xfToken) => {
    const style: Record<string, unknown> = {}
    const openMatch = /^<xf\b([^>]*?)\/?>/.exec(xfToken)?.[0] ?? ''
    const fontId = Number(xmlAttr(openMatch, 'fontId') ?? '0')
    const fillId = Number(xmlAttr(openMatch, 'fillId') ?? '0')
    const borderId = Number(xmlAttr(openMatch, 'borderId') ?? '0')
    const numFmtId = Number(xmlAttr(openMatch, 'numFmtId') ?? '0')
    const font = fonts[fontId]
    if (font) Object.assign(style, font)
    const fill = fills[fillId]
    if (fill) style.fill = fill
    const border = borders[borderId]
    if (border) style.borders = border
    const alignmentTag = /<alignment\b[^>]*?\/?>/.exec(xfToken)?.[0]
    if (alignmentTag) {
      const horizontal = xmlAttr(alignmentTag, 'horizontal')
      if (horizontal === 'left' || horizontal === 'center' || horizontal === 'right') {
        style.align = horizontal
      }
      const vertical = xmlAttr(alignmentTag, 'vertical')
      if (vertical === 'top' || vertical === 'center' || vertical === 'bottom') {
        style.vertical = vertical
      }
      const wrap = xmlAttr(alignmentTag, 'wrapText')
      if (wrap === '1' || wrap === 'true') style.wrap = true
      const indent = Number(xmlAttr(alignmentTag, 'indent') ?? NaN)
      if (Number.isFinite(indent) && indent > 0) {
        style.indent = Math.max(1, Math.min(3, Math.round(indent)))
      }
      const rotation = decodeXlsxTextRotation(xmlAttr(alignmentTag, 'textRotation'))
      if (rotation !== undefined) style.rotation = rotation
    }
    if (Number.isFinite(numFmtId) && numFmtId > 0) {
      const code = numFmts.get(numFmtId) ?? BUILTIN_NUM_FMT[numFmtId]
      if (code && code !== 'General') style.numFmt = code
    }
    return style as SpreadsheetCellStyle
  })
}

function normalizeZipPath(path: string): string {
  const parts: string[] = []
  for (const part of path.replace(/\\/g, '/').split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      parts.pop()
      continue
    }
    parts.push(part)
  }
  return parts.join('/')
}

function parseWorkbookSheetPaths(workbookXml: string, relsXml: string): Map<string, string> {
  const targets = new Map<string, string>()
  for (const match of relsXml.matchAll(/<Relationship\b[^>]*?\/?>/g)) {
    const tag = match[0]
    const id = xmlAttr(tag, 'Id')
    const target = xmlAttr(tag, 'Target')
    if (!id || !target) continue
    targets.set(
      id,
      target.startsWith('/')
        ? normalizeZipPath(target.replace(/^\/+/, ''))
        : normalizeZipPath(`xl/${target}`),
    )
  }
  const result = new Map<string, string>()
  for (const match of workbookXml.matchAll(/<sheet\b[^>]*?\/?>/g)) {
    const tag = match[0]
    const name = xmlAttr(tag, 'name')
    const rid = xmlAttr(tag, 'r:id')
    if (!name || !rid) continue
    const path = targets.get(rid)
    if (path) result.set(name, path)
  }
  return result
}

async function readXlsxStylesBySheet(
  bytes: Uint8Array,
): Promise<Map<string, Record<string, SpreadsheetCellStyle>> | null> {
  try {
    const { default: JSZipImpl } = await import('jszip')
    const zip = await JSZipImpl.loadAsync(bytes)
    const workbookEntry = zip.file('xl/workbook.xml')
    const relsEntry = zip.file('xl/_rels/workbook.xml.rels')
    const stylesEntry = zip.file('xl/styles.xml')
    if (!workbookEntry || !relsEntry || !stylesEntry) return null
    const [workbookXml, relsXml, stylesXml] = await Promise.all([
      workbookEntry.async('string'),
      relsEntry.async('string'),
      stylesEntry.async('string'),
    ])
    const styles = parseXlsxStylesXml(stylesXml)
    if (styles.length === 0) return null
    const paths = parseWorkbookSheetPaths(workbookXml, relsXml)
    const result = new Map<string, Record<string, SpreadsheetCellStyle>>()
    for (const [sheetName, path] of paths) {
      const entry = zip.file(path)
      if (!entry) continue
      const sheetXml = await entry.async('string')
      const byRef: Record<string, SpreadsheetCellStyle> = {}
      for (const match of sheetXml.matchAll(/<c\b([^>]*?)\/?>/g)) {
        const attrs = match[1] ?? ''
        const ref = xmlAttr(`<c ${attrs}>`, 'r')
        const styleAttr = xmlAttr(`<c ${attrs}>`, 's')
        if (!ref || !styleAttr) continue
        const index = Number(styleAttr)
        if (!Number.isFinite(index) || index <= 0) continue
        const style = styles[index]
        if (style && Object.keys(style).length > 0) {
          byRef[ref.toUpperCase()] = style
        }
      }
      result.set(sheetName, byRef)
    }
    return result
  } catch {
    return null
  }
}

interface XlsxSheetFeatures {
  readonly rows: number
  readonly cols: number
  readonly autoFilter?: string
  readonly hiddenRows?: readonly number[]
  readonly hiddenCols?: readonly number[]
  readonly protected?: boolean
  readonly tabColor?: string
  readonly hidden?: boolean
  readonly conditionalFormats?: readonly XlsxConditionalRule[]
  readonly dataValidations?: readonly XlsxDataValidationRule[]
  readonly sparklines?: readonly XlsxSparklineRule[]
  readonly hyperlinks?: Readonly<Record<string, string>>
}

function xmlFlag(value: string | undefined): boolean {
  return value === '1' || value === 'true'
}

function decodeFeatureXml(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function parseDxfPalette(stylesXml: string): { fills: string[]; colors: string[] } {
  const fills: string[] = []
  const colors: string[] = []
  const block = /<dxfs\b[^>]*>([\s\S]*?)<\/dxfs>/.exec(stylesXml)?.[1] ?? ''
  for (const match of block.matchAll(/<dxf\b[^>]*>([\s\S]*?)<\/dxf>/g)) {
    const inner = match[1] ?? ''
    const fillBlock = /<fill\b[^>]*>([\s\S]*?)<\/fill>/.exec(inner)?.[1] ?? ''
    const fg = /<fgColor\b[^>]*\brgb="([0-9A-Fa-f]{6,8})"/.exec(fillBlock)?.[1]
    const fontBlock = /<font\b[^>]*>([\s\S]*?)<\/font>/.exec(inner)?.[1] ?? ''
    const font = /<color\b[^>]*\brgb="([0-9A-Fa-f]{6,8})"/.exec(fontBlock)?.[1]
    fills.push(normalizeHexColor(fg) ?? '#FFF176')
    colors.push(normalizeHexColor(font) ?? '#111827')
  }
  return { fills, colors }
}

function parseConditionalFormats(
  sheetXml: string,
  palette: { fills: string[]; colors: string[] },
): XlsxConditionalRule[] {
  const rules: XlsxConditionalRule[] = []
  for (const block of sheetXml.matchAll(
    /<conditionalFormatting\b[^>]*\bsqref="([^"]+)"[^>]*>([\s\S]*?)<\/conditionalFormatting>/g,
  )) {
    const range = (block[1] ?? '').trim().toUpperCase()
    if (!range) continue
    for (const ruleMatch of (block[2] ?? '').matchAll(
      /<cfRule\b([^>]*?)(?:\/>|>([\s\S]*?)<\/cfRule>)/g,
    )) {
      const attrs = ruleMatch[1] ?? ''
      const inner = ruleMatch[2] ?? ''
      const type = xmlAttr(`<cfRule ${attrs}>`, 'type') ?? ''
      const dxfId = Number(xmlAttr(`<cfRule ${attrs}>`, 'dxfId') ?? '-1')
      const fill =
        Number.isInteger(dxfId) && dxfId >= 0 ? (palette.fills[dxfId] ?? '#FFF176') : '#FFF176'
      const color = Number.isInteger(dxfId) && dxfId >= 0 ? palette.colors[dxfId] : undefined
      const formulas = [...inner.matchAll(/<formula\b[^>]*>([\s\S]*?)<\/formula>/g)].map((item) =>
        decodeFeatureXml(item[1] ?? '').trim(),
      )
      const unquote = (value: string): string =>
        /^".*"$/.test(value) ? value.slice(1, -1).replace(/""/g, '"') : value
      if (type === 'duplicateValues') {
        rules.push({ range, kind: 'duplicate', fill, ...(color ? { color } : {}) })
        continue
      }
      if (type === 'containsText') {
        const text =
          xmlAttr(`<cfRule ${attrs}>`, 'text') ??
          /SEARCH\("([^"]*)"/i.exec(formulas[0] ?? '')?.[1] ??
          ''
        if (text)
          rules.push({ range, kind: 'contains', value: text, fill, ...(color ? { color } : {}) })
        continue
      }
      if (type !== 'cellIs') continue
      const operator = xmlAttr(`<cfRule ${attrs}>`, 'operator') ?? ''
      if (operator === 'between' && formulas.length >= 2) {
        rules.push({
          range,
          kind: 'between',
          value: unquote(formulas[0]!),
          value2: unquote(formulas[1]!),
          fill,
          ...(color ? { color } : {}),
        })
      } else if (operator === 'greaterThan' && formulas[0]) {
        rules.push({
          range,
          kind: 'greaterThan',
          value: unquote(formulas[0]),
          fill,
          ...(color ? { color } : {}),
        })
      } else if (operator === 'lessThan' && formulas[0]) {
        rules.push({
          range,
          kind: 'lessThan',
          value: unquote(formulas[0]),
          fill,
          ...(color ? { color } : {}),
        })
      } else if (operator === 'equal' && formulas[0]) {
        rules.push({
          range,
          kind: 'equal',
          value: unquote(formulas[0]),
          fill,
          ...(color ? { color } : {}),
        })
      }
    }
  }
  return rules
}

function parseDataValidations(sheetXml: string): XlsxDataValidationRule[] {
  const rules: XlsxDataValidationRule[] = []
  for (const block of sheetXml.matchAll(/<dataValidations\b[^>]*>([\s\S]*?)<\/dataValidations>/g)) {
    for (const match of (block[1] ?? '').matchAll(
      /<dataValidation\b([^>]*?)(?:\/>|>([\s\S]*?)<\/dataValidation>)/g,
    )) {
      const open = `<dataValidation ${match[1] ?? ''}>`
      const type = xmlAttr(open, 'type') ?? ''
      if (
        type !== 'list' &&
        type !== 'whole' &&
        type !== 'decimal' &&
        type !== 'textLength' &&
        type !== 'date' &&
        type !== 'time'
      )
        continue
      const range = (xmlAttr(open, 'sqref') ?? '').trim().toUpperCase()
      const inner = match[2] ?? ''
      const formulas = [...inner.matchAll(/<formula(\d)\b[^>]*>([\s\S]*?)<\/formula\1>/g)].map(
        (item) => decodeFeatureXml(item[2] ?? '').trim(),
      )
      const formula1 = formulas[0] ?? ''
      if (!range || !formula1) continue
      const operatorRaw = xmlAttr(open, 'operator')
      const operator =
        operatorRaw &&
        [
          'between',
          'notBetween',
          'equal',
          'notEqual',
          'greaterThan',
          'lessThan',
          'greaterThanOrEqual',
          'lessThanOrEqual',
        ].includes(operatorRaw)
          ? (operatorRaw as XlsxDataValidationRule['operator'])
          : undefined
      const prompt = xmlAttr(open, 'prompt')
      const errorStyleRaw = xmlAttr(open, 'errorStyle')
      const errorStyle =
        errorStyleRaw === 'warning' || errorStyleRaw === 'information'
          ? errorStyleRaw
          : undefined
      rules.push({
        range,
        type,
        ...(operator ? { operator } : {}),
        formula1:
          type === 'list' && /^".*"$/.test(formula1)
            ? formula1.slice(1, -1).replace(/""/g, '"')
            : formula1,
        ...(formulas[1] ? { formula2: formulas[1] } : {}),
        ...(xmlAttr(open, 'allowBlank') === '0' ? { allowBlank: false } : {}),
        ...(prompt ? { prompt } : {}),
        ...(errorStyle ? { errorStyle } : {}),
      })
    }
  }
  return rules
}

function parseSparklines(sheetXml: string): XlsxSparklineRule[] {
  const rules: XlsxSparklineRule[] = []
  for (const group of sheetXml.matchAll(
    /<x14:sparklineGroup\b([^>]*)>([\s\S]*?)<\/x14:sparklineGroup>/g,
  )) {
    const typeRaw = xmlAttr(`<x14:sparklineGroup ${group[1] ?? ''}>`, 'type')
    const type =
      typeRaw === 'column' || typeRaw === 'winLoss' || typeRaw === 'line' ? typeRaw : undefined
    const inner = group[2] ?? ''
    const colorMatch = /<x14:colorSeries\b[^>]*\brgb="([0-9A-Fa-f]{6,8})"/.exec(inner)
    const color = colorMatch ? `#${colorMatch[1]!.slice(-6).toUpperCase()}` : undefined
    for (const item of inner.matchAll(/<x14:sparkline\b[^>]*>([\s\S]*?)<\/x14:sparkline>/g)) {
      const body = item[1] ?? ''
      const formula = /<xm:f\b[^>]*>([\s\S]*?)<\/xm:f>/.exec(body)?.[1] ?? ''
      const target = (/<xm:sqref\b[^>]*>([\s\S]*?)<\/xm:sqref>/.exec(body)?.[1] ?? '')
        .trim()
        .toUpperCase()
      const bang = formula.lastIndexOf('!')
      const range = (bang >= 0 ? formula.slice(bang + 1) : formula).trim().toUpperCase()
      if (!range || !target) continue
      rules.push({
        range,
        target,
        ...(type ? { type } : {}),
        ...(color ? { color } : {}),
      })
    }
  }
  return rules
}

function normalizeAutoFilterRef(raw: string | undefined): string | undefined {
  const value = raw?.trim().toUpperCase()
  if (!value) return undefined
  return /^[A-Z]{1,3}\d+(?::[A-Z]{1,3}\d+)?$/.test(value) ? value : undefined
}

async function readXlsxSheetFeaturesBySheet(
  bytes: Uint8Array,
): Promise<Map<string, XlsxSheetFeatures> | null> {
  try {
    const { default: JSZipImpl } = await import('jszip')
    const zip = await JSZipImpl.loadAsync(bytes)
    const workbookEntry = zip.file('xl/workbook.xml')
    const relsEntry = zip.file('xl/_rels/workbook.xml.rels')
    if (!workbookEntry || !relsEntry) return null
    const [workbookXml, relsXml] = await Promise.all([
      workbookEntry.async('string'),
      relsEntry.async('string'),
    ])
    const paths = parseWorkbookSheetPaths(workbookXml, relsXml)
    const hiddenSheetNames = new Set<string>()
    for (const sheetMatch of workbookXml.matchAll(/<sheet\b[^>]*?\/?>/g)) {
      const name = xmlAttr(sheetMatch[0], 'name')
      const state = xmlAttr(sheetMatch[0], 'state')
      if (name && (state === 'hidden' || state === 'veryHidden')) hiddenSheetNames.add(name)
    }
    const stylesXml = (await zip.file('xl/styles.xml')?.async('string')) ?? ''
    const palette = parseDxfPalette(stylesXml)
    const result = new Map<string, XlsxSheetFeatures>()
    for (const [sheetName, path] of paths) {
      const hidden = hiddenSheetNames.has(sheetName)
      const entry = zip.file(path)
      if (!entry) continue
      const sheetXml = await entry.async('string')
      let rows = 0
      let cols = 0
      const paneMatch = /<pane\b[^>]*?\/?>/.exec(sheetXml)
      if (paneMatch) {
        const state = xmlAttr(paneMatch[0], 'state')
        if (state === 'frozen' || state === 'frozenSplit') {
          rows = Math.max(0, Math.floor(Number(xmlAttr(paneMatch[0], 'ySplit') ?? '0') || 0))
          cols = Math.max(0, Math.floor(Number(xmlAttr(paneMatch[0], 'xSplit') ?? '0') || 0))
        }
      }
      const autoFilterMatch = /<autoFilter\b[^>]*?\/?>/.exec(sheetXml)
      const autoFilter = normalizeAutoFilterRef(
        autoFilterMatch ? xmlAttr(autoFilterMatch[0], 'ref') : undefined,
      )
      const hiddenRows: number[] = []
      for (const rowMatch of sheetXml.matchAll(/<row\b[^>]*>/g)) {
        const open = rowMatch[0]
        if (!xmlFlag(xmlAttr(open, 'hidden'))) continue
        const rowNumber = Number(xmlAttr(open, 'r') ?? '')
        if (Number.isInteger(rowNumber) && rowNumber >= 1) hiddenRows.push(rowNumber)
      }
      const hiddenCols: number[] = []
      for (const colMatch of sheetXml.matchAll(/<col\b[^>]*>/g)) {
        const open = colMatch[0]
        if (!xmlFlag(xmlAttr(open, 'hidden'))) continue
        const min = Number(xmlAttr(open, 'min') ?? '0')
        const max = Math.min(200, Number(xmlAttr(open, 'max') ?? String(min)))
        if (!Number.isInteger(min) || min < 1 || !Number.isInteger(max) || max < min) continue
        for (let col = min; col <= max; col += 1) hiddenCols.push(col - 1)
      }
      const protectionMatch = /<sheetProtection\b[^>]*>/.exec(sheetXml)
      const protectionFlag = protectionMatch
        ? !['0', 'false'].includes((xmlAttr(protectionMatch[0], 'sheet') ?? '1').toLowerCase())
        : false
      const sheetPrBlock = /<sheetPr\b[^>]*>([\s\S]*?)<\/sheetPr>/.exec(sheetXml)?.[1] ?? ''
      const tabColorMatch = /<tabColor\b[^>]*\brgb="(?:[0-9A-Fa-f]{2})?([0-9A-Fa-f]{6})"/.exec(
        sheetPrBlock,
      )
      const tabColor = tabColorMatch ? `#${tabColorMatch[1]!.toUpperCase()}` : undefined
      const conditionalFormats = parseConditionalFormats(sheetXml, palette)
      const dataValidations = parseDataValidations(sheetXml)
      const sparklines = parseSparklines(sheetXml)
      const hyperlinks: Record<string, string> = {}
      const sheetRelsPath = path.replace(/([^/]+)$/, '_rels/$1.rels')
      const sheetRelsXml = (await zip.file(sheetRelsPath)?.async('string')) ?? ''
      const relTargets = new Map<string, string>()
      for (const relMatch of sheetRelsXml.matchAll(/<Relationship\b[^>]*?\/?>/g)) {
        const id = xmlAttr(relMatch[0], 'Id')
        const target = xmlAttr(relMatch[0], 'Target')
        if (id && target) relTargets.set(id, target)
      }
      for (const linkMatch of sheetXml.matchAll(/<hyperlink\b[^>]*?\/?>/g)) {
        const tag = linkMatch[0]
        const ref = (xmlAttr(tag, 'ref') ?? '').trim().toUpperCase()
        if (!ref) continue
        const rid = xmlAttr(tag, 'r:id') ?? xmlAttr(tag, 'id')
        const location = xmlAttr(tag, 'location')
        const value =
          (rid ? relTargets.get(rid) : undefined) ?? (location ? `#${location}` : undefined)
        if (value) hyperlinks[ref] = value
      }
      if (
        rows > 0 ||
        cols > 0 ||
        autoFilter ||
        hiddenRows.length > 0 ||
        hiddenCols.length > 0 ||
        protectionFlag ||
        tabColor ||
        hidden ||
        conditionalFormats.length > 0 ||
        dataValidations.length > 0 ||
        sparklines.length > 0 ||
        Object.keys(hyperlinks).length > 0
      ) {
        result.set(sheetName, {
          rows,
          cols,
          ...(autoFilter ? { autoFilter } : {}),
          ...(hiddenRows.length > 0
            ? { hiddenRows: [...new Set(hiddenRows)].sort((a, b) => a - b) }
            : {}),
          ...(hiddenCols.length > 0
            ? { hiddenCols: [...new Set(hiddenCols)].sort((a, b) => a - b) }
            : {}),
          ...(protectionFlag ? { protected: true } : {}),
          ...(tabColor ? { tabColor } : {}),
          ...(hidden ? { hidden: true } : {}),
          ...(conditionalFormats.length > 0 ? { conditionalFormats } : {}),
          ...(dataValidations.length > 0 ? { dataValidations } : {}),
          ...(sparklines.length > 0 ? { sparklines } : {}),
          ...(Object.keys(hyperlinks).length > 0 ? { hyperlinks } : {}),
        })
      }
    }
    return result
  } catch {
    return null
  }
}

function cellRawText(
  cell: { f?: string; v?: unknown; w?: string; t?: string } | undefined,
  display: string,
): string {
  if (!cell) return ''
  if (cell.f) return `=${cell.f}`
  if (cell.v instanceof Date) return display
  if (typeof cell.v === 'string' || typeof cell.v === 'number' || typeof cell.v === 'boolean') {
    return String(cell.v)
  }
  return display
}

function mergeRefOfRange(range: XlsxTypes.Range): string | null {
  if (range.s.r === range.e.r && range.s.c === range.e.c) return null
  const start = `${xlsxColumnRef(range.s.c)}${range.s.r + 1}`
  const end = `${xlsxColumnRef(range.e.c)}${range.e.r + 1}`
  return `${start}:${end}`
}

function columnWidthPx(
  col: { wpx?: number; wch?: number; width?: number } | undefined,
): number | undefined {
  if (!col) return undefined
  if (typeof col.wpx === 'number' && col.wpx > 0) return Math.round(col.wpx)
  if (typeof col.wch === 'number' && col.wch > 0) return Math.round(col.wch * 8)
  if (typeof col.width === 'number' && col.width > 0) return Math.round(col.width * 7)
  return undefined
}

function rowHeightPx(row: { hpx?: number; hpt?: number } | undefined): number | undefined {
  if (!row) return undefined
  if (typeof row.hpt === 'number' && row.hpt > 0) return Math.round((row.hpt * 96) / 72)
  if (typeof row.hpx === 'number' && row.hpx > 0) return Math.round(row.hpx)
  return undefined
}

/** 把 SheetJS 工作簿转成统一编辑模型：所有格式共用这套行列、样式、合并与宽度表示。 */
export function buildSpreadsheetSheets(
  book: XlsxTypes.WorkBook,
  mod: SpreadsheetXlsxModule,
): SpreadsheetSheetModel[] {
  const sheets: SpreadsheetSheetModel[] = []
  for (const sheetName of book.SheetNames) {
    const ws = book.Sheets[sheetName]
    const rangeRef = ws?.['!ref'] ?? 'A1:A1'
    const range = mod.utils.decode_range(rangeRef)
    const displayRows = ws
      ? (mod.utils.sheet_to_json(ws, {
          header: 1,
          defval: '',
          raw: false,
          blankrows: true,
          dateNF: 'yyyy-mm-dd',
        }) as unknown as string[][])
      : []
    const rangeRows = range.e.r - range.s.r + 1
    const rangeCols = range.e.c - range.s.c + 1
    const widest = displayRows.reduce((max, row) => Math.max(max, row.length), 0)
    const fullRows = Math.max(rangeRows, displayRows.length)
    const fullCols = Math.max(rangeCols, widest)
    const rowCount = Math.min(SPREADSHEET_MAX_EDIT_ROWS, Math.max(SPREADSHEET_MIN_ROWS, fullRows))
    const colCount = Math.min(SPREADSHEET_MAX_EDIT_COLS, Math.max(SPREADSHEET_MIN_COLS, fullCols))
    const rows: string[][] = []
    const raws: string[][] = []
    const styles: Record<string, SpreadsheetCellStyle> = {}
    for (let r = 0; r < rowCount; r += 1) {
      const displayRow: string[] = []
      const rawRow: string[] = []
      for (let c = 0; c < colCount; c += 1) {
        const absRow = range.s.r + r
        const absCol = range.s.c + c
        const ref = `${xlsxColumnRef(absCol)}${absRow + 1}`
        const text = String(displayRows[r]?.[c] ?? '')
        const cell = ws?.[ref] as
          { f?: string; v?: unknown; w?: string; t?: string; s?: unknown; z?: string } | undefined
        displayRow.push(text)
        rawRow.push(cellRawText(cell, text))
        const style = styleFromSheetCell(cell as XlsxTypes.CellObject | undefined)
        if (style) styles[ref] = style
      }
      rows.push(displayRow)
      raws.push(rawRow)
    }
    const merges = (ws?.['!merges'] ?? [])
      .map(mergeRefOfRange)
      .filter((ref): ref is string => Boolean(ref))
    const colWidths: Record<number, number> = {}
    const cols = ws?.['!cols']
    if (cols) {
      for (let c = 0; c < colCount; c += 1) {
        const width = columnWidthPx(cols[range.s.c + c])
        if (width) colWidths[range.s.c + c] = width
      }
    }
    const rowHeights: Record<number, number> = {}
    const rowInfo = ws?.['!rows']
    if (rowInfo) {
      for (let r = 0; r < rowCount; r += 1) {
        const height = rowHeightPx(rowInfo[range.s.r + r])
        if (height) rowHeights[range.s.r + r + 1] = height
      }
    }
    sheets.push({
      id: nextSheetId(),
      name: sheetName,
      originalName: sheetName,
      rows,
      raws,
      startRow: range.s.r,
      startCol: range.s.c,
      styles,
      merges,
      colWidths,
      rowHeights,
      truncated: fullRows > SPREADSHEET_MAX_EDIT_ROWS || fullCols > SPREADSHEET_MAX_EDIT_COLS,
    })
  }
  return sheets
}

/** 读取表格并生成编辑/打印共用的模型；xlsx 额外解析完整样式表（字重、字号、颜色、对齐等）。 */
export async function readSpreadsheetModel(
  bytes: Uint8Array,
  ext: SpreadsheetPrintExt,
): Promise<{ book: XlsxTypes.WorkBook; sheets: SpreadsheetSheetModel[] }> {
  const mod = await loadXlsx()
  const book = await readSpreadsheetWorkbook(bytes, ext)
  let sheets = buildSpreadsheetSheets(book, mod)
  if (ext === 'xlsx') {
    const [stylesBySheet, featuresBySheet] = await Promise.all([
      readXlsxStylesBySheet(bytes),
      readXlsxSheetFeaturesBySheet(bytes),
    ])
    if (stylesBySheet || featuresBySheet) {
      sheets = sheets.map((sheet) => {
        const styles = stylesBySheet?.get(sheet.name)
        const features = featuresBySheet?.get(sheet.name)
        if (!styles && !features) return sheet
        const frozen =
          features && (features.rows > 0 || features.cols > 0)
            ? { frozenRows: features.rows, frozenCols: features.cols }
            : {}
        return {
          ...sheet,
          ...(styles ? { styles } : {}),
          ...frozen,
          ...(features?.autoFilter ? { autoFilter: features.autoFilter } : {}),
          ...(features?.hiddenRows ? { hiddenRows: features.hiddenRows } : {}),
          ...(features?.hiddenCols ? { hiddenCols: features.hiddenCols } : {}),
          ...(features?.protected ? { protected: true } : {}),
          ...(features?.tabColor ? { tabColor: features.tabColor } : {}),
          ...(features?.hidden ? { hidden: true } : {}),
          ...(features?.conditionalFormats
            ? { conditionalFormats: features.conditionalFormats }
            : {}),
          ...(features?.dataValidations ? { dataValidations: features.dataValidations } : {}),
          ...(features?.sparklines ? { sparklines: features.sparklines } : {}),
          ...(features?.hyperlinks ? { hyperlinks: features.hyperlinks } : {}),
        }
      })
    }
  }
  return { book, sheets }
}

/** 按当前内容计算自动筛选区域：首行为表头，至少包含一行数据。 */
export function spreadsheetAutoFilterRange(sheet: SpreadsheetSheetModel): string | null {
  let lastRow = -1
  let lastCol = -1
  for (let r = 0; r < sheet.raws.length; r += 1) {
    const row = sheet.raws[r] ?? []
    for (let c = 0; c < row.length; c += 1) {
      if (String(row[c] ?? '').trim().length > 0) {
        lastRow = Math.max(lastRow, r)
        lastCol = Math.max(lastCol, c)
      }
    }
  }
  if (lastRow < 1 || lastCol < 0) return null
  return `A1:${xlsxColumnRef(sheet.startCol + lastCol)}${sheet.startRow + lastRow + 1}`
}

/** 根据列值筛选条件返回可见行的原始下标（表头首行始终保留）。 */
export function filterSpreadsheetRowIndexes(
  sheet: SpreadsheetSheetModel,
  criteria: Readonly<Record<number, readonly string[]>>,
): number[] {
  const active = Object.entries(criteria)
    .map(([key, values]) => [Number(key), new Set(values)] as const)
    .filter(([col, values]) => Number.isInteger(col) && col >= 0 && values.size > 0)
  if (active.length === 0) return sheet.rows.map((_, index) => index)
  return sheet.rows
    .map((_, index) => index)
    .filter(
      (rowIndex) =>
        rowIndex === 0 ||
        active.every(([col, allowed]) => allowed.has(String(sheet.rows[rowIndex]?.[col] ?? ''))),
    )
}

export function createBlankSpreadsheetSheet(name: string): SpreadsheetSheetModel {
  const rows = Array.from({ length: SPREADSHEET_MIN_ROWS }, () =>
    new Array<string>(SPREADSHEET_MIN_COLS).fill(''),
  )
  const raws = Array.from({ length: SPREADSHEET_MIN_ROWS }, () =>
    new Array<string>(SPREADSHEET_MIN_COLS).fill(''),
  )
  return {
    id: nextSheetId(),
    name,
    rows,
    raws,
    startRow: 0,
    startCol: 0,
    styles: {},
    merges: [],
    colWidths: {},
    rowHeights: {},
    truncated: false,
  }
}

export function parseCellRefAbs(ref: string): { row: number; col: number } | null {
  const match = /^([A-Z]{1,3})([1-9]\d*)$/.exec(ref.trim().toUpperCase())
  if (!match) return null
  let col = 0
  for (const char of match[1]!) col = col * 26 + (char.charCodeAt(0) - 64)
  col -= 1
  const row = Number(match[2])
  if (!Number.isFinite(row) || row < 1 || col < 0) return null
  return { row, col }
}

export function cellRefAt(
  sheet: { readonly startRow: number; readonly startCol: number },
  rowIndex: number,
  colIndex: number,
): string {
  return `${xlsxColumnRef(sheet.startCol + colIndex)}${sheet.startRow + rowIndex + 1}`
}

export function buildGridMergeMaps(
  merges: readonly string[],
  startRow: number,
  startCol: number,
  rowCount: number,
  colCount: number,
): {
  readonly starts: ReadonlyMap<string, { rowSpan: number; colSpan: number }>
  readonly covered: ReadonlySet<string>
} {
  const starts = new Map<string, { rowSpan: number; colSpan: number }>()
  const covered = new Set<string>()
  for (const ref of merges) {
    const [a, b] = ref.split(':')
    const start = a ? parseCellRefAbs(a) : null
    const end = b ? parseCellRefAbs(b) : null
    if (!start || !end) continue
    const r1 = Math.min(start.row, end.row) - 1
    const r2 = Math.max(start.row, end.row) - 1
    const c1 = Math.min(start.col, end.col)
    const c2 = Math.max(start.col, end.col)
    for (let r = r1; r <= r2; r += 1) {
      for (let c = c1; c <= c2; c += 1) {
        const relR = r - startRow
        const relC = c - startCol
        if (relR < 0 || relR >= rowCount || relC < 0 || relC >= colCount) continue
        const key = `${relR}:${relC}`
        if (r === r1 && c === c1) {
          starts.set(key, {
            rowSpan: Math.min(rowCount - relR, r2 - r1 + 1),
            colSpan: Math.min(colCount - relC, c2 - c1 + 1),
          })
        } else {
          covered.add(key)
        }
      }
    }
  }
  return { starts, covered }
}

const BORDER_CSS: Readonly<Record<XlsxBorderLineStyle, string>> = {
  thin: '1px solid',
  medium: '2px solid',
  thick: '3px solid',
  dashed: '1px dashed',
  dotted: '1px dotted',
  double: '3px double',
}

function cssBorderOf(side: XlsxBorderSide): string {
  const color = /^#[0-9a-f]{6}$/i.test(side.color) ? side.color : '#000000'
  return `${BORDER_CSS[side.style] ?? BORDER_CSS.thin} ${color}`
}

export function styleToCss(
  style: SpreadsheetCellStyle | undefined,
  forPrint = false,
): Record<string, string | number> {
  if (!style) return {}
  const css: Record<string, string | number> = {}
  if (style.bold) css.fontWeight = 700
  if (style.italic) css.fontStyle = 'italic'
  const textDecorations: string[] = []
  if (style.underline) textDecorations.push('underline')
  if (style.strike) textDecorations.push('line-through')
  if (textDecorations.length > 0) css.textDecoration = textDecorations.join(' ')
  if (style.fontSize)
    css.fontSize = forPrint ? `${style.fontSize}pt` : `${Math.round(style.fontSize * 1.333)}px`
  if (style.fontFamily) css.fontFamily = style.fontFamily
  if (style.color) css.color = style.color
  if (style.fill) css.backgroundColor = style.fill
  if (style.align) css.textAlign = style.align
  if (style.vertical) css.verticalAlign = style.vertical
  if (style.indent && style.indent > 0) {
    css.paddingLeft = forPrint ? `${style.indent * 8}pt` : `${style.indent * 12}px`
  }
  if (style.wrap) {
    css.whiteSpace = 'pre-wrap'
    css.wordBreak = 'break-word'
  }
  if (style.borders?.top) css.borderTop = cssBorderOf(style.borders.top)
  if (style.borders?.right) css.borderRight = cssBorderOf(style.borders.right)
  if (style.borders?.bottom) css.borderBottom = cssBorderOf(style.borders.bottom)
  if (style.borders?.left) css.borderLeft = cssBorderOf(style.borders.left)
  return css
}

/** 单元格文字旋转样式：仅作用于文字容器，避免连带旋转单元格边框。 */
export function cellRotationCss(
  style: SpreadsheetCellStyle | undefined,
): Record<string, string | number> {
  if (!style?.rotation) return {}
  return {
    display: 'inline-block',
    transform: `rotate(${-style.rotation}deg)`,
    transformOrigin: 'center',
  }
}

export function formatNumberForStyle(raw: string, style: SpreadsheetCellStyle | undefined): string {
  const value = raw.trim()
  if (!value || value.startsWith("'")) return value.startsWith("'") ? value.slice(1) : raw
  const numeric = Number(value)
  if (!Number.isFinite(numeric) || !style?.numFmt) return raw
  const fmt = style.numFmt
  if (fmt === '@') return raw
  if (fmt.includes('%')) {
    const decimals = /0\.(0+)%/.exec(fmt)?.[1]?.length ?? 0
    return `${(numeric * 100).toFixed(decimals)}%`
  }
  if (fmt.includes('¥') || fmt.includes('￥')) {
    const decimals = /0\.(0+)/.exec(fmt)?.[1]?.length ?? 2
    return `¥${numeric.toLocaleString('zh-CN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}`
  }
  if (fmt.includes('#,##0')) {
    const decimals = /0\.(0+)/.exec(fmt)?.[1]?.length ?? 0
    return numeric.toLocaleString('zh-CN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  }
  if (/0\.(0+)/.test(fmt)) {
    const decimals = /0\.(0+)/.exec(fmt)?.[1]?.length ?? 2
    return numeric.toFixed(decimals)
  }
  return raw
}

export function displayValueFromRaw(raw: string, style?: SpreadsheetCellStyle): string {
  const input = classifyCellInput(raw)
  if (input.kind === 'empty') return ''
  if (input.kind === 'formula') return `=${input.value}`
  if (input.kind === 'number') return formatNumberForStyle(String(input.value), style)
  if (input.kind === 'boolean') return input.value ? 'TRUE' : 'FALSE'
  return formatNumberForStyle(input.value, style)
}

export interface SheetJsCellPatch {
  readonly sheet: string
  readonly ref: string
  readonly input: XlsxCellInput
}

export interface SheetJsStructurePatch {
  readonly rename: ReadonlyArray<{ readonly from: string; readonly to: string }>
  readonly add: readonly string[]
  readonly delete: readonly string[]
}

export interface SheetJsPatchPayload {
  readonly structure: SheetJsStructurePatch
  readonly cells: readonly SheetJsCellPatch[]
  readonly merges: ReadonlyArray<{ readonly sheet: string; readonly merges: readonly string[] }>
}

/** 非 xlsx 格式（xls / ods）走表格库读写：保留原工作簿结构，只落改动的单元格、合并与工作表。 */
export async function patchSheetJsWorkbook(
  bytes: Uint8Array,
  ext: 'xls' | 'ods',
  payload: SheetJsPatchPayload,
): Promise<Uint8Array | null> {
  // ODS 优先走原 content.xml 原地样式保真写回；公式/合并改动等不可原地处理时回退本通道。
  if (ext === 'ods') {
    const preserved = await patchOdsWorkbookInPlace(bytes, payload)
    if (preserved) return preserved
  }
  const mod = await loadXlsx()
  // xls 优先走原 BIFF8 工作簿流原地写回，保留原字体/填充/边框/对齐/数字格式等样式记录；
  // 结构改动或复杂公式等不可原地处理时回退下表整本重写。
  if (ext === 'xls') {
    const preserved = await patchXlsWorkbookInPlace(bytes, payload, mod)
    if (preserved) return preserved
  }
  let book: XlsxTypes.WorkBook
  try {
    book = await readSpreadsheetWorkbook(bytes, ext)
  } catch {
    return null
  }

  const { structure, cells, merges } = payload
  const deleteSet = new Set(structure.delete)
  const renameMap = new Map(structure.rename.map((item) => [item.from, item.to]))
  const nextSheets: Record<string, XlsxTypes.WorkSheet> = {}
  const nextNames: string[] = []
  for (const oldName of book.SheetNames) {
    if (deleteSet.has(oldName)) continue
    const nextName = renameMap.get(oldName) ?? oldName
    nextNames.push(nextName)
    nextSheets[nextName] = book.Sheets[oldName]!
  }
  for (const name of structure.add) {
    if (nextSheets[name]) continue
    nextNames.push(name)
    nextSheets[name] = mod.utils.aoa_to_sheet([['']])
  }
  book.SheetNames = nextNames
  book.Sheets = nextSheets

  for (const edit of cells) {
    const ws = book.Sheets[edit.sheet]
    if (!ws) return null
    const ref = edit.ref.toUpperCase()
    const info = parseCellRefAbs(ref)
    if (!info) return null
    const previous = ws[ref] as XlsxTypes.CellObject | undefined
    const keepStyle = previous?.s
    let nextCell: XlsxTypes.CellObject
    switch (edit.input.kind) {
      case 'empty':
        delete ws[ref]
        nextCell = undefined as unknown as XlsxTypes.CellObject
        break
      case 'string':
        nextCell = { t: 's', v: edit.input.value }
        break
      case 'number':
        nextCell = { t: 'n', v: edit.input.value }
        break
      case 'boolean':
        nextCell = { t: 'b', v: edit.input.value }
        break
      case 'formula':
        nextCell = { t: 'n', f: edit.input.value, v: 0 }
        break
    }
    if (edit.input.kind !== 'empty') {
      if (keepStyle) nextCell.s = keepStyle
      // 数字格式（z）在 SheetJS 写回通道里可保留；字体/填充/边框样式社区版不写出（见 ods-style-writeback 边界说明）。
      if (previous?.z !== undefined) nextCell.z = previous.z
      ws[ref] = nextCell
    }
    const range = mod.utils.decode_range(ws['!ref'] ?? 'A1')
    range.s.r = Math.min(range.s.r, info.row - 1)
    range.s.c = Math.min(range.s.c, info.col)
    range.e.r = Math.max(range.e.r, info.row - 1)
    range.e.c = Math.max(range.e.c, info.col)
    ws['!ref'] = mod.utils.encode_range(range)
  }

  for (const item of merges) {
    const ws = book.Sheets[item.sheet]
    if (!ws) return null
    ws['!merges'] = item.merges.map((ref) => mod.utils.decode_range(ref))
  }

  try {
    const output = mod.write(book, {
      type: 'array',
      bookType: ext === 'xls' ? 'biff8' : 'ods',
    })
    return new Uint8Array(output)
  } catch {
    return null
  }
}

/** 导出 CSV/TSV 前裁掉编辑网格补齐的末尾空行空列，保留用户实际填写的区域。 */
export function trimDelimitedRows(
  rows: readonly (readonly string[])[],
): readonly (readonly string[])[] {
  let lastRow = -1
  let lastCol = -1
  rows.forEach((row, rowIndex) => {
    row.forEach((value, colIndex) => {
      if (value === '') return
      lastRow = Math.max(lastRow, rowIndex)
      lastCol = Math.max(lastCol, colIndex)
    })
  })
  if (lastRow < 0 || lastCol < 0) return []
  return rows.slice(0, lastRow + 1).map((row) => row.slice(0, lastCol + 1))
}

export function serializeDelimitedRows(
  rows: readonly (readonly string[])[],
  delimiter: ',' | '\t',
): Uint8Array {
  const escapeCell = (value: string): string => {
    if (
      value.includes(delimiter) ||
      value.includes('"') ||
      value.includes('\n') ||
      value.includes('\r')
    ) {
      return `"${value.replace(/"/g, '""')}"`
    }
    return value
  }
  const text = rows.map((row) => row.map(escapeCell).join(delimiter)).join('\r\n')
  return new TextEncoder().encode(`\uFEFF${text}`)
}

type GridShift = {
  readonly axis: 'row' | 'col'
  readonly mode: 'insert' | 'delete'
  readonly index: number
}

function parseSpreadsheetRef(ref: string): { col: number; row: number } | null {
  return parseCellRefAbs(ref)
}

function shiftGridRef(
  ref: string,
  rowShift?: GridShift | null,
  colShift?: GridShift | null,
): string | null {
  const parsed = parseSpreadsheetRef(ref)
  if (!parsed) return ref
  let { col, row } = parsed
  if (rowShift) {
    if (rowShift.mode === 'insert') {
      if (row >= rowShift.index) row += 1
    } else if (row === rowShift.index) {
      return null
    } else if (row > rowShift.index) {
      row -= 1
    }
  }
  if (colShift) {
    if (colShift.mode === 'insert') {
      if (col >= colShift.index) col += 1
    } else if (col === colShift.index) {
      return null
    } else if (col > colShift.index) {
      col -= 1
    }
  }
  return `${xlsxColumnRef(col)}${row}`
}

function shiftGridStyles(
  styles: Readonly<Record<string, SpreadsheetCellStyle>>,
  rowShift?: GridShift | null,
  colShift?: GridShift | null,
): Record<string, SpreadsheetCellStyle> {
  const next: Record<string, SpreadsheetCellStyle> = {}
  for (const [ref, style] of Object.entries(styles)) {
    const key = shiftGridRef(ref, rowShift, colShift)
    if (key) next[key] = style
  }
  return next
}

function shiftGridMerges(
  merges: readonly string[],
  rowShift?: GridShift | null,
  colShift?: GridShift | null,
): string[] {
  const next: string[] = []
  for (const merge of merges) {
    const parts = merge.split(':')
    const start = parts[0] ? parseSpreadsheetRef(parts[0]) : null
    const end = parts[1] ? parseSpreadsheetRef(parts[1]) : null
    if (!start || !end) continue
    if (rowShift) {
      if (rowShift.mode === 'insert') {
        if (start.row >= rowShift.index) {
          start.row += 1
          end.row += 1
        } else if (end.row >= rowShift.index) {
          end.row += 1
        }
      } else if (start.row === rowShift.index && end.row === rowShift.index) {
        continue
      } else if (start.row === rowShift.index) {
        end.row -= 1
      } else if (start.row > rowShift.index) {
        start.row -= 1
        end.row -= 1
      } else if (end.row >= rowShift.index) {
        end.row -= 1
      }
    }
    if (colShift) {
      if (colShift.mode === 'insert') {
        if (start.col >= colShift.index) {
          start.col += 1
          end.col += 1
        } else if (end.col >= colShift.index) {
          end.col += 1
        }
      } else if (start.col === colShift.index && end.col === colShift.index) {
        continue
      } else if (start.col === colShift.index) {
        end.col -= 1
      } else if (start.col > colShift.index) {
        start.col -= 1
        end.col -= 1
      } else if (end.col >= colShift.index) {
        end.col -= 1
      }
    }
    if (start.row > end.row || start.col > end.col) continue
    if (start.row === end.row && start.col === end.col) continue
    next.push(`${xlsxColumnRef(start.col)}${start.row}:${xlsxColumnRef(end.col)}${end.row}`)
  }
  return next
}

function shiftGridSizes(
  sizes: Readonly<Record<number, number>>,
  shift?: GridShift | null,
): Record<number, number> {
  if (!shift) return { ...sizes }
  const next: Record<number, number> = {}
  for (const [rawKey, value] of Object.entries(sizes)) {
    const key = Number(rawKey)
    if (!Number.isInteger(key)) continue
    if (shift.mode === 'insert') {
      next[key >= shift.index ? key + 1 : key] = value
    } else if (key !== shift.index) {
      next[key > shift.index ? key - 1 : key] = value
    }
  }
  return next
}

function normalizeGridRow(row: readonly string[] | undefined, colCount: number): string[] {
  return Array.from({ length: colCount }, (_, index) => row?.[index] ?? '')
}

interface FormulaCellRef {
  /** 1 基行号 */
  row: number
  /** 0 基列号 */
  col: number
  absRow: boolean
  absCol: boolean
}

/**
 * 公式单元格引用的唯一扫描器：跳过字符串字面量与函数名，只在真正引用单元格时回调。
 * 插入/删除行列的引用迁移与选区填充偏移共用这一份实现，避免两套正则各自漂移。
 */
function rewriteFormulaReferences(
  formula: string,
  transform: (ref: FormulaCellRef) => FormulaCellRef | '#REF!' | null,
): string {
  if (!formula.trim().startsWith('=')) return formula
  let result = ''
  let index = 0
  while (index < formula.length) {
    const char = formula[index]!
    if (char === '"') {
      let cursor = index + 1
      while (cursor < formula.length) {
        if (formula[cursor] === '"') {
          if (formula[cursor + 1] === '"') {
            cursor += 2
            continue
          }
          cursor += 1
          break
        }
        cursor += 1
      }
      result += formula.slice(index, cursor)
      index = cursor
      continue
    }
    const previous = formula[index - 1] ?? ''
    if (/[A-Za-z$]/.test(char) && !/[A-Za-z0-9_$]/.test(previous)) {
      const match = /^(\$?)([A-Za-z]{1,3})(\$?)([1-9]\d*)/.exec(formula.slice(index))
      const nextChar = match ? (formula[index + match[0].length] ?? '') : ''
      if (match && nextChar !== '(' && !/[A-Za-z0-9_]/.test(nextChar)) {
        let col = 0
        for (const letter of match[2]!.toUpperCase()) col = col * 26 + (letter.charCodeAt(0) - 64)
        col -= 1
        const next = transform({
          row: Number(match[4]),
          col,
          absRow: Boolean(match[3]),
          absCol: Boolean(match[1]),
        })
        if (next === null) {
          result += match[0]
        } else if (next === '#REF!') {
          result += '#REF!'
        } else {
          result += `${next.absCol ? '$' : ''}${xlsxColumnRef(next.col)}${next.absRow ? '$' : ''}${next.row}`
        }
        index += match[0].length
        continue
      }
    }
    result += char
    index += 1
  }
  return result
}

function shiftFormulaReferences(
  formula: string,
  rowShift?: GridShift | null,
  colShift?: GridShift | null,
): string {
  return rewriteFormulaReferences(formula, (ref) => {
    let row = ref.row
    let col = ref.col
    let deleted = false
    if (rowShift && !ref.absRow) {
      if (rowShift.mode === 'insert') {
        if (row >= rowShift.index) row += 1
      } else if (row === rowShift.index) {
        deleted = true
      } else if (row > rowShift.index) {
        row -= 1
      }
    }
    if (!deleted && colShift && !ref.absCol) {
      if (colShift.mode === 'insert') {
        if (col >= colShift.index) col += 1
      } else if (col === colShift.index) {
        deleted = true
      } else if (col > colShift.index) {
        col -= 1
      }
    }
    return deleted ? '#REF!' : { row, col, absRow: ref.absRow, absCol: ref.absCol }
  })
}

/**
 * 选区填充用：把公式里的相对引用按行列偏移量改写，$ 绝对引用保持不动。
 * 供「AI 公式填入选区」等整块填充复用，与插入/删除行列的引用迁移同一套扫描器。
 */
export function shiftFormulaByOffset(formula: string, rowDelta: number, colDelta: number): string {
  if (rowDelta === 0 && colDelta === 0) return formula
  return rewriteFormulaReferences(formula, (ref) => ({
    row: Math.max(1, ref.row + (ref.absRow ? 0 : rowDelta)),
    col: Math.max(0, ref.col + (ref.absCol ? 0 : colDelta)),
    absRow: ref.absRow,
    absCol: ref.absCol,
  }))
}

function shiftFormulaRaws(
  raws: readonly (readonly string[])[],
  rowShift?: GridShift | null,
  colShift?: GridShift | null,
): string[][] {
  return raws.map((row) =>
    row.map((raw) =>
      raw.trim().startsWith('=') ? shiftFormulaReferences(raw, rowShift, colShift) : raw,
    ),
  )
}

/** 在选中行上方插入一行：数据、样式、合并、行高整体下移，避免丢失原有格式。 */
export function insertSpreadsheetRow(
  sheet: SpreadsheetSheetModel,
  rowIndex: number,
): SpreadsheetSheetModel | null {
  const colCount = Math.max(1, sheet.rows[0]?.length ?? 0)
  if (rowIndex < 0 || rowIndex > sheet.rows.length) return null
  if (sheet.rows.length >= SPREADSHEET_MAX_EDIT_ROWS) return null
  const blank = (): string[] => new Array<string>(colCount).fill('')
  const rowShift: GridShift = { axis: 'row', mode: 'insert', index: sheet.startRow + rowIndex + 1 }
  const shiftedRaws = [...sheet.raws.slice(0, rowIndex), blank(), ...sheet.raws.slice(rowIndex)]
  return {
    ...sheet,
    rows: [...sheet.rows.slice(0, rowIndex), blank(), ...sheet.rows.slice(rowIndex)],
    raws: shiftFormulaRaws(shiftedRaws, rowShift),
    styles: shiftGridStyles(sheet.styles, rowShift),
    merges: shiftGridMerges(sheet.merges, rowShift),
    rowHeights: shiftGridSizes(sheet.rowHeights, rowShift),
  }
}

/** 删除选中的行：后续行上移，末尾补空白行使表格尺寸稳定，保存时可清掉旧数据。 */
export function deleteSpreadsheetRow(
  sheet: SpreadsheetSheetModel,
  rowIndex: number,
): SpreadsheetSheetModel | null {
  if (rowIndex < 0 || rowIndex >= sheet.rows.length || sheet.rows.length <= 1) return null
  const colCount = Math.max(1, sheet.rows[0]?.length ?? 0)
  const rowShift: GridShift = { axis: 'row', mode: 'delete', index: sheet.startRow + rowIndex + 1 }
  const blank = (): string[] => new Array<string>(colCount).fill('')
  const shiftedRaws = [...sheet.raws.slice(0, rowIndex), ...sheet.raws.slice(rowIndex + 1), blank()]
  return {
    ...sheet,
    rows: [...sheet.rows.slice(0, rowIndex), ...sheet.rows.slice(rowIndex + 1), blank()],
    raws: shiftFormulaRaws(shiftedRaws, rowShift),
    styles: shiftGridStyles(sheet.styles, rowShift),
    merges: shiftGridMerges(sheet.merges, rowShift),
    rowHeights: shiftGridSizes(sheet.rowHeights, rowShift),
  }
}

/** 在选中列左侧插入一列：数据、样式、合并与列宽整体右移。 */
export function insertSpreadsheetColumn(
  sheet: SpreadsheetSheetModel,
  colIndex: number,
): SpreadsheetSheetModel | null {
  const colCount = sheet.rows[0]?.length ?? 0
  if (colIndex < 0 || colIndex > colCount) return null
  if (colCount >= SPREADSHEET_MAX_EDIT_COLS) return null
  const reshape = (rows: readonly (readonly string[])[]): string[][] =>
    rows.map((row) => {
      const next = normalizeGridRow(row, colCount)
      next.splice(colIndex, 0, '')
      return next
    })
  const colShift: GridShift = { axis: 'col', mode: 'insert', index: sheet.startCol + colIndex }
  return {
    ...sheet,
    rows: reshape(sheet.rows),
    raws: shiftFormulaRaws(reshape(sheet.raws), null, colShift),
    styles: shiftGridStyles(sheet.styles, null, colShift),
    merges: shiftGridMerges(sheet.merges, null, colShift),
    colWidths: shiftGridSizes(sheet.colWidths, colShift),
  }
}

/** 删除选中的列：后续列左移，末尾补空白列保持尺寸稳定。 */
export function deleteSpreadsheetColumn(
  sheet: SpreadsheetSheetModel,
  colIndex: number,
): SpreadsheetSheetModel | null {
  const colCount = sheet.rows[0]?.length ?? 0
  if (colIndex < 0 || colIndex >= colCount || colCount <= 1) return null
  const reshape = (rows: readonly (readonly string[])[]): string[][] =>
    rows.map((row) => {
      const next = normalizeGridRow(row, colCount)
      next.splice(colIndex, 1)
      next.push('')
      return next
    })
  const colShift: GridShift = { axis: 'col', mode: 'delete', index: sheet.startCol + colIndex }
  return {
    ...sheet,
    rows: reshape(sheet.rows),
    raws: shiftFormulaRaws(reshape(sheet.raws), null, colShift),
    styles: shiftGridStyles(sheet.styles, null, colShift),
    merges: shiftGridMerges(sheet.merges, null, colShift),
    colWidths: shiftGridSizes(sheet.colWidths, colShift),
  }
}

function visualTextUnits(text: string): number {
  let units = 0
  for (const char of text) units += /[\u1100-\uffff]/.test(char) ? 2 : 1
  return units
}

/** 按单元格内容估算自适应列宽（像素），仅返回有数据的列，范围 56–400。 */
export function computeAutoFitColumnWidths(
  sheet: SpreadsheetSheetModel,
): Readonly<Record<number, number>> {
  const widths: Record<number, number> = {}
  const colCount = sheet.rows.reduce((max, row) => Math.max(max, row.length), 0)
  for (let c = 0; c < colCount; c += 1) {
    let maxUnits = 0
    for (let r = 0; r < sheet.rows.length; r += 1) {
      const text = String(sheet.rows[r]?.[c] ?? '')
      for (const line of text.split('\n')) {
        maxUnits = Math.max(maxUnits, visualTextUnits(line))
      }
    }
    widths[sheet.startCol + c] = Math.min(400, Math.max(56, Math.round(maxUnits * 7 + 24)))
  }
  return widths
}

/** 按换行和自动换行内容估算自适应行高（像素），范围 24–300。 */
export function computeAutoFitRowHeights(
  sheet: SpreadsheetSheetModel,
): Readonly<Record<number, number>> {
  const heights: Record<number, number> = {}
  for (let r = 0; r < sheet.rows.length; r += 1) {
    let lines = 1
    const row = sheet.rows[r] ?? []
    for (let c = 0; c < row.length; c += 1) {
      const text = String(row[c] ?? '')
      if (!text) continue
      const style = sheet.styles[cellRefAt(sheet, r, c)]
      const explicitLines = text.split('\n')
      if (style?.wrap) {
        const colWidth = sheet.colWidths[sheet.startCol + c] ?? 96
        const capacity = Math.max(1, Math.floor((colWidth - 12) / 7))
        let wrapped = 0
        for (const line of explicitLines) {
          wrapped += Math.max(1, Math.ceil(visualTextUnits(line) / capacity))
        }
        lines = Math.max(lines, wrapped)
      } else {
        lines = Math.max(lines, explicitLines.length)
      }
    }
    heights[sheet.startRow + r + 1] = Math.min(300, Math.max(24, lines * 18 + 8))
  }
  return heights
}

/** 把编辑模型转成打印输入，编辑面板与查看器打印入口共用同一份转换。 */
export function buildSpreadsheetPrintInput(
  title: string,
  sheets: readonly SpreadsheetSheetModel[],
  activeSheetName?: string,
): SpreadsheetPrintInput {
  return {
    title,
    activeSheetName: activeSheetName ?? sheets[0]?.name ?? '',
    sheets: sheets.map((sheet) => ({
      name: sheet.name,
      rows: sheet.rows,
      startRow: sheet.startRow,
      startCol: sheet.startCol,
      merges: sheet.merges,
      styles: sheet.styles,
      colWidths: sheet.colWidths,
      rowHeights: sheet.rowHeights,
    })),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
