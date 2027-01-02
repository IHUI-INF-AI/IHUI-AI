// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * XLSX 单元格级写回（2026-12-23 立）。
 *
 * 与 docx-revision 同思路：xlsx 本质是 zip + `xl/worksheets/sheetN.xml`。
 * 只改目标单元格的 `<c>` 节点，样式、合并单元格、列宽、批注、图片与其它工作表原样保留，
 * 比整本用表格库重写更接近 WPS 的“原格式另存编辑稿”。
 *
 * 单元格值策略：
 *  - 字符串写 inlineStr（不动 sharedStrings，避免索引漂移）；
 *  - 数字/布尔写标准 `<v>`；
 *  - 公式写 `<f>`，缓存值交给 Excel/WPS 打开时重算；
 *  - 清空单元格保留样式属性 `s`，只去掉值与类型。
 */

import type JSZip from 'jszip'
import {
  buildPptxChartXml,
  parsePptxChartXml,
  patchPptxChartTypeXml,
  patchPptxChartXml,
  type PptxChartData,
  type PptxChartType,
} from './pptx-chart'

export type XlsxPatchReason =
  | 'not-xlsx'
  | 'no-workbook'
  | 'no-sheet'
  | 'invalid-cell'
  | 'invalid-sheet'
  | 'invalid-sheet-name'
  | 'duplicate-sheet'
  | 'last-sheet'
  | 'duplicate-cell'
  | 'no-chart'
  | 'zip-failed'

export type XlsxCellInput =
  | { readonly kind: 'empty' }
  | { readonly kind: 'string'; readonly value: string }
  | { readonly kind: 'number'; readonly value: number }
  | { readonly kind: 'boolean'; readonly value: boolean }
  | { readonly kind: 'formula'; readonly value: string }

export type XlsxCellEdit = { readonly sheet: string; readonly ref: string } & XlsxCellInput

export interface XlsxPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: XlsxPatchReason
  readonly changedCells?: number
}

/** 把公式栏里的原始输入分类：空 / 公式 / 强制文本 / 数字 / 文本。 */
export function classifyCellInput(raw: string): XlsxCellInput {
  if (raw === '') return { kind: 'empty' }
  if (raw.startsWith('=') && raw.slice(1).trim().length > 0) {
    return { kind: 'formula', value: raw.slice(1).trim() }
  }
  if (raw.startsWith("'")) return { kind: 'string', value: raw.slice(1) }
  const trimmed = raw.trim()
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(trimmed)) {
    const numeric = Number(trimmed)
    if (Number.isFinite(numeric)) return { kind: 'number', value: numeric }
  }
  return { kind: 'string', value: raw }
}

function escapeXmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function escapeXmlAttr(value: string): string {
  return escapeXmlText(value).replace(/"/g, '&quot;')
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function colIndex(letters: string): number {
  let value = 0
  for (const char of letters.toUpperCase()) value = value * 26 + (char.charCodeAt(0) - 64)
  return value - 1
}

function colLetters(col: number): string {
  let n = col + 1
  let result = ''
  while (n > 0) {
    const rest = (n - 1) % 26
    result = String.fromCharCode(65 + rest) + result
    n = Math.floor((n - 1) / 26)
  }
  return result
}

function parseCellRef(ref: string): { col: number; row: number; normalized: string } | null {
  const match = /^([A-Z]{1,3})([1-9]\d*)$/.exec(ref.trim().toUpperCase())
  if (!match) return null
  const col = colIndex(match[1]!)
  const row = Number(match[2])
  if (col < 0 || !Number.isFinite(row) || row < 1) return null
  return { col, row, normalized: `${match[1]}${row}` }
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

async function resolveSheetPaths(zip: JSZip): Promise<Map<string, string> | null> {
  const workbookEntry = zip.file('xl/workbook.xml')
  if (!workbookEntry) return null
  const workbookXml = await workbookEntry.async('string')
  const relsEntry = zip.file('xl/_rels/workbook.xml.rels')
  const relsXml = relsEntry ? await relsEntry.async('string') : ''

  const rels = new Map<string, string>()
  for (const match of relsXml.matchAll(/<Relationship\b[^>]*>/g)) {
    const tag = match[0]
    const id = /\bId="([^"]+)"/.exec(tag)?.[1]
    const target = /\bTarget="([^"]+)"/.exec(tag)?.[1]
    if (id && target) rels.set(id, decodeXmlEntities(target))
  }

  const sheets = new Map<string, string>()
  let index = 0
  for (const match of workbookXml.matchAll(/<sheet\b[^>]*>/g)) {
    index += 1
    const tag = match[0]
    const nameRaw = /\bname="([^"]*)"/.exec(tag)?.[1]
    const rid = /\br:id="([^"]*)"/.exec(tag)?.[1]
    if (!nameRaw) continue
    const name = decodeXmlEntities(nameRaw)
    const target = (rid ? rels.get(rid) : undefined) ?? `worksheets/sheet${index}.xml`
    const path = target.startsWith('/')
      ? normalizeZipPath(target.replace(/^\/+/, ''))
      : normalizeZipPath(`xl/${target}`)
    if (zip.file(path)) sheets.set(name, path)
  }
  return sheets.size > 0 ? sheets : null
}

function buildCellXml(ref: string, attrsRaw: string, edit: XlsxCellEdit): string | null {
  const attrs: string[] = [`r="${ref}"`]
  const style = /\bs="([^"]*)"/.exec(attrsRaw)?.[1]
  if (style !== undefined) attrs.push(`s="${escapeXmlAttr(style)}"`)
  for (const match of attrsRaw.matchAll(/([A-Za-z:]+)="([^"]*)"/g)) {
    const name = match[1]!
    if (name === 'r' || name === 's' || name === 't') continue
    attrs.push(`${name}="${match[2]}"`)
  }
  const attrText = attrs.join(' ')
  switch (edit.kind) {
    case 'empty':
      return `<c ${attrText}/>`
    case 'string':
      return `<c ${attrText} t="inlineStr"><is><t xml:space="preserve">${escapeXmlText(
        edit.value,
      )}</t></is></c>`
    case 'number':
      if (!Number.isFinite(edit.value)) return null
      return `<c ${attrText}><v>${edit.value}</v></c>`
    case 'boolean':
      return `<c ${attrText} t="b"><v>${edit.value ? 1 : 0}</v></c>`
    case 'formula':
      return `<c ${attrText}><f>${escapeXmlText(edit.value.replace(/^=/, ''))}</f><v>0</v></c>`
  }
}

function cellPattern(ref: string): RegExp {
  return new RegExp(`<c\\b(?=[^>]*\\br="${ref}")[^>]*?(?:/>|>[\\s\\S]*?</c>)`)
}

function cellNodePattern(): RegExp {
  return /<c\b(?=[^>]*\br="([A-Z]{1,3})(\d+)")[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g
}

function rowPattern(row: number): RegExp {
  return new RegExp(`<row\\b(?=[^>]*\\br="${row}")[^>]*?(?:/>|>[\\s\\S]*?</row>)`)
}

function insertCellIntoRow(rowXml: string, col: number, cellXml: string): string {
  if (rowXml.endsWith('/>')) {
    return `${rowXml.slice(0, -2)}>${cellXml}</row>`
  }
  const openEnd = rowXml.indexOf('>') + 1
  const openTag = rowXml.slice(0, openEnd)
  const inner = rowXml.slice(openEnd, -'</row>'.length)
  const nodes = [...inner.matchAll(cellNodePattern())]
  const before = nodes.find((node) => colIndex(node[1]!) > col)
  if (before && before.index !== undefined) {
    const position = before.index
    return `${openTag}${inner.slice(0, position)}${cellXml}${inner.slice(position)}</row>`
  }
  return `${openTag}${inner}${cellXml}</row>`
}

function insertCellIntoSheet(xml: string, ref: string, cellXml: string): string | null {
  const info = parseCellRef(ref)
  if (!info) return null
  const row = rowPattern(info.row)
  const rowMatch = row.exec(xml)
  if (rowMatch) {
    const updated = insertCellIntoRow(rowMatch[0], info.col, cellXml)
    return xml.slice(0, rowMatch.index) + updated + xml.slice(rowMatch.index + rowMatch[0].length)
  }

  const newRow = `<row r="${info.row}">${cellXml}</row>`
  const rows = [...xml.matchAll(/<row\b(?=[^>]*\br="(\d+)")[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g)]
  const after = rows.find((match) => Number(match[1]) > info.row)
  if (after && after.index !== undefined) {
    return xml.slice(0, after.index) + newRow + xml.slice(after.index)
  }
  const closing = xml.indexOf('</sheetData>')
  if (closing === -1) return null
  return `${xml.slice(0, closing)}${newRow}${xml.slice(closing)}`
}

function updateDimension(xml: string): string {
  const sheetData = /<sheetData\b[^>]*>([\s\S]*?)<\/sheetData>/.exec(xml)
  if (!sheetData) return xml
  let maxRow = 1
  let maxCol = 0
  const data = sheetData[1]!
  for (const match of data.matchAll(/<row\b[^>]*\br="(\d+)"/g)) {
    const row = Number(match[1])
    if (row > maxRow) maxRow = row
  }
  for (const match of data.matchAll(/<c\b[^>]*\br="([A-Z]{1,3})(\d+)"/g)) {
    const row = Number(match[2])
    if (row > maxRow) maxRow = row
    const col = colIndex(match[1]!)
    if (col > maxCol) maxCol = col
  }
  const dimension = /<dimension\b[^>]*\bref="([^"]+)"[^>]*\/>/.exec(xml)
  if (!dimension) return xml
  const start = (dimension[1]!.split(':')[0] ?? 'A1').toUpperCase()
  const startInfo = parseCellRef(start) ?? { col: 0, row: 1 }
  const endCol = colLetters(Math.max(startInfo.col, maxCol))
  const endRow = Math.max(startInfo.row, maxRow)
  const ref = `${colLetters(startInfo.col)}${startInfo.row}:${endCol}${endRow}`
  return xml.replace(dimension[0], `<dimension ref="${ref}"/>`)
}

function applyEditsToSheet(
  xml: string,
  edits: readonly XlsxCellEdit[],
): { xml: string; changed: number } | null {
  if (!xml.includes('<sheetData')) return null
  let next = xml.replace(/<sheetData\s*\/>/, '<sheetData></sheetData>')
  let changed = 0
  for (const edit of edits) {
    const info = parseCellRef(edit.ref)
    if (!info) return null
    const pattern = cellPattern(info.normalized)
    const existing = pattern.exec(next)
    const attrsRaw = existing ? (/^<c\b([^>]*?)\/?>/.exec(existing[0])?.[1] ?? '') : ''
    const cellXml = buildCellXml(info.normalized, attrsRaw, edit)
    if (!cellXml) return null
    if (existing) {
      next =
        next.slice(0, existing.index) + cellXml + next.slice(existing.index + existing[0].length)
    } else {
      const inserted = insertCellIntoSheet(next, info.normalized, cellXml)
      if (!inserted) return null
      next = inserted
    }
    changed += 1
  }
  return { xml: updateDimension(next), changed }
}

/** 写入公式时把缓存值写成 0，并让 Excel/WPS 打开后立刻重算所有公式。 */
function markFullCalcOnLoad(xml: string): string {
  const calcPr = /<calcPr\b[^>]*\/>/.exec(xml)
  if (calcPr) {
    const tag = calcPr[0].includes('fullCalcOnLoad=')
      ? calcPr[0].replace(/fullCalcOnLoad="[^"]*"/, 'fullCalcOnLoad="1"')
      : calcPr[0].replace(/<calcPr\b/, '<calcPr fullCalcOnLoad="1"')
    return xml.replace(calcPr[0], tag)
  }
  return xml.includes('</workbook>')
    ? xml.replace('</workbook>', '<calcPr fullCalcOnLoad="1"/></workbook>')
    : xml
}

/** 把若干单元格修改写回 xlsx 字节；只动目标工作表 XML，其余内容原样保留。 */
export async function patchXlsxCells(
  data: Uint8Array,
  edits: readonly XlsxCellEdit[],
): Promise<XlsxPatchResult> {
  if (edits.length === 0) return { bytes: data, changedCells: 0 }

  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { bytes: null, reason: 'not-xlsx' }
  }
  if (!zip.file('xl/workbook.xml')) return { bytes: null, reason: 'no-workbook' }
  const sheetPaths = await resolveSheetPaths(zip)
  if (!sheetPaths) return { bytes: null, reason: 'no-workbook' }

  const grouped = new Map<string, XlsxCellEdit[]>()
  let hasFormula = false
  for (const edit of edits) {
    const info = parseCellRef(edit.ref)
    if (!info) return { bytes: null, reason: 'invalid-cell' }
    if (edit.kind === 'formula') hasFormula = true
    const path = sheetPaths.get(edit.sheet)
    if (!path) return { bytes: null, reason: 'no-sheet' }
    const list = grouped.get(path) ?? []
    list.push({ ...edit, ref: info.normalized })
    grouped.set(path, list)
  }

  try {
    for (const [path, list] of grouped) {
      const entry = zip.file(path)
      if (!entry) return { bytes: null, reason: 'no-sheet' }
      const xml = await entry.async('string')
      const result = applyEditsToSheet(xml, list)
      if (!result) return { bytes: null, reason: 'invalid-sheet' }
      zip.file(path, result.xml)
    }
    if (hasFormula) {
      const workbook = await zip.file('xl/workbook.xml')?.async('string')
      if (workbook) zip.file('xl/workbook.xml', markFullCalcOnLoad(workbook))
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedCells: edits.length }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

// ---------------------------------------------------------------- 样式 / 合并 / 工作表结构 ----

export type XlsxBorderLineStyle = 'thin' | 'medium' | 'thick' | 'dashed' | 'dotted' | 'double'

export interface XlsxBorderSide {
  readonly style: XlsxBorderLineStyle
  readonly color: string
}

export interface XlsxBorderSides {
  readonly top?: XlsxBorderSide
  readonly right?: XlsxBorderSide
  readonly bottom?: XlsxBorderSide
  readonly left?: XlsxBorderSide
}

export interface XlsxStylePatch {
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
  readonly strike?: boolean
  readonly fontSize?: number
  readonly fontFamily?: string | null
  readonly color?: string | null
  readonly fill?: string | null
  readonly align?: 'left' | 'center' | 'right' | 'justify' | null
  readonly vertical?: 'top' | 'center' | 'bottom' | null
  readonly wrap?: boolean
  /** 单元格文字缩进级别（0–3，0 或 null 表示取消缩进）。 */
  readonly indent?: number | null
  /** 单元格文字旋转角度（-90–90 度，正数逆时针；0 或 null 表示水平）。 */
  readonly rotation?: number | null
  readonly numFmt?: string | null
  /** 传入四边完整边框集合即整体替换四边；传 null 清空全部边线。 */
  readonly borders?: XlsxBorderSides | null
}

export interface XlsxCellStyleEdit {
  readonly sheet: string
  readonly ref: string
  readonly patch: XlsxStylePatch
}

export interface XlsxMergeEdit {
  readonly sheet: string
  /** 整张表最终的合并区域列表，为空表示取消该表全部合并。 */
  readonly merges: readonly string[]
}

export interface XlsxSheetSizeEdit {
  readonly sheet: string
  /** 列宽像素值，键为从 0 开始的绝对列号。 */
  readonly colWidths: Readonly<Record<number, number>>
  /** 行高像素值，键为从 1 开始的绝对行号。 */
  readonly rowHeights: Readonly<Record<number, number>>
  /** 冻结行数与列数；未传时保持原文件冻结窗格不变。 */
  readonly frozenRows?: number
  readonly frozenCols?: number
  /** 自动筛选区域；未传时保持原状态，空串/null 表示关闭筛选。 */
  readonly autoFilter?: string | null
}

export type XlsxConditionalKind =
  'greaterThan' | 'lessThan' | 'between' | 'equal' | 'contains' | 'duplicate'

export interface XlsxConditionalRule {
  readonly range: string
  readonly kind: XlsxConditionalKind
  readonly value?: string
  readonly value2?: string
  readonly fill: string
  readonly color?: string
}

export type XlsxDataValidationType =
  | 'list'
  | 'whole'
  | 'decimal'
  | 'textLength'
  | 'date'
  | 'time'
  | 'custom'
export type XlsxDataValidationOperator =
  | 'between'
  | 'notBetween'
  | 'equal'
  | 'notEqual'
  | 'greaterThan'
  | 'lessThan'
  | 'greaterThanOrEqual'
  | 'lessThanOrEqual'

/** 出错时 Excel 的处理级别：stop 拒绝录入（默认），warning/information 仅提示、仍允许录入。 */
export type XlsxDataValidationErrorStyle = 'stop' | 'warning' | 'information'

export interface XlsxDataValidationRule {
  readonly range: string
  readonly type: XlsxDataValidationType
  readonly operator?: XlsxDataValidationOperator
  readonly formula1: string
  readonly formula2?: string
  readonly allowBlank?: boolean
  readonly prompt?: string
  readonly errorStyle?: XlsxDataValidationErrorStyle
}

/** 数据验证录入校验原因码：机器可读，各端映射为本地化提示；options/min/max/target 供文案拼装。 */
export type XlsxDataValidationReason =
  | 'blank-required'
  | 'list'
  | 'not-number'
  | 'not-whole'
  | 'out-of-range'
  | 'length'
  | 'not-date'
  | 'not-time'
  | 'custom'

/** 自定义公式求值上下文：当前单元格位置（1 基行号、0 基列号）、所在表名与取值函数。 */
export interface XlsxDataValidationContext {
  readonly row: number
  readonly col: number
  readonly sheetName?: string
  readonly getCell: (sheet: string | undefined, ref: string) => XlsxComputedValue
}

export interface XlsxDataValidationCheck {
  readonly valid: boolean
  readonly reason?: XlsxDataValidationReason
  readonly operator?: XlsxDataValidationOperator
  readonly options?: readonly string[]
  readonly min?: string
  readonly max?: string
  readonly target?: string
}

function compareByValidationOperator(
  operator: XlsxDataValidationOperator,
  value: number,
  target: number,
  target2?: number,
): boolean {
  switch (operator) {
    case 'between': {
      if (target2 === undefined) return true
      const low = Math.min(target, target2)
      const high = Math.max(target, target2)
      return value >= low && value <= high
    }
    case 'notBetween': {
      if (target2 === undefined) return true
      const low = Math.min(target, target2)
      const high = Math.max(target, target2)
      return value < low || value > high
    }
    case 'equal':
      return value === target
    case 'notEqual':
      return value !== target
    case 'greaterThan':
      return value > target
    case 'lessThan':
      return value < target
    case 'greaterThanOrEqual':
      return value >= target
    case 'lessThanOrEqual':
      return value <= target
  }
}

// Excel 日期序列号基准：1970-01-01 对应序列号 25569（与本仓 DATE/YEAR 等函数口径一致）。
const XLSX_DATE_EPOCH_SERIAL = 25569

function xlsxSerialToEpochMs(serial: number): number {
  return Math.round((serial - XLSX_DATE_EPOCH_SERIAL) * 86400000)
}

/** 解析日期录入：支持序列号与 2024-01-15 / 2024/1/15 等常见写法；不可解析返回 null。 */
function parseValidationDate(raw: string): number | null {
  const text = raw.trim()
  if (!text) return null
  const numeric = Number(text.replace(/,/g, ''))
  if (Number.isFinite(numeric)) {
    const ms = xlsxSerialToEpochMs(numeric)
    return Number.isFinite(ms) ? ms : null
  }
  const parsed = Date.parse(text)
  return Number.isFinite(parsed) ? parsed : null
}

/** 解析时间录入：支持 HH:MM[:SS] 与时间序列号；返回当日分钟数，不可解析返回 null。 */
function parseValidationTime(raw: string): number | null {
  const text = raw.trim()
  if (!text) return null
  const numeric = Number(text)
  if (Number.isFinite(numeric)) {
    return Math.round((((numeric % 1) + 1) % 1) * 1440)
  }
  const match = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/.exec(text)
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  const second = Number(match[3] ?? 0)
  if (hour > 23 || minute > 59 || second > 59) return null
  return hour * 60 + minute
}

/**
 * 按已解析支持的规则类型（list / whole / decimal / textLength / date / time）校验录入值；
 * 未建模的规则类型不拦截（valid=true），规则阈值无法解析时保守放行，避免误挡正常录入。
 */
export function evaluateXlsxDataValidation(
  rule: XlsxDataValidationRule,
  raw: string,
  context?: XlsxDataValidationContext,
): XlsxDataValidationCheck {
  const value = (raw ?? '').trim()
  if (value === '') {
    return rule.allowBlank === false ? { valid: false, reason: 'blank-required' } : { valid: true }
  }
  if (rule.type === 'custom') {
    const formula = rule.formula1.trim().replace(/^=/, '')
    if (!formula || !context) return { valid: true }
    const first = (rule.range.split(':')[0] ?? '').trim()
    const start = /^\$?([A-Za-z]{1,3})\$?([1-9]\d*)$/.exec(first)
    if (!start) return { valid: true }
    const startCol = colIndex(start[1]!.toUpperCase())
    const startRow = Number(start[2])
    if (!Number.isFinite(startRow) || startCol < 0) return { valid: true }
    let shifted: string
    try {
      shifted = shiftXlsxFormulaRefs(formula, context.row - startRow, context.col - startCol)
    } catch {
      return { valid: true }
    }
    let result: XlsxComputedValue
    try {
      result = evaluateXlsxFormula(shifted, {
        getCell: context.getCell,
        ...(context.sheetName ? { defaultSheet: context.sheetName } : {}),
      })
    } catch {
      return { valid: true }
    }
    if (result === true) return { valid: true }
    if (result === false || result === null) {
      return { valid: false, reason: 'custom', target: rule.formula1 }
    }
    if (typeof result === 'number') {
      return result !== 0
        ? { valid: true }
        : { valid: false, reason: 'custom', target: rule.formula1 }
    }
    if (typeof result === 'string' && isXlsxError(result)) {
      return { valid: false, reason: 'custom', target: rule.formula1 }
    }
    return { valid: true }
  }
  if (rule.type === 'list') {
    const options = rule.formula1
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item !== '')
    const matched = options.includes(value)
    return matched ? { valid: true } : { valid: false, reason: 'list', options }
  }
  if (rule.type === 'textLength') {
    const target = Number(rule.formula1)
    if (!Number.isFinite(target)) return { valid: true }
    const target2 = rule.formula2 !== undefined ? Number(rule.formula2) : undefined
    if (target2 !== undefined && !Number.isFinite(target2)) return { valid: true }
    const operator = rule.operator
    const ok = operator
      ? compareByValidationOperator(operator, value.length, target, target2)
      : true
    return ok
      ? { valid: true }
      : {
          valid: false,
          reason: 'length',
          operator,
          min: rule.formula1,
          max: rule.formula2,
          target: rule.formula1,
        }
  }
  if (rule.type === 'date') {
    const inputMs = parseValidationDate(value)
    if (inputMs === null) return { valid: false, reason: 'not-date' }
    const targetMs = parseValidationDate(rule.formula1)
    if (targetMs === null) return { valid: true }
    const target2Ms = rule.formula2 !== undefined ? parseValidationDate(rule.formula2) : undefined
    if (target2Ms !== undefined && target2Ms === null) return { valid: true }
    const operator = rule.operator
    const ok = operator
      ? compareByValidationOperator(operator, inputMs, targetMs, target2Ms ?? undefined)
      : true
    return ok
      ? { valid: true }
      : {
          valid: false,
          reason: 'out-of-range',
          operator,
          min: rule.formula1,
          max: rule.formula2,
          target: rule.formula1,
        }
  }
  if (rule.type === 'time') {
    const inputMin = parseValidationTime(value)
    if (inputMin === null) return { valid: false, reason: 'not-time' }
    const targetMin = parseValidationTime(rule.formula1)
    if (targetMin === null) return { valid: true }
    const target2Min = rule.formula2 !== undefined ? parseValidationTime(rule.formula2) : undefined
    if (target2Min !== undefined && target2Min === null) return { valid: true }
    const operator = rule.operator
    const ok = operator
      ? compareByValidationOperator(operator, inputMin, targetMin, target2Min ?? undefined)
      : true
    return ok
      ? { valid: true }
      : {
          valid: false,
          reason: 'out-of-range',
          operator,
          min: rule.formula1,
          max: rule.formula2,
          target: rule.formula1,
        }
  }
  const num = Number(value)
  if (!Number.isFinite(num)) return { valid: false, reason: 'not-number' }
  if (rule.type === 'whole' && !Number.isInteger(num)) {
    return { valid: false, reason: 'not-whole' }
  }
  const target = Number(rule.formula1)
  if (!Number.isFinite(target)) return { valid: true }
  const target2 = rule.formula2 !== undefined ? Number(rule.formula2) : undefined
  if (target2 !== undefined && !Number.isFinite(target2)) return { valid: true }
  const operator = rule.operator
  const ok = operator ? compareByValidationOperator(operator, num, target, target2) : true
  return ok
    ? { valid: true }
    : {
        valid: false,
        reason: 'out-of-range',
        operator,
        min: rule.formula1,
        max: rule.formula2,
        target: rule.formula1,
      }
}

export type XlsxSparklineType = 'line' | 'column' | 'winLoss'

/** 单元格内迷你图：range 为同表数据源区域（如 B2:F2），target 为承载它的单元格（如 G2）。 */
export interface XlsxSparklineRule {
  readonly range: string
  readonly target: string
  readonly type?: XlsxSparklineType
  readonly color?: string
}

export interface XlsxSheetFeatureEdit {
  readonly sheet: string
  readonly hiddenRows?: readonly number[]
  readonly hiddenCols?: readonly number[]
  readonly protected?: boolean
  readonly conditionalFormats?: readonly XlsxConditionalRule[]
  readonly dataValidations?: readonly XlsxDataValidationRule[]
  readonly sparklines?: readonly XlsxSparklineRule[]
  readonly hyperlinks?: Readonly<Record<string, string>>
  /** 工作表标签颜色（十六进制颜色）；null 表示清除标签颜色。 */
  readonly tabColor?: string | null
}

export interface XlsxSheetStructureEdit {
  readonly rename?: ReadonlyArray<{ readonly from: string; readonly to: string }>
  readonly add?: readonly string[]
  readonly delete?: readonly string[]
  /** 最终工作表顺序；省略时保持原顺序，新增表追加在末尾。 */
  readonly order?: readonly string[]
  /** 工作表可见性；键为最终工作表名，true 隐藏、false 取消隐藏。 */
  readonly hidden?: Readonly<Record<string, boolean>>
}

export interface XlsxStructurePatchResult extends XlsxPatchResult {
  readonly changedSheets?: number
}

interface XlsxNumFmtEntry {
  readonly id: number
  readonly code: string
}

interface XlsxStylesState {
  fonts: string[]
  fills: string[]
  borders: string[]
  cellXfs: string[]
  numFmts: XlsxNumFmtEntry[]
  nextNumFmtId: number
  dxfs: string[]
}

const DEFAULT_FONT_XML = '<font><sz val="12"/><color theme="1"/><name val="HarmonyOS Sans SC"/></font>'
const NONE_FILL_XML = '<fill><patternFill patternType="none"/></fill>'
const DEFAULT_BORDER_XML = '<border><left/><right/><top/><bottom/><diagonal/></border>'
const DEFAULT_XF_XML = '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'

function findContainer(
  xml: string,
  tag: string,
): { start: number; end: number; openTag: string; inner: string } | null {
  const re = new RegExp(`<${tag}\\b[^>]*?(?:\\/>|>[\\s\\S]*?<\\/${tag}>)`)
  const match = re.exec(xml)
  if (!match) return null
  const token = match[0]
  const gt = token.indexOf('>')
  const selfClosing = token[gt - 1] === '/'
  const openTag = token.slice(0, gt + 1)
  const inner = selfClosing ? '' : token.slice(gt + 1, token.length - `</${tag}>`.length)
  return { start: match.index, end: match.index + token.length, openTag, inner }
}

function childTokens(inner: string, tag: string): string[] {
  const re = new RegExp(`<${tag}\\b[^>]*?(?:\\/>|>[\\s\\S]*?<\\/${tag}>)`, 'g')
  return [...inner.matchAll(re)].map((match) => match[0])
}

function withContainerCount(openTag: string, count: number): string {
  const head = openTag.replace(/\/>$/, '>')
  if (/\bcount="\d*"/.test(head)) return head.replace(/\bcount="\d*"/, `count="${count}"`)
  return head.replace(/>$/, ` count="${count}">`)
}

function upsertContainer(
  xml: string,
  tag: string,
  items: readonly string[],
  insertBefore: readonly string[],
): string {
  const existing = findContainer(xml, tag)
  const block = `${withContainerCount(existing?.openTag ?? `<${tag}>`, items.length)}${items.join('')}</${tag}>`
  if (existing) {
    return xml.slice(0, existing.start) + block + xml.slice(existing.end)
  }
  let position = xml.length
  for (const before of insertBefore) {
    const index = xml.indexOf(`<${before}`)
    if (index >= 0 && index < position) position = index
  }
  if (position === xml.length) {
    const close = xml.lastIndexOf('</styleSheet')
    if (close >= 0) position = close
  }
  return xml.slice(0, position) + block + xml.slice(position)
}

function attrValue(attrs: string, name: string): string | undefined {
  const match = new RegExp(`\\s${name}="([^"]*)"`).exec(attrs)
  return match ? decodeXmlEntities(match[1]!) : undefined
}

function setAttrValue(attrs: string, name: string, value: string): string {
  const escaped = escapeXmlAttr(value)
  const re = new RegExp(`\\s${name}="[^"]*"`)
  if (re.test(attrs)) return attrs.replace(re, ` ${name}="${escaped}"`)
  return `${attrs} ${name}="${escaped}"`
}

function removeAttrValue(attrs: string, name: string): string {
  return attrs.replace(new RegExp(`\\s${name}="[^"]*"`), '')
}

function setOpenTagAttr(openTag: string, name: string, value: string): string {
  const selfClosing = openTag.endsWith('/>')
  const head = selfClosing ? openTag.slice(0, -2) : openTag.slice(0, -1)
  const nextHead = setAttrValue(head, name, value)
  return `${nextHead}${selfClosing ? '/>' : '>'}`
}

