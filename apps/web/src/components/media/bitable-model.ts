// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 多维表格文件模型（.ibase，统一办公链自有格式）。
 *
 * 设计：与 Word/Excel/PPT 一样，多维表格也是项目文件的一种；文件内是稳定的 JSON 文档，
 * 保存走既有版本链 `/api/workspace/files/:id/versions`，不新增数据库表、不另起路由。
 * 本文件是 .ibase 结构的单一真相源：默认模板、解析校验、不可变增删改都在这里。
 */

export const BITABLE_FILE_EXT = 'ibase'

export type BitableFieldType = 'text' | 'number' | 'single_select' | 'date' | 'checkbox'

export const BITABLE_FIELD_TYPES: readonly BitableFieldType[] = [
  'text',
  'number',
  'single_select',
  'date',
  'checkbox',
]

export interface BitableField {
  id: string
  name: string
  type: BitableFieldType
  options?: string[]
}

export type BitableCellValue = string | boolean

export interface BitableRecord {
  id: string
  cells: Record<string, BitableCellValue>
}

export interface BitableTable {
  id: string
  name: string
  fields: BitableField[]
  records: BitableRecord[]
}

export interface BitableDoc {
  version: 1
  name: string
  tables: BitableTable[]
}

export class BitableFormatError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BitableFormatError'
  }
}

const MAX_TABLES = 20
const MAX_FIELDS = 80
const MAX_RECORDS = 5000

