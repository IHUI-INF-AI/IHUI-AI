// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ODS 样式保真写回（2027-01-02）。
 *
 * 复用现有编辑面板 → patchSheetJsWorkbook 写回通道，不新建第二套编辑器或模型：
 * 直接在原 ODS 的 content.xml 上按单元格位置落值，保留原有单元格样式（字体/颜色/填充/边框/
 * 数字格式）、列宽行高、行列表样式与自动样式定义，避免 SheetJS 社区版整本重写时把 ODS 样式全部清空。
 *
 * 边界（命中即返回 null，由调用方回退到 SheetJS 全量重写：数据/结构正确，样式不保留）：
 *  - 复杂 OpenFormula 语法（数组常量、命名区域或含引号/方括号等极特殊字符的工作表名不在本通道内实现；普通/跨表单元格与区域引用、带空格/连字符等工作表名及常见运算符函数已支持）；
 *  - 编辑被合并覆盖的单元格（普通合并区域的新增/取消/重建已支持原地写回并保留左上角样式）；
 *  - content.xml 无法解析、或目标工作表不存在。
 * xls（BIFF8）由 ./xls-style-writeback 复用同一载荷原地修补 Workbook 流；本文件只处理 ODS。
 */
import type { XlsxCellInput } from './xlsx-revision'

const TABLE_NS = 'urn:oasis:names:tc:opendocument:xmlns:table:1.0'
const OFFICE_NS = 'urn:oasis:names:tc:opendocument:xmlns:office:1.0'
const TEXT_NS = 'urn:oasis:names:tc:opendocument:xmlns:text:1.0'

interface OdsCellEdit {
  readonly sheet: string
  readonly ref: string
  readonly input: XlsxCellInput
}

export interface OdsPatchPayload {
  readonly structure: {
    readonly rename: ReadonlyArray<{ readonly from: string; readonly to: string }>
    readonly add: readonly string[]
    readonly delete: readonly string[]
  }
  readonly cells: readonly OdsCellEdit[]
  readonly merges: ReadonlyArray<{ readonly sheet: string; readonly merges: readonly string[] }>
}

function parseRowCol(ref: string): { row: number; col: number } | null {
  const match = /^([A-Z]{1,3})([1-9]\d*)$/.exec(ref.trim().toUpperCase())
  if (!match) return null
  let col = 0
  for (const char of match[1]!) col = col * 26 + (char.charCodeAt(0) - 64)
  return { row: Number(match[2]) - 1, col: col - 1 }
}

function repeatedCount(element: Element, attrName: string): number {
  const raw = element.getAttributeNS(TABLE_NS, attrName)
  if (!raw) return 1
  const parsed = Number(raw)
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 1
}

/** 把带 table:number-*-repeated 的重复元素在 offset 位置拆成单个，返回该单个元素。 */
function isolateRepeated(element: Element, attrName: string, repeat: number, offset: number): Element {
  const parent = element.parentNode
  if (!parent) return element
  if (offset > 0) {
    const before = element.cloneNode(true) as Element
    before.setAttributeNS(TABLE_NS, `table:${attrName}`, String(offset))
    parent.insertBefore(before, element)
  }
  const tail = repeat - offset - 1
  if (tail > 0) {
    const after = element.cloneNode(true) as Element
    after.setAttributeNS(TABLE_NS, `table:${attrName}`, String(tail))
    parent.insertBefore(after, element.nextSibling)
  }
  element.removeAttributeNS(TABLE_NS, attrName)
  return element
}

function ensureRow(table: Element, rowIndex: number, doc: Document): Element | null {
  let cursor = 0
  let lastRow: Element | null = null
  for (const child of Array.from(table.children)) {
    if (child.localName !== 'table-row') continue
    lastRow = child
    const repeat = repeatedCount(child, 'number-rows-repeated')
    if (rowIndex < cursor + repeat) {
      return isolateRepeated(child, 'number-rows-repeated', repeat, rowIndex - cursor)
    }
    cursor += repeat
  }
  if (rowIndex - cursor > 8192) return null
  const insertBefore = lastRow ? lastRow.nextSibling : null
  let created: Element | null = null
  while (cursor <= rowIndex) {
    const row = doc.createElementNS(TABLE_NS, 'table:table-row')
    if (insertBefore) table.insertBefore(row, insertBefore)
    else table.appendChild(row)
    if (cursor === rowIndex) created = row
    cursor += 1
  }
  return created
}