function normalizeColorInput(input: string | null | undefined): string | null | undefined {
  if (input === undefined) return undefined
  if (input === null || input.trim() === '' || input.trim() === 'none') return null
  const raw = input.trim().replace(/^#/, '')
  if (/^[0-9a-f]{6}$/i.test(raw)) return `FF${raw.toUpperCase()}`
  if (/^[0-9a-f]{8}$/i.test(raw)) return raw.toUpperCase()
  return undefined
}

function normalizeFontXml(fontXml: string): string {
  const trimmed = fontXml.trim()
  if (/^<font\b[^>]*\/>$/.test(trimmed)) return trimmed.replace(/\/>$/, '></font>')
  return trimmed || DEFAULT_FONT_XML
}

function modifyFontXml(baseFont: string, patch: XlsxStylePatch): string {
  let xml = normalizeFontXml(baseFont)
  const replaceChild = (tag: string, replacement: string | null): void => {
    xml = xml.replace(new RegExp(`<${tag}\\b[^>]*?(?:\\/>|>[\\s\\S]*?<\\/${tag}>)`, 'g'), '')
    if (replacement) xml = xml.replace('</font>', `${replacement}</font>`)
  }
  if (patch.bold !== undefined) replaceChild('b', patch.bold ? '<b/>' : null)
  if (patch.italic !== undefined) replaceChild('i', patch.italic ? '<i/>' : null)
  if (patch.underline !== undefined) replaceChild('u', patch.underline ? '<u/>' : null)
  if (patch.strike !== undefined) replaceChild('strike', patch.strike ? '<strike/>' : null)
  if (patch.fontSize !== undefined) {
    const size = Math.max(6, Math.min(72, Math.round(patch.fontSize)))
    replaceChild('sz', `<sz val="${size}"/>`)
    xml = xml.replace(/<szCs\b[^>]*\/>/g, '')
  }
  if (patch.fontFamily !== undefined) {
    const family = patch.fontFamily?.trim() || 'HarmonyOS Sans SC'
    replaceChild('name', `<name val="${escapeXmlAttr(family)}"/>`)
    xml = xml.replace(/<scheme\b[^>]*\/>/g, '')
  }
  const color = normalizeColorInput(patch.color)
  if (color !== undefined) {
    replaceChild('color', color === null ? null : `<color rgb="${color}"/>`)
  }
  return xml
}

function applyFillPatch(baseFill: string, fill: string | null | undefined): string {
  const color = normalizeColorInput(fill)
  if (color === undefined) return baseFill
  if (color === null) return NONE_FILL_XML
  return `<fill><patternFill patternType="solid"><fgColor rgb="${color}"/><bgColor indexed="64"/></patternFill></fill>`
}

/** 将 OOXML `textRotation`（0–90 逆时针，91–180 顺时针）解码成 -90–90 度。 */
export function decodeXlsxTextRotation(raw: unknown): number | undefined {
  const value = typeof raw === 'number' ? raw : Number(raw ?? NaN)
  if (!Number.isFinite(value)) return undefined
  const angle = Math.round(value)
  if (angle <= 0 || angle > 180) return undefined
  const degrees = angle <= 90 ? angle : 90 - angle
  return degrees === 0 ? undefined : degrees
}

function encodeXlsxTextRotation(rotation: number): number | null {
  if (!Number.isFinite(rotation)) return null
  const angle = Math.max(-90, Math.min(90, Math.round(rotation)))
  if (angle === 0) return null
  return angle < 0 ? 90 - angle : angle
}

function applyAlignmentPatch(inner: string, patch: XlsxStylePatch): string {
  if (
    patch.align === undefined &&
    patch.vertical === undefined &&
    patch.wrap === undefined &&
    patch.indent === undefined &&
    patch.rotation === undefined
  ) {
    return inner
  }
  const existingMatch = /<alignment\b([^>]*?)(?:\/>|>[\s\S]*?<\/alignment>)/.exec(inner)
  let attrs = existingMatch?.[1] ?? ''
  if (patch.align === null) attrs = removeAttrValue(attrs, 'horizontal')
  else if (patch.align !== undefined) attrs = setAttrValue(attrs, 'horizontal', patch.align)
  if (patch.vertical === null) attrs = removeAttrValue(attrs, 'vertical')
  else if (patch.vertical !== undefined) attrs = setAttrValue(attrs, 'vertical', patch.vertical)
  if (patch.wrap === true) attrs = setAttrValue(attrs, 'wrapText', '1')
  else if (patch.wrap === false) attrs = removeAttrValue(attrs, 'wrapText')
  if (patch.indent === null || patch.indent === 0) attrs = removeAttrValue(attrs, 'indent')
  else if (typeof patch.indent === 'number' && Number.isFinite(patch.indent)) {
    const level = Math.max(1, Math.min(3, Math.round(patch.indent)))
    attrs = setAttrValue(attrs, 'indent', String(level))
  }
  if (patch.rotation === null || patch.rotation === 0) {
    attrs = removeAttrValue(attrs, 'textRotation')
  } else if (typeof patch.rotation === 'number' && Number.isFinite(patch.rotation)) {
    const encoded = encodeXlsxTextRotation(patch.rotation)
    attrs =
      encoded === null
        ? removeAttrValue(attrs, 'textRotation')
        : setAttrValue(attrs, 'textRotation', String(encoded))
  }
  const cleaned = inner.replace(/<alignment\b[^>]*?(?:\/>|>[\s\S]*?<\/alignment>)/, '')
  return attrs.trim().length > 0 ? `${cleaned}<alignment${attrs}/>` : cleaned
}

function parseStylesState(xml: string): XlsxStylesState {
  const fontsContainer = findContainer(xml, 'fonts')
  const fillsContainer = findContainer(xml, 'fills')
  const bordersContainer = findContainer(xml, 'borders')
  const xfsContainer = findContainer(xml, 'cellXfs')
  const numFmtsContainer = findContainer(xml, 'numFmts')
  const dxfsContainer = findContainer(xml, 'dxfs')
  const fonts = fontsContainer ? childTokens(fontsContainer.inner, 'font') : []
  const fills = fillsContainer ? childTokens(fillsContainer.inner, 'fill') : []
  const borders = bordersContainer ? childTokens(bordersContainer.inner, 'border') : []
  const cellXfs = xfsContainer ? childTokens(xfsContainer.inner, 'xf') : []
  const numFmts: XlsxNumFmtEntry[] = []
  if (numFmtsContainer) {
    for (const token of childTokens(numFmtsContainer.inner, 'numFmt')) {
      const attrs = /^<numFmt\b([^>]*?)\/?>/.exec(token)?.[1] ?? ''
      const id = Number(attrValue(attrs, 'numFmtId') ?? '0')
      const code = attrValue(attrs, 'formatCode') ?? ''
      if (Number.isFinite(id)) numFmts.push({ id, code })
    }
  }
  const maxId = numFmts.reduce((max, item) => Math.max(max, item.id), 163)
  return {
    fonts: fonts.length > 0 ? fonts.map(normalizeFontXml) : [DEFAULT_FONT_XML],
    fills:
      fills.length > 0
        ? fills
        : [NONE_FILL_XML, '<fill><patternFill patternType="gray125"/></fill>'],
    borders: borders.length > 0 ? borders : [DEFAULT_BORDER_XML],
    cellXfs: cellXfs.length > 0 ? cellXfs : [DEFAULT_XF_XML],
    numFmts,
    nextNumFmtId: Math.max(164, maxId + 1),
    dxfs: dxfsContainer ? childTokens(dxfsContainer.inner, 'dxf') : [],
  }
}

function ensureNumFmt(state: XlsxStylesState, code: string): number {
  const existing = state.numFmts.find((item) => item.code === code)
  if (existing) return existing.id
  const id = state.nextNumFmtId
  state.nextNumFmtId += 1
  state.numFmts.push({ id, code })
  return id
}

const BORDER_EDGES = ['left', 'right', 'top', 'bottom'] as const

function normalizeBorderColor(color: string): string {
  const raw = color.trim().replace(/^#/, '')
  return /^[0-9a-f]{6}$/i.test(raw) ? `FF${raw.toUpperCase()}` : 'FF000000'
}

function normalizeBorderLineStyle(style: XlsxBorderLineStyle): XlsxBorderLineStyle {
  return style === 'medium' ||
    style === 'thick' ||
    style === 'dashed' ||
    style === 'dotted' ||
    style === 'double'
    ? style
    : 'thin'
}

/** 整体替换四边线，保留原边框的对角线与属性；未提供的边按无框线处理。 */
function applyBorderPatch(baseBorderXml: string, patch: XlsxBorderSides | null): string {
  const base = baseBorderXml.trim() || DEFAULT_BORDER_XML
  const baseAttrs = /^<border\b([^>]*?)\/?>/.exec(base)?.[1] ?? ''
  const diagonal = /<diagonal\b[^>]*?(?:\/>|>[\s\S]*?<\/diagonal>)/.exec(base)?.[0] ?? '<diagonal/>'
  const sides = BORDER_EDGES.map((edge) => {
    const side = patch?.[edge]
    if (!side) return `<${edge}/>`
    return `<${edge} style="${normalizeBorderLineStyle(side.style)}"><color rgb="${normalizeBorderColor(side.color)}"/></${edge}>`
  }).join('')
  return `<border${baseAttrs}>${sides}${diagonal}</border>`
}

function applyStylePatchToXf(
  state: XlsxStylesState,
  baseXfToken: string,
  patch: XlsxStylePatch,
): number {
  const parsed = /^<xf\b([^>]*?)(?:\/>|>([\s\S]*?)<\/xf>)$/.exec(baseXfToken.trim())
  let attrs = parsed?.[1] ?? ' numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"'
  let inner = parsed?.[2] ?? ''

  const wantsFont =
    patch.bold !== undefined ||
    patch.italic !== undefined ||
    patch.underline !== undefined ||
    patch.strike !== undefined ||
    patch.fontSize !== undefined ||
    patch.fontFamily !== undefined ||
    patch.color !== undefined
  if (wantsFont) {
    const baseFontId = Number(attrValue(attrs, 'fontId') ?? '0')
    const baseFont = state.fonts[baseFontId] ?? state.fonts[0]!
    const nextFont = modifyFontXml(baseFont, patch)
    let fontId = state.fonts.indexOf(nextFont)
    if (fontId < 0) {
      fontId = state.fonts.length
      state.fonts.push(nextFont)
    }
    attrs = setAttrValue(attrs, 'fontId', String(fontId))
    attrs = setAttrValue(attrs, 'applyFont', '1')
  }
  if (patch.fill !== undefined) {
    const baseFillId = Number(attrValue(attrs, 'fillId') ?? '0')
    const nextFill = applyFillPatch(state.fills[baseFillId] ?? NONE_FILL_XML, patch.fill)
    if (nextFill !== (state.fills[baseFillId] ?? NONE_FILL_XML)) {
      let fillId = state.fills.indexOf(nextFill)
      if (fillId < 0) {
        fillId = state.fills.length
        state.fills.push(nextFill)
      }
      attrs = setAttrValue(attrs, 'fillId', String(fillId))
      attrs = setAttrValue(attrs, 'applyFill', '1')
    }
  }
  if (patch.borders !== undefined) {
    const baseBorderId = Number(attrValue(attrs, 'borderId') ?? '0')
    const baseBorder = state.borders[baseBorderId] ?? DEFAULT_BORDER_XML
    const nextBorder = applyBorderPatch(baseBorder, patch.borders)
    if (nextBorder !== baseBorder) {
      let borderId = state.borders.indexOf(nextBorder)
      if (borderId < 0) {
        borderId = state.borders.length
        state.borders.push(nextBorder)
      }
      attrs = setAttrValue(attrs, 'borderId', String(borderId))
      attrs = setAttrValue(attrs, 'applyBorder', '1')
    }
  }
  if (
    patch.align !== undefined ||
    patch.vertical !== undefined ||
    patch.wrap !== undefined ||
    patch.indent !== undefined ||
    patch.rotation !== undefined
  ) {
    inner = applyAlignmentPatch(inner, patch)
    attrs = setAttrValue(attrs, 'applyAlignment', '1')
  }
  if (patch.numFmt !== undefined) {
    const formatId =
      patch.numFmt === null || patch.numFmt.trim() === '' ? 0 : ensureNumFmt(state, patch.numFmt)
    attrs = setAttrValue(attrs, 'numFmtId', String(formatId))
    attrs = setAttrValue(attrs, 'applyNumberFormat', '1')
  }
  const nextXf = inner.trim().length > 0 ? `<xf${attrs}>${inner}</xf>` : `<xf${attrs}/>`
  let index = state.cellXfs.indexOf(nextXf)
  if (index < 0) {
    index = state.cellXfs.length
    state.cellXfs.push(nextXf)
  }
  return index
}

function serializeStylesState(originalXml: string, state: XlsxStylesState): string {
  let xml = originalXml
  if (state.numFmts.length > 0) {
    const tokens = state.numFmts.map(
      (item) => `<numFmt numFmtId="${item.id}" formatCode="${escapeXmlAttr(item.code)}"/>`,
    )
    xml = upsertContainer(xml, 'numFmts', tokens, [
      'fonts',
      'fills',
      'borders',
      'cellStyleXfs',
      'cellXfs',
    ])
  }
  xml = upsertContainer(xml, 'fonts', state.fonts, ['fills', 'borders', 'cellStyleXfs', 'cellXfs'])
  xml = upsertContainer(xml, 'fills', state.fills, ['borders', 'cellStyleXfs', 'cellXfs'])
  xml = upsertContainer(xml, 'borders', state.borders, ['cellStyleXfs', 'cellXfs'])
  xml = upsertContainer(xml, 'cellXfs', state.cellXfs, ['cellStyles', 'dxfs', 'tableStyles'])
  if (state.dxfs.length > 0) {
    xml = upsertContainer(xml, 'dxfs', state.dxfs, ['tableStyles', 'colors', 'extLst'])
  }
  return xml
}

const MINIMAL_STYLES_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  `<fonts count="1">${DEFAULT_FONT_XML}</fonts>` +
  `<fills count="2">${NONE_FILL_XML}<fill><patternFill patternType="gray125"/></fill></fills>` +
  `<borders count="1">${DEFAULT_BORDER_XML}</borders>` +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  `<cellXfs count="1">${DEFAULT_XF_XML}</cellXfs>` +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '</styleSheet>'

function cellStyleIndexInXml(xml: string, ref: string): number {
  const existing = cellPattern(ref).exec(xml)
  if (!existing) return 0
  const openTag = /^<c\b[^>]*?\/?>/.exec(existing[0])?.[0] ?? ''
  const attrs = /^<c\b([^>]*?)\/?>/.exec(openTag)?.[1] ?? ''
  const value = Number(/\bs="(\d+)"/.exec(attrs)?.[1] ?? '0')
  return Number.isFinite(value) && value >= 0 ? value : 0
}

function setCellStyleInXml(xml: string, ref: string, styleIndex: number): string | null {
  const existing = cellPattern(ref).exec(xml)
  if (existing) {
    const token = existing[0]
    const gt = token.indexOf('>')
    const openTag = token.slice(0, gt + 1)
    const selfClosing = openTag.endsWith('/>')
    const nextOpen = setOpenTagAttr(openTag, 's', String(styleIndex))
    const nextToken = selfClosing
      ? nextOpen
      : `${nextOpen}${token.slice(gt + 1, token.length - '</c>'.length)}</c>`
    return xml.slice(0, existing.index) + nextToken + xml.slice(existing.index + token.length)
  }
  const inserted = insertCellIntoSheet(xml, ref, `<c r="${ref}" s="${styleIndex}"/>`)
  return inserted ? updateDimension(inserted) : null
}

/** 写回单元格样式：只给目标单元格分配/复用样式索引，原字体、填充、边框与其它工作表保留。 */
export async function patchXlsxCellStyles(
  data: Uint8Array,
  edits: readonly XlsxCellStyleEdit[],
): Promise<XlsxPatchResult> {
  if (edits.length === 0) return { bytes: data, changedCells: 0 }

  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { bytes: null, reason: 'not-xlsx' }
  }
  if (!zip.file('xl/workbook.xml')) return { bytes: null, reason: 'no-workbook' }
  const sheetPaths = await resolveSheetPaths(zip)
  if (!sheetPaths) return { bytes: null, reason: 'no-workbook' }

  const stylesEntry = zip.file('xl/styles.xml')
  const originalStyles = stylesEntry ? await stylesEntry.async('string') : MINIMAL_STYLES_XML
  const stylesState = parseStylesState(originalStyles)

  const grouped = new Map<string, Array<{ ref: string; patch: XlsxStylePatch }>>()
  for (const edit of edits) {
    const info = parseCellRef(edit.ref)
    if (!info) return { bytes: null, reason: 'invalid-cell' }
    const path = sheetPaths.get(edit.sheet)
    if (!path) return { bytes: null, reason: 'no-sheet' }
    const list = grouped.get(path) ?? []
    list.push({ ref: info.normalized, patch: edit.patch })
    grouped.set(path, list)
  }

  try {
    for (const [path, list] of grouped) {
      const entry = zip.file(path)
      if (!entry) return { bytes: null, reason: 'no-sheet' }
      let xml = await entry.async('string')
      for (const item of list) {
        const baseIndex = cellStyleIndexInXml(xml, item.ref)
        const baseXf = stylesState.cellXfs[baseIndex] ?? stylesState.cellXfs[0]!
        const nextIndex = applyStylePatchToXf(stylesState, baseXf, item.patch)
        const nextXml = setCellStyleInXml(xml, item.ref, nextIndex)
        if (!nextXml) return { bytes: null, reason: 'invalid-sheet' }
        xml = nextXml
      }
      zip.file(path, xml)
    }
    zip.file('xl/styles.xml', serializeStylesState(originalStyles, stylesState))
    if (!stylesEntry && !zip.file('xl/_rels/workbook.xml.rels')) {
      return { bytes: null, reason: 'no-workbook' }
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedCells: edits.length }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

function normalizeMergeRef(ref: string): string | null {
  const parts = ref.trim().toUpperCase().split(':')
  if (parts.length !== 2) return null
  const start = parseCellRef(parts[0]!)
  const end = parseCellRef(parts[1]!)
  if (!start || !end) return null
  const startCol = Math.min(start.col, end.col)
  const endCol = Math.max(start.col, end.col)
  const startRow = Math.min(start.row, end.row)
  const endRow = Math.max(start.row, end.row)
  if (startCol === endCol && startRow === endRow) return null
  return `${colLetters(startCol)}${startRow}:${colLetters(endCol)}${endRow}`
}

function replaceMergeCells(xml: string, merges: readonly string[]): string {
  const block =
    merges.length === 0
      ? ''
      : `<mergeCells count="${merges.length}">${merges
          .map((ref) => `<mergeCell ref="${ref}"/>`)
          .join('')}</mergeCells>`
  const existing = /<mergeCells\b[^>]*?(?:\/>|>[\s\S]*?<\/mergeCells>)/.exec(xml)
  if (existing) {
    return xml.slice(0, existing.index) + block + xml.slice(existing.index + existing[0].length)
  }
  if (!block) return xml
  const anchors = [
    '<phoneticPr',
    '<conditionalFormatting',
    '<dataValidations',
    '<hyperlinks',
    '<printOptions',
    '<pageMargins',
    '<pageSetup',
    '<headerFooter',
    '<rowBreaks',
    '<colBreaks',
    '<customProperties',
    '<cellWatches',
    '<ignoredErrors',
    '<smartTags',
    '<drawing',
    '<legacyDrawing',
    '<legacyDrawingHF',
    '<picture',
    '<oleObjects',
    '<controls',
    '<webPublishItems',
    '<tableParts',
    '<extLst',
    '</worksheet>',
  ]
  let position = -1
  for (const anchor of anchors) {
    const index = xml.indexOf(anchor)
    if (index >= 0 && (position < 0 || index < position)) position = index
  }
  if (position < 0) return xml
  return xml.slice(0, position) + block + xml.slice(position)
}

/** 写回每张表的合并单元格列表；传入空数组即取消该表全部合并。 */
export async function patchXlsxMerges(
  data: Uint8Array,
  edits: readonly XlsxMergeEdit[],
): Promise<XlsxPatchResult> {
  if (edits.length === 0) return { bytes: data, changedCells: 0 }

  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { bytes: null, reason: 'not-xlsx' }
  }
  if (!zip.file('xl/workbook.xml')) return { bytes: null, reason: 'no-workbook' }
  const sheetPaths = await resolveSheetPaths(zip)
  if (!sheetPaths) return { bytes: null, reason: 'no-workbook' }

  try {
    for (const edit of edits) {
      const path = sheetPaths.get(edit.sheet)
      if (!path) return { bytes: null, reason: 'no-sheet' }
      const normalized: string[] = []
      for (const ref of edit.merges) {
        const value = normalizeMergeRef(ref)
        if (!value && ref.trim().length > 0) return { bytes: null, reason: 'invalid-cell' }
        if (value && !normalized.includes(value)) normalized.push(value)
      }
      const entry = zip.file(path)
      if (!entry) return { bytes: null, reason: 'no-sheet' }
      const xml = await entry.async('string')
      zip.file(path, replaceMergeCells(xml, normalized))
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedCells: edits.length }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

interface WorkbookSheetRecord {
  readonly name: string
  readonly sheetId: string
  readonly rid: string
  readonly token: string
}

function validateSheetName(name: string, existing: ReadonlySet<string>, self?: string): boolean {
  const trimmed = name.trim()
  if (!trimmed || trimmed.length > 31) return false
  if (/[\\/?*[\]:]/.test(trimmed)) return false
  if (trimmed !== self && existing.has(trimmed.toLowerCase())) return false
  return true
}

function worksheetPathFromRel(rid: string, relsXml: string): string | null {
  for (const match of relsXml.matchAll(/<Relationship\b[^>]*?\/?>/g)) {
    const tag = match[0]
    if (attrRawValue(tag, 'Id') !== rid) continue
    const target = decodeXmlEntities(attrRawValue(tag, 'Target') ?? '')
    if (!target) return null
    return target.startsWith('/')
      ? normalizeZipPath(target.replace(/^\/+/, ''))
      : normalizeZipPath(`xl/${target}`)
  }
  return null
}

function attrRawValue(tag: string, name: string): string | undefined {
  return new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1]
}

function collectWorkbookSheets(workbookXml: string): WorkbookSheetRecord[] {
  const records: WorkbookSheetRecord[] = []
  for (const match of workbookXml.matchAll(/<sheet\b[^>]*?\/?>/g)) {
    const token = match[0]
    const attrText = /^<sheet\b([^>]*?)\/?>/.exec(token)?.[1] ?? ''
    const nameRaw = attrRawValue(attrText, 'name')
    const rid = attrRawValue(attrText, 'r:id')
    const sheetId = attrRawValue(attrText, 'sheetId') ?? ''
    if (!nameRaw || !rid) continue
    records.push({ name: decodeXmlEntities(nameRaw), sheetId, rid, token })
  }
  return records
}

/**
 * 写回工作表结构：改名、新增空白表、删除表。
 * 只改 workbook/rels/content-types 与对应 sheet 文件，不重建整本工作簿。
 */
export async function patchXlsxSheetStructure(
  data: Uint8Array,
  edit: XlsxSheetStructureEdit,
): Promise<XlsxStructurePatchResult> {
  const renames = edit.rename ?? []
  const adds = (edit.add ?? []).map((name) => name.trim())
  const deletes = (edit.delete ?? []).map((name) => name.trim())
  const order = (edit.order ?? []).map((name) => name.trim()).filter(Boolean)
  const hidden = edit.hidden ?? {}
  if (
    renames.length === 0 &&
    adds.length === 0 &&
    deletes.length === 0 &&
    order.length === 0 &&
    Object.keys(hidden).length === 0
  ) {
    return { bytes: data, changedSheets: 0 }
  }

  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { bytes: null, reason: 'not-xlsx' }
  }
  const workbookEntry = zip.file('xl/workbook.xml')
  const relsEntry = zip.file('xl/_rels/workbook.xml.rels')
  if (!workbookEntry || !relsEntry) return { bytes: null, reason: 'no-workbook' }
  const [workbookXml, relsXml] = await Promise.all([
    workbookEntry.async('string'),
    relsEntry.async('string'),
  ])
  const records = collectWorkbookSheets(workbookXml)
  if (records.length === 0) return { bytes: null, reason: 'no-workbook' }

  const deleteSet = new Set(deletes)
  const allNames = new Set(
    records.filter((item) => !deleteSet.has(item.name)).map((item) => item.name.toLowerCase()),
  )
  const effectiveRenames = renames.filter(
    (rename) => !deleteSet.has(rename.from) && records.some((item) => item.name === rename.from),
  )
  for (const rename of effectiveRenames) {
    if (!validateSheetName(rename.to, allNames, rename.from)) {
      return { bytes: null, reason: 'invalid-sheet-name' }
    }
    allNames.delete(rename.from.toLowerCase())
    allNames.add(rename.to.trim().toLowerCase())
  }
  for (const name of adds) {
    if (!validateSheetName(name, allNames)) {
      return { bytes: null, reason: 'invalid-sheet-name' }
    }
    allNames.add(name.toLowerCase())
  }
  for (const name of deletes) {
    if (!records.some((item) => item.name === name) && !renames.some((r) => r.from === name)) {
      return { bytes: null, reason: 'no-sheet' }
    }
  }
  const renameMap = new Map(effectiveRenames.map((item) => [item.from, item.to.trim()]))
  const remaining = records.filter((item) => !deletes.includes(item.name))
  if (remaining.length === 0) return { bytes: null, reason: 'last-sheet' }

  const nextRecords: WorkbookSheetRecord[] = []
  const removedRids = new Set<string>()
  for (const record of records) {
    if (deletes.includes(record.name)) {
      removedRids.add(record.rid)
      continue
    }
    const targetName = renameMap.get(record.name) ?? record.name
    const token =
      targetName === record.name ? record.token : setOpenTagAttr(record.token, 'name', targetName)
    nextRecords.push({ ...record, name: targetName, token })
  }

  const maxSheetId = records.reduce((max, item) => Math.max(max, Number(item.sheetId) || 0), 0)
  let nextSheetId = maxSheetId
  const maxRid = [...relsXml.matchAll(/\bId="rId(\d+)"/g)].reduce(
    (max, match) => Math.max(max, Number(match[1])),
    0,
  )
  let nextRidNumber = maxRid
  const existingSheetNumbers = Object.keys(zip.files)
    .map((path) => /^xl\/worksheets\/sheet(\d+)\.xml$/.exec(path)?.[1])
    .filter((value): value is string => !!value)
    .map(Number)
  let nextSheetNumber = existingSheetNumbers.reduce((max, value) => Math.max(max, value), 0)

  const newRelationships: string[] = []
  const newOverrides: string[] = []
  for (const name of adds) {
    nextSheetId += 1
    nextRidNumber += 1
    nextSheetNumber += 1
    const rid = `rId${nextRidNumber}`
    const fileName = `sheet${nextSheetNumber}.xml`
    const path = `xl/worksheets/${fileName}`
    const blankSheet =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<dimension ref="A1"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetData/></worksheet>'
    zip.file(path, blankSheet)
    nextRecords.push({
      name,
      sheetId: String(nextSheetId),
      rid,
      token: `<sheet name="${escapeXmlAttr(name)}" sheetId="${nextSheetId}" r:id="${rid}"/>`,
    })
    newRelationships.push(
      `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/${fileName}"/>`,
    )
    newOverrides.push(
      `<Override PartName="/xl/worksheets/${fileName}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
  }

  let orderedRecords = nextRecords
  if (order.length > 0) {
    const byName = new Map(nextRecords.map((item) => [item.name, item]))
    const picked: WorkbookSheetRecord[] = []
    const used = new Set<string>()
    for (const name of order) {
      const record = byName.get(name)
      if (!record || used.has(record.name)) continue
      picked.push(record)
      used.add(record.name)
    }
    for (const record of nextRecords) {
      if (!used.has(record.name)) picked.push(record)
    }
    orderedRecords = picked
  }
  let hiddenChanged = 0
  const hiddenNames = Object.keys(hidden)
  if (hiddenNames.length > 0) {
    const existingNames = new Set(orderedRecords.map((item) => item.name))
    for (const name of hiddenNames) {
      if (!existingNames.has(name)) return { bytes: null, reason: 'no-sheet' }
    }
    const nextHidden = hidden
    orderedRecords = orderedRecords.map((item) => {
      if (!(item.name in nextHidden)) return item
      hiddenChanged += 1
      if (nextHidden[item.name]) {
        return { ...item, token: setOpenTagAttr(item.token, 'state', 'hidden') }
      }
      return { ...item, token: item.token.replace(/\sstate="[^"]*"/, '') }
    })
    const visibleCount = orderedRecords.filter(
      (item) => !/\bstate="(?:hidden|veryHidden)"/.test(item.token),
    ).length
    if (visibleCount === 0) return { bytes: null, reason: 'last-sheet' }
  }
  const orderChanged = orderedRecords.some((item, index) => item !== nextRecords[index])

  const nextWorkbookXml = workbookXml.replace(
    /<sheets\b[^>]*>[\s\S]*?<\/sheets>/,
    `<sheets>${orderedRecords.map((item) => item.token).join('')}</sheets>`,
  )
  if (nextWorkbookXml === workbookXml && !workbookXml.includes('<sheets')) {
    return { bytes: null, reason: 'no-workbook' }
  }

  for (const record of records) {
    if (!deletes.includes(record.name)) continue
    const path = worksheetPathFromRel(record.rid, relsXml)
    if (path && zip.file(path)) zip.remove(path)
  }

  let nextRelsXml = relsXml
  for (const rid of removedRids) {
    nextRelsXml = nextRelsXml.replace(
      new RegExp(`<Relationship\\b[^>]*?\\bId="${rid}"[^>]*?\\/>`, 'g'),
      '',
    )
  }
  if (newRelationships.length > 0) {
    nextRelsXml = nextRelsXml.replace(
      '</Relationships>',
      `${newRelationships.join('')}</Relationships>`,
    )
  }

  const contentTypesEntry = zip.file('[Content_Types].xml')
  if (contentTypesEntry) {
    let contentTypesXml = await contentTypesEntry.async('string')
    for (const record of records) {
      if (!deletes.includes(record.name)) continue
      const path = worksheetPathFromRel(record.rid, relsXml)
      if (!path) continue
      contentTypesXml = contentTypesXml.replace(
        new RegExp(`<Override\\b[^>]*?PartName="/${path}"[^>]*?\\/>`, 'g'),
        '',
      )
    }
    if (newOverrides.length > 0) {
      contentTypesXml = contentTypesXml.replace('</Types>', `${newOverrides.join('')}</Types>`)
    }
    zip.file('[Content_Types].xml', contentTypesXml)
  }

  zip.file('xl/workbook.xml', nextWorkbookXml)
  zip.file('xl/_rels/workbook.xml.rels', nextRelsXml)

  try {
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return {
      bytes,
      changedSheets:
        effectiveRenames.length +
        adds.length +
        deletes.length +
        hiddenChanged +
        (orderChanged ? 1 : 0),
    }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

function readRowNumber(element: string): number | null {
  const openTag = /^<row\b[^>]*?>/.exec(element)?.[0]
  if (!openTag) return null
  const value = attrRawValue(openTag, 'r')
  const row = Number(value)
  return Number.isInteger(row) && row >= 1 ? row : null
}

function buildColsXml(colWidths: ReadonlyMap<number, number>): string {
  const entries = [...colWidths.entries()].sort((a, b) => a[0] - b[0])
  if (entries.length === 0) return ''
  const parts: string[] = []
  let start = entries[0]![0]
  let end = start
  let width = entries[0]![1]
  const flush = (): void => {
    parts.push(
      `<col min="${start + 1}" max="${end + 1}" width="${(width / 6).toFixed(2)}" customWidth="1"/>`,
    )
  }
  for (let i = 1; i < entries.length; i += 1) {
    const [col, value] = entries[i]!
    if (col === end + 1 && Math.abs(value - width) < 0.01) {
      end = col
      continue
    }
    flush()
    start = col
    end = col
    width = value
  }
  flush()
  return `<cols>${parts.join('')}</cols>`
}

function replaceColsXml(sheetXml: string, colWidths: ReadonlyMap<number, number>): string {
  const block = buildColsXml(colWidths)
  const existing = /<cols\b[^>]*?(?:\/>|>[\s\S]*?<\/cols>)/.exec(sheetXml)
  if (existing) {
    return (
      sheetXml.slice(0, existing.index) +
      block +
      sheetXml.slice(existing.index + existing[0].length)
    )
  }
  if (!block) return sheetXml
  if (sheetXml.includes('<sheetData')) {
    return sheetXml.replace('<sheetData', `${block}<sheetData`)
  }
  if (sheetXml.includes('</worksheet>')) {
    return sheetXml.replace('</worksheet>', `${block}</worksheet>`)
  }
  return sheetXml
}

function replaceRowHeightsXml(sheetXml: string, rowHeights: ReadonlyMap<number, number>): string {
  const fullMatch = /<sheetData\b[^>]*?(?:\/>|>[\s\S]*?<\/sheetData>)/.exec(sheetXml)
  if (!fullMatch) return sheetXml
  const element = fullMatch[0]
  const openEnd = element.indexOf('>') + 1
  const openTag = element.slice(0, openEnd)
  const selfClosing = /\/>$/.test(openTag)
  const inner = selfClosing ? '' : element.slice(openEnd, -'</sheetData>'.length)
  const existingRows = new Set<number>()
  let nextInner = inner.replace(/<row\b[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g, (rowElement) => {
    const rowNumber = readRowNumber(rowElement)
    if (rowNumber === null) return rowElement
    existingRows.add(rowNumber)
    const rowOpenEnd = rowElement.indexOf('>') + 1
    const open = rowElement.slice(0, rowOpenEnd)
    let nextOpen = open
    if (rowHeights.has(rowNumber)) {
      nextOpen = setOpenTagAttr(
        setOpenTagAttr(open, 'ht', (rowHeights.get(rowNumber)! * 0.75).toFixed(2)),
        'customHeight',
        '1',
      )
    } else if (/\s(?:ht|customHeight)=/.test(open)) {
      nextOpen = removeAttrValue(removeAttrValue(open, 'ht'), 'customHeight')
    }
    if (nextOpen === open) return rowElement
    return nextOpen + rowElement.slice(rowOpenEnd)
  })
  const missing = [...rowHeights.keys()]
    .filter((row) => !existingRows.has(row))
    .sort((a, b) => a - b)
  for (const row of missing) {
    const rowXml = `<row r="${row}" ht="${(rowHeights.get(row)! * 0.75).toFixed(2)}" customHeight="1"/>`
    const rowPattern = /<row\b[^>]*?\br="(\d+)"/g
    let inserted = false
    for (const rowMatch of nextInner.matchAll(rowPattern)) {
      if (Number(rowMatch[1]) > row) {
        nextInner = nextInner.slice(0, rowMatch.index) + rowXml + nextInner.slice(rowMatch.index)
        inserted = true
        break
      }
    }
    if (!inserted) nextInner += rowXml
  }
  if (selfClosing && nextInner.length === 0) return sheetXml
  const nextOpen = selfClosing ? openTag.replace(/\/>$/, '>') : openTag
  const replacement = `${nextOpen}${nextInner}</sheetData>`
  return (
    sheetXml.slice(0, fullMatch.index) +
    replacement +
    sheetXml.slice(fullMatch.index + element.length)
  )
}

function replaceFrozenPaneXml(sheetXml: string, frozenRows: number, frozenCols: number): string {
  const rows = Math.max(0, Math.min(100, Math.trunc(frozenRows) || 0))
  const cols = Math.max(0, Math.min(100, Math.trunc(frozenCols) || 0))
  const hasFreeze = rows > 0 || cols > 0
  const activePane = rows > 0 && cols > 0 ? 'bottomRight' : rows > 0 ? 'bottomLeft' : 'topRight'
  const pane = hasFreeze
    ? `<pane${cols > 0 ? ` xSplit="${cols}"` : ''}${rows > 0 ? ` ySplit="${rows}"` : ''} topLeftCell="${colLetters(cols)}${rows + 1}" activePane="${activePane}" state="frozen"/>`
    : ''
  const viewsMatch = /<sheetViews\b[^>]*>([\s\S]*?)<\/sheetViews>/.exec(sheetXml)
  if (!viewsMatch) {
    if (!pane) return sheetXml
    const block = `<sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews>`
    let position = sheetXml.length
    for (const tag of ['<sheetFormatPr', '<cols', '<sheetData']) {
      const index = sheetXml.indexOf(tag)
      if (index >= 0 && index < position) position = index
    }
    if (position === sheetXml.length) {
      const close = sheetXml.lastIndexOf('</worksheet>')
      if (close >= 0) position = close
    }
    return sheetXml.slice(0, position) + block + sheetXml.slice(position)
  }
  const inner = viewsMatch[1] ?? ''
  let nextInner = inner
  const selfClosing = /<sheetView\b([^>]*)\/>/.exec(inner)
  if (selfClosing) {
    if (!hasFreeze && !/\bpane\b/.test(inner)) return sheetXml
    nextInner = inner.replace(selfClosing[0], `<sheetView${selfClosing[1]}>${pane}</sheetView>`)
  } else {
    const open = /<sheetView\b[^>]*>/.exec(inner)
    const close = inner.lastIndexOf('</sheetView>')
    if (!open || close < 0) return sheetXml
    const inside = inner.slice(open.index + open[0].length, close).replace(/<pane\b[^>]*?\/>/g, '')
    nextInner = inner.slice(0, open.index) + open[0] + pane + inside + inner.slice(close)
  }
  const openTag = viewsMatch[0].slice(0, viewsMatch[0].indexOf('>') + 1)
  const block = `${openTag}${nextInner}</sheetViews>`
  return (
    sheetXml.slice(0, viewsMatch.index) +
    block +
    sheetXml.slice(viewsMatch.index + viewsMatch[0].length)
  )
}

function normalizeAutoFilterRef(raw: string | null | undefined): string | null {
  const value = raw?.trim().toUpperCase()
  if (!value) return null
  return /^[A-Z]{1,3}\d+(?::[A-Z]{1,3}\d+)?$/.test(value) ? value : null
}

function replaceAutoFilterXml(sheetXml: string, autoFilterRef: string | null): string {
  const cleaned = sheetXml.replace(
    /<autoFilter\b[^>]*\/>|<autoFilter\b[^>]*>[\s\S]*?<\/autoFilter>/g,
    '',
  )
  if (!autoFilterRef) return cleaned
  const element = `<autoFilter ref="${autoFilterRef}"/>`
  const sheetDataClose = cleaned.lastIndexOf('</sheetData>')
  if (sheetDataClose >= 0) {
    const position = sheetDataClose + '</sheetData>'.length
    return cleaned.slice(0, position) + element + cleaned.slice(position)
  }
  const worksheetClose = cleaned.lastIndexOf('</worksheet>')
  if (worksheetClose < 0) return cleaned
  return cleaned.slice(0, worksheetClose) + element + cleaned.slice(worksheetClose)
}

function normalizeFeatureRange(raw: string): string | null {
  const value = raw.trim().toUpperCase()
  if (/^[A-Z]{1,3}[1-9]\d*$/.test(value)) return value
  if (/^[A-Z]{1,3}[1-9]\d*:[A-Z]{1,3}[1-9]\d*$/.test(value)) return value
  return null
}

function featureRangeTopLeft(range: string): string {
  return range.split(':')[0] ?? range
}

function ensureDxf(state: XlsxStylesState, fill: string, color?: string): number {
  const fillColor = normalizeColorInput(fill)
  if (!fillColor) return 0
  const fontColor = normalizeColorInput(color)
  const fontXml = fontColor
    ? `<font><color rgb="${fontColor}"/></font>`
    : '<font><color rgb="FF111827"/></font>'
  const dxf = `<dxf>${fontXml}<fill><patternFill patternType="solid"><fgColor rgb="${fillColor}"/><bgColor indexed="64"/></patternFill></fill></dxf>`
  const existing = state.dxfs.indexOf(dxf)
  if (existing >= 0) return existing
  const index = state.dxfs.length
  state.dxfs.push(dxf)
  return index
}

function buildConditionalFormattingXml(
  rules: readonly XlsxConditionalRule[],
  state: XlsxStylesState,
  startPriority: number,
): { xml: string; nextPriority: number; valid: boolean } {
  if (rules.length === 0) return { xml: '', nextPriority: startPriority, valid: true }
  const byRange = new Map<string, string[]>()
  let priority = startPriority
  for (const rule of rules) {
    const range = normalizeFeatureRange(rule.range)
    if (!range) return { xml: '', nextPriority: priority, valid: false }
    const dxfId = ensureDxf(state, rule.fill, rule.color)
    const value = rule.value?.trim() ?? ''
    const value2 = rule.value2?.trim() ?? ''
    let cfRule = ''
    if (rule.kind === 'duplicate') {
      cfRule = `<cfRule type="duplicateValues" dxfId="${dxfId}" priority="${priority}"/>`
    } else if (rule.kind === 'contains') {
      if (!value) return { xml: '', nextPriority: priority, valid: false }
      const topLeft = featureRangeTopLeft(range)
      const formula = `NOT(ISERROR(SEARCH("${value.replace(/"/g, '""')}",${topLeft})))`
      cfRule = `<cfRule type="containsText" dxfId="${dxfId}" priority="${priority}" operator="containsText" text="${escapeXmlAttr(value)}"><formula>${escapeXmlText(formula)}</formula></cfRule>`
    } else if (rule.kind === 'between') {
      if (
        !value ||
        !value2 ||
        !Number.isFinite(Number(value)) ||
        !Number.isFinite(Number(value2))
      ) {
        return { xml: '', nextPriority: priority, valid: false }
      }
      cfRule = `<cfRule type="cellIs" dxfId="${dxfId}" priority="${priority}" operator="between"><formula>${escapeXmlText(value)}</formula><formula>${escapeXmlText(value2)}</formula></cfRule>`
    } else {
      if (!value) return { xml: '', nextPriority: priority, valid: false }
      const operator =
        rule.kind === 'greaterThan'
          ? 'greaterThan'
          : rule.kind === 'lessThan'
            ? 'lessThan'
            : 'equal'
      const numeric = rule.kind !== 'equal' && Number.isFinite(Number(value))
      const formula = numeric || rule.kind !== 'equal' ? value : `"${value.replace(/"/g, '""')}"`
      cfRule = `<cfRule type="cellIs" dxfId="${dxfId}" priority="${priority}" operator="${operator}"><formula>${escapeXmlText(formula)}</formula></cfRule>`
    }
    const list = byRange.get(range) ?? []
    list.push(cfRule)
    byRange.set(range, list)
    priority += 1
  }
  const xml = [...byRange.entries()]
    .map(
      ([range, items]) =>
        `<conditionalFormatting sqref="${range}">${items.join('')}</conditionalFormatting>`,
    )
    .join('')
  return { xml, nextPriority: priority, valid: true }
}

function buildDataValidationsXml(rules: readonly XlsxDataValidationRule[]): {
  xml: string
  valid: boolean
} {
  if (rules.length === 0) return { xml: '', valid: true }
  const items: string[] = []
  for (const rule of rules) {
    const range = normalizeFeatureRange(rule.range)
    if (!range || !rule.formula1.trim()) return { xml: '', valid: false }
    const operator = rule.operator ?? 'between'
    const isRangeOp = operator === 'between' || operator === 'notBetween'
    if (
      (rule.type === 'whole' ||
        rule.type === 'decimal' ||
        rule.type === 'textLength' ||
        rule.type === 'date' ||
        rule.type === 'time') &&
      isRangeOp &&
      !rule.formula2?.trim()
    ) {
      return { xml: '', valid: false }
    }
    const attrs = [
      `type="${rule.type}"`,
      rule.type === 'list' || rule.type === 'custom' ? '' : `operator="${operator}"`,
      rule.allowBlank === false ? '' : 'allowBlank="1"',
      'showErrorMessage="1"',
      rule.errorStyle === 'warning' || rule.errorStyle === 'information'
        ? `errorStyle="${rule.errorStyle}"`
        : '',
      rule.prompt ? 'showInputMessage="1"' : '',
      rule.prompt ? `prompt="${escapeXmlAttr(rule.prompt)}"` : '',
      `sqref="${range}"`,
    ]
      .filter(Boolean)
      .join(' ')
    const formula1 =
      rule.type === 'list' && !rule.formula1.trim().startsWith('"')
        ? `"${rule.formula1.trim().replace(/"/g, '""')}"`
        : rule.formula1.trim()
    const formula2 = rule.formula2?.trim()
    items.push(
      `<dataValidation ${attrs}><formula1>${escapeXmlText(formula1)}</formula1>${
        isRangeOp && formula2 ? `<formula2>${escapeXmlText(formula2)}</formula2>` : ''
      }</dataValidation>`,
    )
  }
  return {
    xml: `<dataValidations count="${items.length}">${items.join('')}</dataValidations>`,
    valid: true,
  }
}

function updateColsHiddenXml(sheetXml: string, hiddenCols: ReadonlySet<number>): string {
  const existing = /<cols\b[^>]*?(?:\/>|>[\s\S]*?<\/cols>)/.exec(sheetXml)
  const tokens: string[] = []
  const covered = new Set<number>()
  if (existing) {
    for (const token of childTokens(existing[0], 'col')) {
      const attrs = /^<col\b([^>]*?)\/?>/.exec(token)?.[1] ?? ''
      const min = Number(attrValue(attrs, 'min') ?? '0')
      const max = Number(attrValue(attrs, 'max') ?? '0')
      if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min) continue
      const baseAttrs = removeAttrValue(removeAttrValue(attrs, 'min'), 'max')
      const cleanAttrs = removeAttrValue(baseAttrs, 'hidden').trim()
      const breakpoints = new Set<number>([min, max + 1])
      for (const col of hiddenCols) {
        const abs = col + 1
        if (abs >= min && abs <= max) {
          breakpoints.add(abs)
          breakpoints.add(abs + 1)
        }
      }
      const points = [...breakpoints].sort((a, b) => a - b)
      for (let i = 0; i < points.length - 1; i += 1) {
        const start = points[i]!
        const endExclusive = points[i + 1]!
        if (start >= endExclusive) continue
        const end = endExclusive - 1
        const hidden = end === start && hiddenCols.has(start - 1)
        if (end === start) covered.add(start - 1)
        const hiddenAttr = hidden ? ' hidden="1"' : ''
        const attrPart = cleanAttrs ? ` ${cleanAttrs}` : ''
        tokens.push(`<col min="${start}" max="${end}"${attrPart}${hiddenAttr}/>`)
      }
    }
  }
  for (const col of [...hiddenCols].sort((a, b) => a - b)) {
    if (col < 0 || covered.has(col)) continue
    tokens.push(`<col min="${col + 1}" max="${col + 1}" hidden="1"/>`)
  }
  const block = tokens.length > 0 ? `<cols>${tokens.join('')}</cols>` : ''
  if (existing) {
    return (
      sheetXml.slice(0, existing.index) +
      block +
      sheetXml.slice(existing.index + existing[0].length)
    )
  }
  if (!block) return sheetXml
  if (sheetXml.includes('<sheetData')) return sheetXml.replace('<sheetData', `${block}<sheetData`)
  return sheetXml.includes('</worksheet>')
    ? sheetXml.replace('</worksheet>', `${block}</worksheet>`)
    : sheetXml
}

function updateRowsHiddenXml(sheetXml: string, hiddenRows: ReadonlySet<number>): string {
  const fullMatch = /<sheetData\b[^>]*?(?:\/>|>[\s\S]*?<\/sheetData>)/.exec(sheetXml)
  if (!fullMatch) return sheetXml
  const element = fullMatch[0]
  const openEnd = element.indexOf('>') + 1
  const openTag = element.slice(0, openEnd)
  const selfClosing = /\/>\s*$/.test(openTag)
  const inner = selfClosing ? '' : element.slice(openEnd, -'</sheetData>'.length)
  const seen = new Set<number>()
  let nextInner = inner.replace(/<row\b[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g, (rowEl) => {
    const open = /^<row\b[^>]*?\/?>/.exec(rowEl)?.[0]
    if (!open) return rowEl
    const rowNumber = Number(/\br="(\d+)"/.exec(open)?.[1] ?? 'NaN')
    if (!Number.isInteger(rowNumber) || rowNumber < 1) return rowEl
    seen.add(rowNumber)
    const hidden = hiddenRows.has(rowNumber)
    const headEnd = rowEl.startsWith(open) ? open.length : open.length
    const rest = rowEl.slice(headEnd)
    const openWithHidden = hidden
      ? setOpenTagAttr(open, 'hidden', '1')
      : removeAttrValue(open, 'hidden')
    return openWithHidden + rest
  })
  for (const row of [...hiddenRows].sort((a, b) => a - b)) {
    if (row < 1 || seen.has(row)) continue
    const rowXml = `<row r="${row}" hidden="1"/>`
    let inserted = false
    for (const match of nextInner.matchAll(/<row\b[^>]*?\br="(\d+)"/g)) {
      if (Number(match[1]) > row) {
        nextInner = nextInner.slice(0, match.index) + rowXml + nextInner.slice(match.index)
        inserted = true
        break
      }
    }
    if (!inserted) nextInner += rowXml
  }
  const nextOpen = selfClosing ? openTag.replace(/\/>\s*$/, '>') : openTag
  const replacement = `${nextOpen}${nextInner}</sheetData>`
  return (
    sheetXml.slice(0, fullMatch.index) +
    replacement +
    sheetXml.slice(fullMatch.index + element.length)
  )
}

function replaceProtectionXml(sheetXml: string, protect: boolean | undefined): string {
  if (protect === undefined) return sheetXml
  const cleaned = sheetXml.replace(/<sheetProtection\b[^>]*?\/>/g, '')
  if (!protect) return cleaned
  const block = '<sheetProtection sheet="1" objects="1" scenarios="1"/>'
  const close = cleaned.lastIndexOf('</sheetData>')
  if (close >= 0) {
    const position = close + '</sheetData>'.length
    return cleaned.slice(0, position) + block + cleaned.slice(position)
  }
  return cleaned.includes('</worksheet>')
    ? cleaned.replace('</worksheet>', `${block}</worksheet>`)
    : cleaned
}

function replaceSheetTabColorXml(sheetXml: string, color: string | null): string | null {
  const normalized = normalizeColorInput(color)
  if (normalized === undefined) return null
  const existing = /<sheetPr\b([^>]*?)(?:\/>|>([\s\S]*?)<\/sheetPr>)/.exec(sheetXml)
  if (existing) {
    const attrs = existing[1] ?? ''
    let inner = (existing[2] ?? '').replace(/<tabColor\b[^>]*?(?:\/>|>[\s\S]*?<\/tabColor>)/g, '')
    if (normalized) inner = `<tabColor rgb="${normalized}"/>${inner}`
    const replacement = inner ? `<sheetPr${attrs}>${inner}</sheetPr>` : `<sheetPr${attrs}/>`
    return sheetXml.replace(existing[0], replacement)
  }
  if (!normalized) return sheetXml
  return sheetXml.replace(
    /(<worksheet\b[^>]*>)/,
    `$1<sheetPr><tabColor rgb="${normalized}"/></sheetPr>`,
  )
}

function replaceConditionalFormattingXml(sheetXml: string, block: string): string {
  const cleaned = sheetXml.replace(
    /<conditionalFormatting\b[^>]*?(?:\/>|>[\s\S]*?<\/conditionalFormatting>)/g,
    '',
  )
  if (!block) return cleaned
  let position = cleaned.length
  for (const tag of [
    '<dataValidations',
    '<hyperlinks',
    '<printOptions',
    '<pageMargins',
    '<pageSetup',
    '<drawing',
    '</worksheet>',
  ]) {
    const index = cleaned.indexOf(tag)
    if (index >= 0 && index < position) position = index
  }
  return cleaned.slice(0, position) + block + cleaned.slice(position)
}

function replaceHyperlinksXml(
  sheetXml: string,
  relsXml: string | null,
  hyperlinks: Readonly<Record<string, string>>,
): { sheetXml: string; relsXml: string | null } {
  const entries = Object.entries(hyperlinks)
    .map(([ref, target]) => [ref.trim().toUpperCase(), target.trim()] as const)
    .filter(([ref, target]) => /^[A-Z]{1,3}\d+$/.test(ref) && target.length > 0)
  let nextRels = (relsXml ?? '').replace(/<Relationship\b[^>]*Type="[^"]*\/hyperlink"[^>]*\/>/g, '')
  let maxRelId = 0
  for (const match of nextRels.matchAll(/\bId="rId(\d+)"/g)) {
    maxRelId = Math.max(maxRelId, Number(match[1]) || 0)
  }
  const relIdByRef = new Map<string, string>()
  const relNodes: string[] = []
  for (const [ref, target] of entries) {
    if (target.startsWith('#')) continue
    maxRelId += 1
    const relId = `rId${maxRelId}`
    relIdByRef.set(ref, relId)
    relNodes.push(
      `<Relationship Id="${relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${escapeXmlAttr(target)}" TargetMode="External"/>`,
    )
  }
  if (relNodes.length > 0) {
    if (nextRels.trim().length === 0) {
      nextRels = `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relNodes.join('')}</Relationships>`
    } else {
      nextRels = nextRels.replace('</Relationships>', `${relNodes.join('')}</Relationships>`)
    }
  }
  const linkNodes: string[] = []
  for (const [ref, target] of entries) {
    if (target.startsWith('#')) {
      const location = target.slice(1).trim()
      if (!location) continue
      linkNodes.push(`<hyperlink ref="${ref}" location="${escapeXmlAttr(location)}"/>`)
    } else {
      const relId = relIdByRef.get(ref)
      if (relId) linkNodes.push(`<hyperlink ref="${ref}" r:id="${relId}"/>`)
    }
  }
  let xml = sheetXml.replace(/<hyperlinks\b[^>]*?(?:\/>|>[\s\S]*?<\/hyperlinks>)/, '')
  if (linkNodes.length > 0 && !/xmlns:r=/.test(xml)) {
    xml = xml.replace(
      /<worksheet\b/,
      '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"',
    )
  }
  if (linkNodes.length > 0) {
    xml = xml.replace('</worksheet>', `<hyperlinks>${linkNodes.join('')}</hyperlinks></worksheet>`)
  }
  return { sheetXml: xml, relsXml: nextRels.trim().length > 0 ? nextRels : null }
}

function replaceDataValidationsXml(sheetXml: string, block: string): string {
  const cleaned = sheetXml.replace(
    /<dataValidations\b[^>]*?(?:\/>|>[\s\S]*?<\/dataValidations>)/g,
    '',
  )
  if (!block) return cleaned
  let position = cleaned.length
  for (const tag of [
    '<hyperlinks',
    '<printOptions',
    '<pageMargins',
    '<pageSetup',
    '<drawing',
    '</worksheet>',
  ]) {
    const index = cleaned.indexOf(tag)
    if (index >= 0 && index < position) position = index
  }
  return cleaned.slice(0, position) + block + cleaned.slice(position)
}

const X14_SPARKLINE_URI = '{05C60535-1F16-4fd2-B633-F4F36F0B64E0}'

function normalizeSparklineRef(raw: string, allowRange: boolean): string | null {
  const value = raw.trim().toUpperCase().replace(/\$/g, '')
  const pattern = allowRange ? /^[A-Z]{1,3}\d+(?::[A-Z]{1,3}\d+)?$/ : /^[A-Z]{1,3}\d+$/
  return pattern.test(value) ? value : null
}

function buildSparklinesExtXml(
  sheetName: string,
  rules: readonly XlsxSparklineRule[],
): { valid: boolean; xml: string } {
  if (rules.length === 0) return { valid: true, xml: '' }
  const prefix = `'${sheetName.replace(/'/g, "''")}'`
  const groups: string[] = []
  for (const rule of rules) {
    const range = normalizeSparklineRef(rule.range ?? '', true)
    const target = normalizeSparklineRef(rule.target ?? '', false)
    if (!range || !target) return { valid: false, xml: '' }
    const type = rule.type === 'column' || rule.type === 'winLoss' ? rule.type : 'line'
    const color = normalizeColorInput(rule.color)
    const argb = typeof color === 'string' ? color : 'FF2563EB'
    const formula = escapeXmlText(`${prefix}!${range}`)
    groups.push(
      `<x14:sparklineGroup type="${type}" displayEmptyCellsAs="gap">` +
        `<x14:colorSeries rgb="${argb}"/>` +
        `<xm:f>${formula}</xm:f>` +
        `<x14:sparklines><x14:sparkline><xm:f>${formula}</xm:f><xm:sqref>${target}</xm:sqref></x14:sparkline></x14:sparklines>` +
        `</x14:sparklineGroup>`,
    )
  }
  return {
    valid: true,
    xml:
      `<ext uri="${X14_SPARKLINE_URI}" xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main">` +
      `<x14:sparklineGroups xmlns:xm="http://schemas.microsoft.com/office/excel/2006/main">${groups.join('')}</x14:sparklineGroups>` +
      `</ext>`,
  }
}

function replaceSparklinesExtXml(sheetXml: string, block: string): string {
  const escapedUri = X14_SPARKLINE_URI.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const extRe = new RegExp(`<ext\\b[^>]*uri="${escapedUri}"[^>]*(?:\\/>|>[\\s\\S]*?<\\/ext>)`, 'g')
  let xml = sheetXml.replace(extRe, '')
  if (!block) return xml
  if (/<extLst\b[^>]*\/>/.test(xml)) {
    xml = xml.replace(/<extLst\b[^>]*\/>/, `<extLst>${block}</extLst>`)
  } else if (/<extLst\b[^>]*>[\s\S]*?<\/extLst>/.test(xml)) {
    xml = xml.replace('</extLst>', `${block}</extLst>`)
  } else {
    xml = xml.replace('</worksheet>', `<extLst>${block}</extLst></worksheet>`)
  }
  return xml
}

/** 写回隐藏行列、工作表保护、条件格式与数据验证；未传字段保持原文件不变。 */
export async function patchXlsxSheetFeatures(
  data: Uint8Array,
  edits: readonly XlsxSheetFeatureEdit[],
): Promise<XlsxPatchResult> {
  if (edits.length === 0) return { bytes: data, changedCells: 0 }
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { bytes: null, reason: 'not-xlsx' }
  }
  if (!zip.file('xl/workbook.xml')) return { bytes: null, reason: 'no-workbook' }
  const sheetPaths = await resolveSheetPaths(zip)
  if (!sheetPaths) return { bytes: null, reason: 'no-workbook' }
  const stylesEntry = zip.file('xl/styles.xml')
  const originalStyles = stylesEntry ? await stylesEntry.async('string') : MINIMAL_STYLES_XML
  const stylesState = parseStylesState(originalStyles)
  let stylesTouched = false
  let changed = 0
  try {
    for (const edit of edits) {
      const path = sheetPaths.get(edit.sheet)
      if (!path) return { bytes: null, reason: 'no-sheet' }
      const entry = zip.file(path)
      if (!entry) return { bytes: null, reason: 'no-sheet' }
      let xml = await entry.async('string')
      if (edit.hiddenRows !== undefined) {
        const set = new Set(edit.hiddenRows.filter((row) => Number.isInteger(row) && row >= 1))
        xml = updateRowsHiddenXml(xml, set)
        changed += 1
      }
      if (edit.hiddenCols !== undefined) {
        const set = new Set(edit.hiddenCols.filter((col) => Number.isInteger(col) && col >= 0))
        xml = updateColsHiddenXml(xml, set)
        changed += 1
      }
      if (edit.protected !== undefined) {
        xml = replaceProtectionXml(xml, edit.protected)
        changed += 1
      }
      if (edit.tabColor !== undefined) {
        const nextTabColor = replaceSheetTabColorXml(xml, edit.tabColor)
        if (nextTabColor === null) return { bytes: null, reason: 'invalid-cell' }
        xml = nextTabColor
        changed += 1
      }
      if (edit.conditionalFormats !== undefined) {
        const built = buildConditionalFormattingXml(edit.conditionalFormats, stylesState, 1)
        if (!built.valid) return { bytes: null, reason: 'invalid-cell' }
        if (edit.conditionalFormats.length > 0) stylesTouched = true
        xml = replaceConditionalFormattingXml(xml, built.xml)
        changed += 1
      }
      if (edit.dataValidations !== undefined) {
        const built = buildDataValidationsXml(edit.dataValidations)
        if (!built.valid) return { bytes: null, reason: 'invalid-cell' }
        xml = replaceDataValidationsXml(xml, built.xml)
        changed += 1
      }
      if (edit.sparklines !== undefined) {
        const built = buildSparklinesExtXml(edit.sheet, edit.sparklines)
        if (!built.valid) return { bytes: null, reason: 'invalid-cell' }
        xml = replaceSparklinesExtXml(xml, built.xml)
        changed += 1
      }
      if (edit.hyperlinks !== undefined) {
        const relsPath = path.replace(/([^/]+)$/, '_rels/$1.rels')
        const relsEntry = zip.file(relsPath)
        const currentRels = relsEntry ? await relsEntry.async('string') : null
        const built = replaceHyperlinksXml(xml, currentRels, edit.hyperlinks)
        xml = built.sheetXml
        if (built.relsXml !== null) zip.file(relsPath, built.relsXml)
        else if (relsEntry) zip.remove(relsPath)
        changed += 1
      }
      zip.file(path, xml)
    }
    if (
      stylesTouched ||
      (stylesEntry && parseStylesState(originalStyles).dxfs.length !== stylesState.dxfs.length)
    ) {
      zip.file('xl/styles.xml', serializeStylesState(originalStyles, stylesState))
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedCells: changed }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

/** 写回列宽与行高；像素值按 Excel 列宽单位/磅值转换，保留其它工作表与单元格内容。 */
export async function patchXlsxSheetSizes(
  data: Uint8Array,
  edits: readonly XlsxSheetSizeEdit[],
): Promise<XlsxPatchResult> {
  if (edits.length === 0) return { bytes: data, changedCells: 0 }
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { bytes: null, reason: 'not-xlsx' }
  }
  if (!zip.file('xl/workbook.xml')) return { bytes: null, reason: 'no-workbook' }
  const sheetPaths = await resolveSheetPaths(zip)
  if (!sheetPaths) return { bytes: null, reason: 'no-workbook' }
  try {
    for (const edit of edits) {
      const path = sheetPaths.get(edit.sheet)
      if (!path) return { bytes: null, reason: 'no-sheet' }
      const entry = zip.file(path)
      if (!entry) return { bytes: null, reason: 'no-sheet' }
      const colWidths = new Map<number, number>()
      for (const [key, value] of Object.entries(edit.colWidths)) {
        const col = Number(key)
        if (!Number.isInteger(col) || col < 0) return { bytes: null, reason: 'invalid-cell' }
        if (!Number.isFinite(value) || value <= 0) continue
        colWidths.set(col, value)
      }
      const rowHeights = new Map<number, number>()
      for (const [key, value] of Object.entries(edit.rowHeights)) {
        const row = Number(key)
        if (!Number.isInteger(row) || row < 1) return { bytes: null, reason: 'invalid-cell' }
        if (!Number.isFinite(value) || value <= 0) continue
        rowHeights.set(row, value)
      }
      let nextAutoFilter: string | null | undefined
      if (edit.autoFilter !== undefined) {
        if (edit.autoFilter === null || edit.autoFilter.trim() === '') {
          nextAutoFilter = null
        } else {
          const normalized = normalizeAutoFilterRef(edit.autoFilter)
          if (!normalized) return { bytes: null, reason: 'invalid-cell' }
          nextAutoFilter = normalized
        }
      }
      const xml = await entry.async('string')
      let nextXml = replaceRowHeightsXml(replaceColsXml(xml, colWidths), rowHeights)
      if (edit.frozenRows !== undefined || edit.frozenCols !== undefined) {
        nextXml = replaceFrozenPaneXml(nextXml, edit.frozenRows ?? 0, edit.frozenCols ?? 0)
      }
      if (nextAutoFilter !== undefined) {
        nextXml = replaceAutoFilterXml(nextXml, nextAutoFilter)
      }
      zip.file(path, nextXml)
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedCells: edits.length }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export interface XlsxEditorSeedCellStyle {
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
  /** 字号（磅）。 */
  readonly fontSize?: number
  /** 字体颜色的 RGB 十六进制（不含 #，如 "FF0000"）。 */
  readonly color?: string
  readonly align?: 'left' | 'center' | 'right' | 'justify'
  /** 纯色填充的 RGB 十六进制（不含 #，如 "FFF2CC"）。 */
  readonly fill?: string
  readonly wrap?: boolean
}

export interface XlsxEditorSeedSheet {
  readonly name: string
  readonly rows: readonly (readonly string[])[]
  /** 与 rows 同尺寸的单元格样式摘要，无样式的单元格为 null；整表没有样式时不返回该字段。 */
  readonly styles?: readonly (readonly (XlsxEditorSeedCellStyle | null)[])[]
  /** 工作表已有的合并区域（A1 引用，如 "A1:B2"）；无合并时不返回该字段。 */
  readonly merges?: readonly string[]
  /** 自定义列宽（像素），键为 0 开始的列号；无自定义列宽时不返回该字段。 */
  readonly colWidths?: Readonly<Record<number, number>>
  /** 自定义行高（像素），键为 1 开始的行号；无自定义行高时不返回该字段。 */
  readonly rowHeights?: Readonly<Record<number, number>>
  /** 冻结行数；未冻结时不返回该字段。 */
  readonly frozenRows?: number
  /** 冻结列数；未冻结时不返回该字段。 */
  readonly frozenCols?: number
  /** 自动筛选区域（A1 引用，如 "A1:C3"）；未开启筛选时不返回该字段。 */
  readonly autoFilter?: string
  /** 被隐藏的行号（1 基，与 patchXlsxSheetFeatures.hiddenRows 同口径）；无隐藏行时不返回该字段。 */
  readonly hiddenRows?: readonly number[]
  /** 被隐藏的列号（0 基，与 patchXlsxSheetFeatures.hiddenCols 同口径）；无隐藏列时不返回该字段。 */
  readonly hiddenCols?: readonly number[]
  /** 工作表是否开启保护；未保护时不返回该字段。 */
  readonly protected?: boolean
  /** 工作表标签颜色（RGB 十六进制，不含 #，如 "EF4444"）；无标签色时不返回该字段。 */
  readonly tabColor?: string
  /** 工作表已有的数据验证规则（下拉列表等）；没有时不返回该字段。 */
  readonly dataValidations?: readonly XlsxDataValidationRule[]
  /** 工作表已有的条件格式规则；没有时不返回该字段。 */
  readonly conditionalFormats?: readonly XlsxConditionalRule[]
  /** 工作表已有的单元格超链接（键为 A1 引用，值为目标地址或以 # 开头的内部位置）；没有时不返回该字段。 */
  readonly hyperlinks?: Readonly<Record<string, string>>
  /** 工作表已有的迷你图规则；没有时不返回该字段。 */
  readonly sparklines?: readonly XlsxSparklineRule[]
  /** 工作表是否被隐藏（workbook.xml 中 state 为 hidden / veryHidden）。 */
  readonly hidden?: boolean
}

export interface XlsxEditorSeed {
  readonly sheets: readonly XlsxEditorSeedSheet[]
  readonly reason?: XlsxPatchReason
}

function readSharedStringsXml(xml: string): string[] {
  const values: string[] = []
  for (const match of xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
    const parts: string[] = []
    for (const item of (match[1] ?? '').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) {
      parts.push(decodeXmlEntities(item[1] ?? ''))
    }
    values.push(parts.join(''))
  }
  return values
}

interface XlsxSeedStylesLookup {
  readonly xfs: readonly string[]
  readonly fonts: readonly string[]
  readonly fills: readonly string[]
}

function summarizeSeedCellStyle(
  styleIndex: number,
  lookup: XlsxSeedStylesLookup,
): XlsxEditorSeedCellStyle | null {
  const xf = lookup.xfs[styleIndex]
  if (!xf) return null
  const xfAttrs = /^<xf\b([^>]*?)\/?>/.exec(xf)?.[1] ?? ''
  const font = lookup.fonts[Number(attrValue(xfAttrs, 'fontId') ?? '0')]
  const fill = lookup.fills[Number(attrValue(xfAttrs, 'fillId') ?? '0')]
  const summary: {
    bold?: boolean
    italic?: boolean
    underline?: boolean
    fontSize?: number
    color?: string
    align?: 'left' | 'center' | 'right' | 'justify'
    fill?: string
    wrap?: boolean
  } = {}
  if (font) {
    if (/<b\b(?![^>]*\bval="(?:0|false)")/.test(font)) summary.bold = true
    if (/<i\b(?![^>]*\bval="(?:0|false)")/.test(font)) summary.italic = true
    const underline = /<u\b([^>]*?)\/?>/.exec(font)
    if (underline && !/\bval="none"/.test(underline[1] ?? '')) summary.underline = true
    const sizeMatch = /<sz\b[^>]*\bval="([0-9.]+)"/.exec(font)
    if (sizeMatch) {
      const size = Number(sizeMatch[1])
      if (Number.isFinite(size) && size > 0) summary.fontSize = size
    }
    const colorMatch = /<color\b[^>]*\brgb="([0-9A-Fa-f]{6,8})"/.exec(font)
    if (colorMatch) {
      const raw = colorMatch[1]!
      summary.color = (raw.length === 8 ? raw.slice(2) : raw).toUpperCase()
    }
  }
  if (fill && /<patternFill\b[^>]*\bpatternType="solid"/.test(fill)) {
    const rgb = /<fgColor\b[^>]*\brgb="([0-9A-Fa-f]{6,8})"/.exec(fill)?.[1]
    if (rgb) summary.fill = (rgb.length === 8 ? rgb.slice(2) : rgb).toUpperCase()
  }
  const alignment = /<alignment\b([^>]*?)\/?>/.exec(xf)?.[1] ?? ''
  const horizontal = attrValue(alignment, 'horizontal')
  if (
    horizontal === 'left' ||
    horizontal === 'center' ||
    horizontal === 'right' ||
    horizontal === 'justify'
  ) {
    summary.align = horizontal
  }
  const wrapText = attrValue(alignment, 'wrapText')
  if (wrapText === '1' || wrapText === 'true') summary.wrap = true
  return Object.keys(summary).length > 0 ? summary : null
}

function readSeedSheetMerges(xml: string): string[] {
  const merges: string[] = []
  for (const match of xml.matchAll(/<mergeCell\b[^>]*\bref="([^"]+)"[^>]*\/?>/g)) {
    const ref = match[1]
    if (ref) merges.push(ref)
  }
  return merges
}

interface XlsxSeedSheetSizes {
  readonly colWidths?: Record<number, number>
  readonly rowHeights?: Record<number, number>
  readonly frozenRows?: number
  readonly frozenCols?: number
  readonly autoFilter?: string
}

/** 读取工作表自定义列宽/行高（换算为与 patchXlsxSheetSizes 同口径的像素）与冻结窗格。 */
function readSeedSheetSizes(xml: string): XlsxSeedSheetSizes {
  const colWidths: Record<number, number> = {}
  let hasColWidths = false
  for (const match of xml.matchAll(/<col\b[^>]*\/?>/g)) {
    const tag = match[0]
    const min = Number(/\bmin="(\d+)"/.exec(tag)?.[1])
    const maxRaw = /\bmax="(\d+)"/.exec(tag)?.[1]
    const max = Number(maxRaw ?? (Number.isFinite(min) ? min : 0))
    const width = Number(/\bwidth="([0-9.]+)"/.exec(tag)?.[1])
    if (!Number.isInteger(min) || min < 1 || !Number.isInteger(max) || max < min) continue
    if (!Number.isFinite(width) || width <= 0) continue
    const cappedMax = Math.min(max, min + 200)
    const pixels = Math.max(1, Math.round(width * 6))
    for (let col = min - 1; col < cappedMax; col += 1) {
      colWidths[col] = pixels
      hasColWidths = true
    }
  }
  const rowHeights: Record<number, number> = {}
  let hasRowHeights = false
  for (const match of xml.matchAll(/<row\b[^>]*>/g)) {
    const tag = match[0]
    const row = Number(/\br="(\d+)"/.exec(tag)?.[1])
    const ht = Number(/\bht="([0-9.]+)"/.exec(tag)?.[1])
    if (!Number.isInteger(row) || row < 1) continue
    if (!Number.isFinite(ht) || ht <= 0) continue
    rowHeights[row] = Math.max(1, Math.round(ht / 0.75))
    hasRowHeights = true
  }
  let frozenRows = 0
  let frozenCols = 0
  const paneMatch = /<pane\b[^>]*\/?>/.exec(xml)
  if (paneMatch && /\bstate="frozen"/.test(paneMatch[0])) {
    const ySplit = Number(/\bySplit="([0-9.]+)"/.exec(paneMatch[0])?.[1] ?? 0)
    const xSplit = Number(/\bxSplit="([0-9.]+)"/.exec(paneMatch[0])?.[1] ?? 0)
    frozenRows = Number.isFinite(ySplit) ? Math.max(0, Math.trunc(ySplit)) : 0
    frozenCols = Number.isFinite(xSplit) ? Math.max(0, Math.trunc(xSplit)) : 0
  }
  const autoFilterMatch = /<autoFilter\b[^>]*\bref="([^"]+)"/.exec(xml)
  const autoFilter = autoFilterMatch?.[1]
  return {
    ...(hasColWidths ? { colWidths } : {}),
    ...(hasRowHeights ? { rowHeights } : {}),
    ...(frozenRows > 0 ? { frozenRows } : {}),
    ...(frozenCols > 0 ? { frozenCols } : {}),
    ...(autoFilter ? { autoFilter } : {}),
  }
}

interface XlsxSeedSheetHidden {
  readonly hiddenRows?: number[]
  readonly hiddenCols?: number[]
}

/** 读取隐藏行（1 基行号）与隐藏列（0 基列号），与 patchXlsxSheetFeatures 同口径。 */
function readSeedSheetHidden(xml: string): XlsxSeedSheetHidden {
  const hiddenRows: number[] = []
  for (const match of xml.matchAll(/<row\b[^>]*>/g)) {
    const tag = match[0]
    if (!/\bhidden="(?:1|true)"/.test(tag)) continue
    const row = Number(/\br="(\d+)"/.exec(tag)?.[1])
    if (Number.isInteger(row) && row >= 1 && !hiddenRows.includes(row)) hiddenRows.push(row)
  }
  const hiddenCols: number[] = []
  for (const match of xml.matchAll(/<col\b[^>]*\/?>/g)) {
    const tag = match[0]
    if (!/\bhidden="(?:1|true)"/.test(tag)) continue
    const min = Number(/\bmin="(\d+)"/.exec(tag)?.[1])
    const maxRaw = /\bmax="(\d+)"/.exec(tag)?.[1]
    const max = Number(maxRaw ?? (Number.isFinite(min) ? min : 0))
    if (!Number.isInteger(min) || min < 1 || !Number.isInteger(max) || max < min) continue
    const cappedMax = Math.min(max, min + 200)
    for (let col = min - 1; col < cappedMax; col += 1) {
      if (!hiddenCols.includes(col)) hiddenCols.push(col)
    }
  }
  return {
    ...(hiddenRows.length > 0 ? { hiddenRows } : {}),
    ...(hiddenCols.length > 0 ? { hiddenCols } : {}),
  }
}

function readSeedSheetProtected(xml: string): boolean {
  const match = /<sheetProtection\b[^>]*\/?>/.exec(xml)
  if (!match) return false
  return !/\bsheet="(?:0|false)"/.test(match[0])
}

function readSeedSheetTabColor(xml: string): string | undefined {
  const sheetPr = /<sheetPr\b[^>]*?(?:\/>|>([\s\S]*?)<\/sheetPr>)/.exec(xml)
  const scope = sheetPr?.[1] ?? ''
  const match = /<tabColor\b[^>]*\brgb="([0-9A-Fa-f]{6,8})"/.exec(scope)
  if (!match?.[1]) return undefined
  const raw = match[1]
  return (raw.length === 8 ? raw.slice(2) : raw).toUpperCase()
}

const XLSX_DATA_VALIDATION_OPS: readonly XlsxDataValidationOperator[] = [
  'between',
  'notBetween',
  'equal',
  'notEqual',
  'greaterThan',
  'lessThan',
  'greaterThanOrEqual',
  'lessThanOrEqual',
]

function readSeedSheetDataValidations(xml: string): XlsxDataValidationRule[] {
  const block = /<dataValidations\b[^>]*>([\s\S]*?)<\/dataValidations>/.exec(xml)?.[1] ?? ''
  const rules: XlsxDataValidationRule[] = []
  for (const match of block.matchAll(
    /<dataValidation\b([^>]*?)(?:\/>|>([\s\S]*?)<\/dataValidation>)/g,
  )) {
    const attrs = match[1] ?? ''
    const inner = match[2] ?? ''
    const typeRaw = /type="([^"]+)"/.exec(attrs)?.[1] ?? ''
    const type: XlsxDataValidationType | null =
      typeRaw === 'list' ||
      typeRaw === 'whole' ||
      typeRaw === 'decimal' ||
      typeRaw === 'textLength' ||
      typeRaw === 'date' ||
      typeRaw === 'time' ||
      typeRaw === 'custom'
        ? typeRaw
        : null
    if (!type) continue
    const range = decodeXmlEntities(/sqref="([^"]+)"/.exec(attrs)?.[1] ?? '').trim()
    if (!range) continue
    const formula1 = decodeXmlEntities(/<formula1>([\s\S]*?)<\/formula1>/.exec(inner)?.[1] ?? '')
    if (!formula1.trim()) continue
    const operatorRaw = /operator="([^"]+)"/.exec(attrs)?.[1]
    const operator = XLSX_DATA_VALIDATION_OPS.find((item) => item === operatorRaw)
    const formula2 = decodeXmlEntities(/<formula2>([\s\S]*?)<\/formula2>/.exec(inner)?.[1] ?? '')
    const promptRaw = /prompt="([^"]*)"/.exec(attrs)?.[1]
    const errorStyleRaw = /errorStyle="([^"]+)"/.exec(attrs)?.[1]
    const allowBlankRaw = /allowBlank="([^"]*)"/.exec(attrs)?.[1]
    const allowBlankAllowed = allowBlankRaw === '1' || allowBlankRaw === 'true'
    rules.push({
      range,
      type,
      ...(operator ? { operator } : {}),
      formula1,
      ...(formula2.trim() ? { formula2 } : {}),
      ...(allowBlankAllowed ? {} : { allowBlank: false }),
      ...(promptRaw ? { prompt: decodeXmlEntities(promptRaw) } : {}),
      ...(errorStyleRaw === 'warning' || errorStyleRaw === 'information'
        ? { errorStyle: errorStyleRaw }
        : {}),
    })
  }
  return rules
}