function makeId(prefix: string): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return `${prefix}_${cryptoApi.randomUUID().slice(0, 8)}`
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`
}

function isFieldType(value: unknown): value is BitableFieldType {
  return typeof value === 'string' && (BITABLE_FIELD_TYPES as readonly string[]).includes(value)
}

export function isBitableFieldType(value: string): value is BitableFieldType {
  return isFieldType(value)
}

export function createBitableField(
  name: string,
  type: BitableFieldType = 'text',
  options: string[] = [],
): BitableField {
  const cleanOptions = options.map((item) => item.trim()).filter(Boolean)
  return {
    id: makeId('fld'),
    name: name.trim() || '未命名字段',
    type,
    ...(type === 'single_select'
      ? { options: cleanOptions.length > 0 ? cleanOptions : ['选项一', '选项二'] }
      : {}),
  }
}

export function createBitableTable(name = '任务清单'): BitableTable {
  return {
    id: makeId('tbl'),
    name: name.trim() || '数据表',
    fields: [
      createBitableField('任务名称', 'text'),
      createBitableField('状态', 'single_select', ['待开始', '进行中', '已完成']),
      createBitableField('负责人', 'text'),
      createBitableField('截止日期', 'date'),
      createBitableField('已完成', 'checkbox'),
    ],
    records: [],
  }
}

export function createBitableDoc(name = '未命名多维表格'): BitableDoc {
  const title = name.trim() || '未命名多维表格'
  return { version: 1, name: title, tables: [createBitableTable()] }
}

export function serializeBitable(doc: BitableDoc): string {
  const clean: BitableDoc = {
    version: 1,
    name: doc.name.trim() || '未命名多维表格',
    tables: doc.tables.map((table, index) => ({
      ...table,
      name: table.name.trim() || `数据表 ${index + 1}`,
      fields: table.fields.map((field) => {
        const next: BitableField = {
          ...field,
          name: field.name.trim() || '未命名字段',
        }
        if (field.type === 'single_select') {
          const options = (field.options ?? []).map((item) => item.trim()).filter(Boolean)
          next.options = options.length > 0 ? options : ['选项一', '选项二']
        } else {
          delete next.options
        }
        return next
      }),
    })),
  }
  return JSON.stringify(clean, null, 2)
}

/** 解析 .ibase：只接受 version=1 的合法结构，异常文件给出可读错误而不是崩溃。 */
export function parseBitable(text: string): BitableDoc {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new BitableFormatError('多维表格文件不是有效的 JSON 文档')
  }
  if (!raw || typeof raw !== 'object') {
    throw new BitableFormatError('多维表格文件内容为空')
  }
  const root = raw as Record<string, unknown>
  if (root.version !== 1) {
    throw new BitableFormatError('多维表格文件版本不受支持')
  }
  if (!Array.isArray(root.tables) || root.tables.length === 0) {
    throw new BitableFormatError('多维表格至少需要一张数据表')
  }
  if (root.tables.length > MAX_TABLES) {
    throw new BitableFormatError('数据表数量超过上限')
  }
  const name =
    typeof root.name === 'string' && root.name.trim() ? root.name.trim() : '未命名多维表格'
  const tables = root.tables.map((item, tableIndex) => parseTable(item, tableIndex))
  return { version: 1, name, tables }
}

function parseTable(raw: unknown, tableIndex: number): BitableTable {
  if (!raw || typeof raw !== 'object') {
    throw new BitableFormatError(`第 ${tableIndex + 1} 张数据表格式错误`)
  }
  const table = raw as Record<string, unknown>
  if (!Array.isArray(table.fields) || table.fields.length === 0) {
    throw new BitableFormatError(`第 ${tableIndex + 1} 张数据表缺少字段`)
  }
  if (table.fields.length > MAX_FIELDS) {
    throw new BitableFormatError('字段数量超过上限')
  }
  const fields = table.fields.map((item, fieldIndex) => parseField(item, tableIndex, fieldIndex))
  const recordsRaw = Array.isArray(table.records) ? table.records : []
  if (recordsRaw.length > MAX_RECORDS) {
    throw new BitableFormatError('记录数量超过上限')
  }
  const records = recordsRaw.map((item, recordIndex) => parseRecord(item, fields, recordIndex))
  return {
    id: typeof table.id === 'string' && table.id ? table.id : makeId('tbl'),
    name:
      typeof table.name === 'string' && table.name.trim()
        ? table.name.trim()
        : `数据表 ${tableIndex + 1}`,
    fields,
    records,
  }
}

function parseField(raw: unknown, tableIndex: number, fieldIndex: number): BitableField {
  if (!raw || typeof raw !== 'object') {
    throw new BitableFormatError(`第 ${tableIndex + 1} 张数据表第 ${fieldIndex + 1} 个字段格式错误`)
  }
  const field = raw as Record<string, unknown>
  if (!isFieldType(field.type)) {
    throw new BitableFormatError(`字段“${String(field.name ?? '')}”的类型不受支持`)
  }
  const name =
    typeof field.name === 'string' && field.name.trim() ? field.name.trim() : '未命名字段'
  const id = typeof field.id === 'string' && field.id ? field.id : makeId('fld')
  const base: BitableField = { id, name, type: field.type }
  if (field.type === 'single_select') {
    const options = Array.isArray(field.options)
      ? field.options
          .filter((item): item is string => typeof item === 'string' && item.trim() !== '')
          .map((item) => item.trim())
      : []
    base.options = options.length > 0 ? options : ['选项一', '选项二']
  }
  return base
}

function parseRecord(raw: unknown, fields: BitableField[], recordIndex: number): BitableRecord {
  if (!raw || typeof raw !== 'object') {
    throw new BitableFormatError(`第 ${recordIndex + 1} 行记录格式错误`)
  }
  const record = raw as Record<string, unknown>
  const rawCells =
    record.cells && typeof record.cells === 'object'
      ? (record.cells as Record<string, unknown>)
      : {}
  const cells: Record<string, BitableCellValue> = {}
  for (const field of fields) {
    const value = rawCells[field.id]
    if (field.type === 'checkbox') {
      cells[field.id] = value === true || value === 'true' || value === '是'
    } else {
      cells[field.id] = typeof value === 'string' || typeof value === 'number' ? String(value) : ''
    }
  }
  // 只保留当前字段列，原文件里已不存在字段的悬空值自然丢弃
  return {
    id: typeof record.id === 'string' && record.id ? record.id : makeId('rec'),
    cells,
  }
}

function mapTable(
  doc: BitableDoc,
  tableId: string,
  mapper: (table: BitableTable) => BitableTable,
): BitableDoc {
  return {
    ...doc,
    tables: doc.tables.map((table) => (table.id === tableId ? mapper(table) : table)),
  }
}

export function addBitableTable(doc: BitableDoc, name?: string): BitableDoc {
  if (doc.tables.length >= MAX_TABLES) return doc
  return {
    ...doc,
    tables: [...doc.tables, createBitableTable(name ?? `数据表 ${doc.tables.length + 1}`)],
  }
}

export function renameBitableTable(doc: BitableDoc, tableId: string, name: string): BitableDoc {
  return mapTable(doc, tableId, (table) => ({ ...table, name }))
}

export function removeBitableTable(doc: BitableDoc, tableId: string): BitableDoc {
  if (doc.tables.length <= 1) return doc
  return { ...doc, tables: doc.tables.filter((table) => table.id !== tableId) }
}

export function addBitableField(
  doc: BitableDoc,
  tableId: string,
  name: string,
  type: BitableFieldType,
  options: string[] = [],
): BitableDoc {
  return mapTable(doc, tableId, (table) => {
    if (table.fields.length >= MAX_FIELDS) return table
    const field = createBitableField(name, type, options)
    const records = table.records.map((record) => ({
      ...record,
      cells: { ...record.cells, [field.id]: field.type === 'checkbox' ? false : '' },
    }))
    return { ...table, fields: [...table.fields, field], records }
  })
}

export function updateBitableField(
  doc: BitableDoc,
  tableId: string,
  fieldId: string,
  patch: Partial<Pick<BitableField, 'name' | 'type' | 'options'>>,
): BitableDoc {
  return mapTable(doc, tableId, (table) => {
    const fields = table.fields.map((field) => {
      if (field.id !== fieldId) return field
      const nextType = patch.type ?? field.type
      const next: BitableField = {
        ...field,
        name: patch.name !== undefined ? patch.name : field.name,
        type: nextType,
      }
      if (nextType === 'single_select') {
        const options = (patch.options ?? field.options ?? ['选项一', '选项二'])
          .map((item) => item.trim())
          .filter(Boolean)
        next.options = options.length > 0 ? options : ['选项一', '选项二']
      } else {
        delete next.options
      }
      return next
    })
    const typeChanged = patch.type !== undefined
    const records = typeChanged
      ? table.records.map((record) => {
          const cells = { ...record.cells }
          for (const field of fields) {
            if (!(field.id in cells)) continue
            if (field.type === 'checkbox') {
              cells[field.id] =
                cells[field.id] === true || cells[field.id] === '是' || cells[field.id] === 'true'
            } else if (typeof cells[field.id] === 'boolean') {
              cells[field.id] = cells[field.id] ? '是' : ''
            }
          }
          return { ...record, cells }
        })
      : table.records
    return { ...table, fields, records }
  })
}

export function removeBitableField(doc: BitableDoc, tableId: string, fieldId: string): BitableDoc {
  return mapTable(doc, tableId, (table) => {
    if (table.fields.length <= 1) return table
    const fields = table.fields.filter((field) => field.id !== fieldId)
    const records = table.records.map((record) => {
      const cells = { ...record.cells }
      delete cells[fieldId]
      return { ...record, cells }
    })
    return { ...table, fields, records }
  })
}

export function addBitableRecord(doc: BitableDoc, tableId: string): BitableDoc {
  return mapTable(doc, tableId, (table) => {
    if (table.records.length >= MAX_RECORDS) return table
    const cells: Record<string, BitableCellValue> = {}
    for (const field of table.fields) cells[field.id] = field.type === 'checkbox' ? false : ''
    return { ...table, records: [...table.records, { id: makeId('rec'), cells }] }
  })
}

export function updateBitableCell(
  doc: BitableDoc,
  tableId: string,
  recordId: string,
  fieldId: string,
  value: BitableCellValue,
): BitableDoc {
  return mapTable(doc, tableId, (table) => ({
    ...table,
    records: table.records.map((record) =>
      record.id === recordId ? { ...record, cells: { ...record.cells, [fieldId]: value } } : record,
    ),
  }))
}

export function removeBitableRecord(
  doc: BitableDoc,
  tableId: string,
  recordId: string,
): BitableDoc {
  return mapTable(doc, tableId, (table) => ({
    ...table,
    records: table.records.filter((record) => record.id !== recordId),
  }))
}

/** 把多维表格压成供 AI 阅读的紧凑文本（不直接甩 JSON 噪音给模型）。 */
export function bitableToPlainText(doc: BitableDoc): string {
  const lines: string[] = [`多维表格：${doc.name}`]
  for (const table of doc.tables) {
    lines.push(`\n【${table.name}】`)
    lines.push(table.fields.map((field) => field.name).join(' | '))
    for (const record of table.records) {
      lines.push(
        table.fields
          .map((field) => {
            const value = record.cells[field.id]
            if (field.type === 'checkbox') return value === true ? '是' : '否'
            return typeof value === 'string' && value ? value : '—'
          })
          .join(' | '),
      )
    }
    if (table.records.length === 0) lines.push('（暂无记录）')
  }
  return lines.join('\n')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