function ensureCell(row: Element, colIndex: number, doc: Document, create: boolean): Element | null {
  let cursor = 0
  let lastCell: Element | null = null
  for (const child of Array.from(row.children)) {
    const local = child.localName
    if (local !== 'table-cell' && local !== 'covered-table-cell') continue
    lastCell = child
    const repeat = repeatedCount(child, 'number-columns-repeated')
    if (colIndex < cursor + repeat) {
      const cell = isolateRepeated(child, 'number-columns-repeated', repeat, colIndex - cursor)
      if (cell.localName === 'covered-table-cell') return null
      return cell
    }
    cursor += repeat
  }
  if (!create) return null
  if (colIndex - cursor > 16384) return null
  const insertBefore = lastCell ? lastCell.nextSibling : null
  let created: Element | null = null
  while (cursor <= colIndex) {
    const cell = doc.createElementNS(TABLE_NS, 'table:table-cell')
    if (insertBefore) row.insertBefore(cell, insertBefore)
    else row.appendChild(cell)
    if (cursor === colIndex) created = cell
    cursor += 1
  }
  return created
}

/** 查找覆盖指定单元格的合并区域左上角锚点，用于把被覆盖单元格的编辑落到合并主单元格并保留样式。 */
function findOdsMergeAnchor(table: Element, targetRow: number, targetCol: number): Element | null {
  let rowIndex = 0
  for (const row of Array.from(table.children)) {
    if (row.localName !== 'table-row') continue
    const rowRepeat = repeatedCount(row, 'number-rows-repeated')
    for (let rowOffset = 0; rowOffset < rowRepeat; rowOffset += 1) {
      const logicalRow = rowIndex + rowOffset
      let colIndex = 0
      for (const cell of Array.from(row.children)) {
        const local = cell.localName
        if (local !== 'table-cell' && local !== 'covered-table-cell') continue
        const colRepeat = repeatedCount(cell, 'number-columns-repeated')
        if (local === 'table-cell') {
          const colSpan = Math.max(1, Number(cell.getAttributeNS(TABLE_NS, 'number-columns-spanned') ?? '1') || 1)
          const rowSpan = Math.max(1, Number(cell.getAttributeNS(TABLE_NS, 'number-rows-spanned') ?? '1') || 1)
          if (
            targetRow >= logicalRow &&
            targetRow < logicalRow + rowSpan &&
            targetCol >= colIndex &&
            targetCol < colIndex + colSpan
          ) {
            return cell
          }
        }
        colIndex += colRepeat
      }
    }
    rowIndex += rowRepeat
  }
  return null
}

function clearCellValue(cell: Element): void {
  const attributes: ReadonlyArray<readonly [string, string]> = [
    [OFFICE_NS, 'value-type'],
    [OFFICE_NS, 'value'],
    [OFFICE_NS, 'boolean-value'],
    [OFFICE_NS, 'date-value'],
    [OFFICE_NS, 'string-value'],
    [OFFICE_NS, 'time-value'],
    [OFFICE_NS, 'currency'],
    [TABLE_NS, 'formula'],
  ]
  for (const [namespace, local] of attributes) cell.removeAttributeNS(namespace, local)
  while (cell.firstChild) cell.removeChild(cell.firstChild)
}

function setCellParagraph(cell: Element, doc: Document, text: string): void {
  const paragraph = doc.createElementNS(TEXT_NS, 'text:p')
  paragraph.textContent = text
  cell.appendChild(paragraph)
}