function dxfPaletteOf(
  dxfs: readonly string[],
  dxfId: string,
): { fill: string; color?: string } | null {
  const index = Number(dxfId)
  if (!Number.isInteger(index) || index < 0 || index >= dxfs.length) return null
  const dxf = dxfs[index] ?? ''
  const fillRaw = /<fgColor\b[^>]*rgb="([0-9A-Fa-f]{6,8})"/.exec(dxf)?.[1]
  if (!fillRaw) return null
  const fill = (fillRaw.length === 8 ? fillRaw.slice(2) : fillRaw).toUpperCase()
  const fontPart = /<font\b[^>]*>[\s\S]*?<\/font>/.exec(dxf)?.[0] ?? ''
  const fontRaw = /<color\b[^>]*rgb="([0-9A-Fa-f]{6,8})"/.exec(fontPart)?.[1]
  const color = fontRaw
    ? (fontRaw.length === 8 ? fontRaw.slice(2) : fontRaw).toUpperCase()
    : undefined
  return color ? { fill, color } : { fill }
}

function readSeedSheetConditionalFormats(
  xml: string,
  dxfs: readonly string[],
): XlsxConditionalRule[] {
  const rules: XlsxConditionalRule[] = []
  for (const block of xml.matchAll(
    /<conditionalFormatting\b[^>]*sqref="([^"]+)"[^>]*>([\s\S]*?)<\/conditionalFormatting>/g,
  )) {
    const range = decodeXmlEntities(block[1] ?? '').trim()
    if (!range) continue
    const inner = block[2] ?? ''
    for (const cf of inner.matchAll(/<cfRule\b([^>]*?)(?:\/>|>([\s\S]*?)<\/cfRule>)/g)) {
      const attrs = cf[1] ?? ''
      const body = cf[2] ?? ''
      const type = /type="([^"]+)"/.exec(attrs)?.[1] ?? ''
      const dxfId = /dxfId="([^"]+)"/.exec(attrs)?.[1] ?? ''
      const palette = dxfPaletteOf(dxfs, dxfId)
      if (!palette) continue
      if (type === 'duplicateValues') {
        rules.push({ range, kind: 'duplicate', ...palette })
        continue
      }
      if (type === 'containsText') {
        const text = decodeXmlEntities(/text="([^"]*)"/.exec(attrs)?.[1] ?? '')
        if (!text) continue
        rules.push({ range, kind: 'contains', value: text, ...palette })
        continue
      }
      if (type !== 'cellIs') continue
      const operator = /operator="([^"]+)"/.exec(attrs)?.[1] ?? ''
      const formulas = [...body.matchAll(/<formula>([\s\S]*?)<\/formula>/g)].map((item) =>
        decodeXmlEntities(item[1] ?? '').trim(),
      )
      const first = formulas[0] ?? ''
      if (!first) continue
      if (operator === 'between') {
        const second = formulas[1] ?? ''
        if (!second) continue
        rules.push({ range, kind: 'between', value: first, value2: second, ...palette })
        continue
      }
      if (operator !== 'greaterThan' && operator !== 'lessThan' && operator !== 'equal') continue
      const value =
        operator === 'equal' ? first.replace(/^"|"$/g, '').replace(/""/g, '"') : first
      rules.push({
        range,
        kind: operator === 'greaterThan' ? 'greaterThan' : operator === 'lessThan' ? 'lessThan' : 'equal',
        value,
        ...palette,
      })
    }
  }
  return rules
}

