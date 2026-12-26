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

import { escapeCsvText } from '@/lib/csv-cell'
import { parseCsv } from '@/lib/csv-preview'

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

export type BitableViewType = 'grid' | 'kanban'

export const BITABLE_VIEW_TYPES: readonly BitableViewType[] = ['grid', 'kanban']

export interface BitableViewSort {
  fieldId: string
  direction: 'asc' | 'desc'
}

/** 数据表视图配置：网格与看板共用同一份记录，切换视图不复制数据。 */
export type BitableFilterOperator =
  'contains' | 'not_contains' | 'equals' | 'not_equals' | 'is_empty' | 'is_not_empty'

export const BITABLE_FILTER_OPERATORS: readonly BitableFilterOperator[] = [
  'contains',
  'not_contains',
  'equals',
  'not_equals',
  'is_empty',
  'is_not_empty',
]

export const BITABLE_DEFAULT_FILTER_OPERATOR: BitableFilterOperator = 'contains'

function isBitableFilterOperator(value: unknown): value is BitableFilterOperator {
  return (
    typeof value === 'string' && (BITABLE_FILTER_OPERATORS as readonly string[]).includes(value)
  )
}

export type BitableFilterLogic = 'and' | 'or'

export interface BitableFilterCondition {
  fieldId: string
  operator: BitableFilterOperator
  value?: string
}

export interface BitableView {
  id: string
  name: string
  type: BitableViewType
  /** 看板按单选字段分组；网格视图忽略该配置。 */
  groupBy?: string
  sort?: BitableViewSort
  /** 单条件筛选的旧格式字段，继续兼容旧版 .ibase 与单条筛选配置。 */
  filterFieldId?: string
  /** 缺省等价于「包含」，仅在非默认时落盘以保持旧文件兼容。 */
  filterOp?: BitableFilterOperator
  filterValue?: string
  /** 多条件筛选；有值时优先于上面的单条件字段。 */
  filters?: BitableFilterCondition[]
  filterLogic?: BitableFilterLogic
}

export interface BitableViewFilter {
  /** 全局关键词，跨所有字段模糊匹配。 */
  query?: string
  fieldId?: string
  operator?: BitableFilterOperator
  value?: string
  conditions?: BitableFilterCondition[]
  logic?: BitableFilterLogic
}

export interface BitableGroup {
  key: string
  records: BitableRecord[]
}

export interface BitableRecordSummary {
  total: number
  checked: number
  numbers: Array<{ fieldId: string; name: string; sum: number }>
}

export interface BitableCsvImportResult {
  doc: BitableDoc
  addedRecords: number
  addedFields: number
}

export interface BitableRecord {
  id: string
  cells: Record<string, BitableCellValue>
}