const CELL_REF = /^\$?[A-Za-z]{1,3}\$?\d+/
const RANGE_REF = /^(\$?[A-Za-z]{1,3}\$?\d+)\s*:\s*(\$?[A-Za-z]{1,3}\$?\d+)/
const SHEET_REF = /^(?:'((?:[^']|'')+)'|([A-Za-z0-9_\u4e00-\u9fff]+))!(\$?[A-Za-z]{1,3}\$?\d+)(?::(\$?[A-Za-z]{1,3}\$?\d+))?/

function normalizeRef(ref: string): string {
  return ref.replace(/[a-z]+/g, (letters) => letters.toUpperCase())
}

function refBoundaryBefore(body: string, index: number): boolean {
  if (index === 0) return true
  return !/[A-Za-z0-9_.$]/.test(body[index - 1]!)
}

function refBoundaryAfter(body: string, index: number): boolean {
  if (index >= body.length) return true
  return !/[A-Za-z0-9_(]/.test(body[index]!)
}

/** 把常规 Excel 公式转为 OpenFormula：单元格/区域引用加 `[. ]` 包裹，参数分隔符逗号转分号。 */
function excelFormulaToOpenFormula(value: string): string | null {
  let body = value.trim()
  if (body.startsWith('=')) body = body.slice(1).trim()
  if (!body) return null
  if (body.includes('[') || body.includes(']')) return null
  let out = ''
  let index = 0
  let inString = false
  let braceDepth = 0
  while (index < body.length) {
    const char = body[index]!
    if (inString) {
      out += char
      if (char === '"') {
        if (body[index + 1] === '"') {
          out += '"'
          index += 2
          continue
        }
        inString = false
      }
      index += 1
      continue
    }
    if (char === '"') {
      inString = true
      out += char
      index += 1
      continue
    }
    if (char === '{') {
      braceDepth += 1
      out += char
      index += 1
      continue
    }
    if (char === '}') {
      if (braceDepth <= 0) return null
      braceDepth -= 1
      out += char
      index += 1
      continue
    }
    if (char === ',') {
      out += ';'
      index += 1
      continue
    }
    if (char === ';') {
      if (braceDepth <= 0) return null
      out += '|'
      index += 1
      continue
    }
    if (refBoundaryBefore(body, index)) {
      const sheetRef = body.slice(index).match(SHEET_REF)
      if (sheetRef && refBoundaryAfter(body, index + sheetRef[0].length)) {
        const sheetName = (sheetRef[1] ? sheetRef[1].replace(/''/g, "'") : sheetRef[2]!).trim()
        if (!sheetName || /[[\]!;|:]/.test(sheetName)) return null
        const encodedSheet = /^[A-Za-z0-9_\u4e00-\u9fff]+$/.test(sheetName)
          ? sheetName
          : `'${sheetName.replace(/'/g, "''")}'`
        const start = normalizeRef(sheetRef[3]!)
        const end = sheetRef[4] ? `:.${normalizeRef(sheetRef[4])}` : ''
        out += `[$${encodedSheet}.${start}${end}]`
        index += sheetRef[0].length
        continue
      }
      const range = body.slice(index).match(RANGE_REF)
      if (range && refBoundaryAfter(body, index + range[0].length)) {
        out += `[.${normalizeRef(range[1]!)}:.${normalizeRef(range[2]!)}]`
        index += range[0].length
        continue
      }
      const single = body.slice(index).match(CELL_REF)
      if (single && refBoundaryAfter(body, index + single[0].length)) {
        out += `[.${normalizeRef(single[0])}]`
        index += single[0].length
        continue
      }
    }
    out += char
    index += 1
  }
  if (inString || braceDepth !== 0 || !out.trim()) return null
  return out
}

function applyCellInput(cell: Element, input: XlsxCellInput, doc: Document): boolean {
  clearCellValue(cell)
  switch (input.kind) {
    case 'empty':
      return true
    case 'string':
      cell.setAttributeNS(OFFICE_NS, 'office:value-type', 'string')
      setCellParagraph(cell, doc, input.value)
      return true
    case 'number':
      if (!Number.isFinite(input.value)) return false
      cell.setAttributeNS(OFFICE_NS, 'office:value-type', 'float')
      cell.setAttributeNS(OFFICE_NS, 'office:value', String(input.value))
      setCellParagraph(cell, doc, String(input.value))
      return true
    case 'boolean':
      cell.setAttributeNS(OFFICE_NS, 'office:value-type', 'boolean')
      cell.setAttributeNS(OFFICE_NS, 'office:boolean-value', input.value ? 'true' : 'false')
      setCellParagraph(cell, doc, input.value ? 'TRUE' : 'FALSE')
      return true
    case 'formula': {
      const openFormula = excelFormulaToOpenFormula(input.value)
      if (!openFormula) return false
      cell.setAttributeNS(TABLE_NS, 'table:formula', `of:=${openFormula}`)
      cell.setAttributeNS(OFFICE_NS, 'office:value-type', 'float')
      cell.setAttributeNS(OFFICE_NS, 'office:value', '0')
      setCellParagraph(cell, doc, '0')
      return true
    }
    default:
      return false
  }
}

interface MergeRect {
  readonly top: number
  readonly left: number
  readonly bottom: number
  readonly right: number
}

/** 清除原有合并：移除跨度属性，并把被覆盖单元格恢复为普通单元格。 */
function clearOdsMerges(table: Element, doc: Document): void {
  for (const cell of Array.from(table.getElementsByTagNameNS(TABLE_NS, 'table-cell'))) {
    cell.removeAttributeNS(TABLE_NS, 'number-columns-spanned')
    cell.removeAttributeNS(TABLE_NS, 'number-rows-spanned')
  }
  for (const covered of Array.from(table.getElementsByTagNameNS(TABLE_NS, 'covered-table-cell'))) {
    const parent = covered.parentNode
    if (!parent) continue
    const cell = doc.createElementNS(TABLE_NS, 'table:table-cell')
    for (const attr of Array.from(covered.attributes)) {
      if (attr.namespaceURI) cell.setAttributeNS(attr.namespaceURI, attr.name, attr.value)
      else cell.setAttribute(attr.name, attr.value)
    }
    parent.replaceChild(cell, covered)
  }
}

function parseMergeRect(ref: string): MergeRect | null {
  const parts = ref.trim().split(':')
  if (parts.length !== 2) return null
  const start = parseRowCol(parts[0]!)
  const end = parseRowCol(parts[1]!)
  if (!start || !end) return null
  return {
    top: Math.min(start.row, end.row),
    left: Math.min(start.col, end.col),
    bottom: Math.max(start.row, end.row),
    right: Math.max(start.col, end.col),
  }
}

/** 按最终合并列表原地写入 ODS 合并：左上角保留原样式并写跨度，其余位置落 covered-table-cell。 */
function applyOdsMerges(table: Element, merges: readonly string[], doc: Document): boolean {
  clearOdsMerges(table, doc)
  const occupied = new Set<string>()
  const rects: MergeRect[] = []
  for (const ref of merges) {
    const rect = parseMergeRect(ref)
    if (!rect) return false
    rects.push(rect)
  }
  for (const rect of rects) {
    const width = rect.right - rect.left + 1
    const height = rect.bottom - rect.top + 1
    if (width === 1 && height === 1) continue
    for (let rowIndex = rect.top; rowIndex <= rect.bottom; rowIndex += 1) {
      for (let colIndex = rect.left; colIndex <= rect.right; colIndex += 1) {
        const key = `${rowIndex}:${colIndex}`
        if (occupied.has(key)) return false
        occupied.add(key)
      }
    }
  }
  for (const rect of rects) {
    const width = rect.right - rect.left + 1
    const height = rect.bottom - rect.top + 1
    if (width === 1 && height === 1) continue
    for (let rowIndex = rect.top; rowIndex <= rect.bottom; rowIndex += 1) {
      const row = ensureRow(table, rowIndex, doc)
      if (!row) return false
      for (let colIndex = rect.left; colIndex <= rect.right; colIndex += 1) {
        const cell = ensureCell(row, colIndex, doc, true)
        if (!cell) return false
        if (rowIndex === rect.top && colIndex === rect.left) {
          if (width > 1) cell.setAttributeNS(TABLE_NS, 'table:number-columns-spanned', String(width))
          if (height > 1) cell.setAttributeNS(TABLE_NS, 'table:number-rows-spanned', String(height))
          continue
        }
        const covered = doc.createElementNS(TABLE_NS, 'table:covered-table-cell')
        row.replaceChild(covered, cell)
      }
    }
  }
  return true
}

export async function patchOdsWorkbookInPlace(
  bytes: Uint8Array,
  payload: OdsPatchPayload,
): Promise<Uint8Array | null> {
  if (typeof DOMParser === 'undefined' || typeof XMLSerializer === 'undefined') return null
  if (
    payload.cells.some(
      (edit) =>
        edit.input.kind !== 'empty' &&
        edit.input.kind !== 'string' &&
        edit.input.kind !== 'number' &&
        edit.input.kind !== 'boolean' &&
        edit.input.kind !== 'formula',
    )
  ) {
    return null
  }
  try {
    const { default: JSZipImpl } = await import('jszip')
    const zip = await JSZipImpl.loadAsync(bytes)
    const contentEntry = zip.file('content.xml')
    if (!contentEntry) return null
    const doc = new DOMParser().parseFromString(await contentEntry.async('string'), 'application/xml')
    if (doc.getElementsByTagName('parsererror').length > 0) return null
    const spreadsheet = doc.getElementsByTagNameNS(OFFICE_NS, 'spreadsheet')[0]
    if (!spreadsheet) return null
    const tables = (): Element[] =>
      Array.from(spreadsheet.children).filter(
        (child) => child.localName === 'table' && child.namespaceURI === TABLE_NS,
      )
    const tableByName = (name: string): Element | undefined =>
      tables().find((table) => table.getAttributeNS(TABLE_NS, 'name') === name)

    for (const name of payload.structure.delete) {
      const table = tableByName(name)
      if (table) spreadsheet.removeChild(table)
    }
    for (const rename of payload.structure.rename) {
      const table = tableByName(rename.from)
      if (table) table.setAttributeNS(TABLE_NS, 'table:name', rename.to)
    }
    for (const name of payload.structure.add) {
      if (tableByName(name)) continue
      const table = doc.createElementNS(TABLE_NS, 'table:table')
      table.setAttributeNS(TABLE_NS, 'table:name', name)
      const column = doc.createElementNS(TABLE_NS, 'table:table-column')
      column.setAttributeNS(TABLE_NS, 'table:number-columns-repeated', '1')
      table.appendChild(column)
      const row = doc.createElementNS(TABLE_NS, 'table:table-row')
      row.appendChild(doc.createElementNS(TABLE_NS, 'table:table-cell'))
      table.appendChild(row)
      spreadsheet.appendChild(table)
    }

    for (const item of payload.merges) {
      const table = tableByName(item.sheet)
      if (!table) return null
      if (!applyOdsMerges(table, item.merges, doc)) return null
    }

    for (const edit of payload.cells) {
      const table = tableByName(edit.sheet)
      const position = parseRowCol(edit.ref)
      if (!table || !position) return null
      const row = ensureRow(table, position.row, doc)
      if (!row) return null
      let cell = ensureCell(row, position.col, doc, edit.input.kind !== 'empty')
      if (!cell) {
        if (edit.input.kind === 'empty') continue
        cell = findOdsMergeAnchor(table, position.row, position.col)
        if (!cell) return null
      }
      if (!applyCellInput(cell, edit.input, doc)) return null
    }

    if (!doc.documentElement.hasAttribute('xmlns:of')) {
      doc.documentElement.setAttributeNS('http://www.w3.org/2000/xmlns/', 'xmlns:of', 'urn:oasis:names:tc:opendocument:xmlns:of:1.2')
    }
    zip.file('content.xml', new XMLSerializer().serializeToString(doc))
    const mimeEntry = zip.file('mimetype')
    if (mimeEntry) zip.file('mimetype', await mimeEntry.async('string'), { compression: 'STORE' })
    return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
  } catch {
    return null
  }
}