function readSeedSheetHyperlinks(xml: string, relsXml: string): Record<string, string> {
  const relTargets = new Map<string, string>()
  for (const match of relsXml.matchAll(/<Relationship\b[^>]*>/g)) {
    const tag = match[0]
    const id = /\bId="([^"]+)"/.exec(tag)?.[1]
    const target = /\bTarget="([^"]*)"/.exec(tag)?.[1]
    const type = /\bType="([^"]*)"/.exec(tag)?.[1] ?? ''
    if (id && target && type.endsWith('/hyperlink')) {
      relTargets.set(id, decodeXmlEntities(target))
    }
  }
  const block = /<hyperlinks\b[^>]*>([\s\S]*?)<\/hyperlinks>/.exec(xml)?.[1] ?? ''
  const result: Record<string, string> = {}
  for (const match of block.matchAll(/<hyperlink\b([^>]*?)(?:\/>|>[\s\S]*?<\/hyperlink>)/g)) {
    const attrs = match[1] ?? ''
    const ref = (/\bref="([^"]+)"/.exec(attrs)?.[1] ?? '').trim().toUpperCase()
    if (!/^[A-Z]{1,3}\d+$/.test(ref)) continue
    const rid = /\br:id="([^"]+)"/.exec(attrs)?.[1]
    const location = /\blocation="([^"]*)"/.exec(attrs)?.[1]
    if (rid && relTargets.has(rid)) result[ref] = relTargets.get(rid)!
    else if (location) result[ref] = `#${decodeXmlEntities(location)}`
  }
  return result
}

function readSeedSheetSparklines(xml: string): XlsxSparklineRule[] {
  const rules: XlsxSparklineRule[] = []
  for (const group of xml.matchAll(/<x14:sparklineGroup\b([^>]*)>([\s\S]*?)<\/x14:sparklineGroup>/g)) {
    const attrs = group[1] ?? ''
    const body = group[2] ?? ''
    const typeRaw = /type="([^"]+)"/.exec(attrs)?.[1] ?? 'line'
    const type: XlsxSparklineType =
      typeRaw === 'column' || typeRaw === 'winLoss' ? typeRaw : 'line'
    const colorRaw = /<x14:colorSeries\b[^>]*rgb="([0-9A-Fa-f]{6,8})"/.exec(body)?.[1]
    const color = colorRaw ? (colorRaw.length === 8 ? colorRaw.slice(2) : colorRaw).toUpperCase() : undefined
    for (const sp of body.matchAll(/<x14:sparkline\b[^>]*>([\s\S]*?)<\/x14:sparkline>/g)) {
      const spBody = sp[1] ?? ''
      const rawRange = decodeXmlEntities(/<xm:f>([\s\S]*?)<\/xm:f>/.exec(spBody)?.[1] ?? '').trim()
      const target = decodeXmlEntities(
        /<xm:sqref>([\s\S]*?)<\/xm:sqref>/.exec(spBody)?.[1] ?? '',
      )
        .trim()
        .toUpperCase()
      if (!rawRange || !target) continue
      const bang = rawRange.lastIndexOf('!')
      const range = (bang >= 0 ? rawRange.slice(bang + 1) : rawRange).trim().toUpperCase()
      if (!/^[A-Z]{1,3}\d+(?::[A-Z]{1,3}\d+)?$/.test(range)) continue
      rules.push({ range, target, type, ...(color ? { color } : {}) })
    }
  }
  return rules
}

function readSeedSheetCells(
  xml: string,
  sharedStrings: readonly string[],
  maxRows: number,
  maxCols: number,
  styleLookup?: XlsxSeedStylesLookup | null,
): { rows: string[][]; styles: (XlsxEditorSeedCellStyle | null)[][] } {
  const grid: (string[] | undefined)[] = []
  const styleGrid: ((XlsxEditorSeedCellStyle | null)[] | undefined)[] = []
  let width = 0
  let lastRow = -1
  for (const match of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
    const rowRaw = /\br="(\d+)"/.exec(match[1] ?? '')?.[1]
    const rowIndex = rowRaw ? Number(rowRaw) - 1 : lastRow + 1
    lastRow = rowIndex
    if (rowIndex < 0 || rowIndex >= maxRows) continue
    const row: string[] = (grid[rowIndex] ??= [])
    let lastCol = -1
    for (const cell of (match[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cell[1] ?? ''
      const ref = /\br="([A-Z]{1,3}\d+)"/.exec(attrs)?.[1]
      const colMatch = ref ? /^([A-Z]+)/.exec(ref) : null
      const col = colMatch ? colIndex(colMatch[1]!) : lastCol + 1
      lastCol = col
      if (col < 0 || col >= maxCols) continue
      const body = cell[2] ?? ''
      const type = /\bt="([^"]*)"/.exec(attrs)?.[1] ?? ''
      let text = ''
      if (type === 'inlineStr') {
        const parts: string[] = []
        for (const item of body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) {
          parts.push(decodeXmlEntities(item[1] ?? ''))
        }
        text = parts.join('')
      } else {
        const raw = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? ''
        if (type === 's') {
          const index = Number(raw)
          text = Number.isInteger(index) ? (sharedStrings[index] ?? '') : ''
        } else if (type === 'b') {
          text = raw.trim() === '1' ? 'TRUE' : 'FALSE'
        } else {
          text = decodeXmlEntities(raw)
        }
      }
      row[col] = text
      if (col + 1 > width) width = col + 1
      const styleIndexRaw = /\bs="(\d+)"/.exec(attrs)?.[1]
      if (styleLookup && styleIndexRaw) {
        const summary = summarizeSeedCellStyle(Number(styleIndexRaw), styleLookup)
        if (summary) {
          const styleRow = (styleGrid[rowIndex] ??= [])
          styleRow[col] = summary
        }
      }
    }
  }
  const rows: string[][] = []
  const styles: (XlsxEditorSeedCellStyle | null)[][] = []
  for (let r = 0; r < grid.length; r += 1) {
    const row = grid[r] ?? []
    rows.push(Array.from({ length: width }, (_, col) => row[col] ?? ''))
    const styleRow = styleGrid[r] ?? []
    styles.push(Array.from({ length: width }, (_, col) => styleRow[col] ?? null))
  }
  return { rows, styles }
}

/** 0 基行列转 A1 风格单元格引用，供界面编辑生成写回目标。 */
export function xlsxCellRef(row: number, col: number): string {
  return `${colLetters(col)}${row + 1}`
}

/** 读取工作簿内各工作表的单元格文本，供移动端/预览端展示并配合 patchXlsxCells 写回。 */
export async function extractXlsxEditorSeed(
  data: Uint8Array,
  options: { readonly maxSheets?: number; readonly maxRows?: number; readonly maxCols?: number } = {},
): Promise<XlsxEditorSeed> {
  const maxSheets = options.maxSheets ?? 6
  const maxRows = options.maxRows ?? 100
  const maxCols = options.maxCols ?? 26
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { sheets: [], reason: 'not-xlsx' }
  }
  const sheetPaths = await resolveSheetPaths(zip)
  if (!sheetPaths) return { sheets: [], reason: 'no-workbook' }
  const sharedEntry = zip.file('xl/sharedStrings.xml')
  const sharedStrings = sharedEntry ? readSharedStringsXml(await sharedEntry.async('string')) : []
  const workbookEntry = zip.file('xl/workbook.xml')
  const workbookXml = workbookEntry ? await workbookEntry.async('string') : ''
  const hiddenSheetNames = new Set<string>()
  for (const match of workbookXml.matchAll(/<sheet\b[^>]*>/g)) {
    const tag = match[0]
    const nameRaw = /\bname="([^"]*)"/.exec(tag)?.[1]
    const state = /\bstate="([^"]*)"/.exec(tag)?.[1]
    if (nameRaw && state && state !== 'visible') hiddenSheetNames.add(decodeXmlEntities(nameRaw))
  }
  const stylesEntry = zip.file('xl/styles.xml')
  const stylesState = stylesEntry ? parseStylesState(await stylesEntry.async('string')) : null
  const styleLookup: XlsxSeedStylesLookup | null = stylesState
    ? { xfs: stylesState.cellXfs, fonts: stylesState.fonts, fills: stylesState.fills }
    : null
  const sheets: XlsxEditorSeedSheet[] = []
  for (const [name, path] of Array.from(sheetPaths.entries()).slice(0, maxSheets)) {
    const entry = zip.file(path)
    if (!entry) continue
    const sheetXml = await entry.async('string')
    const { rows, styles } = readSeedSheetCells(
      sheetXml,
      sharedStrings,
      maxRows,
      maxCols,
      styleLookup,
    )
    const merges = readSeedSheetMerges(sheetXml)
    const hasStyles = styles.some((line) => line.some((cell) => cell !== null))
    const sizes = readSeedSheetSizes(sheetXml)
    const hiddenLayout = readSeedSheetHidden(sheetXml)
    const isProtected = readSeedSheetProtected(sheetXml)
    const tabColor = readSeedSheetTabColor(sheetXml)
    const dataValidations = readSeedSheetDataValidations(sheetXml)
    const conditionalFormats = readSeedSheetConditionalFormats(
      sheetXml,
      stylesState?.dxfs ?? [],
    )
    const relsEntry = zip.file(path.replace(/([^/]+)$/, '_rels/$1.rels'))
    const relsXml = relsEntry ? await relsEntry.async('string') : ''
    const hyperlinks = readSeedSheetHyperlinks(sheetXml, relsXml)
    const sparklines = readSeedSheetSparklines(sheetXml)
    sheets.push({
      name,
      rows,
      ...(hasStyles ? { styles } : {}),
      ...(merges.length > 0 ? { merges } : {}),
      ...sizes,
      ...hiddenLayout,
      ...(isProtected ? { protected: true } : {}),
      ...(tabColor ? { tabColor } : {}),
      ...(dataValidations.length > 0 ? { dataValidations } : {}),
      ...(conditionalFormats.length > 0 ? { conditionalFormats } : {}),
      ...(Object.keys(hyperlinks).length > 0 ? { hyperlinks } : {}),
      ...(sparklines.length > 0 ? { sparklines } : {}),
      ...(hiddenSheetNames.has(name) ? { hidden: true } : {}),
    })
  }
  return { sheets }
}