export interface BitableTable {
  id: string
  name: string
  fields: BitableField[]
  records: BitableRecord[]
  views: BitableView[]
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
const MAX_VIEWS = 20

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

export function createBitableView(
  name: string,
  type: BitableViewType = 'grid',
  groupBy?: string,
): BitableView {
  return {
    id: makeId('viw'),
    name: name.trim() || (type === 'kanban' ? '看板视图' : '表格视图'),
    type,
    ...(groupBy ? { groupBy } : {}),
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
    views: [createBitableView('表格视图', 'grid')],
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
      views: normalizeViews(table),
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
  const views = parseViews(table.views, fields)
  return {
    id: typeof table.id === 'string' && table.id ? table.id : makeId('tbl'),
    name:
      typeof table.name === 'string' && table.name.trim()
        ? table.name.trim()
        : `数据表 ${tableIndex + 1}`,
    fields,
    records,
    views,
  }
}

function parseFilterConditions(raw: unknown[], fieldIds: Set<string>): BitableFilterCondition[] {
  const conditions: BitableFilterCondition[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const entry = item as Record<string, unknown>
    if (typeof entry.fieldId !== 'string' || !fieldIds.has(entry.fieldId)) continue
    const operator = isBitableFilterOperator(entry.operator)
      ? entry.operator
      : BITABLE_DEFAULT_FILTER_OPERATOR
    const condition: BitableFilterCondition = { fieldId: entry.fieldId, operator }
    if (typeof entry.value === 'string') condition.value = entry.value
    conditions.push(condition)
    if (conditions.length >= MAX_FIELDS) break
  }
  return conditions
}

function normalizeViews(table: Pick<BitableTable, 'views' | 'fields'>): BitableView[] {
  const fields = table.fields
  const fieldIds = new Set(fields.map((field) => field.id))
  const selectIds = new Set(
    fields.filter((field) => field.type === 'single_select').map((field) => field.id),
  )
  const source = Array.isArray(table.views) && table.views.length > 0 ? table.views : []
  const views: BitableView[] = []
  for (const raw of source) {
    if (!raw || typeof raw !== 'object') continue
    const view = raw as BitableView
    const type: BitableViewType = view.type === 'kanban' ? 'kanban' : 'grid'
    const name =
      typeof view.name === 'string' && view.name.trim()
        ? view.name.trim()
        : type === 'kanban'
          ? '看板视图'
          : '表格视图'
    const next: BitableView = {
      id: typeof view.id === 'string' && view.id ? view.id : makeId('viw'),
      name,
      type,
    }
    if (typeof view.groupBy === 'string' && selectIds.has(view.groupBy)) next.groupBy = view.groupBy
    if (
      view.sort &&
      typeof view.sort.fieldId === 'string' &&
      fieldIds.has(view.sort.fieldId) &&
      (view.sort.direction === 'asc' || view.sort.direction === 'desc')
    ) {
      next.sort = { fieldId: view.sort.fieldId, direction: view.sort.direction }
    }
    if (Array.isArray(view.filters)) {
      const conditions = parseFilterConditions(view.filters, fieldIds)
      if (conditions.length > 0) {
        next.filters = conditions
        if (view.filterLogic === 'or') next.filterLogic = 'or'
      }
    }
    if (
      !next.filters &&
      typeof view.filterFieldId === 'string' &&
      fieldIds.has(view.filterFieldId)
    ) {
      next.filterFieldId = view.filterFieldId
      if (
        isBitableFilterOperator(view.filterOp) &&
        view.filterOp !== BITABLE_DEFAULT_FILTER_OPERATOR
      ) {
        next.filterOp = view.filterOp
      }
      if (typeof view.filterValue === 'string') next.filterValue = view.filterValue
    }
    views.push(next)
    if (views.length >= MAX_VIEWS) break
  }
  if (views.length === 0) views.push(createBitableView('表格视图', 'grid'))
  return views
}

function parseViews(raw: unknown, fields: BitableField[]): BitableView[] {
  if (!Array.isArray(raw)) return normalizeViews({ fields, views: [] })
  const parsed: BitableView[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const view = item as Record<string, unknown>
    const sortRaw =
      view.sort && typeof view.sort === 'object' ? (view.sort as Record<string, unknown>) : null
    parsed.push({
      id: typeof view.id === 'string' && view.id ? view.id : makeId('viw'),
      name: typeof view.name === 'string' ? view.name : '表格视图',
      type: view.type === 'kanban' ? 'kanban' : 'grid',
      ...(typeof view.groupBy === 'string' ? { groupBy: view.groupBy } : {}),
      ...(sortRaw && typeof sortRaw.fieldId === 'string'
        ? {
            sort: {
              fieldId: sortRaw.fieldId,
              direction: sortRaw.direction === 'desc' ? 'desc' : 'asc',
            },
          }
        : {}),
      ...(typeof view.filterFieldId === 'string' ? { filterFieldId: view.filterFieldId } : {}),
      ...(isBitableFilterOperator(view.filterOp) ? { filterOp: view.filterOp } : {}),
      ...(typeof view.filterValue === 'string' ? { filterValue: view.filterValue } : {}),
      ...(Array.isArray(view.filters) ? { filters: view.filters as BitableFilterCondition[] } : {}),
      ...(view.filterLogic === 'or' || view.filterLogic === 'and'
        ? { filterLogic: view.filterLogic as BitableFilterLogic }
        : {}),
    })
  }
  return normalizeViews({ fields, views: parsed })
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

export function addBitableView(
  doc: BitableDoc,
  tableId: string,
  type: BitableViewType = 'grid',
  name?: string,
): BitableDoc {
  return mapTable(doc, tableId, (table) => {
    const views = table.views ?? []
    if (views.length >= MAX_VIEWS) return table
    const sameType = views.filter((view) => view.type === type).length
    const baseName = type === 'kanban' ? '看板视图' : '表格视图'
    const viewName = name?.trim() || (sameType === 0 ? baseName : `${baseName} ${sameType + 1}`)
    const groupBy =
      type === 'kanban'
        ? table.fields.find((field) => field.type === 'single_select')?.id
        : undefined
    const view = createBitableView(viewName, type, groupBy)
    return { ...table, views: [...views, view] }
  })
}

/** 复制视图：保留筛选、排序、分组等配置，插在原视图之后并自动避开重名。 */
export function duplicateBitableView(doc: BitableDoc, tableId: string, viewId: string): BitableDoc {
  return mapTable(doc, tableId, (table) => {
    const views = table.views ?? []
    if (views.length >= MAX_VIEWS) return table
    const index = views.findIndex((view) => view.id === viewId)
    if (index < 0) return table
    const source = views[index]
    if (!source) return table
    const names = new Set(views.map((view) => view.name))
    let name = `${source.name} 副本`
    let suffix = 2
    while (names.has(name)) name = `${source.name} 副本 ${suffix++}`
    const copy: BitableView = {
      ...source,
      id: makeId('viw'),
      name,
      ...(source.sort ? { sort: { ...source.sort } } : {}),
    }
    return {
      ...table,
      views: [...views.slice(0, index + 1), copy, ...views.slice(index + 1)],
    }
  })
}

/** 调整视图顺序；已在边界或视图不存在时原样返回。 */
export function moveBitableView(
  doc: BitableDoc,
  tableId: string,
  viewId: string,
  direction: 'up' | 'down',
): BitableDoc {
  return mapTable(doc, tableId, (table) => {
    const views = table.views ?? []
    const index = views.findIndex((view) => view.id === viewId)
    const target = direction === 'up' ? index - 1 : index + 1
    if (index < 0 || target < 0 || target >= views.length) return table
    const next = [...views]
    const [moved] = next.splice(index, 1)
    if (!moved) return table
    next.splice(target, 0, moved)
    return { ...table, views: next }
  })
}

export function updateBitableView(
  doc: BitableDoc,
  tableId: string,
  viewId: string,
  patch: {
    name?: string
    type?: BitableViewType
    groupBy?: string | null
    sort?: BitableViewSort | null
    filterFieldId?: string | null
    filterOp?: BitableFilterOperator | null
    filterValue?: string | null
    filters?: BitableFilterCondition[] | null
    filterLogic?: BitableFilterLogic | null
  },
): BitableDoc {
  return mapTable(doc, tableId, (table) => {
    const fieldIds = new Set(table.fields.map((field) => field.id))
    const selectIds = new Set(
      table.fields.filter((field) => field.type === 'single_select').map((field) => field.id),
    )
    const views = (table.views ?? []).map((view) => {
      if (view.id !== viewId) return view
      const next: BitableView = {
        ...view,
        ...(patch.name !== undefined
          ? { name: patch.name.trim() || (view.type === 'kanban' ? '看板视图' : '表格视图') }
          : {}),
        ...(patch.type !== undefined ? { type: patch.type } : {}),
      }
      if (patch.groupBy !== undefined) {
        if (patch.groupBy && selectIds.has(patch.groupBy)) next.groupBy = patch.groupBy
        else delete next.groupBy
      }
      if (next.type === 'kanban' && !next.groupBy) {
        const fallback = table.fields.find((field) => field.type === 'single_select')?.id
        if (fallback) next.groupBy = fallback
      }
      if (patch.sort !== undefined) {
        if (patch.sort && fieldIds.has(patch.sort.fieldId)) next.sort = patch.sort
        else delete next.sort
      }
      if (patch.filters !== undefined) {
        const conditions = Array.isArray(patch.filters)
          ? parseFilterConditions(patch.filters, fieldIds)
          : []
        if (conditions.length > 0) {
          next.filters = conditions
          delete next.filterFieldId
          delete next.filterOp
          delete next.filterValue
        } else {
          delete next.filters
          delete next.filterLogic
        }
      }
      if (patch.filterLogic !== undefined) {
        if (next.filters && patch.filterLogic === 'or') next.filterLogic = 'or'
        else delete next.filterLogic
      }
      if (patch.filterFieldId !== undefined) {
        if (!patch.filters && patch.filterFieldId && fieldIds.has(patch.filterFieldId)) {
          delete next.filters
          delete next.filterLogic
          next.filterFieldId = patch.filterFieldId
        } else if (patch.filterFieldId && fieldIds.has(patch.filterFieldId)) {
          next.filterFieldId = patch.filterFieldId
        } else {
          delete next.filterFieldId
          delete next.filterOp
          delete next.filterValue
        }
      }
      if (patch.filterOp !== undefined) {
        if (
          patch.filterOp &&
          isBitableFilterOperator(patch.filterOp) &&
          patch.filterOp !== BITABLE_DEFAULT_FILTER_OPERATOR
        ) {
          next.filterOp = patch.filterOp
        } else {
          delete next.filterOp
        }
      }
      if (patch.filterValue !== undefined) {
        const filterValue = patch.filterValue?.trim() ?? ''
        if (filterValue) next.filterValue = filterValue
        else delete next.filterValue
      }
      return next
    })
    return { ...table, views }
  })
}

export function removeBitableView(doc: BitableDoc, tableId: string, viewId: string): BitableDoc {
  return mapTable(doc, tableId, (table) => {
    const views = table.views ?? []
    if (views.length <= 1) return table
    return { ...table, views: views.filter((view) => view.id !== viewId) }
  })
}

function bitableCellText(value: BitableCellValue | undefined): string {
  if (typeof value === 'boolean') return value ? '是' : '否'
  return typeof value === 'string' ? value : ''
}

/** 按全局关键词与字段筛选条件过滤记录；所有字段都参与关键词匹配。 */
function matchesBitableCondition(
  record: BitableRecord,
  condition: BitableFilterCondition,
): boolean {
  const operator = condition.operator ?? BITABLE_DEFAULT_FILTER_OPERATOR
  const cell = bitableCellText(record.cells[condition.fieldId]).trim().toLowerCase()
  if (operator === 'is_empty') return !cell
  if (operator === 'is_not_empty') return !!cell
  const value = condition.value?.trim().toLowerCase() ?? ''
  if (!value) return true
  if (operator === 'not_contains') return !cell.includes(value)
  if (operator === 'equals') return cell === value
  if (operator === 'not_equals') return cell !== value
  return cell.includes(value)
}

/** 按全局关键词与字段筛选条件过滤记录；支持单条件与多条件（且/或），所有字段都参与关键词匹配。 */
export function filterBitableRecords(
  table: BitableTable,
  filter: BitableViewFilter = {},
): BitableRecord[] {
  const query = filter.query?.trim().toLowerCase() ?? ''
  const conditions: BitableFilterCondition[] =
    filter.conditions && filter.conditions.length > 0
      ? filter.conditions
      : filter.fieldId
        ? [
            {
              fieldId: filter.fieldId,
              operator: filter.operator ?? BITABLE_DEFAULT_FILTER_OPERATOR,
              value: filter.value,
            },
          ]
        : []
  return table.records.filter((record) => {
    if (query) {
      const hit = table.fields.some((field) =>
        bitableCellText(record.cells[field.id]).toLowerCase().includes(query),
      )
      if (!hit) return false
    }
    if (conditions.length > 0) {
      const matched = conditions.map((condition) => matchesBitableCondition(record, condition))
      const ok = filter.logic === 'or' ? matched.some(Boolean) : matched.every(Boolean)
      if (!ok) return false
    }
    return true
  })
}

export function sortBitableRecords(
  table: BitableTable,
  records: BitableRecord[],
  sort?: BitableViewSort,
): BitableRecord[] {
  const field = sort ? table.fields.find((item) => item.id === sort.fieldId) : undefined
  if (!field || !sort) return records
  const direction = sort.direction === 'desc' ? -1 : 1
  const valueOf = (record: BitableRecord): number | string => {
    const raw = record.cells[field.id]
    if (field.type === 'checkbox') return raw === true ? 1 : 0
    if (field.type === 'number') {
      const parsed = Number(raw)
      return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY
    }
    return bitableCellText(raw)
  }
  return [...records].sort((a, b) => {
    const av = valueOf(a)
    const bv = valueOf(b)
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * direction
    return String(av).localeCompare(String(bv), 'zh-CN', { numeric: true }) * direction
  })
}

/** 执行视图配置：持久筛选 → 搜索框关键词 → 视图排序。 */
export function queryBitableRecords(
  table: BitableTable,
  view?: BitableView | null,
  query = '',
): BitableRecord[] {
  const filtered = filterBitableRecords(table, {
    query,
    ...(view?.filters && view.filters.length > 0
      ? { conditions: view.filters, logic: view.filterLogic }
      : {
          fieldId: view?.filterFieldId,
          operator: view?.filterOp,
          value: view?.filterValue,
        }),
  })
  return sortBitableRecords(table, filtered, view?.sort)
}

/** 导出当前数据表（可传入当前视图筛选排序后的记录）为 RFC 4180 CSV 文本。 */
export function bitableTableToCsv(
  table: BitableTable,
  records: BitableRecord[] = table.records,
): string {
  const lines: string[] = [table.fields.map((field) => escapeCsvText(field.name)).join(',')]
  for (const record of records) {
    lines.push(
      table.fields
        .map((field) => {
          const raw = record.cells[field.id]
          if (field.type === 'checkbox') return escapeCsvText(raw === true ? '是' : '否')
          return escapeCsvText(typeof raw === 'string' ? raw : '')
        })
        .join(','),
    )
  }
  return lines.join('\r\n')
}

function csvCheckbox(raw: string): boolean {
  const normalized = raw.trim().toLowerCase()
  return ['是', 'true', '1', 'yes', 'y', '✓', '√'].includes(normalized)
}

/**
 * 把 CSV 追加导入指定数据表：同名表头复用现有字段，新表头自动补成文本字段；
 * 单选字段遇到新值自动补充选项，勾选字段识别常见“是/true/1”写法。
 */
export function importBitableCsv(
  doc: BitableDoc,
  tableId: string,
  csvText: string,
): BitableCsvImportResult {
  const table = doc.tables.find((item) => item.id === tableId)
  if (!table) throw new BitableFormatError('数据表不存在')
  const rows = parseCsv(csvText.replace(/^\ufeff/, ''))
  if (rows.length === 0) throw new BitableFormatError('CSV 内容为空')
  const headers = (rows[0] ?? []).map((header) => header.trim())
  if (!headers.some(Boolean)) throw new BitableFormatError('CSV 缺少表头')

  const nextFields: BitableField[] = table.fields.map((field) => ({
    ...field,
    ...(field.options ? { options: [...field.options] } : {}),
  }))
  let addedFields = 0
  const columnFields: Array<BitableField | null> = headers.map((header) => {
    if (!header) return null
    const existing = nextFields.find((field) => field.name === header)
    if (existing) return existing
    if (nextFields.length >= MAX_FIELDS) throw new BitableFormatError('字段数量超过上限')
    const field = createBitableField(header, 'text')
    nextFields.push(field)
    addedFields += 1
    return field
  })

  const dataRows = rows.slice(1).filter((row) => row.some((cell) => cell.trim() !== ''))
  if (table.records.length + dataRows.length > MAX_RECORDS) {
    throw new BitableFormatError('记录数量超过上限')
  }

  const addedRecords: BitableRecord[] = dataRows.map((row) => {
    const cells: Record<string, BitableCellValue> = {}
    for (const field of nextFields) cells[field.id] = field.type === 'checkbox' ? false : ''
    columnFields.forEach((field, columnIndex) => {
      if (!field) return
      const raw = (row[columnIndex] ?? '').trim()
      if (field.type === 'checkbox') {
        cells[field.id] = csvCheckbox(raw)
        return
      }
      if (field.type === 'single_select' && raw) {
        const options = field.options ?? []
        if (!options.includes(raw)) field.options = [...options, raw]
      }
      cells[field.id] = raw
    })
    return { id: makeId('rec'), cells }
  })

  const nextTable: BitableTable = {
    ...table,
    fields: nextFields,
    records: [...table.records, ...addedRecords],
  }
  return {
    doc: { ...doc, tables: doc.tables.map((item) => (item.id === tableId ? nextTable : item)) },
    addedRecords: addedRecords.length,
    addedFields,
  }
}

export function groupBitableRecords(
  table: BitableTable,
  records: BitableRecord[],
  groupById?: string | null,
): BitableGroup[] {
  const field =
    table.fields.find((item) => item.id === groupById && item.type === 'single_select') ??
    table.fields.find((item) => item.type === 'single_select')
  if (!field) return [{ key: '', records }]
  const buckets = new Map<string, BitableRecord[]>()
  for (const option of field.options ?? []) buckets.set(option, [])
  for (const record of records) {
    const key = bitableCellText(record.cells[field.id]).trim()
    const list = buckets.get(key)
    if (list) list.push(record)
    else buckets.set(key, [record])
  }
  // 未分组（空值）排最后；选项顺序保持字段定义顺序，其他值按首次出现顺序追加。
  const ordered: BitableGroup[] = []
  let ungrouped: BitableRecord[] | null = null
  for (const [key, list] of buckets) {
    if (key === '') ungrouped = list
    else ordered.push({ key, records: list })
  }
  if (ungrouped && ungrouped.length > 0) ordered.push({ key: '', records: ungrouped })
  return ordered
}

export function bitableRecordTitle(table: BitableTable, record: BitableRecord): string {
  const preferred = table.fields.find((field) => field.type === 'text') ?? table.fields[0]
  if (!preferred) return ''
  const value = bitableCellText(record.cells[preferred.id]).trim()
  return value ? value.slice(0, 80) : ''
}

export function summarizeBitableRecords(
  table: BitableTable,
  records: BitableRecord[],
): BitableRecordSummary {
  let checked = 0
  const numbers: Array<{ fieldId: string; name: string; sum: number }> = []
  for (const field of table.fields) {
    if (field.type === 'checkbox') {
      for (const record of records) if (record.cells[field.id] === true) checked += 1
    }
    if (field.type === 'number') {
      let sum = 0
      for (const record of records) {
        const value = Number(record.cells[field.id])
        if (Number.isFinite(value)) sum += value
      }
      numbers.push({ fieldId: field.id, name: field.name, sum })
    }
  }
  return { total: records.length, checked, numbers }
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