export type XlsxComputedValue = number | string | boolean | null

interface XlsxRangeValue {
  readonly __xlsxRange: true
  readonly values: readonly XlsxComputedValue[]
  readonly rows?: number
  readonly cols?: number
}

type XlsxEvalValue = XlsxComputedValue | XlsxRangeValue

export interface XlsxFormulaContext {
  readonly getCell: (sheet: string | undefined, ref: string) => XlsxComputedValue
  readonly defaultSheet?: string
  /** 读取外部工作簿缓存单元格值（工作簿名、工作表名、单元格引用）。 */
  readonly getExternalCell?: (book: string, sheet: string, ref: string) => XlsxComputedValue
}

function isRangeValue(value: XlsxEvalValue): value is XlsxRangeValue {
  return typeof value === 'object' && value !== null && '__xlsxRange' in value
}

function isXlsxError(value: unknown): boolean {
  return typeof value === 'string' && /^#(?:DIV\/0!|VALUE!|REF!|NAME\?|N\/A|NUM!|NULL!|CIRC!|SPILL!|CALC!|ERROR!)/.test(value)
}

function normalizeSheetName(raw: string): string {
  const trimmed = raw.trim()
  return trimmed.startsWith("'") && trimmed.endsWith("'")
    ? trimmed.slice(1, -1).replace(/''/g, "'")
    : trimmed
}

function parseA1Ref(raw: string): { col: number; row: number; normalized: string } | null {
  const match = /^\$?([A-Za-z]{1,3})\$?([1-9]\d*)$/.exec(raw.trim())
  if (!match) return null
  const col = colIndex(match[1]!.toUpperCase())
  const row = Number(match[2])
  if (!Number.isInteger(col) || col < 0 || col > 16383 || !Number.isInteger(row) || row < 1 || row > 1048576) return null
  return { col, row, normalized: `${colLetters(col)}${row}` }
}

interface XlsxFormulaToken {
  readonly kind: 'number' | 'string' | 'ident' | 'op' | 'sheet'
  readonly value: string
}

function tokenizeXlsxFormula(formula: string): XlsxFormulaToken[] | null {
  const tokens: XlsxFormulaToken[] = []
  let i = 0
  while (i < formula.length) {
    const ch = formula[i]!
    if (/\s/.test(ch)) { i += 1; continue }
    if (ch === '"' || ch === "'") {
      const quote = ch
      let j = i + 1
      let text = ''
      while (j < formula.length) {
        if (formula[j] === quote) {
          if (formula[j + 1] === quote) { text += quote; j += 2; continue }
          break
        }
        text += formula[j]!
        j += 1
      }
      if (j >= formula.length) return null
      if (quote === "'" && formula.slice(j + 1).trimStart().startsWith('!')) {
        tokens.push({ kind: 'sheet', value: text })
      } else {
        tokens.push({ kind: 'string', value: text })
      }
      i = j + 1
      continue
    }
    if (/[0-9.]/.test(ch)) {
      const m = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(formula.slice(i))
      if (!m) return null
      tokens.push({ kind: 'number', value: m[0] })
      i += m[0].length
      continue
    }
    const two = formula.slice(i, i + 2)
    if (['<>', '<=', '>='].includes(two)) { tokens.push({ kind: 'op', value: two }); i += 2; continue }
    if ('+-*/^&=<>(),:!%'.includes(ch)) { tokens.push({ kind: 'op', value: ch }); i += 1; continue }
    const ident = /^[\p{L}_$][\p{L}\p{N}_.$]*/u.exec(formula.slice(i))
    if (ident) {
      const word = ident[0]
      const after = formula.slice(i + word.length).trimStart()
      if (after.startsWith('!') && !after.startsWith('!=') && /^[\p{L}_][\p{L}\p{N}_.]*$/u.test(word)) {
        tokens.push({ kind: 'sheet', value: word })
      } else tokens.push({ kind: 'ident', value: word })
      i += word.length
      continue
    }
    return null
  }
  return tokens
}

function xlsxToString(value: XlsxComputedValue): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  if (typeof value === 'number') return String(Math.round(value * 1e10) / 1e10)
  return value
}

function xlsxToNumber(value: XlsxComputedValue): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'boolean') return value ? 1 : 0
  if (value === null) return 0
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value)
  return null
}

function flattenRangeValues(values: readonly XlsxEvalValue[]): XlsxComputedValue[] {
  const out: XlsxComputedValue[] = []
  for (const value of values) {
    if (isRangeValue(value)) out.push(...value.values)
    else out.push(value)
  }
  return out
}

function numericArgs(args: readonly XlsxEvalValue[]): number[] | null {
  const numbers: number[] = []
  for (const value of flattenRangeValues(args)) {
    if (isXlsxError(value)) return null
    if (typeof value === 'number' && Number.isFinite(value)) numbers.push(value)
    else if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) numbers.push(Number(value))
  }
  return numbers
}

function compareValues(a: XlsxComputedValue, b: XlsxComputedValue): number {
  const an = typeof a === 'number' ? a : null
  const bn = typeof b === 'number' ? b : null
  if (an !== null && bn !== null) return an === bn ? 0 : an < bn ? -1 : 1
  const as = xlsxToString(a).toLowerCase()
  const bs = xlsxToString(b).toLowerCase()
  return as === bs ? 0 : as < bs ? -1 : 1
}

function matchCriteria(value: XlsxComputedValue, criteria: XlsxComputedValue): boolean {
  if (typeof criteria !== 'string') return compareValues(value, criteria) === 0
  const m = /^(<=|>=|<>|<|>|=)(.*)$/.exec(criteria.trim())
  if (m) {
    const op = m[1]!
    const factor = m[2]!.trim()
    const rightNum = Number(factor)
    if (factor !== '' && Number.isFinite(rightNum) && typeof value === 'number') {
      if (op === '<') return value < rightNum
      if (op === '>') return value > rightNum
      if (op === '<=') return value <= rightNum
      if (op === '>=') return value >= rightNum
      if (op === '<>') return value !== rightNum
      return value === rightNum
    }
    const cmp = compareValues(value, factor)
    if (op === '<') return cmp < 0
    if (op === '>') return cmp > 0
    if (op === '<=') return cmp <= 0
    if (op === '>=') return cmp >= 0
    if (op === '<>') return cmp !== 0
    return cmp === 0
  }
  if (criteria.includes('*') || criteria.includes('?')) {
    const pattern = criteria
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.')
    return new RegExp(`^${pattern}$`, 'i').test(xlsxToString(value))
  }
  const numeric = Number(criteria)
  if (criteria.trim() !== '' && Number.isFinite(numeric) && typeof value === 'number') return value === numeric
  return xlsxToString(value).toLowerCase() === criteria.toLowerCase()
}

/** 求值一个 XLSX 公式表达式（不含前导 =），支持单元格/区域/跨表引用、常用运算与内置函数。 */
export function evaluateXlsxFormula(formula: string, context: XlsxFormulaContext): XlsxComputedValue {
  const value = evaluateXlsxFormulaValue(formula, context)
  return isRangeValue(value) ? '#VALUE!' : value
}

export function evaluateXlsxFormulaMatrix(
  formula: string,
  context: XlsxFormulaContext,
): { values: XlsxComputedValue[]; rows: number; cols: number } {
  const value = evaluateXlsxFormulaValue(formula, context)
  if (isRangeValue(value)) {
    return {
      values: [...value.values],
      rows: value.rows ?? value.values.length,
      cols: value.cols ?? 1,
    }
  }
  return { values: [value], rows: 1, cols: 1 }
}

function evaluateXlsxFormulaValue(formula: string, context: XlsxFormulaContext): XlsxEvalValue {
  let rawFormula = formula.replace(/^=/, '').trim()
  if (/\[[^\]]+\][^!]*!/.test(rawFormula)) {
    if (!context.getExternalCell) return '#REF!'
    const getExternalCell = context.getExternalCell
    rawFormula = rawFormula.replace(
      /\[([^\]]+)\]([^!]+)!(\$?[A-Za-z]{1,3}\$?[0-9]+)/g,
      (_whole, bookRaw: string, sheetRaw: string, refRaw: string) => {
        const book = bookRaw.trim()
        const sheet = sheetRaw.trim().replace(/^'|'$/g, '').replace(/''/g, "'")
        const ref = refRaw.replace(/\$/g, '').toUpperCase()
        const value = getExternalCell(book, sheet, ref)
        if (typeof value === 'number' && Number.isFinite(value)) return String(value)
        if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
        if (value === null) return '0'
        if (isXlsxError(value)) return '#VALUE!'
        return `"${xlsxToString(value).replace(/"/g, '""')}"`
      },
    )
    if (/\[[^\]]+\][^!]*!/.test(rawFormula)) return '#REF!'
  }
  const tokens = tokenizeXlsxFormula(rawFormula)
  if (!tokens || tokens.length === 0) return '#VALUE!'
  let pos = 0
  const peek = (): XlsxFormulaToken | undefined => tokens[pos]
  const consume = (): XlsxFormulaToken => tokens[pos++]!
  const isOp = (value: string): boolean => {
    const token = peek()
    return token?.kind === 'op' && token.value === value
  }
  const expectOp = (value: string): boolean => {
    if (!isOp(value)) return false
    pos += 1
    return true
  }
  const scalar = (args: readonly XlsxEvalValue[], index: number): XlsxComputedValue => {
    const value = args[index]
    return value === undefined || isRangeValue(value) ? null : value
  }
  const resolveRef = (sheet: string | undefined, startRef: string, endRef?: string): XlsxEvalValue => {
    const start = parseA1Ref(startRef)
    if (!start) return '#REF!'
    if (!endRef) return context.getCell(sheet, start.normalized)
    const end = parseA1Ref(endRef)
    if (!end) return '#REF!'
    const values: XlsxComputedValue[] = []
    const rowStep = end.row >= start.row ? 1 : -1
    const colStep = end.col >= start.col ? 1 : -1
    for (let row = start.row; row !== end.row + rowStep; row += rowStep) {
      for (let col = start.col; col !== end.col + colStep; col += colStep) {
        values.push(context.getCell(sheet, `${colLetters(col)}${row}`))
        if (values.length > 50000) return '#REF!'
      }
    }
    return { __xlsxRange: true, values, rows: Math.abs(end.row - start.row) + 1, cols: Math.abs(end.col - start.col) + 1 }
  }

  const callFunction = (name: string, args: readonly XlsxEvalValue[]): XlsxEvalValue => {
    const flat = flattenRangeValues(args)
    const nums = (): number[] | null => numericArgs(args)
    switch (name) {
      case 'SUM': { const list = nums(); return list ? list.reduce((s, n) => s + n, 0) : '#VALUE!' }
      case 'PRODUCT': { const list = nums(); return list && list.length > 0 ? list.reduce((p, n) => p * n, 1) : 0 }
      case 'AVERAGE': { const list = nums(); return list && list.length > 0 ? list.reduce((s, n) => s + n, 0) / list.length : '#DIV/0!' }
      case 'MIN': { const list = nums(); return list && list.length > 0 ? Math.min(...list) : 0 }
      case 'MAX': { const list = nums(); return list && list.length > 0 ? Math.max(...list) : 0 }
      case 'COUNT': { const list = nums(); return list ? list.length : 0 }
      case 'COUNTA': return flat.filter((value) => value !== null && value !== '').length
      case 'AND': return flat.every((value) => value === true || (typeof value === 'number' && value !== 0))
      case 'OR': return flat.some((value) => value === true || (typeof value === 'number' && value !== 0))
      case 'NOT': {
        const value = scalar(args, 0)
        if (isXlsxError(value)) return value
        const truthy = value === true || (typeof value === 'number' && value !== 0) || (typeof value === 'string' && value.trim().toUpperCase() === 'TRUE')
        return !truthy
      }
      case 'IF': {
        const condition = scalar(args, 0)
        if (isXlsxError(condition)) return condition
        const truthy = condition === true || (typeof condition === 'number' && condition !== 0) || (typeof condition === 'string' && condition.trim().toUpperCase() === 'TRUE')
        return truthy ? scalar(args, 1) : args.length > 2 ? scalar(args, 2) : false
      }
      case 'IFERROR': { const value = scalar(args, 0); return isXlsxError(value) ? scalar(args, 1) : value }
      case 'ABS': { const n = xlsxToNumber(scalar(args, 0)); return n === null ? '#VALUE!' : Math.abs(n) }
      case 'INT': { const n = xlsxToNumber(scalar(args, 0)); return n === null ? '#VALUE!' : Math.floor(n) }
      case 'SQRT': { const n = xlsxToNumber(scalar(args, 0)); return n === null ? '#VALUE!' : n < 0 ? '#NUM!' : Math.sqrt(n) }
      case 'POWER': {
        const a = xlsxToNumber(scalar(args, 0)); const b = xlsxToNumber(scalar(args, 1))
        return a === null || b === null ? '#VALUE!' : a ** b
      }
      case 'MOD': {
        const a = xlsxToNumber(scalar(args, 0)); const b = xlsxToNumber(scalar(args, 1))
        return a === null || b === null ? '#VALUE!' : b === 0 ? '#DIV/0!' : a - b * Math.floor(a / b)
      }
      case 'ROUND': case 'ROUNDUP': case 'ROUNDDOWN': {
        const a = xlsxToNumber(scalar(args, 0))
        const digits = Math.trunc(xlsxToNumber(scalar(args, 1)) ?? 0)
        if (a === null) return '#VALUE!'
        const factor = 10 ** digits
        const scaled = a * factor
        return name === 'ROUND'
          ? Math.round(scaled) / factor
          : name === 'ROUNDUP'
            ? (scaled >= 0 ? Math.ceil(scaled) : Math.floor(scaled)) / factor
            : (scaled >= 0 ? Math.floor(scaled) : Math.ceil(scaled)) / factor
      }
      case 'CEILING':
      case 'FLOOR': {
        const n = xlsxToNumber(scalar(args, 0))
        const significance = Math.abs(xlsxToNumber(scalar(args, 1)) ?? 1)
        if (n === null || significance === 0) return n === null ? '#VALUE!' : 0
        const ratio = n / significance
        return (name === 'CEILING' ? Math.ceil(ratio) : Math.floor(ratio)) * significance
      }
      case 'MROUND': {
        const n = xlsxToNumber(scalar(args, 0))
        const multiple = xlsxToNumber(scalar(args, 1))
        if (n === null || multiple === null || multiple === 0) return '#VALUE!'
        return Math.round(n / multiple) * multiple
      }
      case 'EVEN':
      case 'ODD': {
        const n = xlsxToNumber(scalar(args, 0))
        if (n === null) return '#VALUE!'
        const sign = n < 0 ? -1 : 1
        let result = Math.ceil(Math.abs(n))
        if (name === 'EVEN' ? result % 2 !== 0 : result % 2 === 0) result += 1
        return sign * result
      }
      case 'LN': { const n = xlsxToNumber(scalar(args, 0)); return n === null ? '#VALUE!' : n <= 0 ? '#NUM!' : Math.log(n) }
      case 'LOG': {
        const n = xlsxToNumber(scalar(args, 0))
        const base = xlsxToNumber(scalar(args, 1)) ?? 10
        if (n === null || base === null) return '#VALUE!'
        return n <= 0 || base <= 0 || base === 1 ? '#NUM!' : Math.log(n) / Math.log(base)
      }
      case 'EXP': { const n = xlsxToNumber(scalar(args, 0)); return n === null ? '#VALUE!' : Math.exp(n) }
      case 'LEN': return xlsxToString(scalar(args, 0)).length
      case 'LEFT': return xlsxToString(scalar(args, 0)).slice(0, Math.max(0, Math.trunc(xlsxToNumber(scalar(args, 1)) ?? 1)))
      case 'RIGHT': {
        const text = xlsxToString(scalar(args, 0))
        const count = Math.max(0, Math.trunc(xlsxToNumber(scalar(args, 1)) ?? 1))
        return count === 0 ? '' : text.slice(-count)
      }
      case 'MID': {
        const text = xlsxToString(scalar(args, 0))
        const start = Math.max(1, Math.trunc(xlsxToNumber(scalar(args, 1)) ?? 1)) - 1
        const len = Math.max(0, Math.trunc(xlsxToNumber(scalar(args, 2)) ?? 0))
        return text.slice(start, start + len)
      }
      case 'UPPER': return xlsxToString(scalar(args, 0)).toUpperCase()
      case 'LOWER': return xlsxToString(scalar(args, 0)).toLowerCase()
      case 'TRIM': return xlsxToString(scalar(args, 0)).trim().replace(/\s+/g, ' ')
      case 'CONCAT': case 'CONCATENATE': return flat.map(xlsxToString).join('')
      case 'TEXTJOIN': {
        const delimiter = xlsxToString(scalar(args, 0))
        const ignoreEmpty = scalar(args, 1) === true || (typeof scalar(args, 1) === 'number' && scalar(args, 1) !== 0)
        const values = args
          .slice(2)
          .flatMap((arg, index) => (isRangeValue(arg) ? arg.values : [scalar(args, index + 2)]))
        return values
          .map(xlsxToString)
          .filter((value) => !ignoreEmpty || value !== '')
          .join(delimiter)
      }
      case 'EXACT': return xlsxToString(scalar(args, 0)) === xlsxToString(scalar(args, 1))
      case 'FIND':
      case 'SEARCH': {
        const needle = xlsxToString(scalar(args, 0))
        const haystack = xlsxToString(scalar(args, 1))
        const start = Math.max(1, Math.trunc(xlsxToNumber(scalar(args, 2)) ?? 1)) - 1
        const source = name === 'SEARCH' ? haystack.toLowerCase() : haystack
        const target = name === 'SEARCH' ? needle.toLowerCase() : needle
        const index = source.indexOf(target, start)
        return index < 0 ? '#VALUE!' : index + 1
      }
      case 'SUBSTITUTE': {
        const text = xlsxToString(scalar(args, 0))
        const oldText = xlsxToString(scalar(args, 1))
        const newText = xlsxToString(scalar(args, 2))
        if (oldText === '') return text
        const instanceRaw = xlsxToNumber(scalar(args, 3))
        if (instanceRaw === null || args.length < 4) return text.split(oldText).join(newText)
        let seen = 0
        return text.replaceAll(oldText, (match) => {
          seen += 1
          return seen === Math.trunc(instanceRaw) ? newText : match
        })
      }
      case 'REPLACE': {
        const text = xlsxToString(scalar(args, 0))
        const start = Math.max(1, Math.trunc(xlsxToNumber(scalar(args, 1)) ?? 1)) - 1
        const count = Math.max(0, Math.trunc(xlsxToNumber(scalar(args, 2)) ?? 0))
        const replacement = xlsxToString(scalar(args, 3))
        return text.slice(0, start) + replacement + text.slice(start + count)
      }
      case 'TEXT': {
        const value = scalar(args, 0)
        const format = xlsxToString(scalar(args, 1))
        const n = xlsxToNumber(value)
        if (n === null) return xlsxToString(value)
        const decimals = (format.split('.')[1] ?? '').replace(/[^0#]/g, '').length
        if (format.endsWith('%')) return `${(n * 100).toFixed(decimals)}%`
        if (format.includes(',')) {
          return n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
        }
        if (/^0(\.0+)?$/.test(format)) return n.toFixed(decimals)
        return String(n)
      }
      case 'COUNTBLANK': {
        const range = args[0]
        if (!range || !isRangeValue(range)) return '#VALUE!'
        return range.values.filter((value) => value === null || value === '').length
      }
      case 'ISNUMBER': return typeof scalar(args, 0) === 'number'
      case 'ISTEXT': { const value = scalar(args, 0); return typeof value === 'string' && !isXlsxError(value) }
      case 'COUNTIF': {
        const range = args[0]
        if (!range || !isRangeValue(range)) return '#VALUE!'
        return range.values.filter((value) => matchCriteria(value, scalar(args, 1))).length
      }
      case 'SUMIF': {
        const range = args[0]
        if (!range || !isRangeValue(range)) return '#VALUE!'
        const sumRange = args[2] && isRangeValue(args[2]) ? args[2].values : range.values
        let total = 0
        range.values.forEach((value, index) => {
          if (!matchCriteria(value, scalar(args, 1))) return
          const n = xlsxToNumber(sumRange[index] ?? null)
          if (n !== null) total += n
        })
        return total
      }
      case 'AVERAGEIF': {
        const range = args[0]
        if (!range || !isRangeValue(range)) return '#VALUE!'
        const sumRange = args[2] && isRangeValue(args[2]) ? args[2].values : range.values
        let total = 0
        let count = 0
        range.values.forEach((value, index) => {
          if (!matchCriteria(value, scalar(args, 1))) return
          const n = xlsxToNumber(sumRange[index] ?? null)
          if (n !== null) { total += n; count += 1 }
        })
        return count > 0 ? total / count : '#DIV/0!'
      }
      case 'SUMIFS':
      case 'AVERAGEIFS':
      case 'MAXIFS':
      case 'MINIFS': {
        if (args.length < 3 || (args.length - 1) % 2 !== 0) return '#VALUE!'
        const target = args[0]
        if (!target || !isRangeValue(target)) return '#VALUE!'
        let total = 0
        let count = 0
        let extreme: number | null = null
        for (let index = 0; index < target.values.length; index += 1) {
          let matched = true
          for (let argIndex = 1; argIndex + 1 < args.length; argIndex += 2) {
            const range = args[argIndex]
            if (!range || !isRangeValue(range)) return '#VALUE!'
            if (!matchCriteria(range.values[index] ?? null, scalar(args, argIndex + 1))) { matched = false; break }
          }
          if (!matched) continue
          const n = xlsxToNumber(target.values[index] ?? null)
          if (n !== null) {
            total += n
            count += 1
            if (extreme === null) extreme = n
            else extreme = name === 'MAXIFS' ? Math.max(extreme, n) : Math.min(extreme, n)
          }
        }
        if (name === 'MAXIFS' || name === 'MINIFS') return extreme === null ? 0 : extreme
        return name === 'AVERAGEIFS' ? (count > 0 ? total / count : '#DIV/0!') : total
      }
      case 'COUNTIFS': {
        if (args.length < 2) return '#VALUE!'
        const first = args[0]
        if (!first || !isRangeValue(first)) return '#VALUE!'
        let count = 0
        for (let index = 0; index < first.values.length; index += 1) {
          let matched = true
          for (let argIndex = 0; argIndex + 1 < args.length; argIndex += 2) {
            const range = args[argIndex]
            if (!range || !isRangeValue(range)) return '#VALUE!'
            if (!matchCriteria(range.values[index] ?? null, scalar(args, argIndex + 1))) { matched = false; break }
          }
          if (matched) count += 1
        }
        return count
      }
      case 'IFNA': {
        const value = scalar(args, 0)
        return value === '#N/A' ? scalar(args, 1) : value
      }
      case 'CHOOSE': {
        const index = Math.trunc(xlsxToNumber(scalar(args, 0)) ?? 0)
        return index >= 1 && index < args.length ? scalar(args, index) : '#VALUE!'
      }
      case 'XLOOKUP': {
        const lookup = scalar(args, 0)
        const lookupRange = args[1]
        const returnRange = args[2]
        if (!lookupRange || !isRangeValue(lookupRange) || !returnRange || !isRangeValue(returnRange)) {
          return '#VALUE!'
        }
        if (lookupRange.values.length !== returnRange.values.length) return '#VALUE!'
        const matchMode = args.length > 4 ? Math.trunc(xlsxToNumber(scalar(args, 4)) ?? 0) : 0
        const searchMode = args.length > 5 ? Math.trunc(xlsxToNumber(scalar(args, 5)) ?? 1) : 1
        if (![0, -1, 1, 2].includes(matchMode) || (searchMode !== 1 && searchMode !== -1)) return '#VALUE!'
        const indices: number[] = lookupRange.values.map((_, index) => index)
        if (searchMode === -1) indices.reverse()
        let bestIndex = -1
        let bestValue: XlsxComputedValue = null
        for (const index of indices) {
          const candidate = lookupRange.values[index] ?? null
          if (isXlsxError(candidate)) continue
          if (matchMode === 0 || matchMode === 2) {
            const matched = matchMode === 2 && typeof lookup === 'string' && /[*?]/.test(lookup)
              ? typeof candidate === 'string' && new RegExp('^' + lookup.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i').test(candidate)
              : compareValues(candidate, lookup) === 0
            if (matched) { bestIndex = index; break }
            continue
          }
          const cmp = compareValues(candidate, lookup)
          if (cmp === 0) { bestIndex = index; break }
          if (matchMode === -1 ? cmp < 0 : cmp > 0) {
            if (bestIndex < 0 || (matchMode === -1 ? compareValues(candidate, bestValue) > 0 : compareValues(candidate, bestValue) < 0)) {
              bestIndex = index
              bestValue = candidate
            }
          }
        }
        if (bestIndex < 0) return args.length > 3 && scalar(args, 3) !== undefined ? scalar(args, 3) : '#N/A'
        return returnRange.values[bestIndex] ?? null
      }
      case 'STDEV':
      case 'STDEV.S':
      case 'STDEV.P':
      case 'VAR':
      case 'VAR.S':
      case 'VARP':
      case 'STDEVP':
      case 'VAR.P': {
        const list = nums()
        if (!list || list.length === 0) return '#DIV/0!'
        const mean = list.reduce((sum, n) => sum + n, 0) / list.length
        const pop = name === 'STDEVP' || name === 'VAR.P' || name === 'STDEV.P' || name === 'VARP'
        const divisor = pop ? list.length : list.length - 1
        if (divisor <= 0) return '#DIV/0!'
        const variance = list.reduce((sum, n) => sum + (n - mean) ** 2, 0) / divisor
        return name.startsWith('STDEV') ? Math.sqrt(variance) : variance
      }
      case 'SUMPRODUCT': {
        const arrays = args.filter(isRangeValue)
        if (arrays.length === 0) return '#VALUE!'
        const length = arrays[0]!.values.length
        if (arrays.some((item) => item.values.length !== length)) return '#VALUE!'
        let total = 0
        for (let index = 0; index < length; index += 1) {
          let product = 1
          for (const array of arrays) {
            const n = xlsxToNumber(array.values[index] ?? null)
            if (n === null) { product = 0; break }
            product *= n
          }
          total += product
        }
        return total
      }
      case 'DATE': {
        const year = Math.trunc(xlsxToNumber(scalar(args, 0)) ?? NaN)
        const month = Math.trunc(xlsxToNumber(scalar(args, 1)) ?? NaN)
        const day = Math.trunc(xlsxToNumber(scalar(args, 2)) ?? NaN)
        if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return '#VALUE!'
        const ms = Date.UTC(year, month - 1, day)
        if (!Number.isFinite(ms)) return '#VALUE!'
        return Math.trunc(ms / 86400000) + 25569
      }
      case 'YEAR':
      case 'MONTH':
      case 'DAY': {
        const serial = xlsxToNumber(scalar(args, 0))
        if (serial === null) return '#VALUE!'
        const date = new Date(Math.round((serial - 25569) * 86400000))
        if (Number.isNaN(date.getTime())) return '#VALUE!'
        return name === 'YEAR' ? date.getUTCFullYear() : name === 'MONTH' ? date.getUTCMonth() + 1 : date.getUTCDate()
      }
      case 'WEEKDAY': {
        const serial = xlsxToNumber(scalar(args, 0))
        if (serial === null) return '#VALUE!'
        const type = Math.trunc(xlsxToNumber(scalar(args, 1)) ?? 1)
        const date = new Date(Math.round((serial - 25569) * 86400000))
        if (Number.isNaN(date.getTime())) return '#VALUE!'
        const dow = date.getUTCDay()
        if (type === 2) return ((dow + 6) % 7) + 1
        if (type === 3) return (dow + 6) % 7
        return dow + 1
      }
      case 'DAYS': {
        const end = xlsxToNumber(scalar(args, 0))
        const start = xlsxToNumber(scalar(args, 1))
        return end === null || start === null ? '#VALUE!' : Math.trunc(end) - Math.trunc(start)
      }
      case 'EDATE':
      case 'EOMONTH': {
        const serial = xlsxToNumber(scalar(args, 0))
        const months = Math.trunc(xlsxToNumber(scalar(args, 1)) ?? 0)
        if (serial === null) return '#VALUE!'
        const date = new Date(Math.round((serial - 25569) * 86400000))
        if (Number.isNaN(date.getTime())) return '#VALUE!'
        const year = date.getUTCFullYear()
        const month = date.getUTCMonth()
        const day = date.getUTCDate()
        const targetFirst = new Date(Date.UTC(year, month + months, 1))
        const lastDay = new Date(Date.UTC(targetFirst.getUTCFullYear(), targetFirst.getUTCMonth() + 1, 0)).getUTCDate()
        const targetDay = name === 'EOMONTH' ? lastDay : Math.min(day, lastDay)
        const target = new Date(Date.UTC(targetFirst.getUTCFullYear(), targetFirst.getUTCMonth(), targetDay))
        return Math.trunc(target.getTime() / 86400000) + 25569
      }
      case 'WORKDAY':
      case 'NETWORKDAYS': {
        const start = xlsxToNumber(scalar(args, 0))
        const second = xlsxToNumber(scalar(args, 1))
        if (start === null || second === null) return '#VALUE!'
        const holidayArg = args[2]
        const holidays = new Set<number>(
          (holidayArg && isRangeValue(holidayArg) ? holidayArg.values : holidayArg !== undefined ? [scalar(args, 2)] : [])
            .map((value) => xlsxToNumber(value))
            .filter((value): value is number => value !== null)
            .map((value) => Math.trunc(value)),
        )
        const isWorkday = (serial: number): boolean => {
          const dow = new Date(Math.round((serial - 25569) * 86400000)).getUTCDay()
          return dow !== 0 && dow !== 6 && !holidays.has(serial)
        }
        if (name === 'WORKDAY') {
          let current = Math.trunc(start)
          let remaining = Math.trunc(second)
          const step = remaining >= 0 ? 1 : -1
          remaining = Math.abs(remaining)
          while (remaining > 0) {
            current += step
            if (isWorkday(current)) remaining -= 1
          }
          return current
        }
        const end = Math.trunc(second)
        const from = Math.trunc(start)
        const sign = end >= from ? 1 : -1
        let count = 0
        for (let current = Math.min(from, end); current <= Math.max(from, end); current += 1) {
          if (isWorkday(current)) count += 1
        }
        return sign * count
      }
      case 'MEDIAN': {
        const list = nums()
        if (!list || list.length === 0) return '#NUM!'
        const sorted = [...list].sort((a, b) => a - b)
        const mid = Math.floor(sorted.length / 2)
        return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
      }
      case 'LARGE':
      case 'SMALL': {
        const range = args[0]
        if (!range || !isRangeValue(range)) return '#VALUE!'
        const list = range.values.filter((value): value is number => typeof value === 'number').sort((a, b) => (name === 'LARGE' ? b - a : a - b))
        const k = Math.trunc(xlsxToNumber(scalar(args, 1)) ?? 0)
        return k >= 1 && k <= list.length ? list[k - 1]! : '#NUM!'
      }
      case 'INDEX': {
        const range = args[0]
        if (!range || !isRangeValue(range)) return '#VALUE!'
        const rows = range.rows ?? range.values.length
        const cols = range.cols ?? 1
        const row = Math.trunc(xlsxToNumber(scalar(args, 1)) ?? 0)
        const col = args.length > 2 ? Math.trunc(xlsxToNumber(scalar(args, 2)) ?? 0) : 1
        if (row < 0 || col < 0 || row > rows || col > cols) return '#REF!'
        if (row === 0 && col > 0) return range.values[(col - 1) % cols] ?? '#REF!'
        if (col === 0 && row > 0) return range.values[(row - 1) * cols] ?? '#REF!'
        return range.values[(row - 1) * cols + (col - 1)] ?? '#REF!'
      }
      case 'MATCH': {
        const lookup = scalar(args, 0)
        const range = args[1]
        if (!range || !isRangeValue(range)) return '#VALUE!'
        const mode = args.length > 2 ? xlsxToNumber(scalar(args, 2)) ?? 1 : 1
        if (mode === 0) {
          const index = range.values.findIndex((value) => compareValues(value, lookup) === 0)
          return index >= 0 ? index + 1 : '#N/A'
        }
        let best = -1
        for (let index = 0; index < range.values.length; index += 1) {
          const cmp = compareValues(range.values[index] ?? null, lookup)
          if (mode > 0 ? cmp <= 0 : cmp >= 0) best = index
        }
        return best >= 0 ? best + 1 : '#N/A'
      }
      case 'VLOOKUP': {
        const lookup = scalar(args, 0)
        const table = args[1]
        if (!table || !isRangeValue(table)) return '#VALUE!'
        const rows = table.rows ?? table.values.length
        const cols = table.cols ?? 1
        const col = Math.trunc(xlsxToNumber(scalar(args, 2)) ?? 0)
        if (col < 1 || col > cols) return '#REF!'
        const approxFlag = args.length > 3 ? scalar(args, 3) : true
        const approx = !(approxFlag === false || approxFlag === 0 || (typeof approxFlag === 'string' && approxFlag.trim().toUpperCase() === 'FALSE'))
        let found = -1
        for (let r = 0; r < rows; r += 1) {
          const key = table.values[r * cols] ?? null
          if (!approx) {
            if (compareValues(key, lookup) === 0) { found = r; break }
            continue
          }
          const cmp = compareValues(key, lookup)
          if (cmp <= 0) found = r
          else break
        }
        return found >= 0 ? table.values[found * cols + (col - 1)] ?? null : '#N/A'
      }
      case 'HLOOKUP': {
        const lookup = scalar(args, 0)
        const table = args[1]
        if (!table || !isRangeValue(table)) return '#VALUE!'
        const rows = table.rows ?? table.values.length
        const cols = table.cols ?? 1
        const row = Math.trunc(xlsxToNumber(scalar(args, 2)) ?? 0)
        if (row < 1 || row > rows) return '#REF!'
        const approxFlag = args.length > 3 ? scalar(args, 3) : true
        const approx = !(approxFlag === false || approxFlag === 0 || (typeof approxFlag === 'string' && approxFlag.trim().toUpperCase() === 'FALSE'))
        let found = -1
        for (let c = 0; c < cols; c += 1) {
          const key = table.values[c] ?? null
          if (!approx) {
            if (compareValues(key, lookup) === 0) { found = c; break }
            continue
          }
          const cmp = compareValues(key, lookup)
          if (cmp <= 0) found = c
          else break
        }
        return found >= 0 ? table.values[(row - 1) * cols + found] ?? null : '#N/A'
      }
      case 'PMT':
      case 'PV':
      case 'FV': {
        const rate = xlsxToNumber(scalar(args, 0))
        const nper = xlsxToNumber(scalar(args, 1))
        const third = xlsxToNumber(scalar(args, 2))
        const fourth = xlsxToNumber(scalar(args, 3)) ?? 0
        const type = xlsxToNumber(scalar(args, 4)) ?? 0
        if (rate === null || nper === null || third === null) return '#VALUE!'
        if (rate === 0) {
          if (name === 'PMT') return nper === 0 ? '#DIV/0!' : -(third + fourth) / nper
          if (name === 'PV') return -(fourth + third * nper)
          return -(fourth + third * nper)
        }
        const factor = (1 + rate) ** nper
        const annuity = ((factor - 1) / rate) * (1 + rate * type)
        if (name === 'PMT') {
          const denom = (1 + rate * type) * (factor - 1)
          return denom === 0 ? '#NUM!' : -(third * factor + fourth) * rate / denom
        }
        if (name === 'PV') return -(fourth + third * annuity) / factor
        return -(fourth * factor + third * annuity)
      }
      case 'NPV': {
        if (args.length < 2) return '#VALUE!'
        const rate = xlsxToNumber(scalar(args, 0))
        if (rate === null || rate <= -1) return rate === null ? '#VALUE!' : '#NUM!'
        const values = args.slice(1).flatMap((arg) => (isRangeValue(arg) ? arg.values : [scalar(args, 1)]))
        let total = 0
        let period = 1
        for (const value of values) {
          const n = xlsxToNumber(value)
          if (n === null) continue
          total += n / (1 + rate) ** period
          period += 1
        }
        return total
      }
      case 'IRR': {
        const first = args[0]
        if (!first || !isRangeValue(first)) return '#VALUE!'
        const flows = first.values.map((value) => xlsxToNumber(value)).filter((value): value is number => value !== null)
        if (flows.length < 2 || !flows.some((v) => v > 0) || !flows.some((v) => v < 0)) return '#NUM!'
        const npvAt = (r: number): number => flows.reduce((sum, flow, index) => sum + flow / (1 + r) ** index, 0)
        let lo = -0.99
        let hi = -0.99
        let flo = npvAt(lo)
        let found = false
        for (let r = -0.98; r <= 10; r += 0.01) {
          const fr = npvAt(r)
          if (flo === 0) { lo = hi; found = true; break }
          if (flo * fr < 0) { hi = r; found = true; break }
          lo = r
          flo = fr
        }
        if (!found) return '#NUM!'
        let a = lo
        let b = hi
        for (let i = 0; i < 80; i += 1) {
          const mid = (a + b) / 2
          if (npvAt(a) * npvAt(mid) <= 0) b = mid
          else a = mid
        }
        return (a + b) / 2
      }
      case 'BIN2DEC': {
        const raw = xlsxToString(scalar(args, 0)).trim()
        if (!/^[01]{1,10}$/.test(raw)) return '#NUM!'
        let value = parseInt(raw, 2)
        if (raw.length === 10 && raw[0] === '1') value -= 1024
        return value
      }
      case 'DEC2BIN': {
        const n = xlsxToNumber(scalar(args, 0))
        if (n === null || !Number.isInteger(n) || n < -512 || n > 511) return '#NUM!'
        return n < 0 ? (n + 1024).toString(2) : n.toString(2)
      }
      case 'HEX2DEC': {
        const raw = xlsxToString(scalar(args, 0)).trim()
        if (!/^[0-9A-Fa-f]{1,10}$/.test(raw)) return '#NUM!'
        let value = parseInt(raw, 16)
        if (raw.length === 10 && parseInt(raw[0]!, 16) >= 8) value -= 2 ** 40
        return value
      }
      case 'DEC2HEX': {
        const n = xlsxToNumber(scalar(args, 0))
        if (n === null || !Number.isInteger(n)) return '#VALUE!'
        return n < 0 ? (n + 2 ** 40).toString(16).toUpperCase() : n.toString(16).toUpperCase()
      }
      case 'OCT2DEC': {
        const raw = xlsxToString(scalar(args, 0)).trim()
        if (!/^[0-7]{1,10}$/.test(raw)) return '#NUM!'
        return parseInt(raw, 8)
      }
      case 'DEC2OCT': {
        const n = xlsxToNumber(scalar(args, 0))
        if (n === null || !Number.isInteger(n) || n < 0) return '#NUM!'
        return n.toString(8)
      }
      case 'XMATCH': {
        const lookup = scalar(args, 0)
        const range = args[1]
        if (!range || !isRangeValue(range)) return '#VALUE!'
        const mode = Math.trunc(xlsxToNumber(scalar(args, 2)) ?? 0)
        const searchMode = Math.trunc(xlsxToNumber(scalar(args, 3)) ?? 1)
        const indices = range.values.map((_, i) => i)
        if (searchMode === -1) indices.reverse()
        if (mode === 0) {
          const index = indices.find((i) => compareValues(range.values[i] ?? null, lookup) === 0)
          return index === undefined ? '#N/A' : index + 1
        }
        if (mode === -1 || mode === 1) {
          let best: number | undefined
          for (const i of indices) {
            const cmp = compareValues(range.values[i] ?? null, lookup)
            if (mode === -1 ? cmp < 0 : cmp > 0) {
              if (best === undefined || (mode === -1 ? compareValues(range.values[i] ?? null, range.values[best] ?? null) > 0 : compareValues(range.values[i] ?? null, range.values[best] ?? null) < 0)) {
                best = i
              }
            }
          }
          return best === undefined ? '#N/A' : best + 1
        }
        return '#VALUE!'
      }
      case 'RANK':
      case 'RANK.EQ': {
        const target = xlsxToNumber(scalar(args, 0))
        const range = args[1]
        if (target === null || !range || !isRangeValue(range)) return '#VALUE!'
        const order = xlsxToNumber(scalar(args, 2)) ?? 0
        const numbers = range.values
          .map((value) => xlsxToNumber(value))
          .filter((value): value is number => value !== null)
        if (!numbers.some((value) => value === target)) return '#N/A'
        const ahead = numbers.filter((value) => (order === 0 ? value > target : value < target)).length
        return ahead + 1
      }
      case 'PERCENTILE':
      case 'PERCENTILE.INC':
      case 'QUARTILE':
      case 'QUARTILE.INC': {
        const range = args[0]
        if (!range || !isRangeValue(range)) return '#VALUE!'
        const raw = xlsxToNumber(scalar(args, 1))
        if (raw === null) return '#VALUE!'
        const k = name.startsWith('QUARTILE') ? raw / 4 : raw
        if (k < 0 || k > 1) return '#NUM!'
        const numbers = range.values
          .map((value) => xlsxToNumber(value))
          .filter((value): value is number => value !== null)
          .sort((a, b) => a - b)
        if (numbers.length === 0) return '#NUM!'
        const position = (numbers.length - 1) * k
        const lower = Math.floor(position)
        const upper = Math.ceil(position)
        const fraction = position - lower
        return numbers[lower]! + (numbers[upper]! - numbers[lower]!) * fraction
      }
      case 'GEOMEAN':
      case 'HARMEAN': {
        const list = nums()
        if (!list || list.length === 0) return '#NUM!'
        if (list.some((value) => value <= 0)) return '#NUM!'
        if (name === 'GEOMEAN') {
          return Math.exp(list.reduce((sum, value) => sum + Math.log(value), 0) / list.length)
        }
        return list.length / list.reduce((sum, value) => sum + 1 / value, 0)
      }
      case 'AVEDEV': {
        const list = nums()
        if (!list || list.length === 0) return '#NUM!'
        const mean = list.reduce((sum, value) => sum + value, 0) / list.length
        return list.reduce((sum, value) => sum + Math.abs(value - mean), 0) / list.length
      }
      case 'DEVSQ': {
        const list = nums()
        if (!list || list.length === 0) return 0
        const mean = list.reduce((sum, value) => sum + value, 0) / list.length
        return list.reduce((sum, value) => sum + (value - mean) ** 2, 0)
      }
      case 'TIME': {
        const h = xlsxToNumber(scalar(args, 0)) ?? 0
        const m = xlsxToNumber(scalar(args, 1)) ?? 0
        const s = xlsxToNumber(scalar(args, 2)) ?? 0
        const seconds = ((h * 3600 + m * 60 + s) % 86400 + 86400) % 86400
        return seconds / 86400
      }
      case 'HOUR':
      case 'MINUTE':
      case 'SECOND': {
        const serial = xlsxToNumber(scalar(args, 0))
        if (serial === null) return '#VALUE!'
        const totalSeconds = Math.round((((serial % 1) + 1) % 1) * 86400)
        return name === 'HOUR' ? Math.floor(totalSeconds / 3600) : name === 'MINUTE' ? Math.floor((totalSeconds % 3600) / 60) : totalSeconds % 60
      }
      case 'VALUE': {
        const raw = xlsxToString(scalar(args, 0)).trim()
        if (raw === '') return '#VALUE!'
        const percent = raw.endsWith('%')
        const cleaned = raw.replace(/[,\s$¥￥%]/g, '')
        const parsed = Number(cleaned)
        return Number.isFinite(parsed) ? (percent ? parsed / 100 : parsed) : '#VALUE!'
      }
      case 'DOLLAR': {
        const n = xlsxToNumber(scalar(args, 0))
        const decimalsRaw = args.length > 1 ? xlsxToNumber(scalar(args, 1)) : null
        const decimals = Math.max(0, Math.min(10, Math.trunc(decimalsRaw ?? 2)))
        if (n === null) return '#VALUE!'
        const formatted = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
        return n < 0 ? `-$${formatted}` : `$${formatted}`
      }
      case 'FIXED': {
        const n = xlsxToNumber(scalar(args, 0))
        const decimalsRaw = args.length > 1 ? xlsxToNumber(scalar(args, 1)) : null
        const decimals = Math.max(0, Math.min(10, Math.trunc(decimalsRaw ?? 2)))
        if (n === null) return '#VALUE!'
        const noCommas = scalar(args, 2) === true || (typeof scalar(args, 2) === 'number' && scalar(args, 2) !== 0)
        return noCommas
          ? n.toFixed(decimals)
          : n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
      }
      case 'TEXTBEFORE':
      case 'TEXTAFTER': {
        const text = xlsxToString(scalar(args, 0))
        const delimiter = xlsxToString(scalar(args, 1))
        if (delimiter === '') return name === 'TEXTBEFORE' ? '' : text
        const instance = Math.trunc(xlsxToNumber(scalar(args, 2)) ?? 1)
        if (instance === 0) return '#VALUE!'
        const positions: number[] = []
        let cursor = 0
        while (cursor <= text.length) {
          const found = text.indexOf(delimiter, cursor)
          if (found < 0) break
          positions.push(found)
          cursor = found + delimiter.length
        }
        const picked = instance > 0 ? positions[instance - 1] : positions[positions.length + instance]
        if (picked === undefined) return '#N/A'
        return name === 'TEXTBEFORE' ? text.slice(0, picked) : text.slice(picked + delimiter.length)
      }
      case 'SEQUENCE': {
        const rows = Math.trunc(xlsxToNumber(scalar(args, 0)) ?? 0)
        const cols = args.length > 1 ? Math.trunc(xlsxToNumber(scalar(args, 1)) ?? 1) : 1
        const start = args.length > 2 ? xlsxToNumber(scalar(args, 2)) ?? 1 : 1
        const step = args.length > 3 ? xlsxToNumber(scalar(args, 3)) ?? 1 : 1
        if (rows < 1 || cols < 1 || rows * cols > 50000) return '#VALUE!'
        const values: XlsxComputedValue[] = []
        for (let i = 0; i < rows * cols; i += 1) values.push(start + step * i)
        return { __xlsxRange: true, values, rows, cols }
      }
      case 'TRANSPOSE': {
        const range = args[0]
        if (!range || !isRangeValue(range)) return '#VALUE!'
        const rows = range.rows ?? range.values.length
        const cols = range.cols ?? 1
        const values: XlsxComputedValue[] = []
        for (let c = 0; c < cols; c += 1) {
          for (let r = 0; r < rows; r += 1) values.push(range.values[r * cols + c] ?? null)
        }
        return { __xlsxRange: true, values, rows: cols, cols: rows }
      }
      case 'UNIQUE': {
        const range = args[0]
        if (!range || !isRangeValue(range)) return '#VALUE!'
        const rows = range.rows ?? range.values.length
        const cols = range.cols ?? 1
        const byCol = scalar(args, 1) === true
        const exactlyOnce = scalar(args, 2) === true
        const items: { key: string; values: XlsxComputedValue[] }[] = []
        if (byCol) {
          for (let c = 0; c < cols; c += 1) {
            const column: XlsxComputedValue[] = []
            for (let r = 0; r < rows; r += 1) column.push(range.values[r * cols + c] ?? null)
            items.push({ key: JSON.stringify(column), values: column })
          }
        } else {
          for (let r = 0; r < rows; r += 1) {
            const row = range.values.slice(r * cols, r * cols + cols)
            items.push({ key: JSON.stringify(row), values: row })
          }
        }
        const counts = new Map<string, number>()
        for (const item of items) counts.set(item.key, (counts.get(item.key) ?? 0) + 1)
        const seen = new Set<string>()
        const kept: XlsxComputedValue[][] = []
        for (const item of items) {
          if (seen.has(item.key)) continue
          if (exactlyOnce && counts.get(item.key) !== 1) continue
          seen.add(item.key)
          kept.push(item.values)
        }
        if (kept.length === 0) return '#N/A'
        if (byCol) {
          const values: XlsxComputedValue[] = []
          for (let r = 0; r < rows; r += 1) for (const item of kept) values.push(item[r] ?? null)
          return { __xlsxRange: true, values, rows, cols: kept.length }
        }
        return { __xlsxRange: true, values: kept.flat(), rows: kept.length, cols }
      }
      case 'SORT': {
        const range = args[0]
        if (!range || !isRangeValue(range)) return '#VALUE!'
        const rows = range.rows ?? range.values.length
        const cols = range.cols ?? 1
        const index = Math.trunc(args.length > 1 ? xlsxToNumber(scalar(args, 1)) ?? 1 : 1)
        const order = args.length > 2 && Math.trunc(xlsxToNumber(scalar(args, 2)) ?? 1) === -1 ? -1 : 1
        const byCol = args.length > 3 && scalar(args, 3) === true
        if (byCol) {
          if (index < 1 || index > rows) return '#VALUE!'
          const orderIdx = Array.from({ length: cols }, (_, c) => c)
          orderIdx.sort((a, b) => order * compareValues(range.values[(index - 1) * cols + a] ?? null, range.values[(index - 1) * cols + b] ?? null))
          const values: XlsxComputedValue[] = []
          for (let r = 0; r < rows; r += 1) for (const c of orderIdx) values.push(range.values[r * cols + c] ?? null)
          return { __xlsxRange: true, values, rows, cols }
        }
        if (index < 1 || index > cols) return '#VALUE!'
        const orderRows = Array.from({ length: rows }, (_, r) => r)
        orderRows.sort((a, b) => order * compareValues(range.values[a * cols + (index - 1)] ?? null, range.values[b * cols + (index - 1)] ?? null))
        const values: XlsxComputedValue[] = []
        for (const r of orderRows) values.push(...range.values.slice(r * cols, r * cols + cols))
        return { __xlsxRange: true, values, rows, cols }
      }
      case 'FILTER': {
        const range = args[0]
        const include = args[1]
        if (!range || !isRangeValue(range) || !include || !isRangeValue(include)) return '#VALUE!'
        const rows = range.rows ?? range.values.length
        const cols = range.cols ?? 1
        const truthy = (value: XlsxComputedValue): boolean =>
          value === true || (typeof value === 'number' && value !== 0) || (typeof value === 'string' && value.toLowerCase() === 'true')
        if (include.values.length === rows) {
          const kept: XlsxComputedValue[] = []
          for (let r = 0; r < rows; r += 1) {
            if (truthy(include.values[r] ?? null)) kept.push(...range.values.slice(r * cols, r * cols + cols))
          }
          if (kept.length === 0) return args[2] !== undefined ? scalar(args, 2) : '#N/A'
          return { __xlsxRange: true, values: kept, rows: kept.length / cols, cols }
        }
        if (include.values.length === cols) {
          const keptCols = Array.from({ length: cols }, (_, c) => c).filter((c) => truthy(include.values[c] ?? null))
          if (keptCols.length === 0) return args[2] !== undefined ? scalar(args, 2) : '#N/A'
          const values: XlsxComputedValue[] = []
          for (let r = 0; r < rows; r += 1) for (const c of keptCols) values.push(range.values[r * cols + c] ?? null)
          return { __xlsxRange: true, values, rows, cols: keptCols.length }
        }
        return '#VALUE!'
      }
      case 'REPT': {
        const text = xlsxToString(scalar(args, 0))
        const count = Math.max(0, Math.trunc(xlsxToNumber(scalar(args, 1)) ?? 0))
        if (count > 32767) return '#VALUE!'
        return text.repeat(count)
      }
      case 'ISBLANK': {
        const value = scalar(args, 0)
        return value === null || value === ''
      }
      case 'ISERROR': return isXlsxError(scalar(args, 0))
      case 'NA': return '#N/A'
      case 'TODAY': return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
      case 'IFS': {
        if (args.length < 2 || args.length % 2 !== 0) return '#VALUE!'
        for (let index = 0; index < args.length; index += 2) {
          const condition = scalar(args, index)
          if (isXlsxError(condition)) return condition
          if (condition === true || (typeof condition === 'number' && condition !== 0) || (typeof condition === 'string' && condition.trim().toUpperCase() === 'TRUE')) {
            return scalar(args, index + 1)
          }
        }
        return '#N/A'
      }
      case 'SWITCH': {
        if (args.length < 3) return '#VALUE!'
        const expression = scalar(args, 0)
        if (isXlsxError(expression)) return expression
        let index = 1
        for (; index + 1 < args.length; index += 2) {
          if (compareValues(expression, scalar(args, index)) === 0) return scalar(args, index + 1)
        }
        if (index < args.length) return scalar(args, index)
        return '#N/A'
      }
      case 'LOOKUP': {
        if (args.length < 2) return '#VALUE!'
        const lookup = scalar(args, 0)
        const lookupRange = args[1]
        if (!lookupRange || !isRangeValue(lookupRange)) return '#VALUE!'
        const resultValues = args[2] && isRangeValue(args[2]) ? args[2].values : lookupRange.values
        let best = -1
        for (let index = 0; index < lookupRange.values.length; index += 1) {
          const cmp = compareValues(lookupRange.values[index] ?? null, lookup)
          if (cmp <= 0) best = index
          else break
        }
        return best >= 0 ? (resultValues[best] ?? null) : '#N/A'
      }
      case 'ROWS':
      case 'COLUMNS': {
        const range = args[0]
        if (!range || !isRangeValue(range)) return '#VALUE!'
        return name === 'ROWS' ? (range.rows ?? range.values.length) : (range.cols ?? 1)
      }
      default: return '#NAME?'
    }
  }

  const parsePrimary = (): XlsxEvalValue | null => {
    const token = peek()
    if (!token) return null
    if (token.kind === 'number') {
      pos += 1
      const numeric = Number(token.value)
      return Number.isFinite(numeric) ? numeric : '#VALUE!'
    }
    if (token.kind === 'string') { pos += 1; return token.value }
    if (isOp('(')) {
      pos += 1
      const inner = parseExpression()
      return expectOp(')') ? inner : '#VALUE!'
    }
    if (isOp('-') || isOp('+')) {
      const negate = isOp('-')
      pos += 1
      const inner = parseUnary()
      if (isRangeValue(inner)) return '#VALUE!'
      const n = xlsxToNumber(inner)
      if (n === null) return '#VALUE!'
      return negate ? -n : n
    }
    let sheet: string | undefined
    if (token.kind === 'sheet') {
      sheet = normalizeSheetName(token.value)
      pos += 1
      if (!expectOp('!')) return '#REF!'
    }
    const next = peek()
    if (!next || next.kind !== 'ident') return '#VALUE!'
    pos += 1
    if (isOp('(')) {
      pos += 1
      const args: XlsxEvalValue[] = []
      if (!isOp(')')) {
        for (;;) {
          args.push(parseExpression())
          if (isOp(',')) { pos += 1; continue }
          break
        }
      }
      if (!expectOp(')')) return '#VALUE!'
      return callFunction(next.value.toUpperCase(), args)
    }
    const upper = next.value.toUpperCase()
    if (!sheet && upper === 'TRUE') return true
    if (!sheet && upper === 'FALSE') return false
    let endRef: string | undefined
    if (isOp(':')) {
      pos += 1
      const second = peek()
      if (!second || second.kind !== 'ident') return '#REF!'
      pos += 1
      endRef = second.value
    }
    return resolveRef(sheet ?? context.defaultSheet, next.value, endRef)
  }
  const parseUnary = (): XlsxEvalValue => {
    if (!peek()) return '#VALUE!'
    return parsePrimary() as XlsxEvalValue
  }
  const parsePower = (): XlsxEvalValue => {
    let left = parseUnary()
    while (isOp('^')) {
      pos += 1
      const right = parseUnary()
      const a = isRangeValue(left) ? null : xlsxToNumber(left)
      const b = isRangeValue(right) ? null : xlsxToNumber(right)
      left = a === null || b === null ? '#VALUE!' : a ** b
    }
    return left
  }
  const parsePostfix = (): XlsxEvalValue => {
    let value = parsePower()
    while (isOp('%')) {
      pos += 1
      if (isRangeValue(value)) return '#VALUE!'
      const n = xlsxToNumber(value)
      value = n === null ? '#VALUE!' : n / 100
    }
    return value
  }
  const parseMultiplicative = (): XlsxEvalValue => {
    let left = parsePostfix()
    while (isOp('*') || isOp('/')) {
      const op = consume().value
      const right = parsePostfix()
      if (isRangeValue(left) || isRangeValue(right)) { left = '#VALUE!'; continue }
      if (isXlsxError(left)) continue
      if (isXlsxError(right)) { left = right; continue }
      const a = xlsxToNumber(left)
      const b = xlsxToNumber(right)
      if (a === null || b === null) left = '#VALUE!'
      else if (op === '/' && b === 0) left = '#DIV/0!'
      else left = op === '*' ? a * b : a / b
    }
    return left
  }
  const parseAdditive = (): XlsxEvalValue => {
    let left = parseMultiplicative()
    while (isOp('+') || isOp('-')) {
      const op = consume().value
      const right = parseMultiplicative()
      if (isRangeValue(left) || isRangeValue(right)) { left = '#VALUE!'; continue }
      if (isXlsxError(left)) continue
      if (isXlsxError(right)) { left = right; continue }
      const a = xlsxToNumber(left)
      const b = xlsxToNumber(right)
      left = a === null || b === null ? '#VALUE!' : op === '+' ? a + b : a - b
    }
    return left
  }
  const parseConcat = (): XlsxEvalValue => {
    let left = parseAdditive()
    while (isOp('&')) {
      pos += 1
      const right = parseAdditive()
      const a = isRangeValue(left) ? '' : left
      const b = isRangeValue(right) ? '' : right
      left = isXlsxError(a) ? a : isXlsxError(b) ? b : xlsxToString(a) + xlsxToString(b)
    }
    return left
  }
  const parseComparison = (): XlsxEvalValue => {
    let left = parseConcat()
    while (isOp('=') || isOp('<>') || isOp('<') || isOp('<=') || isOp('>') || isOp('>=')) {
      const op = consume().value
      const right = parseConcat()
      if (isRangeValue(left) || isRangeValue(right)) { left = '#VALUE!'; continue }
      if (isXlsxError(left)) continue
      if (isXlsxError(right)) { left = right; continue }
      const cmp = compareValues(left, right)
      left = op === '=' ? cmp === 0 : op === '<>' ? cmp !== 0 : op === '<' ? cmp < 0 : op === '<=' ? cmp <= 0 : op === '>' ? cmp > 0 : cmp >= 0
    }
    return left
  }
  const parseExpression = (): XlsxEvalValue => parseComparison()
  try {
    const value = parseExpression()
    if (pos !== tokens.length) return '#VALUE!'
    if (typeof value === 'number' && !Number.isFinite(value)) return '#NUM!'
    return value
  } catch {
    return '#VALUE!'
  }
}

/** 把公式中的相对单元格引用按偏移平移（用于 shared formula 从属单元格）。 */
export function shiftXlsxFormulaRefs(formula: string, rowOffset: number, colOffset: number): string {
  return formula.replace(/(\$?)([A-Za-z]{1,3})(\$?)(\d+)/g, (_whole, colAbs, colRaw, rowAbs, rowRaw) => {
    const colNum = colIndex(String(colRaw)) + (colAbs ? 0 : colOffset)
    const rowNum = Number(rowRaw) + (rowAbs ? 0 : rowOffset)
    if (colNum < 0 || rowNum < 1) return '#REF!'
    return `${colAbs}${colLetters(colNum)}${rowAbs}${rowNum}`
  })
}

interface XlsxCellModel {
  readonly ref: string
  formula?: string
  value: XlsxComputedValue
}

interface XlsxSheetModel {
  readonly name: string
  readonly path: string
  xml: string
  readonly cells: Map<string, XlsxCellModel>
  readonly formulaCells: XlsxCellModel[]
}

function xlsxCellRawValue(attrs: string, body: string, sharedStrings: readonly string[]): { value: XlsxComputedValue; formula?: string } {
  const type = /\bt="([^"]*)"/.exec(attrs)?.[1] ?? ''
  const fTag = /<f\b[^>]*>([\s\S]*?)<\/f>|<f\b([^>]*)\/>/.exec(body)
  let formula: string | undefined
  if (fTag) {
    if (fTag[1] !== undefined) {
      formula = decodeXmlEntities(fTag[1])
      if (/\bt="shared"/.test(fTag[0])) formula = `SHARED:${/\bsi="(\d+)"/.exec(fTag[0])?.[1] ?? ''}:${formula}`
    } else formula = 'SHARED_FOLLOWER'
  }
  const raw = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? ''
  if (formula) return { value: null, formula }
  let value: XlsxComputedValue = null
  if (type === 'inlineStr') {
    const parts: string[] = []
    for (const item of body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) parts.push(decodeXmlEntities(item[1] ?? ''))
    value = parts.join('')
  } else if (type === 's') {
    const index = Number(raw)
    value = Number.isInteger(index) ? (sharedStrings[index] ?? '') : ''
  } else if (type === 'b') value = raw.trim() === '1' || raw.trim().toLowerCase() === 'true'
  else if (type === 'str' || type === 'e') value = decodeXmlEntities(raw)
  else if (raw.trim() !== '') {
    const numeric = Number(raw)
    value = Number.isFinite(numeric) ? numeric : decodeXmlEntities(raw)
  }
  return { value }
}

function buildSheetModel(name: string, path: string, xml: string, sharedStrings: readonly string[]): XlsxSheetModel {
  const cells = new Map<string, XlsxCellModel>()
  const formulaCells: XlsxCellModel[] = []
  for (const match of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const attrs = match[1] ?? ''
    const refRaw = /\br="([A-Z]{1,3}\d+)"/.exec(attrs)?.[1]
    if (!refRaw) continue
    const ref = parseA1Ref(refRaw)?.normalized ?? refRaw
    const body = match[2] ?? ''
    const parsed = xlsxCellRawValue(attrs, body, sharedStrings)
    cells.set(ref, { ref, ...(parsed.formula !== undefined ? { formula: parsed.formula } : {}), value: parsed.value })
  }
  const sharedMasters = new Map<string, string>()
  for (const cell of cells.values()) {
    const shared = cell.formula?.match(/^SHARED:(\d+):([\s\S]*)$/)
    if (shared) sharedMasters.set(shared[1]!, cell.ref)
  }
  for (const cell of cells.values()) {
    if (cell.formula === 'SHARED_FOLLOWER') {
      const cellTag = new RegExp(`<c\\b(?=[^>]*\\br="${cell.ref}")[^>]*>[\\s\\S]*?</c>`).exec(xml)?.[0] ?? ''
      const si = /\bsi="(\d+)"/.exec(cellTag)?.[1] ?? ''
      const masterRef = sharedMasters.get(si) ?? ''
      const master = masterRef ? cells.get(masterRef) : undefined
      const masterFormula = master?.formula?.replace(/^SHARED:\d+:/, '')
      const masterPos = parseA1Ref(masterRef)
      const pos = parseA1Ref(cell.ref)
      if (masterFormula && masterPos && pos) {
        cell.formula = shiftXlsxFormulaRefs(masterFormula, pos.row - masterPos.row, pos.col - masterPos.col)
      }
    }
    if (cell.formula && cell.formula !== 'SHARED_FOLLOWER') {
      if (cell.formula.startsWith('SHARED:')) cell.formula = cell.formula.replace(/^SHARED:\d+:/, '')
      formulaCells.push(cell)
    }
  }
  return { name, path, xml, cells, formulaCells }
}

function rewriteXlsxCellCachedValue(xml: string, ref: string, formulaXml: string, result: XlsxComputedValue): string | null {
  const pattern = new RegExp(`<c\\b(?=[^>]*\\br="${ref}")[^>]*?(?:/>|>[\\s\\S]*?</c>)`)
  const match = pattern.exec(xml)
  if (!match) return null
  let attrs = /^<c\b([^>]*?)\/?>/.exec(match[0])?.[1] ?? ''
  attrs = attrs.replace(/\s+t="[^"]*"/, '')
  let typeAttr = ''
  let valueText = ''
  if (typeof result === 'number' && Number.isFinite(result)) valueText = String(Number(result.toFixed(10)))
  else if (typeof result === 'boolean') { typeAttr = ' t="b"'; valueText = result ? '1' : '0' }
  else if (isXlsxError(result) && typeof result === 'string') { typeAttr = ' t="e"'; valueText = result }
  else { typeAttr = ' t="str"'; valueText = escapeXmlText(xlsxToString(result)) }
  const cellXml = `<c${attrs}${typeAttr}>${formulaXml}<v>${valueText}</v></c>`
  return xml.slice(0, match.index) + cellXml + xml.slice(match.index + match[0].length)
}

export interface XlsxFormulaRecalcResult extends XlsxPatchResult {
  readonly formulaCells?: number
  readonly updatedCells?: number
  readonly errors?: readonly { readonly sheet: string; readonly ref: string; readonly error: string }[]
}

/** 无 DOM 公式重算：求值工作簿内公式并把结果写回缓存值（支持跨表引用、常用函数与循环检测）。 */
function writeXlsxCellValue(xml: string, ref: string, result: XlsxComputedValue): string | null {
  const pos = parseA1Ref(ref)
  if (!pos) return null
  let typeAttr = ''
  let valueText = ''
  if (typeof result === 'number' && Number.isFinite(result)) valueText = String(Number(result.toFixed(10)))
  else if (typeof result === 'boolean') { typeAttr = ' t="b"'; valueText = result ? '1' : '0' }
  else if (isXlsxError(result) && typeof result === 'string') { typeAttr = ' t="e"'; valueText = result }
  else if (result !== null && result !== '') { typeAttr = ' t="str"'; valueText = escapeXmlText(xlsxToString(result)) }
  if (valueText === '') return null
  const cellXml = `<c r="${ref}"${typeAttr}><v>${valueText}</v></c>`
  const existing = new RegExp(`<c\\b(?=[^>]*\\br="${ref}")[^>]*?(?:/>|>[\\s\\S]*?</c>)`).exec(xml)
  if (existing) {
    return xml.slice(0, existing.index) + cellXml + xml.slice(existing.index + existing[0].length)
  }
  const rowTag = new RegExp(`<row\\b[^>]*\\br="${pos.row}"[^>]*>`).exec(xml)
  if (rowTag) {
    const rowStart = rowTag.index
    const contentStart = rowStart + rowTag[0].length
    const rowEnd = xml.indexOf('</row>', contentStart)
    if (rowEnd < 0) return null
    const rowContent = xml.slice(contentStart, rowEnd)
    let insertAt = rowEnd
    for (const match of rowContent.matchAll(/<c\b[^>]*\br="([A-Z]+)\d+"/g)) {
      if (colIndex(match[1]!) > pos.col) {
        insertAt = contentStart + (match.index ?? 0)
        break
      }
    }
    return xml.slice(0, insertAt) + cellXml + xml.slice(insertAt)
  }
  const sheetDataEnd = xml.indexOf('</sheetData>')
  if (sheetDataEnd < 0) return null
  let insertAt = sheetDataEnd
  for (const match of xml.matchAll(/<row\b[^>]*\br="(\d+)"/g)) {
    if (Number(match[1]) > pos.row) {
      insertAt = match.index ?? insertAt
      break
    }
  }
  return xml.slice(0, insertAt) + `<row r="${pos.row}">${cellXml}</row>` + xml.slice(insertAt)
}

async function readXlsxExternalCellCache(zip: JSZip): Promise<Map<string, XlsxComputedValue>> {
  const result = new Map<string, XlsxComputedValue>()
  const workbookRels = await readXlsxRels(zip, 'xl/workbook.xml')
  const links = workbookRels.filter((rel) => rel.type.endsWith('/externalLink'))
  for (let index = 0; index < links.length; index += 1) {
    const rel = links[index]!
    const linkPath = resolveXlsxRelTarget('xl/workbook.xml', rel.target)
    const entry = zip.file(linkPath)
    if (!entry) continue
    const xml = await entry.async('string')
    const linkRels = await readXlsxRels(zip, linkPath)
    const externalBookTag = /<[A-Za-z0-9_:]*externalBook\b[^>]*>/.exec(xml)?.[0] ?? ''
    const externalRid = /\br:id="([^"]+)"/.exec(externalBookTag)?.[1]
    const externalRel = externalRid ? linkRels.find((item) => item.id === externalRid) : undefined
    const rawTarget = externalRel?.target ?? `Book${index + 1}.xlsx`
    const bookName = rawTarget.split(/[\\/]/).pop() ?? rawTarget
    const sheetNames: string[] = []
    for (const match of xml.matchAll(/<[A-Za-z0-9_:]*sheetName\b[^>]*\bval="([^"]*)"/g)) {
      sheetNames.push(decodeXmlEntities(match[1] ?? ''))
    }
    for (const sheetMatch of xml.matchAll(/<[A-Za-z0-9_:]*sheetData\b[^>]*\bsheetId="(\d+)"[^>]*>([\s\S]*?)<\/[A-Za-z0-9_:]*sheetData>/g)) {
      const sheetIndex = Number(sheetMatch[1])
      const sheetName = sheetNames[sheetIndex] ?? ''
      const body = sheetMatch[2] ?? ''
      for (const cellMatch of body.matchAll(/<[A-Za-z0-9_:]*cell\b([^>]*)(?:\/>|>([\s\S]*?)<\/[A-Za-z0-9_:]*cell>)/g)) {
        const attrs = cellMatch[1] ?? ''
        const cellBody = cellMatch[2] ?? ''
        const ref = /\br="([A-Z]{1,3}[0-9]+)"/.exec(attrs)?.[1]?.toUpperCase()
        if (!ref) continue
        const type = /\bt="([^"]*)"/.exec(attrs)?.[1] ?? 'n'
        const raw = /<[A-Za-z0-9_:]*v\b[^>]*>([\s\S]*?)<\/[A-Za-z0-9_:]*v>/.exec(cellBody)?.[1] ?? ''
        const text = decodeXmlEntities(raw)
        let value: XlsxComputedValue
        if (type === 'b') value = text.trim() === '1' || text.trim().toLowerCase() === 'true'
        else if (type === 'n' || type === '') {
          const numeric = Number(text)
          value = text.trim() !== '' && Number.isFinite(numeric) ? numeric : text
        } else if (type === 'e') value = text
        else value = text
        result.set(`${bookName.toLowerCase()}|${sheetName.toLowerCase()}|${ref}`, value)
        result.set(`${sheetName.toLowerCase()}|${ref}`, value)
      }
    }
  }
  return result
}

export async function recalculateXlsxFormulas(data: Uint8Array): Promise<XlsxFormulaRecalcResult> {
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch { return { bytes: null, reason: 'not-xlsx' } }
  const sheetPaths = await resolveSheetPaths(zip)
  if (!sheetPaths) return { bytes: null, reason: 'no-workbook' }
  const sharedEntry = zip.file('xl/sharedStrings.xml')
  const sharedStrings = sharedEntry ? readSharedStringsXml(await sharedEntry.async('string')) : []
  const externalCells = await readXlsxExternalCellCache(zip)
  const models = new Map<string, XlsxSheetModel>()
  for (const [name, path] of sheetPaths) {
    const entry = zip.file(path)
    if (!entry) continue
    models.set(name, buildSheetModel(name, path, await entry.async('string'), sharedStrings))
  }
  const memo = new Map<string, XlsxComputedValue>()
  const spillValueMap = new Map<string, XlsxComputedValue>()
  const spillResults: {
    sheet: string
    originRef: string
    rows: number
    cols: number
    values: XlsxComputedValue[]
  }[] = []
  const visiting = new Set<string>()
  const errors: { sheet: string; ref: string; error: string }[] = []
  const evalCell = (sheet: string, ref: string): XlsxComputedValue => {
    const model = models.get(sheet)
    if (!model) return '#REF!'
    const normalized = parseA1Ref(ref)?.normalized
    if (!normalized) return '#REF!'
    const key = `${sheet}!${normalized}`
    if (memo.has(key)) return memo.get(key)!
    if (spillValueMap.has(key)) return spillValueMap.get(key)!
    const cell = model.cells.get(normalized)
    if (!cell || !cell.formula) return cell ? cell.value : null
    if (visiting.has(key)) return '#CIRC!'
    visiting.add(key)
    const rawValue = evaluateXlsxFormulaValue(cell.formula, {
      defaultSheet: sheet,
      getCell: (targetSheet, targetRef) => evalCell(targetSheet ?? sheet, targetRef),
      getExternalCell: (book, targetSheet, targetRef) =>
        externalCells.get(`${book.toLowerCase()}|${targetSheet.toLowerCase()}|${targetRef}`) ??
        externalCells.get(`${targetSheet.toLowerCase()}|${targetRef}`) ??
        '#REF!',
    })
    let result: XlsxComputedValue
    if (isRangeValue(rawValue)) {
      const origin = parseA1Ref(normalized)!
      const rows = rawValue.rows ?? rawValue.values.length
      const cols = rawValue.cols ?? 1
      let collided = false
      for (let r = 0; r < rows && !collided; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          if (r === 0 && c === 0) continue
          const targetRef = `${colLetters(origin.col + c)}${origin.row + r}`
          const targetCell = model.cells.get(targetRef)
          if (targetCell && (targetCell.formula || (targetCell.value !== null && targetCell.value !== ''))) {
            collided = true
            break
          }
        }
      }
      if (collided) {
        result = '#SPILL!'
      } else {
        result = rawValue.values[0] ?? null
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            if (r === 0 && c === 0) continue
            const targetRef = `${colLetters(origin.col + c)}${origin.row + r}`
            spillValueMap.set(`${sheet}!${targetRef}`, rawValue.values[r * cols + c] ?? null)
          }
        }
        spillResults.push({ sheet, originRef: normalized, rows, cols, values: [...rawValue.values] })
      }
    } else {
      result = rawValue
    }
    visiting.delete(key)
    memo.set(key, result)
    cell.value = result
    if (isXlsxError(result) && typeof result === 'string') errors.push({ sheet, ref: normalized, error: result })
    return result
  }
  let formulaCells = 0
  let updatedCells = 0
  for (const model of models.values()) {
    for (const cell of model.formulaCells) {
      formulaCells += 1
      const result = evalCell(model.name, cell.ref)
      const cellTag = new RegExp(`<c\\b(?=[^>]*\\br="${cell.ref}")[^>]*>[\\s\\S]*?</c>`).exec(model.xml)?.[0] ?? ''
      const formulaXml = /<f\b[^>]*\/>|<f\b[^>]*>[\s\S]*?<\/f>/.exec(cellTag)?.[0] ?? ''
      const nextXml = rewriteXlsxCellCachedValue(model.xml, cell.ref, formulaXml, result)
      if (nextXml && nextXml !== model.xml) {
        model.xml = nextXml
        updatedCells += 1
      }
    }
  }
  for (const spill of spillResults) {
    const model = models.get(spill.sheet)
    if (!model) continue
    const origin = parseA1Ref(spill.originRef)
    if (!origin) continue
    for (let r = 0; r < spill.rows; r += 1) {
      for (let c = 0; c < spill.cols; c += 1) {
        if (r === 0 && c === 0) continue
        const value = spill.values[r * spill.cols + c] ?? null
        if (value === null || value === '') continue
        const targetRef = `${colLetters(origin.col + c)}${origin.row + r}`
        const nextXml = writeXlsxCellValue(model.xml, targetRef, value)
        if (nextXml && nextXml !== model.xml) {
          model.xml = nextXml
          updatedCells += 1
        }
      }
    }
  }
  try {
    for (const model of models.values()) zip.file(model.path, model.xml)
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, formulaCells, updatedCells, errors }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export interface XlsxChartInfo {
  readonly chartIndex: number
  readonly chartPath: string
  readonly data: PptxChartData
}

export interface XlsxChartSeedSheet {
  readonly name: string
  readonly charts: readonly XlsxChartInfo[]
}

export interface XlsxChartSeed {
  readonly sheets: readonly XlsxChartSeedSheet[]
  readonly reason?: XlsxPatchReason
}

export type XlsxChartObjectOp =
  | {
      readonly kind: 'add'
      readonly sheet: string
      readonly data: PptxChartData
      readonly fromCol?: number
      readonly fromRow?: number
      readonly toCol?: number
      readonly toRow?: number
    }
  | { readonly kind: 'remove'; readonly sheet: string; readonly chartIndex: number }
  | {
      readonly kind: 'update'
      readonly sheet: string
      readonly chartIndex: number
      readonly title?: string
      readonly chartType?: PptxChartType
      readonly data?: PptxChartData
    }

export type XlsxChartObjectReason = XlsxPatchReason | 'chart-missing' | 'invalid-chart'

export interface XlsxChartObjectPatchResult {
  readonly bytes: Uint8Array | null
  readonly reason?: XlsxChartObjectReason
  readonly changedCharts?: number
}

function xlsxPartRelsPath(partPath: string): string {
  const slash = partPath.lastIndexOf('/')
  const dir = slash >= 0 ? partPath.slice(0, slash) : ''
  const file = slash >= 0 ? partPath.slice(slash + 1) : partPath
  return dir ? `${dir}/_rels/${file}.rels` : `_rels/${file}.rels`
}

function resolveXlsxRelTarget(partPath: string, target: string): string {
  if (target.startsWith('/')) return normalizeZipPath(target.replace(/^\/+/, ''))
  const slash = partPath.lastIndexOf('/')
  const dir = slash >= 0 ? partPath.slice(0, slash) : ''
  return normalizeZipPath(dir ? `${dir}/${target}` : target)
}

function relativeXlsxTarget(partPath: string, targetPath: string): string {
  const from = partPath.split('/').slice(0, -1).filter(Boolean)
  const to = targetPath.split('/').filter(Boolean)
  let same = 0
  while (same < from.length && same < to.length - 1 && from[same] === to[same]) same += 1
  return [...Array(from.length - same).fill('..'), ...to.slice(same)].join('/')
}

interface XlsxRelEntry {
  readonly id: string
  readonly type: string
  readonly target: string
}

async function readXlsxRels(zip: JSZip, partPath: string): Promise<XlsxRelEntry[]> {
  const entry = zip.file(xlsxPartRelsPath(partPath))
  if (!entry) return []
  const xml = await entry.async('string')
  const rels: XlsxRelEntry[] = []
  for (const match of xml.matchAll(/<Relationship\b[^>]*>/g)) {
    const tag = match[0]
    const id = /\bId="([^"]+)"/.exec(tag)?.[1] ?? ''
    const type = /\bType="([^"]+)"/.exec(tag)?.[1] ?? ''
    const target = decodeXmlEntities(/\bTarget="([^"]+)"/.exec(tag)?.[1] ?? '')
    if (id && target) rels.push({ id, type, target })
  }
  return rels
}

async function appendXlsxRelationship(zip: JSZip, partPath: string, type: string, target: string): Promise<string> {
  const relsPath = xlsxPartRelsPath(partPath)
  const entry = zip.file(relsPath)
  let relsXml =
    (await entry?.async('string')) ??
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>'
  let maxRid = 0
  for (const match of relsXml.matchAll(/\bId="rId(\d+)"/g)) maxRid = Math.max(maxRid, Number(match[1]))
  const rid = `rId${maxRid + 1}`
  const relation = `<Relationship Id="${rid}" Type="${type}" Target="${target}"/>`
  relsXml = relsXml.includes('</Relationships>')
    ? relsXml.replace('</Relationships>', `${relation}</Relationships>`)
    : `${relsXml}${relation}`
  zip.file(relsPath, relsXml)
  return rid
}

async function ensureXlsxContentTypeOverride(zip: JSZip, partName: string, contentType: string): Promise<void> {
  const entry = zip.file('[Content_Types].xml')
  if (!entry) return
  const xml = await entry.async('string')
  if (xml.includes(`PartName="${partName}"`)) return
  const override = `<Override PartName="${partName}" ContentType="${contentType}"/>`
  const next = xml.includes('</Types>') ? xml.replace('</Types>', `${override}</Types>`) : `${xml}${override}`
  zip.file('[Content_Types].xml', next)
}

function xlsxDrawingPathFromXml(sheetXml: string, rels: readonly XlsxRelEntry[], sheetPath: string): string | null {
  const tag = /<drawing\b[^>]*\/?>/.exec(sheetXml)?.[0] ?? ''
  const rid = /\br:id="([^"]+)"/.exec(tag)?.[1]
  if (!rid) return null
  const rel = rels.find((item) => item.id === rid)
  return rel ? resolveXlsxRelTarget(sheetPath, rel.target) : null
}

async function readSheetChartsFromPackage(
  zip: JSZip,
  sheetPath: string,
  sheetXml: string,
): Promise<{ charts: XlsxChartInfo[]; drawingPath: string | null; drawingXml: string; chartPaths: string[] }> {
  const rels = await readXlsxRels(zip, sheetPath)
  const drawingPath = xlsxDrawingPathFromXml(sheetXml, rels, sheetPath)
  if (!drawingPath) return { charts: [], drawingPath: null, drawingXml: '', chartPaths: [] }
  const drawingEntry = zip.file(drawingPath)
  if (!drawingEntry) return { charts: [], drawingPath: null, drawingXml: '', chartPaths: [] }
  const drawingXml = await drawingEntry.async('string')
  const drawingRels = await readXlsxRels(zip, drawingPath)
  const charts: XlsxChartInfo[] = []
  const chartPaths: string[] = []
  for (const match of drawingXml.matchAll(/<c:chart\b[^>]*\/?>/g)) {
    const rid = /\br:id="([^"]+)"/.exec(match[0])?.[1]
    if (!rid) continue
    const rel = drawingRels.find((item) => item.id === rid)
    if (!rel) continue
    const chartPath = resolveXlsxRelTarget(drawingPath, rel.target)
    const chartEntry = zip.file(chartPath)
    if (!chartEntry) continue
    const parsed = parsePptxChartXml(await chartEntry.async('string'))
    if (!parsed) continue
    charts.push({ chartIndex: charts.length, chartPath, data: parsed })
    chartPaths.push(chartPath)
  }
  return { charts, drawingPath, drawingXml, chartPaths }
}

/** 读取每个工作表内嵌的图表（标题/类型/系列缓存）与图表部件路径。 */
export async function extractXlsxChartSeed(data: Uint8Array): Promise<XlsxChartSeed> {
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { sheets: [], reason: 'not-xlsx' }
  }
  const sheetPaths = await resolveSheetPaths(zip)
  if (!sheetPaths) return { sheets: [], reason: 'no-workbook' }
  const sheets: XlsxChartSeedSheet[] = []
  for (const [name, path] of sheetPaths) {
    const entry = zip.file(path)
    if (!entry) continue
    const sheetXml = await entry.async('string')
    const found = await readSheetChartsFromPackage(zip, path, sheetXml)
    sheets.push({ name, charts: found.charts })
  }
  return { sheets }
}

function xlsxChartAnchorXml(
  frameId: number,
  chartNo: number,
  rid: string,
  fromCol: number,
  fromRow: number,
  toCol: number,
  toRow: number,
): string {
  return `<xdr:twoCellAnchor><xdr:from><xdr:col>${fromCol}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${fromRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${toCol}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${toRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${frameId}" name="图表 ${chartNo}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="${rid}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`
}

/** 新增/删除/更新 XLSX 图表对象（新增时自动搭建 drawing 与关系链，更新可改标题/类型/数据）。 */
export async function patchXlsxChartObjects(
  data: Uint8Array,
  ops: readonly XlsxChartObjectOp[],
): Promise<XlsxChartObjectPatchResult> {
  if (ops.length === 0) return { bytes: data, changedCharts: 0 }
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { bytes: null, reason: 'not-xlsx' }
  }
  const sheetPaths = await resolveSheetPaths(zip)
  if (!sheetPaths) return { bytes: null, reason: 'no-workbook' }
  try {
    let changedCharts = 0
    for (const op of ops) {
      const sheetPath = sheetPaths.get(op.sheet)
      if (!sheetPath) return { bytes: null, reason: 'invalid-sheet' }
      const sheetEntry = zip.file(sheetPath)
      if (!sheetEntry) return { bytes: null, reason: 'no-sheet' }
      let sheetXml = await sheetEntry.async('string')
      const found = await readSheetChartsFromPackage(zip, sheetPath, sheetXml)
      if (op.kind === 'remove') {
        if (!found.drawingPath) return { bytes: null, reason: 'chart-missing' }
        if (!found.charts[op.chartIndex]) return { bytes: null, reason: 'chart-missing' }
        const frames = Array.from(
          found.drawingXml.matchAll(/<(?:xdr:)?graphicFrame\b[^>]*>[\s\S]*?<\/(?:xdr:)?graphicFrame>/g),
        ).filter((match) => /<c:chart\b/.test(match[0]))
        const target = frames[op.chartIndex]
        if (!target || target.index === undefined) return { bytes: null, reason: 'chart-missing' }
        zip.file(
          found.drawingPath,
          found.drawingXml.slice(0, target.index) + found.drawingXml.slice(target.index + target[0].length),
        )
        changedCharts += 1
        continue
      }
      if (op.kind === 'update') {
        const info = found.charts[op.chartIndex]
        if (!info) return { bytes: null, reason: 'chart-missing' }
        const chartEntry = zip.file(info.chartPath)
        if (!chartEntry) return { bytes: null, reason: 'chart-missing' }
        const originalXml = await chartEntry.async('string')
        const parsedOriginal = parsePptxChartXml(originalXml)
        if (!parsedOriginal) return { bytes: null, reason: 'chart-missing' }
        const nextType = op.chartType ?? op.data?.chartType ?? info.data.chartType
        if (nextType === 'unknown') return { bytes: null, reason: 'invalid-chart' }
        const nextData: PptxChartData = op.data ?? {
          ...info.data,
          ...(op.title !== undefined ? { title: op.title } : {}),
          chartType: nextType,
        }
        let nextXml = originalXml
        if (nextType !== parsedOriginal.chartType) {
          const typed = patchPptxChartTypeXml(nextXml, nextType)
          if (!typed) return { bytes: null, reason: 'invalid-chart' }
          nextXml = typed
        }
        const dataPatched = patchPptxChartXml(nextXml, { ...nextData, chartType: nextType })
        if (!dataPatched) return { bytes: null, reason: 'invalid-chart' }
        if (dataPatched !== originalXml) {
          zip.file(info.chartPath, dataPatched)
          changedCharts += 1
        }
        continue
      }
      const chartXml = buildPptxChartXml(op.data)
      if (!chartXml) return { bytes: null, reason: 'invalid-chart' }
      let maxChart = 0
      for (const name of Object.keys(zip.files)) {
        const match = /^xl\/charts\/chart(\d+)\.xml$/.exec(name)
        if (match) maxChart = Math.max(maxChart, Number(match[1]))
      }
      const chartNo = maxChart + 1
      const chartPath = `xl/charts/chart${chartNo}.xml`
      zip.file(chartPath, chartXml)
      await ensureXlsxContentTypeOverride(
        zip,
        `/${chartPath}`,
        'application/vnd.openxmlformats-officedocument.drawingml.chart+xml',
      )
      let drawingPath = found.drawingPath
      let drawingXml = found.drawingXml
      if (!drawingPath) {
        let maxDrawing = 0
        for (const name of Object.keys(zip.files)) {
          const match = /^xl\/drawings\/drawing(\d+)\.xml$/.exec(name)
          if (match) maxDrawing = Math.max(maxDrawing, Number(match[1]))
        }
        const drawingNo = maxDrawing + 1
        drawingPath = `xl/drawings/drawing${drawingNo}.xml`
        drawingXml =
          '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"></xdr:wsDr>'
        zip.file(drawingPath, drawingXml)
        await ensureXlsxContentTypeOverride(
          zip,
          `/${drawingPath}`,
          'application/vnd.openxmlformats-officedocument.drawing+xml',
        )
        const drawingRid = await appendXlsxRelationship(
          zip,
          sheetPath,
          'http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing',
          relativeXlsxTarget(sheetPath, drawingPath),
        )
        const drawingRef = `<drawing r:id="${drawingRid}"/>`
        const close = sheetXml.lastIndexOf('</worksheet>')
        if (close < 0) return { bytes: null, reason: 'no-sheet' }
        sheetXml = sheetXml.slice(0, close) + drawingRef + sheetXml.slice(close)
        zip.file(sheetPath, sheetXml)
      }
      const chartRid = await appendXlsxRelationship(
        zip,
        drawingPath,
        'http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart',
        relativeXlsxTarget(drawingPath, chartPath),
      )
      let maxId = 1
      for (const match of drawingXml.matchAll(/<[A-Za-z0-9_:]*cNvPr\b[^>]*\bid="(\d+)"/g)) {
        maxId = Math.max(maxId, Number(match[1]))
      }
      const anchor = xlsxChartAnchorXml(
        maxId + 1,
        chartNo,
        chartRid,
        op.fromCol ?? 3,
        op.fromRow ?? 1,
        op.toCol ?? 11,
        op.toRow ?? 18,
      )
      drawingXml = drawingXml.replace('</xdr:wsDr>', `${anchor}</xdr:wsDr>`)
      zip.file(drawingPath, drawingXml)
      changedCharts += 1
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    return { bytes, changedCharts }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

export type XlsxPivotAggregate = 'sum' | 'count' | 'average'

export interface XlsxPivotSummarySpec {
  readonly sourceSheet: string
  /** 分组列（0 基），默认第一列。 */
  readonly rowField: number
  /** 数值汇总列（0 基），默认第二列。 */
  readonly valueField: number
  readonly aggregate?: XlsxPivotAggregate
  /** 目标工作表名，默认「透视汇总」；重名时自动追加序号。 */
  readonly targetSheet?: string
}

export interface XlsxPivotSummaryResult extends XlsxPatchResult {
  readonly targetSheet?: string
  readonly groups?: number
}

/** 按分组列对数据区（不含表头）聚合生成新的「透视汇总」工作表（纯数值汇总，不依赖真实 pivot 对象）。 */
export async function createXlsxPivotSummary(
  data: Uint8Array,
  spec: XlsxPivotSummarySpec,
): Promise<XlsxPivotSummaryResult> {
  if (!Number.isInteger(spec.rowField) || spec.rowField < 0 || !Number.isInteger(spec.valueField) || spec.valueField < 0) {
    return { bytes: null, reason: 'invalid-cell' }
  }
  const aggregate = spec.aggregate ?? 'sum'
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { bytes: null, reason: 'not-xlsx' }
  }
  const sheetPaths = await resolveSheetPaths(zip)
  if (!sheetPaths) return { bytes: null, reason: 'no-workbook' }
  const sourcePath = sheetPaths.get(spec.sourceSheet)
  if (!sourcePath) return { bytes: null, reason: 'invalid-sheet' }
  const sharedEntry = zip.file('xl/sharedStrings.xml')
  const sharedStrings = sharedEntry ? readSharedStringsXml(await sharedEntry.async('string')) : []
  const sourceXml = await zip.file(sourcePath)!.async('string')
  const { rows } = readSeedSheetCells(sourceXml, sharedStrings, 5000, 100)
  if (rows.length === 0) return { bytes: null, reason: 'invalid-cell' }
  interface Bucket { sum: number; count: number }
  const buckets = new Map<string, Bucket>()
  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r] ?? []
    const key = (row[spec.rowField] ?? '').trim()
    if (!key) continue
    const rawValue = (row[spec.valueField] ?? '').trim()
    const numeric = rawValue !== '' && Number.isFinite(Number(rawValue)) ? Number(rawValue) : 0
    const bucket = buckets.get(key) ?? { sum: 0, count: 0 }
    if (rawValue !== '' && Number.isFinite(Number(rawValue))) {
      bucket.sum += numeric
      bucket.count += 1
    }
    buckets.set(key, bucket)
  }
  if (buckets.size === 0) return { bytes: null, reason: 'invalid-cell' }
  const baseName = (spec.targetSheet?.trim() || '透视汇总').slice(0, 28)
  let targetSheet = baseName
  let seq = 2
  while (sheetPaths.has(targetSheet)) {
    targetSheet = `${baseName}${seq}`.slice(0, 31)
    seq += 1
  }
  const rowHeader = (rows[0]?.[spec.rowField] ?? '分组').trim() || '分组'
  const valueHeader = (rows[0]?.[spec.valueField] ?? '数值').trim() || '数值'
  const aggLabel = aggregate === 'count' ? '计数' : aggregate === 'average' ? '平均值' : '求和'
  const output: string[][] = [[rowHeader, `${aggLabel}:${valueHeader}`]]
  for (const [key, bucket] of Array.from(buckets.entries()).sort((a, b) => a[0].localeCompare(b[0], 'zh-CN'))) {
    const value =
      aggregate === 'count'
        ? bucket.count
        : aggregate === 'average'
          ? bucket.count > 0
            ? Math.round((bucket.sum / bucket.count) * 1e10) / 1e10
            : 0
          : Math.round(bucket.sum * 1e10) / 1e10
    output.push([key, String(value)])
  }
  const added = await patchXlsxSheetStructure(data, { add: [targetSheet] })
  if (!added.bytes) return { bytes: null, reason: added.reason }
  const edits: XlsxCellEdit[] = []
  for (let r = 0; r < output.length; r += 1) {
    for (let c = 0; c < output[r]!.length; c += 1) {
      edits.push({ sheet: targetSheet, ref: `${colLetters(c)}${r + 1}`, kind: 'string', value: output[r]![c]! })
    }
  }
  const filled = await patchXlsxCells(added.bytes, edits)
  if (!filled.bytes) return { bytes: null, reason: filled.reason }
  return { bytes: filled.bytes, targetSheet, groups: buckets.size }
}

export interface XlsxPivotTableInfo {
  readonly name: string
  readonly cacheId: number
  readonly pivotTablePath: string
}

export interface XlsxPivotSeed {
  readonly tables: readonly XlsxPivotTableInfo[]
  readonly reason?: XlsxPatchReason
}

/** 读取工作簿内的真实数据透视表清单（pivotTable 部件与 cacheId）。 */
export async function extractXlsxPivotSeed(data: Uint8Array): Promise<XlsxPivotSeed> {
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { tables: [], reason: 'not-xlsx' }
  }
  const tables: XlsxPivotTableInfo[] = []
  for (const path of Object.keys(zip.files)) {
    if (!/^xl\/pivotTables\/pivotTable\d+\.xml$/.test(path)) continue
    const xml = await zip.file(path)!.async('string')
    const open = /<pivotTableDefinition\b[^>]*>/.exec(xml)?.[0] ?? ''
    const name = decodeXmlEntities(/\bname="([^"]*)"/.exec(open)?.[1] ?? '')
    const cacheId = Number(/\bcacheId="(\d+)"/.exec(open)?.[1] ?? 0)
    if (name) tables.push({ name, cacheId: Number.isFinite(cacheId) ? cacheId : 0, pivotTablePath: path })
  }
  return { tables }
}

export interface XlsxPivotValueFieldSpec {
  readonly field: number
  readonly aggregate?: XlsxPivotAggregate
}

export interface XlsxPivotTableSpec extends XlsxPivotSummarySpec {
  /** 可选选区范围（0 基起始行列与行列数）；不传时沿用整张源工作表。 */
  readonly range?: {
    readonly startRow: number
    readonly startCol: number
    readonly rowCount: number
    readonly colCount: number
  }
  /** 多个行字段（可选，按顺序形成多级分组）；不传时沿用 rowField。 */
  readonly rowFields?: readonly number[]
  /** 多个数值汇总字段（可选）；不传时沿用 valueField + aggregate。 */
  readonly valueFields?: readonly XlsxPivotValueFieldSpec[]
  /** 透视表显示名称，默认「数据透视表N」。 */
  readonly name?: string
  /** 内置透视表样式：compact 浅色 / medium 中等（默认） / bold 加粗。 */
  readonly style?: 'compact' | 'medium' | 'bold'
  /** 仅显示某个分组值（在该分组字段上隐藏其他项）；不传导出全部。 */
  readonly rowFilter?: string
  /** 透视表样式细节开关（表头、行列条纹、末列加粗），默认沿用内置样式默认值。 */
  readonly styleOptions?: {
    readonly rowHeaders?: boolean
    readonly colHeaders?: boolean
    readonly rowStripes?: boolean
    readonly colStripes?: boolean
    readonly lastColumn?: boolean
  }
}

export interface XlsxPivotTableResult extends XlsxPatchResult {
  readonly targetSheet?: string
  readonly pivotName?: string
  readonly groups?: number
}

/** 创建真实数据透视表对象（pivotTable + pivotCacheDefinition + pivotCacheRecords + workbook/sheet 关系）。 */
export async function createXlsxPivotTable(
  data: Uint8Array,
  spec: XlsxPivotTableSpec,
): Promise<XlsxPivotTableResult> {
  if (!Number.isInteger(spec.rowField) || spec.rowField < 0 || !Number.isInteger(spec.valueField) || spec.valueField < 0) {
    return { bytes: null, reason: 'invalid-cell' }
  }
  let zip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    zip = await JSZipImpl.loadAsync(data)
  } catch {
    return { bytes: null, reason: 'not-xlsx' }
  }
  const sheetPaths = await resolveSheetPaths(zip)
  if (!sheetPaths) return { bytes: null, reason: 'no-workbook' }
  const sourcePath = sheetPaths.get(spec.sourceSheet)
  if (!sourcePath) return { bytes: null, reason: 'invalid-sheet' }
  const sharedEntry = zip.file('xl/sharedStrings.xml')
  const sharedStrings = sharedEntry ? readSharedStringsXml(await sharedEntry.async('string')) : []
  const sourceXml = await zip.file(sourcePath)!.async('string')
  const { rows: seedRows } = readSeedSheetCells(sourceXml, sharedStrings, 5000, 100)
  let rows = seedRows
  if (spec.range) {
    const { startRow, startCol, rowCount, colCount } = spec.range
    if (
      !Number.isInteger(startRow) ||
      !Number.isInteger(startCol) ||
      !Number.isInteger(rowCount) ||
      !Number.isInteger(colCount) ||
      startRow < 0 ||
      startCol < 0 ||
      rowCount < 1 ||
      colCount < 1
    ) {
      return { bytes: null, reason: 'invalid-cell' }
    }
    rows = seedRows.slice(startRow, startRow + rowCount).map((row) => row.slice(startCol, startCol + colCount))
  }
  if (rows.length < 2) return { bytes: null, reason: 'invalid-cell' }
  let maxCol = 0
  for (const row of rows) {
    for (let c = row.length - 1; c >= 0; c -= 1) {
      if ((row[c] ?? '').trim() !== '') { maxCol = Math.max(maxCol, c); break }
    }
  }
  const rowFieldList =
    spec.rowFields && spec.rowFields.length > 0
      ? Array.from(new Set(spec.rowFields))
      : [spec.rowField]
  if (rowFieldList.some((field) => !Number.isInteger(field) || field < 0)) {
    return { bytes: null, reason: 'invalid-cell' }
  }
  const fieldCount = maxCol + 1
  if (rowFieldList.some((field) => field >= fieldCount)) {
    return { bytes: null, reason: 'invalid-cell' }
  }
  const fieldNames: string[] = []
  for (let c = 0; c < fieldCount; c += 1) {
    fieldNames.push((rows[0]?.[c] ?? '').trim() || `列${c + 1}`)
  }
  const valueSpecs: XlsxPivotValueFieldSpec[] =
    spec.valueFields && spec.valueFields.length > 0
      ? [...spec.valueFields]
      : [{ field: spec.valueField, aggregate: spec.aggregate ?? 'sum' }]
  if (valueSpecs.some((item) => !Number.isInteger(item.field) || item.field < 0)) {
    return { bytes: null, reason: 'invalid-cell' }
  }
  const dataRows = rows.slice(1).filter((row) => row.some((cell) => (cell ?? '').trim() !== ''))
  if (dataRows.length === 0) return { bytes: null, reason: 'invalid-cell' }
  const groups = new Map<string, { sum: number; count: number }[]>()
  const distinctByCol: string[][] = Array.from({ length: fieldCount }, () => [])
  for (const row of dataRows) {
    const tuple = rowFieldList.map((field) => (row[field] ?? '').trim() || '（空）')
    const key = tuple.join('\u0001')
    const buckets = groups.get(key) ?? valueSpecs.map(() => ({ sum: 0, count: 0 }))
    valueSpecs.forEach((valueSpec, valueIndex) => {
      const rawValue = (row[valueSpec.field] ?? '').trim()
      if (rawValue !== '' && Number.isFinite(Number(rawValue))) {
        buckets[valueIndex]!.sum += Number(rawValue)
        buckets[valueIndex]!.count += 1
      }
    })
    groups.set(key, buckets)
    for (let c = 0; c < fieldCount; c += 1) {
      const value = (row[c] ?? '').trim()
      if (value && !distinctByCol[c]!.includes(value) && distinctByCol[c]!.length < 200) {
        distinctByCol[c]!.push(value)
      }
    }
  }
  const baseName = (spec.targetSheet?.trim() || '数据透视').slice(0, 28)
  let targetSheet = baseName
  let seq = 2
  while (sheetPaths.has(targetSheet)) {
    targetSheet = `${baseName}${seq}`.slice(0, 31)
    seq += 1
  }
  let maxPivot = 0
  let maxCache = 0
  for (const path of Object.keys(zip.files)) {
    const p = /^xl\/pivotTables\/pivotTable(\d+)\.xml$/.exec(path)
    if (p) maxPivot = Math.max(maxPivot, Number(p[1]))
    const c = /^xl\/pivotCache\/pivotCacheDefinition(\d+)\.xml$/.exec(path)
    if (c) maxCache = Math.max(maxCache, Number(c[1]))
  }
  const pivotNo = maxPivot + 1
  const cacheNo = maxCache + 1
  const pivotName = (spec.name?.trim() || `数据透视表${pivotNo}`).slice(0, 60)
  const workbookXml = await zip.file('xl/workbook.xml')?.async('string') ?? ''
  let cacheId = 1
  for (const match of workbookXml.matchAll(/<pivotCache\b[^>]*\bcacheId="(\d+)"/g)) {
    cacheId = Math.max(cacheId, Number(match[1]) + 1)
  }
  const usedRange = `A1:${colLetters(Math.max(0, fieldCount - 1))}${dataRows.length + 1}`
  const cacheFieldXml = fieldNames
    .map((name, index) => {
      const distinct = distinctByCol[index] ?? []
      const items = distinct
        .slice(0, 200)
        .map((value) => (value !== '' && Number.isFinite(Number(value)) ? `<n v="${value}"/>` : `<s v="${escapeXmlText(value)}"/>`))
        .join('')
      return `<cacheField name="${escapeXmlAttr(name)}" numFmtId="0"><sharedItems count="${distinct.length}">${items}</sharedItems></cacheField>`
    })
    .join('')
  const cacheDefXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><pivotCacheDefinition xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId1" refreshedBy="IHUI" refreshedVersion="8" createdVersion="8" minRefreshableVersion="3" recordCount="${dataRows.length}"><cacheSource type="worksheet"><worksheetSource ref="${usedRange}" sheet="${escapeXmlAttr(spec.sourceSheet)}"/></cacheSource><cacheFields count="${fieldCount}">${cacheFieldXml}</cacheFields></pivotCacheDefinition>`
  const recordXml = dataRows
    .map((row) => {
      const cells = Array.from({ length: fieldCount }, (_, c) => {
        const raw = (row[c] ?? '').trim()
        if (raw === '') return '<m/>'
        if (Number.isFinite(Number(raw))) return `<n v="${Number(raw)}"/>`
        const index = distinctByCol[c]!.indexOf(raw)
        return `<s v="${index >= 0 ? index : 0}"/>`
      }).join('')
      return `<r>${cells}</r>`
    })
    .join('')
  const recordsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><pivotCacheRecords xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${dataRows.length}">${recordXml}</pivotCacheRecords>`
  const sortedGroupEntries = Array.from(groups.entries()).sort((a, b) =>
    a[0].localeCompare(b[0], 'zh-CN'),
  )
  const sortedKeys = sortedGroupEntries.map(([key]) => key)
  const rowItems =
    sortedGroupEntries
      .map(([key]) => {
        const parts = key.split('\u0001')
        return `<i>${parts
          .map(
            (part, fieldPosition) =>
              `<x v="${distinctByCol[rowFieldList[fieldPosition]!]!.indexOf(part)}"/>`,
          )
          .join('')}</i>`
      })
      .join('') +
    `<i t="grand">${rowFieldList.map(() => '<x/>').join('')}</i>`
  const pivotFields = Array.from({ length: fieldCount }, (_, index) => {
    if (rowFieldList.includes(index)) {
      const distinct = distinctByCol[index] ?? []
      return `<pivotField axis="axisRow" showAll="0"><items count="${distinct.length + 1}">${distinct.map((value, i) => `<item x="${i}"${index === rowFieldList[0] && spec.rowFilter && value !== spec.rowFilter ? ' hidden="1"' : ''}/>`).join('')}<item t="default"/></items></pivotField>`
    }
    if (valueSpecs.some((valueSpec) => valueSpec.field === index)) {
      return '<pivotField dataField="1" showAll="0"/>'
    }
    return '<pivotField showAll="0"/>'
  }).join('')
  const dataFieldsXml = valueSpecs
    .map((valueSpec) => {
      const aggregate = valueSpec.aggregate ?? 'sum'
      const aggName = aggregate === 'count' ? '计数项' : aggregate === 'average' ? '平均值项' : '求和项'
      const subtotal = aggregate === 'count' ? 'count' : aggregate === 'average' ? 'average' : 'sum'
      const valueFieldName = `${aggName}:${fieldNames[valueSpec.field] ?? '数值'}`
      return `<dataField name="${escapeXmlAttr(valueFieldName)}" fld="${valueSpec.field}" baseField="0" baseItem="0" numFmtId="0" subtotal="${subtotal}"/>`
    })
    .join('')
  const pivotStyleName =
    spec.style === 'compact'
      ? 'PivotStyleLight16'
      : spec.style === 'bold'
        ? 'PivotStyleBold1'
        : 'PivotStyleMedium9'
  const styleFlag = (value: boolean | undefined, fallback: boolean): '1' | '0' =>
    (value ?? fallback) ? '1' : '0'
  const lastCol = colLetters(rowFieldList.length - 1 + valueSpecs.length)
  const rowFieldsXml = `<rowFields count="${rowFieldList.length}">${rowFieldList.map((field) => `<field x="${field}"/>`).join('')}</rowFields>`
  const columnFieldsXml =
    valueSpecs.length > 1
      ? `<colFields count="1"><field x="-2"/></colFields><colItems count="${valueSpecs.length}">${valueSpecs.map((_, index) => `<i><x v="${index}"/></i>`).join('')}</colItems>`
      : '<colItems count="1"><i/></colItems>'
  const pivotTableXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><pivotTableDefinition xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" name="${escapeXmlAttr(pivotName)}" cacheId="${cacheId}" dataOnRows="0" applyNumberFormats="0" applyBorderFormats="0" applyFontFormats="0" applyPatternFormats="0" applyAlignmentFormats="0" applyWidthHeightFormats="1" showMissing="1" useAutoFormatting="1" itemPrintTitles="1" createdVersion="8" indent="0" updatedVersion="8" minRefreshableVersion="3"><location ref="A1:${lastCol}${sortedKeys.length + 2}" firstHeaderRow="1" firstDataRow="1" firstDataCol="${rowFieldList.length}"/><pivotFields count="${fieldCount}">${pivotFields}</pivotFields>${rowFieldsXml}<rowItems count="${sortedKeys.length + 1}">${rowItems}</rowItems>${columnFieldsXml}<dataFields count="${valueSpecs.length}">${dataFieldsXml}</dataFields><pivotTableStyleInfo name="${pivotStyleName}" showRowHeaders="${styleFlag(spec.styleOptions?.rowHeaders, true)}" showColHeaders="${styleFlag(spec.styleOptions?.colHeaders, true)}" showRowStripes="${styleFlag(spec.styleOptions?.rowStripes, true)}" showColStripes="${styleFlag(spec.styleOptions?.colStripes, false)}" showLastColumn="${styleFlag(spec.styleOptions?.lastColumn, true)}"/></pivotTableDefinition>`
  const added = await patchXlsxSheetStructure(data, { add: [targetSheet] })
  if (!added.bytes) return { bytes: null, reason: added.reason }
  let nextZip: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    nextZip = await JSZipImpl.loadAsync(added.bytes)
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
  const nextPaths = await resolveSheetPaths(nextZip)
  const targetPath = nextPaths?.get(targetSheet)
  if (!targetPath) return { bytes: null, reason: 'no-sheet' }
  nextZip.file(`xl/pivotCache/pivotCacheDefinition${cacheNo}.xml`, cacheDefXml)
  nextZip.file(`xl/pivotCache/pivotCacheRecords${cacheNo}.xml`, recordsXml)
  nextZip.file(
    `xl/pivotCache/_rels/pivotCacheDefinition${cacheNo}.xml.rels`,
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/pivotCacheRecords" Target="pivotCacheRecords${cacheNo}.xml"/></Relationships>`,
  )
  nextZip.file(`xl/pivotTables/pivotTable${pivotNo}.xml`, pivotTableXml)
  await ensureXlsxContentTypeOverride(
    nextZip,
    `/xl/pivotCache/pivotCacheDefinition${cacheNo}.xml`,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.pivotCacheDefinition+xml',
  )
  await ensureXlsxContentTypeOverride(
    nextZip,
    `/xl/pivotCache/pivotCacheRecords${cacheNo}.xml`,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.pivotCacheRecords+xml',
  )
  await ensureXlsxContentTypeOverride(
    nextZip,
    `/xl/pivotTables/pivotTable${pivotNo}.xml`,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.pivotTable+xml',
  )
  const wbRid = await appendXlsxRelationship(
    nextZip,
    'xl/workbook.xml',
    'http://schemas.openxmlformats.org/officeDocument/2006/relationships/pivotCacheDefinition',
    `pivotCache/pivotCacheDefinition${cacheNo}.xml`,
  )
  const wbEntry = nextZip.file('xl/workbook.xml')!
  let wbXml = await wbEntry.async('string')
  if (!wbXml.includes('<pivotCaches')) {
    const list = `<pivotCaches><pivotCache cacheId="${cacheId}" r:id="${wbRid}"/></pivotCaches>`
    wbXml = wbXml.includes('</workbook>')
      ? wbXml.replace('</workbook>', `${list}</workbook>`)
      : `${wbXml}${list}`
  } else {
    const existing = /<pivotCaches>([\s\S]*?)<\/pivotCaches>/.exec(wbXml)?.[1] ?? ''
    wbXml = wbXml.replace(
      /<pivotCaches>[\s\S]*?<\/pivotCaches>/,
      `<pivotCaches>${existing}<pivotCache cacheId="${cacheId}" r:id="${wbRid}"/></pivotCaches>`,
    )
  }
  nextZip.file('xl/workbook.xml', wbXml)
  const sheetRid = await appendXlsxRelationship(
    nextZip,
    targetPath,
    'http://schemas.openxmlformats.org/officeDocument/2006/relationships/pivotTable',
    relativeXlsxTarget(targetPath, `xl/pivotTables/pivotTable${pivotNo}.xml`),
  )
  const targetEntry = nextZip.file(targetPath)!
  let targetXml = await targetEntry.async('string')
  const parts = `<pivotTableParts count="1"><pivotTablePart r:id="${sheetRid}"/></pivotTableParts>`
  const close = targetXml.lastIndexOf('</worksheet>')
  if (close < 0) return { bytes: null, reason: 'no-sheet' }
  targetXml = targetXml.slice(0, close) + parts + targetXml.slice(close)
  nextZip.file(targetPath, targetXml)
  const bytes = await nextZip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
  return { bytes, targetSheet, pivotName, groups: groups.size }
}


/** 工作表打印设置：打印区域（如 A1:C4，空串表示未限定）与跨页重复标题行数（0 表示不重复）。 */
export interface XlsxSheetPrintSetting {
  readonly printArea: string
  readonly repeatTitleRows: number
}

/** 规范化打印区域引用：去空白、去 $、转大写；非法返回空串。 */
function normalizeXlsxPrintArea(raw: string): string {
  const cleaned = (raw ?? '').trim().replace(/\$/g, '').toUpperCase()
  if (!cleaned) return ''
  const match = /^([A-Z]+[1-9]\d*)(?::([A-Z]+[1-9]\d*))?$/.exec(cleaned)
  if (!match) return ''
  return match[2] ? `${match[1]}:${match[2]}` : match[1]!
}

function absoluteXlsxPrintArea(area: string): string {
  const absolute = (ref: string): string =>
    ref.replace(/^([A-Z]+)(\d+)$/, (_, col: string, row: string) => `$${col}$${row}`)
  const [start, end] = area.split(':')
  return end ? `${absolute(start!)}:${absolute(end)}` : absolute(start!)
}

function xlsxWorkbookSheetNames(workbookXml: string): string[] {
  return Array.from(workbookXml.matchAll(/<sheet\b[^>]*>/g)).map((match) => {
    const rawName = /\bname="([^"]*)"/.exec(match[0])?.[1] ?? ''
    return decodeXmlEntities(rawName)
  })
}

/** 读取 workbook.xml 中每张工作表已保存的打印区域与重复标题行（按工作表名称返回）。 */
export async function readXlsxPrintSettings(
  data: Uint8Array,
): Promise<Record<string, XlsxSheetPrintSetting>> {
  const { default: JSZipImpl } = await import('jszip')
  let loaded: JSZip
  try {
    loaded = await JSZipImpl.loadAsync(data)
  } catch {
    return {}
  }
  const workbookEntry = loaded.file('xl/workbook.xml')
  const result: Record<string, XlsxSheetPrintSetting> = {}
  if (!workbookEntry) return result
  const xml = await workbookEntry.async('string')
  const names = xlsxWorkbookSheetNames(xml)
  names.forEach((name) => {
    result[name] = { printArea: '', repeatTitleRows: 0 }
  })
  const block = /<definedNames\b[^>]*>([\s\S]*?)<\/definedNames>/.exec(xml)?.[1] ?? ''
  for (const match of block.matchAll(/<definedName\b([^>]*)>([\s\S]*?)<\/definedName>/g)) {
    const attrs = match[1] ?? ''
    const rawName = decodeXmlEntities(/\bname="([^"]*)"/.exec(attrs)?.[1] ?? '')
    const localSheetId = Number(/\blocalSheetId="(\d+)"/.exec(attrs)?.[1] ?? '')
    const sheetName = Number.isInteger(localSheetId) ? names[localSheetId] : undefined
    if (!sheetName) continue
    const value = decodeXmlEntities(match[2] ?? '').trim()
    const bang = value.lastIndexOf('!')
    const reference = bang >= 0 ? value.slice(bang + 1).trim() : value
    if (rawName === '_xlnm.Print_Area') {
      const area = normalizeXlsxPrintArea(reference)
      if (area) result[sheetName] = { ...result[sheetName]!, printArea: area }
    } else if (rawName === '_xlnm.Print_Titles') {
      const rows = /^\$?(\d+):\$?(\d+)$/.exec(reference)
      if (rows) {
        const count = Math.min(3, Math.max(0, Number(rows[2])))
        result[sheetName] = { ...result[sheetName]!, repeatTitleRows: count }
      }
    }
  }
  return result
}

export interface XlsxSheetPrintSettingEdit extends XlsxSheetPrintSetting {
  readonly sheetName: string
}

/** 把打印区域与重复标题行写回 workbook.xml 的 definedNames；空区域 / 0 行表示移除对应定义。 */
export async function patchXlsxPrintSettings(
  data: Uint8Array,
  edits: readonly XlsxSheetPrintSettingEdit[],
): Promise<XlsxPatchResult> {
  let loaded: JSZip
  try {
    const { default: JSZipImpl } = await import('jszip')
    loaded = await JSZipImpl.loadAsync(data)
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
  const workbookEntry = loaded.file('xl/workbook.xml')
  if (!workbookEntry) return { bytes: null, reason: 'no-workbook' }
  const xml = await workbookEntry.async('string')
  const names = xlsxWorkbookSheetNames(xml)
  const indexByName = new Map(names.map((name, index) => [name, index]))
  const existingBlock = /<definedNames\b[^>]*>([\s\S]*?)<\/definedNames>/.exec(xml)
  const inner = existingBlock?.[1] ?? ''
  const entries = Array.from(
    inner.matchAll(/<definedName\b([^>]*)>[\s\S]*?<\/definedName>/g),
  ).map((match) => ({
    attrs: match[1] ?? '',
    text: match[0],
  }))
  const replaced = new Set<string>()
  const additions: string[] = []
  for (const edit of edits) {
    const sheetIndex = indexByName.get(edit.sheetName)
    if (sheetIndex === undefined) return { bytes: null, reason: 'no-sheet' }
    const quoted = `'${edit.sheetName.replace(/'/g, "''")}'`
    replaced.add(`_xlnm.Print_Area|${sheetIndex}`)
    replaced.add(`_xlnm.Print_Titles|${sheetIndex}`)
    const area = normalizeXlsxPrintArea(edit.printArea)
    if (area) {
      const value = `${quoted}!${absoluteXlsxPrintArea(area)}`
      additions.push(
        `<definedName name="_xlnm.Print_Area" localSheetId="${sheetIndex}">${escapeXmlText(value)}</definedName>`,
      )
    }
    const rows = Math.max(0, Math.min(3, Math.trunc(edit.repeatTitleRows) || 0))
    if (rows > 0) {
      const value = `${quoted}!$1:$${rows}`
      additions.push(
        `<definedName name="_xlnm.Print_Titles" localSheetId="${sheetIndex}">${escapeXmlText(value)}</definedName>`,
      )
    }
  }
  const kept = entries
    .filter((entry) => {
      const rawName = decodeXmlEntities(/\bname="([^"]*)"/.exec(entry.attrs)?.[1] ?? '')
      const localSheetId = /\blocalSheetId="(\d+)"/.exec(entry.attrs)?.[1] ?? ''
      return !replaced.has(`${rawName}|${localSheetId}`)
    })
    .map((entry) => entry.text)
  const all = [...kept, ...additions]
  let next = xml.replace(/<definedNames\b[^>]*>[\s\S]*?<\/definedNames>\s*/, '')
  if (all.length > 0) {
    const block = `<definedNames>${all.join('')}</definedNames>`
    const tailMatch =
      /<(calcPr|oleSize|customWorkbookViews|pivotCaches|smartTagPr|smartTagTypes|webPublishing|fileRecoveryPr|webPublishObjects|extLst)\b/.exec(
        next,
      )
    if (tailMatch && tailMatch.index !== undefined) {
      next = next.slice(0, tailMatch.index) + block + next.slice(tailMatch.index)
    } else {
      next = next.replace(/<\/workbook>/, `${block}</workbook>`)
    }
  }
  if (next === xml) return { bytes: data, changedCells: 0 }
  loaded.file('xl/workbook.xml', next)
  try {
    const bytes = await loaded.generateAsync({
      type: 'uint8array',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    })
    return { bytes, changedCells: 0 }
  } catch {
    return { bytes: null, reason: 'zip-failed' }
  }
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
