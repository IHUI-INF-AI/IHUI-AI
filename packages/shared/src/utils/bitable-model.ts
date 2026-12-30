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

import { escapeCsvText } from './csv-cell'
import { parseCsv } from './csv-preview'

export const BITABLE_FILE_EXT = 'ibase'

export type BitableFieldType =
  | 'text'
  | 'number'
  | 'single_select'
  | 'multi_select'
  | 'person'
  | 'date'
  | 'checkbox'
  | 'attachment'
  | 'formula'
  | 'link'
  | 'lookup'
  | 'rollup'
  | 'auto_number'
  | 'created_time'
  | 'updated_time'

export const BITABLE_FIELD_TYPES: readonly BitableFieldType[] = [
  'text',
  'number',
  'single_select',
  'multi_select',
  'person',
  'date',
  'checkbox',
  'attachment',
  'formula',
  'link',
  'lookup',
  'rollup',
  'auto_number',
  'created_time',
  'updated_time',
]

/** 人员字段默认成员名单；人员字段与单选/多选一样用 options 保存可选成员。 */
export const BITABLE_DEFAULT_PERSON_OPTIONS: readonly string[] = ['成员一', '成员二']

function defaultFieldOptions(type: BitableFieldType): string[] {
  return type === 'person' ? [...BITABLE_DEFAULT_PERSON_OPTIONS] : ['选项一', '选项二']
}

function isOptionFieldType(type: BitableFieldType): boolean {
  return type === 'single_select' || type === 'multi_select' || type === 'person'
}

/** 字段说明最大长度（trim 后截断）。 */
export const BITABLE_FIELD_DESCRIPTION_MAX = 200

export interface BitableField {
  id: string
  name: string
  type: BitableFieldType
  options?: string[]
  /** 字段说明（可选，编辑面板与表单展示，最多 200 字）。 */
  description?: string
  /** 仅公式字段使用：支持 {字段名} 引用、四则运算与常用函数。 */
  formula?: string
  /** 仅关联记录字段使用：目标数据表 ID。 */
  linkTableId?: string
  /** 仅关联记录字段使用：是否允许一个单元格关联多条目标记录。 */
  linkMultiple?: boolean
  /** 双向关联时指向目标数据表中的反向关联字段 ID。 */
  linkReverseFieldId?: string
  /** 仅查找引用/汇总统计字段使用：来源关联字段 ID（当前数据表内的关联记录字段）。 */
  lookupLinkFieldId?: string
  /** 仅查找引用/汇总统计字段使用：目标数据表中被引用字段 ID。 */
  lookupTargetFieldId?: string
  /** 仅汇总统计字段使用：聚合方式，缺省为 count。 */
  rollupFunction?: BitablePivotAggregation
}

export interface BitableFieldComputedConfig {
  lookupLinkFieldId?: string
  lookupTargetFieldId?: string
  rollupFunction?: BitablePivotAggregation
}

export interface BitableLinkOptions {
  linkMultiple?: boolean
  linkBidirectional?: boolean
}

export type BitableCellValue = string | boolean | string[]

export type BitableViewType =
  'grid' | 'kanban' | 'gantt' | 'calendar' | 'pivot' | 'dashboard' | 'form'

export const BITABLE_VIEW_TYPES: readonly BitableViewType[] = [
  'grid',
  'kanban',
  'gantt',
  'calendar',
  'pivot',
  'dashboard',
  'form',
]

export type BitablePivotAggregation = 'count' | 'sum' | 'avg' | 'min' | 'max'

export const BITABLE_PIVOT_AGGREGATIONS: readonly BitablePivotAggregation[] = [
  'count',
  'sum',
  'avg',
  'min',
  'max',
]

export type BitableDashboardChart = 'kpi' | 'bar' | 'pie' | 'text'

export const BITABLE_DASHBOARD_CHARTS: readonly BitableDashboardChart[] = [
  'kpi',
  'bar',
  'pie',
  'text',
]

/** 仪表盘组件：指标卡沿用聚合结果，条形图/饼图按分组字段拆分统计，文本块仅展示说明文字。 */
export interface BitableDashboardWidget {
  id: string
  title?: string
  chart: BitableDashboardChart
  aggregation: BitablePivotAggregation
  valueFieldId?: string
  groupBy?: string
  /** 仅文本块使用：展示在仪表盘上的说明文字（最多 2000 字）。 */
  text?: string
}

export interface BitableDashboardSlice {
  key: string
  value: number
}

export interface BitableDashboardWidgetResult {
  widget: BitableDashboardWidget
  value: number
  slices: BitableDashboardSlice[]
}

/** 表单视图配置：按字段收集数据并追加为一条新记录，不另建存储。 */
export interface BitableFormConfig {
  title?: string
  description?: string
  fieldIds?: string[]
  requiredFieldIds?: string[]
  submitLabel?: string
  successMessage?: string
  /** 表单封面图片地址（http(s) 或站内相对路径，最多 500 字）。 */
  cover?: string
}

export interface BitableFormSubmitResult {
  doc: BitableDoc
  submitted: boolean
  missingFieldIds: string[]
  recordId?: string
  limitReached?: boolean
}

export interface BitablePivotResult {
  rowFieldId: string
  columnFieldId?: string
  valueFieldId?: string
  aggregation: BitablePivotAggregation
  rows: string[]
  columns: string[]
  cells: Record<string, Record<string, number>>
  rowTotals: Record<string, number>
  columnTotals: Record<string, number>
  grandTotal: number
}

export interface BitableGanttItem {
  recordId: string
  title: string
  start: string
  end: string
  startMs?: number
  endMs?: number
}

export interface BitableGanttResult {
  startFieldId?: string
  endFieldId?: string
  items: BitableGanttItem[]
  minMs: number
  maxMs: number
}

export interface BitableCalendarItem {
  recordId: string
  title: string
  date: string
  ms: number
}

export interface BitableCalendarResult {
  dateFieldId?: string
  titleFieldId?: string
  items: BitableCalendarItem[]
}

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

export type BitableConditionalStyle = 'danger' | 'warning' | 'success' | 'info'
export const BITABLE_CONDITIONAL_STYLES: readonly BitableConditionalStyle[] = [
  'danger',
  'warning',
  'success',
  'info',
]
export const BITABLE_CONDITIONAL_FORMATS_MAX = 10

/** 条件格式规则：满足条件时给当前单元格或整行着色；scope 缺省为 cell。 */
export interface BitableConditionalFormat {
  id: string
  fieldId: string
  operator: BitableFilterOperator
  value?: string
  style: BitableConditionalStyle
  scope?: 'row' | 'cell'
}

export type BitableRowHeight = 'compact' | 'medium' | 'tall'
export const BITABLE_ROW_HEIGHTS: readonly BitableRowHeight[] = ['compact', 'medium', 'tall']

function isBitableRowHeight(value: unknown): value is BitableRowHeight {
  return value === 'compact' || value === 'medium' || value === 'tall'
}

export const BITABLE_COLUMN_WIDTH_MIN = 80
export const BITABLE_COLUMN_WIDTH_MAX = 640
export const BITABLE_COLUMN_WIDTH_DEFAULT = 160

export function clampBitableColumnWidth(value: number): number {
  if (!Number.isFinite(value)) return BITABLE_COLUMN_WIDTH_DEFAULT
  return Math.min(BITABLE_COLUMN_WIDTH_MAX, Math.max(BITABLE_COLUMN_WIDTH_MIN, Math.round(value)))
}

export interface BitableView {
  id: string
  name: string
  type: BitableViewType
  /** 分组依据字段：看板仅支持单选字段，网格视图支持任意字段。 */
  groupBy?: string
  /** 网格视图折叠的分组键集合；空字符串表示未分组。 */
  collapsedGroupKeys?: string[]
  sort?: BitableViewSort
  /** 多字段排序：主排序并列时依次按后续字段比较；单字段排序仍沿用 sort 字段以兼容旧文件。 */
  sorts?: BitableViewSort[]
  /** 单条件筛选的旧格式字段，继续兼容旧版 .ibase 与单条筛选配置。 */
  filterFieldId?: string
  /** 缺省等价于「包含」，仅在非默认时落盘以保持旧文件兼容。 */
  filterOp?: BitableFilterOperator
  filterValue?: string
  /** 多条件筛选；有值时优先于上面的单条件字段。 */
  filters?: BitableFilterCondition[]
  filterLogic?: BitableFilterLogic
  /** 条件格式：按规则给单元格或整行着色，最多 10 条。 */
  conditionalFormats?: BitableConditionalFormat[]
  /** 甘特视图：开始/结束日期字段。 */
  startFieldId?: string
  endFieldId?: string
  /** 日历视图：挂到日历上的日期字段与卡片标题字段。 */
  calendarDateFieldId?: string
  calendarTitleFieldId?: string
  /** 透视视图：行字段、可选列字段、可选数值字段与汇总方式。 */
  pivotRowFieldId?: string
  pivotColumnFieldId?: string
  pivotValueFieldId?: string
  pivotAggregation?: BitablePivotAggregation
  /** 仪表盘视图：可增删改的指标卡/条形图/饼图组件。 */
  dashboardWidgets?: BitableDashboardWidget[]
  /** 表单视图：标题、说明、展示字段、必填字段与提交提示。 */
  formConfig?: BitableFormConfig
  /** 网格视图隐藏的字段 ID；不影响其他视图，至少保留一个字段可见。 */
  hiddenFieldIds?: string[]
  /** 网格视图行高；缺省按适中显示。 */
  rowHeight?: BitableRowHeight
  /** 网格视图是否冻结首个数据列；缺省不冻结。 */
  freezeFirstColumn?: boolean
  /** 网格视图自定义字段顺序；未列出的字段按数据表原顺序追加。 */
  fieldOrder?: string[]
  /** 网格视图自定义列宽（像素）；未列出的字段按默认宽度显示，默认宽度不落盘。 */
  columnWidths?: Record<string, number>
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

export interface BitableCsvImportIssue {
  /** CSV 数据行号（含表头计数）。 */
  row: number
  column: string
  reason: 'invalid_number' | 'invalid_date'
}

export interface BitableCsvImportResult {
  doc: BitableDoc
  addedRecords: number
  addedFields: number
  skippedRows: number
  issues: BitableCsvImportIssue[]
  /** 仅包含表头与跳过行的 CSV，可直接下载修正后重试导入。 */
  errorCsv: string
}

export interface BitableRecord {
  id: string
  cells: Record<string, BitableCellValue>
}

/** 自动化动作：缺省写字段；kind='bot' 为机器人通知（不改记录，只写执行记录/机器人提醒）。 */
export interface BitableAutomationAction {
  kind?: 'field' | 'bot'
  fieldId: string
  value: string
  /** kind='bot' 时的机器人通知文案。 */
  message?: string
}

export type BitableAutomationEvent = 'any' | 'created' | 'updated' | 'field_changed' | 'scheduled'
export type BitableAutomationScheduleInterval = 'hourly' | 'daily' | 'weekly' | 'monthly'

/** 自动化规则：记录满足触发条件时，自动把指定字段写为固定值。 */
export interface BitableAutomationRule {
  id: string
  name?: string
  enabled: boolean
  /** 触发时机：缺省为任意变更（新增与修改都触发）。 */
  triggerEvent?: BitableAutomationEvent
  /** 指定字段变更触发时监听的字段；未提供或为空表示任意字段变更。 */
  triggerChangedFieldIds?: string[]
  /** 定时触发周期：每小时、每天、每周或每月。 */
  scheduleInterval?: BitableAutomationScheduleInterval
  /** 上次定时执行时间（ISO 时间字符串）。 */
  lastRunAt?: string
  /** 单条件触发字段（旧格式；始终镜像 triggerConditions 的第一条，兼容旧文件）。 */
  triggerFieldId: string
  triggerOperator: BitableFilterOperator
  triggerValue?: string
  /** 多条件关系：缺省为全部满足（且）。 */
  triggerLogic?: BitableFilterLogic
  /** 多条件触发；未提供时回退到上面的单条件字段。 */
  triggerConditions?: BitableFilterCondition[]
  /** 单动作字段（旧格式；始终镜像 actions 的第一条，兼容旧文件）。 */
  actionFieldId: string
  actionValue: string
  /** 多动作写入；未提供时回退到上面的单动作字段。 */
  actions?: BitableAutomationAction[]
}

export interface BitableAutomationLogChange {
  fieldId: string
  value: string
}

export interface BitableAutomationLogEntry {
  id: string
  ruleId: string
  ruleName?: string
  recordId: string
  at: string
  event: 'created' | 'updated' | 'scheduled'
  changes: BitableAutomationLogChange[]
  /** 执行失败标记；成功记录不带该字段，兼容旧文件。 */
  status?: 'failed'
  /** 失败原因（例如关联目标记录不存在或数字格式无效）。 */
  error?: string
  /** 累计执行次数；首次执行或旧记录缺省为 1。 */
  attempts?: number
  /** 机器人通知动作写下的提醒文案。 */
  botMessage?: string
}

export interface BitableTable {
  id: string
  name: string
  /** 数据表自定义图标（单个 emoji 或短文本），旧文件缺省不显示。 */
  icon?: string
  fields: BitableField[]
  records: BitableRecord[]
  views: BitableView[]
  automations?: BitableAutomationRule[]
  /** 自动化执行记录：最新在前，最多保留 50 条。 */
  automationLogs?: BitableAutomationLogEntry[]
}

/** 多维表格「高级权限」：启用后 readOnlyFieldIds 内的字段禁止写入（模型层兜底 + 界面只读）。 */
export interface BitablePermissions {
  enabled: boolean
  readOnlyFieldIds: string[]
  /** 禁止导出（CSV） */
  blockExport?: boolean
  /** 禁止复制记录 */
  blockRecordCopy?: boolean
  /** 禁止删除记录 */
  blockRecordDelete?: boolean
  /** 禁止新增记录 */
  blockAddRecord?: boolean
  /** 禁止分享记录链接 */
  blockShare?: boolean
  /** 行级保护：锁定的记录禁止编辑与删除 */
  lockedRecordIds?: string[]
}

/** 订阅记录：关注某条记录，其字段变更时写入一条订阅提醒。 */
export interface BitableRecordSubscription {
  id: string
  tableId: string
  recordId: string
  createdAt: string
}

export interface BitableSubscriptionNotice {
  id: string
  tableId: string
  recordId: string
  fieldId: string
  createdAt: string
}

/** 编辑历史：单元格变更留痕（最新在前，最多保留 200 条），对齐飞书多维表格「编辑历史」。 */
export interface BitableEditHistoryEntry {
  id: string
  tableId: string
  recordId: string
  fieldId: string
  fieldName: string
  before: string
  after: string
  at: string
}

export interface BitableDoc {
  version: 1
  name: string
  tables: BitableTable[]
  permissions?: BitablePermissions
  subscriptions?: BitableRecordSubscription[]
  subscriptionNotices?: BitableSubscriptionNotice[]
  editHistory?: BitableEditHistoryEntry[]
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
const MAX_DASHBOARD_WIDGETS = 12
const MAX_AUTOMATIONS = 50
const MAX_AUTOMATION_NAME = 80
export const BITABLE_AUTOMATION_MAX_CONDITIONS = 5
export const BITABLE_AUTOMATION_MAX_ACTIONS = 5
export const BITABLE_AUTOMATION_MAX_LOGS = 50
const MAX_SUBSCRIPTIONS = 200
const MAX_SUBSCRIPTION_NOTICES = 50
export const BITABLE_EDIT_HISTORY_MAX = 200
const MAX_FORM_TITLE = 80
const MAX_FORM_DESCRIPTION = 500
const MAX_FORM_BUTTON = 30
const MAX_FORM_SUCCESS = 120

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

function isViewType(value: unknown): value is BitableViewType {
  return typeof value === 'string' && (BITABLE_VIEW_TYPES as readonly string[]).includes(value)
}

function isPivotAggregation(value: unknown): value is BitablePivotAggregation {
  return (
    typeof value === 'string' && (BITABLE_PIVOT_AGGREGATIONS as readonly string[]).includes(value)
  )
}

function defaultViewName(type: BitableViewType): string {
  if (type === 'kanban') return '看板视图'
  if (type === 'gantt') return '甘特视图'
  if (type === 'calendar') return '日历视图'
  if (type === 'pivot') return '透视视图'
  if (type === 'dashboard') return '仪表盘视图'
  if (type === 'form') return '表单视图'
  return '表格视图'
}

function isDashboardChart(value: unknown): value is BitableDashboardChart {
  return (
    typeof value === 'string' && (BITABLE_DASHBOARD_CHARTS as readonly string[]).includes(value)
  )
}

function isGroupableField(field: BitableField): boolean {
  return (
    field.type === 'single_select' ||
    field.type === 'multi_select' ||
    field.type === 'person' ||
    field.type === 'checkbox'
  )
}

/** 系统字段：自动编号、创建时间、更新时间由系统维护，不允许手动写入。 */
export function isBitableSystemField(field: Pick<BitableField, 'type'>): boolean {
  return (
    field.type === 'auto_number' || field.type === 'created_time' || field.type === 'updated_time'
  )
}

/** 只读计算字段：公式、查找引用、汇总统计与系统字段均由系统生成，不允许手动写入。 */
export function isBitableComputedField(field: Pick<BitableField, 'type'>): boolean {
  return (
    field.type === 'formula' ||
    field.type === 'lookup' ||
    field.type === 'rollup' ||
    isBitableSystemField(field)
  )
}

/** 系统时间字段统一显示为本地时间 YYYY-MM-DD HH:mm:ss。 */
export function formatBitableSystemTime(date = new Date()): string {
  if (!Number.isFinite(date.getTime())) return ''
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function applySystemFieldsOnCreate(
  fields: readonly BitableField[],
  record: BitableRecord,
  existingRecords: readonly BitableRecord[],
  now: Date,
): BitableRecord {
  let cells = record.cells
  for (const field of fields) {
    if (field.type === 'auto_number') {
      let max = 0
      for (const existing of existingRecords) {
        const value = Number(existing.cells[field.id])
        if (Number.isFinite(value)) max = Math.max(max, Math.floor(value))
      }
      cells = { ...cells, [field.id]: String(max + 1) }
    } else if (field.type === 'created_time' || field.type === 'updated_time') {
      cells = { ...cells, [field.id]: formatBitableSystemTime(now) }
    }
  }
  return cells === record.cells ? record : { ...record, cells }
}

function applyUpdatedTimeFields(
  fields: readonly BitableField[],
  record: BitableRecord,
  now: Date,
): BitableRecord {
  const updatedFields = fields.filter((field) => field.type === 'updated_time')
  if (updatedFields.length === 0) return record
  const cells = { ...record.cells }
  const stamp = formatBitableSystemTime(now)
  for (const field of updatedFields) cells[field.id] = stamp
  return { ...record, cells }
}

function fillSystemFieldValues(
  field: BitableField,
  records: readonly BitableRecord[],
  now: Date,
): BitableRecord[] {
  if (!isBitableSystemField(field)) return [...records]
  const stamp = formatBitableSystemTime(now)
  return records.map((record, index) => {
    const value = field.type === 'auto_number' ? String(index + 1) : stamp
    return { ...record, cells: { ...record.cells, [field.id]: value } }
  })
}

function defaultGroupableField(fields: readonly BitableField[]): BitableField | undefined {
  return fields.find(isGroupableField)
}

function splitMultiValue(value: string): string[] {
  return value
    .split(/[,，、]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function normalizeMultiValue(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean)
  }
  if (typeof value === 'string') return splitMultiValue(value)
  return []
}

function emptyCellValue(type: BitableFieldType): BitableCellValue {
  if (type === 'checkbox') return false
  if (type === 'multi_select' || type === 'person') return []
  return ''
}

/** 按字段配置生成空单元格：多记录关联使用数组，其余沿用类型默认值。 */
function emptyCellForField(field: BitableField): BitableCellValue {
  if (field.type === 'link' && field.linkMultiple) return []
  return emptyCellValue(field.type)
}

/** 把关联记录单元格规范化为目标记录 ID 列表（兼容单值字符串与多值数组）。 */
export function bitableLinkIds(value: BitableCellValue | unknown): string[] {
  if (Array.isArray(value)) {
    const ids: string[] = []
    for (const item of value) {
      if (typeof item !== 'string') continue
      const id = item.trim()
      if (id && !ids.includes(id)) ids.push(id)
    }
    return ids
  }
  if (typeof value === 'string' && value.trim()) return [value.trim()]
  return []
}

export interface BitableAttachmentItem {
  name: string
  url: string
}

/** 附件单元格按“每行一个 名称|链接”存储；无名称时用链接本身作为标题。 */
export function parseBitableAttachments(raw: string): BitableAttachmentItem[] {
  const items: BitableAttachmentItem[] = []
  for (const line of raw.split(/\r?\n/)) {
    const text = line.trim()
    if (!text) continue
    const separator = text.indexOf('|')
    const rawName = separator >= 0 ? text.slice(0, separator).trim() : ''
    const rawUrl = separator >= 0 ? text.slice(separator + 1).trim() : text
    if (!rawUrl) continue
    items.push({ name: rawName || rawUrl, url: rawUrl })
    if (items.length >= 50) break
  }
  return items
}

export function isSafeAttachmentUrl(url: string): boolean {
  return /^(https?:\/\/|mailto:|\/)/i.test(url.trim())
}

export function createBitableField(
  name: string,
  type: BitableFieldType = 'text',
  options: string[] = [],
  formula = '',
  linkTableId = '',
  computed: BitableFieldComputedConfig = {},
  linkOptions: BitableLinkOptions = {},
): BitableField {
  const cleanOptions = options.map((item) => item.trim()).filter(Boolean)
  const cleanLinkTableId = linkTableId.trim()
  const lookupLinkFieldId = (computed.lookupLinkFieldId ?? '').trim()
  const lookupTargetFieldId = (computed.lookupTargetFieldId ?? '').trim()
  const rollupFunction: BitablePivotAggregation =
    type === 'rollup' && isPivotAggregation(computed.rollupFunction)
      ? computed.rollupFunction
      : 'count'
  return {
    id: makeId('fld'),
    name: name.trim() || '未命名字段',
    type,
    ...(isOptionFieldType(type)
      ? {
          options: cleanOptions.length > 0 ? cleanOptions : defaultFieldOptions(type),
        }
      : {}),
    ...(type === 'formula' ? { formula: formula.trim() } : {}),
    ...(type === 'link'
      ? {
          ...(cleanLinkTableId ? { linkTableId: cleanLinkTableId } : {}),
          ...(linkOptions.linkMultiple ? { linkMultiple: true } : {}),
        }
      : {}),
    ...(type === 'lookup' || type === 'rollup'
      ? {
          ...(lookupLinkFieldId ? { lookupLinkFieldId } : {}),
          ...(lookupTargetFieldId ? { lookupTargetFieldId } : {}),
          ...(type === 'rollup' ? { rollupFunction } : {}),
        }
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
    name: name.trim() || defaultViewName(type),
    type,
    ...(groupBy ? { groupBy } : {}),
  }
}

/** 新建仪表盘组件：条形/饼图缺分组字段时自动降级为指标卡，避免落盘不可渲染配置。 */
export function createBitableDashboardWidget(
  fields: readonly BitableField[],
  chart: BitableDashboardChart = 'kpi',
): BitableDashboardWidget {
  if (chart === 'text') {
    return { id: makeId('dsh'), chart: 'text', aggregation: 'count', text: '' }
  }
  const groupField = defaultGroupableField(fields)
  const nextChart: BitableDashboardChart = chart !== 'kpi' && !groupField ? 'kpi' : chart
  return {
    id: makeId('dsh'),
    chart: nextChart,
    aggregation: 'count',
    ...(nextChart !== 'kpi' && groupField ? { groupBy: groupField.id } : {}),
  }
}

export function defaultDashboardWidgets(fields: readonly BitableField[]): BitableDashboardWidget[] {
  const widgets: BitableDashboardWidget[] = [
    { id: makeId('dsh'), chart: 'kpi', aggregation: 'count' },
  ]
  const groupField = defaultGroupableField(fields)
  if (groupField) {
    widgets.push({
      id: makeId('dsh'),
      chart: 'bar',
      aggregation: 'count',
      groupBy: groupField.id,
    })
    return widgets
  }
  const numberField = fields.find((field) => field.type === 'number' || field.type === 'rollup')
  if (numberField) {
    widgets.push({
      id: makeId('dsh'),
      chart: 'kpi',
      aggregation: 'sum',
      valueFieldId: numberField.id,
    })
  }
  return widgets
}

function sanitizeDashboardWidgets(
  raw: unknown,
  fields: readonly BitableField[],
): BitableDashboardWidget[] {
  if (!Array.isArray(raw)) return []
  const fieldById = new Map(fields.map((field) => [field.id, field]))
  const numberIds = new Set(
    fields
      .filter((field) => field.type === 'number' || field.type === 'rollup')
      .map((field) => field.id),
  )
  const fallbackGroup = defaultGroupableField(fields)?.id
  const widgets: BitableDashboardWidget[] = []
  const usedIds = new Set<string>()
  for (const item of raw.slice(0, MAX_DASHBOARD_WIDGETS)) {
    if (!item || typeof item !== 'object') continue
    const source = item as Partial<BitableDashboardWidget>
    const title =
      typeof source.title === 'string' && source.title.trim()
        ? source.title.trim().slice(0, 60)
        : undefined
    let id = typeof source.id === 'string' && source.id.trim() ? source.id.trim() : makeId('dsh')
    while (usedIds.has(id)) id = makeId('dsh')
    usedIds.add(id)
    if (source.chart === 'text') {
      widgets.push({
        id,
        ...(title ? { title } : {}),
        chart: 'text',
        aggregation: 'count',
        text: typeof source.text === 'string' ? source.text.slice(0, 2000) : '',
      })
      continue
    }
    let chart: BitableDashboardChart = isDashboardChart(source.chart) ? source.chart : 'kpi'
    const rawGroup =
      typeof source.groupBy === 'string' && fieldById.has(source.groupBy)
        ? fieldById.get(source.groupBy)
        : undefined
    let groupBy = rawGroup && isGroupableField(rawGroup) ? rawGroup.id : undefined
    if (chart !== 'kpi' && !groupBy) groupBy = fallbackGroup
    if (chart !== 'kpi' && !groupBy) chart = 'kpi'
    const valueFieldId =
      typeof source.valueFieldId === 'string' && numberIds.has(source.valueFieldId)
        ? source.valueFieldId
        : undefined
    let aggregation: BitablePivotAggregation = isPivotAggregation(source.aggregation)
      ? source.aggregation
      : 'count'
    if (aggregation !== 'count' && !valueFieldId) aggregation = 'count'
    widgets.push({
      id,
      ...(title ? { title } : {}),
      chart,
      aggregation,
      ...(chart !== 'kpi' && groupBy ? { groupBy } : {}),
      ...(valueFieldId ? { valueFieldId } : {}),
    })
  }
  return widgets
}

function formEligibleFields(fields: readonly BitableField[]): BitableField[] {
  return fields.filter((field) => !isBitableComputedField(field))
}

export function defaultBitableFormConfig(fields: readonly BitableField[]): BitableFormConfig {
  return { fieldIds: formEligibleFields(fields).map((field) => field.id) }
}

/** 清洗表单配置：只保留可填写字段并保序，必填字段必须包含在展示字段中。 */
export function sanitizeBitableFormConfig(
  raw: unknown,
  fields: readonly BitableField[],
): BitableFormConfig {
  const eligibleIds = new Set(formEligibleFields(fields).map((field) => field.id))
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const rawFieldIds = Array.isArray(source.fieldIds) ? source.fieldIds : Array.from(eligibleIds)
  const fieldIds: string[] = []
  const included = new Set<string>()
  for (const item of rawFieldIds) {
    if (typeof item !== 'string' || !eligibleIds.has(item) || included.has(item)) continue
    included.add(item)
    fieldIds.push(item)
  }
  const requiredFieldIds: string[] = []
  if (Array.isArray(source.requiredFieldIds)) {
    for (const item of source.requiredFieldIds) {
      if (typeof item !== 'string' || !included.has(item) || requiredFieldIds.includes(item))
        continue
      requiredFieldIds.push(item)
    }
  }
  const title =
    typeof source.title === 'string' && source.title.trim()
      ? source.title.trim().slice(0, MAX_FORM_TITLE)
      : undefined
  const description =
    typeof source.description === 'string' && source.description.trim()
      ? source.description.trim().slice(0, MAX_FORM_DESCRIPTION)
      : undefined
  const submitLabel =
    typeof source.submitLabel === 'string' && source.submitLabel.trim()
      ? source.submitLabel.trim().slice(0, MAX_FORM_BUTTON)
      : undefined
  const successMessage =
    typeof source.successMessage === 'string' && source.successMessage.trim()
      ? source.successMessage.trim().slice(0, MAX_FORM_SUCCESS)
      : undefined
  const coverRaw = typeof source.cover === 'string' ? source.cover.trim() : ''
  const cover = /^(https?:\/\/|\/)/i.test(coverRaw) ? coverRaw.slice(0, 500) : undefined
  return {
    fieldIds,
    ...(requiredFieldIds.length > 0 ? { requiredFieldIds } : {}),
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    ...(submitLabel ? { submitLabel } : {}),
    ...(successMessage ? { successMessage } : {}),
    ...(cover ? { cover } : {}),
  }
}

export function isBitableFormValueEmpty(field: BitableField, value: unknown): boolean {
  if (field.type === 'checkbox') return value !== true
  if (field.type === 'multi_select' || field.type === 'person') {
    return normalizeMultiValue(value).length === 0
  }
  if (field.type === 'attachment') {
    return typeof value !== 'string' || parseBitableAttachments(value).length === 0
  }
  if (field.type === 'link') return bitableLinkIds(value).length === 0
  if (field.type === 'number') {
    const text = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''
    return text === '' || !Number.isFinite(Number(text))
  }
  if (isBitableComputedField(field)) return false
  return typeof value !== 'string' || value.trim() === ''
}

/** 提交表单：校验必填项后追加一条新记录；不修改视图配置，不新建数据表。 */
export function submitBitableForm(
  doc: BitableDoc,
  tableId: string,
  viewId: string,
  values: Record<string, BitableCellValue | undefined>,
  now = new Date(),
): BitableFormSubmitResult {
  const table = doc.tables.find((item) => item.id === tableId)
  const view = table?.views.find((item) => item.id === viewId)
  if (!table || !view || view.type !== 'form') {
    return { doc, submitted: false, missingFieldIds: [] }
  }
  const config = sanitizeBitableFormConfig(view.formConfig, table.fields)
  const fieldIds = new Set(config.fieldIds ?? [])
  const formFields = table.fields.filter((field) => fieldIds.has(field.id))
  const required = new Set(config.requiredFieldIds ?? [])
  const missingFieldIds = formFields
    .filter((field) => required.has(field.id) && isBitableFormValueEmpty(field, values[field.id]))
    .map((field) => field.id)
  if (missingFieldIds.length > 0) {
    return { doc, submitted: false, missingFieldIds }
  }
  if (table.records.length >= MAX_RECORDS) {
    return { doc, submitted: false, missingFieldIds: [], limitReached: true }
  }
  const cells: Record<string, BitableCellValue> = {}
  for (const field of table.fields) cells[field.id] = emptyCellForField(field)
  for (const field of formFields) {
    if (!Object.prototype.hasOwnProperty.call(values, field.id)) continue
    const value = values[field.id]
    if (value === undefined) continue
    cells[field.id] = normalizeCellForField(field, value)
  }
  const baseRecord: BitableRecord = applySystemFieldsOnCreate(
    table.fields,
    { id: makeId('rec'), cells },
    table.records,
    now,
  )
  const applied = applyBitableAutomations(table, baseRecord, 'created', { doc })
  const record = applied.record
  const automationLogs = appendBitableAutomationLogs(table.automationLogs, applied.logs)
  const nextTable: BitableTable = {
    ...table,
    records: [...table.records, record],
    ...(automationLogs && automationLogs.length > 0 ? { automationLogs } : {}),
  }
  return {
    doc: {
      ...doc,
      tables: doc.tables.map((item) => (item.id === tableId ? nextTable : item)),
    },
    submitted: true,
    missingFieldIds: [],
    recordId: record.id,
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

function sanitizeBitablePermissions(raw: unknown): BitablePermissions | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const source = raw as Record<string, unknown>
  const enabled = source.enabled === true
  const rawIds = Array.isArray(source.readOnlyFieldIds) ? source.readOnlyFieldIds : []
  const ids: string[] = []
  const seen = new Set<string>()
  for (const item of rawIds) {
    if (typeof item !== 'string' || !item || seen.has(item)) continue
    seen.add(item)
    ids.push(item)
    if (ids.length >= MAX_FIELDS * MAX_TABLES) break
  }
  const blockExport = source.blockExport === true
  const blockRecordCopy = source.blockRecordCopy === true
  const blockRecordDelete = source.blockRecordDelete === true
  const blockAddRecord = source.blockAddRecord === true
  const blockShare = source.blockShare === true
  const rawLocked = Array.isArray(source.lockedRecordIds) ? source.lockedRecordIds : []
  const lockedIds: string[] = []
  const lockedSeen = new Set<string>()
  for (const item of rawLocked) {
    if (typeof item !== 'string' || !item || lockedSeen.has(item)) continue
    lockedSeen.add(item)
    lockedIds.push(item)
    if (lockedIds.length >= MAX_RECORDS * MAX_TABLES) break
  }
  if (
    !enabled &&
    ids.length === 0 &&
    !blockExport &&
    !blockRecordCopy &&
    !blockRecordDelete &&
    !blockAddRecord &&
    !blockShare &&
    lockedIds.length === 0
  ) {
    return undefined
  }
  return {
    enabled,
    readOnlyFieldIds: ids,
    ...(blockExport ? { blockExport: true } : {}),
    ...(blockRecordCopy ? { blockRecordCopy: true } : {}),
    ...(blockRecordDelete ? { blockRecordDelete: true } : {}),
    ...(blockAddRecord ? { blockAddRecord: true } : {}),
    ...(blockShare ? { blockShare: true } : {}),
    ...(lockedIds.length > 0 ? { lockedRecordIds: lockedIds } : {}),
  }
}

function sanitizeBitableSubscriptions(raw: unknown): BitableRecordSubscription[] {
  if (!Array.isArray(raw)) return []
  const list: BitableRecordSubscription[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const src = item as Record<string, unknown>
    const id = typeof src.id === 'string' ? src.id : ''
    const tableId = typeof src.tableId === 'string' ? src.tableId : ''
    const recordId = typeof src.recordId === 'string' ? src.recordId : ''
    const createdAt = typeof src.createdAt === 'string' ? src.createdAt : ''
    if (!id || !tableId || !recordId || !createdAt) continue
    const key = `${tableId}:${recordId}`
    if (seen.has(key)) continue
    seen.add(key)
    list.push({ id, tableId, recordId, createdAt })
    if (list.length >= MAX_SUBSCRIPTIONS) break
  }
  return list
}

function sanitizeBitableSubscriptionNotices(raw: unknown): BitableSubscriptionNotice[] {
  if (!Array.isArray(raw)) return []
  const list: BitableSubscriptionNotice[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const src = item as Record<string, unknown>
    const id = typeof src.id === 'string' ? src.id : ''
    const tableId = typeof src.tableId === 'string' ? src.tableId : ''
    const recordId = typeof src.recordId === 'string' ? src.recordId : ''
    const fieldId = typeof src.fieldId === 'string' ? src.fieldId : ''
    const createdAt = typeof src.createdAt === 'string' ? src.createdAt : ''
    if (!id || !tableId || !recordId || !fieldId || !createdAt) continue
    list.push({ id, tableId, recordId, fieldId, createdAt })
  }
  return list.slice(-MAX_SUBSCRIPTION_NOTICES)
}

function sanitizeBitableEditHistory(raw: unknown): BitableEditHistoryEntry[] {
  if (!Array.isArray(raw)) return []
  const list: BitableEditHistoryEntry[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const src = item as Record<string, unknown>
    const id = typeof src.id === 'string' ? src.id : ''
    const tableId = typeof src.tableId === 'string' ? src.tableId : ''
    const recordId = typeof src.recordId === 'string' ? src.recordId : ''
    const fieldId = typeof src.fieldId === 'string' ? src.fieldId : ''
    const at = typeof src.at === 'string' ? src.at : ''
    if (!id || !tableId || !recordId || !fieldId || !at) continue
    list.push({
      id,
      tableId,
      recordId,
      fieldId,
      fieldName: typeof src.fieldName === 'string' ? src.fieldName : '',
      before: typeof src.before === 'string' ? src.before : '',
      after: typeof src.after === 'string' ? src.after : '',
      at,
    })
    if (list.length >= BITABLE_EDIT_HISTORY_MAX) break
  }
  return list
}

/** 追加一条编辑历史（最新在前，超出上限丢弃最旧记录）。 */
export function appendBitableEditHistory(
  doc: BitableDoc,
  entry: BitableEditHistoryEntry,
): BitableDoc {
  const list = [entry, ...(doc.editHistory ?? [])].slice(0, BITABLE_EDIT_HISTORY_MAX)
  return { ...doc, editHistory: list }
}

/** 读取编辑历史：可按数据表/记录过滤，最新在前。 */
export function listBitableEditHistory(
  doc: BitableDoc,
  filter?: { tableId?: string; recordId?: string; limit?: number },
): BitableEditHistoryEntry[] {
  let list = doc.editHistory ?? []
  if (filter?.tableId) list = list.filter((entry) => entry.tableId === filter.tableId)
  if (filter?.recordId) list = list.filter((entry) => entry.recordId === filter.recordId)
  if (filter?.limit && filter.limit > 0) list = list.slice(0, filter.limit)
  return list
}

/** 清空编辑历史（没有历史时原样返回）。 */
export function clearBitableEditHistory(doc: BitableDoc): BitableDoc {
  if (!doc.editHistory || doc.editHistory.length === 0) return doc
  const next = { ...doc }
  delete next.editHistory
  return next
}

/** 重命名多维表格（trim + 最长 128 字，空名回落「未命名多维表格」）。 */
export function renameBitableDoc(doc: BitableDoc, name: string): BitableDoc {
  const safe = name.trim().slice(0, 128) || '未命名多维表格'
  if (safe === doc.name) return doc
  return { ...doc, name: safe }
}

export function serializeBitable(doc: BitableDoc): string {
  const permissions = sanitizeBitablePermissions(doc.permissions)
  const subscriptions = sanitizeBitableSubscriptions(doc.subscriptions)
  const subscriptionNotices = sanitizeBitableSubscriptionNotices(doc.subscriptionNotices)
  const editHistory = sanitizeBitableEditHistory(doc.editHistory)
  const clean: BitableDoc = {
    version: 1,
    name: doc.name.trim() || '未命名多维表格',
    ...(permissions ? { permissions } : {}),
    ...(subscriptions.length > 0 ? { subscriptions } : {}),
    ...(subscriptionNotices.length > 0 ? { subscriptionNotices } : {}),
    ...(editHistory.length > 0 ? { editHistory } : {}),
    tables: doc.tables.map((table, index) => {
      const automations = sanitizeBitableAutomations(table.automations, table.fields)
      const automationLogs = sanitizeBitableAutomationLogs(table.automationLogs)
      const fields = table.fields.map((field) => {
        const next: BitableField = {
          ...field,
          name: field.name.trim() || '未命名字段',
        }
        if (isOptionFieldType(field.type)) {
          const options = (field.options ?? []).map((item) => item.trim()).filter(Boolean)
          next.options = options.length > 0 ? options : defaultFieldOptions(field.type)
        } else {
          delete next.options
        }
        if (field.type === 'formula') {
          next.formula = typeof field.formula === 'string' ? field.formula.trim() : ''
        } else {
          delete next.formula
        }
        if (field.type === 'link') {
          const linkTableId = typeof field.linkTableId === 'string' ? field.linkTableId.trim() : ''
          if (linkTableId) next.linkTableId = linkTableId
          else delete next.linkTableId
          if (field.linkMultiple === true) next.linkMultiple = true
          else delete next.linkMultiple
          const linkReverseFieldId =
            typeof field.linkReverseFieldId === 'string' ? field.linkReverseFieldId.trim() : ''
          if (linkReverseFieldId) next.linkReverseFieldId = linkReverseFieldId
          else delete next.linkReverseFieldId
        } else {
          delete next.linkTableId
          delete next.linkMultiple
          delete next.linkReverseFieldId
        }
        if (field.type === 'lookup' || field.type === 'rollup') {
          const lookupLinkFieldId =
            typeof field.lookupLinkFieldId === 'string' ? field.lookupLinkFieldId.trim() : ''
          const lookupTargetFieldId =
            typeof field.lookupTargetFieldId === 'string' ? field.lookupTargetFieldId.trim() : ''
          if (lookupLinkFieldId) next.lookupLinkFieldId = lookupLinkFieldId
          else delete next.lookupLinkFieldId
          if (lookupTargetFieldId) next.lookupTargetFieldId = lookupTargetFieldId
          else delete next.lookupTargetFieldId
          if (field.type === 'rollup') {
            next.rollupFunction = isPivotAggregation(field.rollupFunction)
              ? field.rollupFunction
              : 'count'
          } else {
            delete next.rollupFunction
          }
        } else {
          delete next.lookupLinkFieldId
          delete next.lookupTargetFieldId
          delete next.rollupFunction
        }
        return next
      })
      const icon = typeof table.icon === 'string' ? table.icon.trim().slice(0, 16) : ''
      return {
        id: table.id,
        name: table.name.trim() || `数据表 ${index + 1}`,
        ...(icon ? { icon } : {}),
        fields,
        records: table.records,
        views: normalizeViews(table),
        ...(automations.length > 0 ? { automations } : {}),
        ...(automationLogs.length > 0 ? { automationLogs } : {}),
      }
    }),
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
  const permissions = sanitizeBitablePermissions(root.permissions)
  const subscriptions = sanitizeBitableSubscriptions(root.subscriptions)
  const subscriptionNotices = sanitizeBitableSubscriptionNotices(root.subscriptionNotices)
  const editHistory = sanitizeBitableEditHistory(root.editHistory)
  return {
    version: 1,
    name,
    tables,
    ...(permissions ? { permissions } : {}),
    ...(subscriptions.length > 0 ? { subscriptions } : {}),
    ...(subscriptionNotices.length > 0 ? { subscriptionNotices } : {}),
    ...(editHistory.length > 0 ? { editHistory } : {}),
  }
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
  const automations = sanitizeBitableAutomations(table.automations, fields)
  const automationLogs = sanitizeBitableAutomationLogs(table.automationLogs)
  const icon = typeof table.icon === 'string' ? table.icon.trim().slice(0, 16) : ''
  return {
    id: typeof table.id === 'string' && table.id ? table.id : makeId('tbl'),
    name:
      typeof table.name === 'string' && table.name.trim()
        ? table.name.trim()
        : `数据表 ${tableIndex + 1}`,
    ...(icon ? { icon } : {}),
    fields,
    records,
    views,
    ...(automations.length > 0 ? { automations } : {}),
    ...(automationLogs.length > 0 ? { automationLogs } : {}),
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

/** 清洗排序条件：忽略无效字段、统一方向、同一字段只保留第一次出现。 */
function sanitizeBitableSortList(raw: unknown, fieldIds: Set<string>): BitableViewSort[] {
  if (!Array.isArray(raw)) return []
  const result: BitableViewSort[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const entry = item as Record<string, unknown>
    if (typeof entry.fieldId !== 'string' || !fieldIds.has(entry.fieldId)) continue
    if (seen.has(entry.fieldId)) continue
    const direction = entry.direction === 'desc' ? 'desc' : entry.direction === 'asc' ? 'asc' : null
    if (!direction) continue
    result.push({ fieldId: entry.fieldId, direction })
    seen.add(entry.fieldId)
    if (result.length >= MAX_FIELDS) break
  }
  return result
}

function sanitizeAutomationCondition(
  raw: unknown,
  fieldIds: Set<string>,
): BitableFilterCondition | null {
  if (!raw || typeof raw !== 'object') return null
  const entry = raw as Record<string, unknown>
  if (typeof entry.fieldId !== 'string' || !fieldIds.has(entry.fieldId)) return null
  const operator = isBitableFilterOperator(entry.operator) ? entry.operator : 'equals'
  const condition: BitableFilterCondition = { fieldId: entry.fieldId, operator }
  if (operator !== 'is_empty' && operator !== 'is_not_empty') {
    condition.value = typeof entry.value === 'string' ? entry.value.trim().slice(0, 500) : ''
  }
  return condition
}

function sanitizeAutomationAction(
  raw: unknown,
  writableIds: Set<string>,
): BitableAutomationAction | null {
  if (!raw || typeof raw !== 'object') return null
  const entry = raw as Record<string, unknown>
  if (entry.kind === 'bot') {
    const message = typeof entry.message === 'string' ? entry.message.trim().slice(0, 500) : ''
    if (!message) return null
    return { kind: 'bot', fieldId: '', value: '', message }
  }
  if (typeof entry.fieldId !== 'string' || !writableIds.has(entry.fieldId)) return null
  return {
    fieldId: entry.fieldId,
    value: typeof entry.value === 'string' ? entry.value.trim().slice(0, 500) : '',
  }
}

/** 读取规则的多条件列表；旧文件只有单条件字段时回退为单元素列表。 */
export function bitableAutomationTriggerConditions(
  rule: BitableAutomationRule,
): BitableFilterCondition[] {
  if (Array.isArray(rule.triggerConditions) && rule.triggerConditions.length > 0) {
    return rule.triggerConditions.map((condition) => ({ ...condition }))
  }
  const condition: BitableFilterCondition = {
    fieldId: rule.triggerFieldId,
    operator: rule.triggerOperator,
  }
  if (rule.triggerValue !== undefined) condition.value = rule.triggerValue
  return [condition]
}

/** 读取规则的多动作列表；旧文件只有单动作字段时回退为单元素列表。 */
export function bitableAutomationActions(rule: BitableAutomationRule): BitableAutomationAction[] {
  if (Array.isArray(rule.actions) && rule.actions.length > 0) {
    return rule.actions.map((action) => ({ ...action }))
  }
  return [{ fieldId: rule.actionFieldId, value: rule.actionValue }]
}

export function bitableAutomationScheduleInterval(
  rule: Pick<BitableAutomationRule, 'scheduleInterval'>,
): BitableAutomationScheduleInterval {
  return rule.scheduleInterval === 'hourly' ||
    rule.scheduleInterval === 'weekly' ||
    rule.scheduleInterval === 'monthly'
    ? rule.scheduleInterval
    : 'daily'
}

function isAutomationScheduleInterval(value: unknown): value is BitableAutomationScheduleInterval {
  return value === 'hourly' || value === 'daily' || value === 'weekly' || value === 'monthly'
}

/** 清洗自动化规则：保留多条件/多动作并将首项镜像到旧字段，禁止写入公式字段，规则 ID 去重。 */
function sanitizeBitableAutomations(
  raw: unknown,
  fields: readonly BitableField[],
): BitableAutomationRule[] {
  if (!Array.isArray(raw)) return []
  const fieldIds = new Set(fields.map((field) => field.id))
  const writableIds = new Set(
    fields.filter((field) => !isBitableComputedField(field)).map((field) => field.id),
  )
  const rules: BitableAutomationRule[] = []
  const seenIds = new Set<string>()
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const entry = item as Record<string, unknown>
    const conditions: BitableFilterCondition[] = []
    if (Array.isArray(entry.triggerConditions)) {
      for (const rawCondition of entry.triggerConditions) {
        const condition = sanitizeAutomationCondition(rawCondition, fieldIds)
        if (!condition) continue
        conditions.push(condition)
        if (conditions.length >= BITABLE_AUTOMATION_MAX_CONDITIONS) break
      }
    }
    if (conditions.length === 0) {
      const fallback = sanitizeAutomationCondition(
        {
          fieldId: entry.triggerFieldId,
          operator: entry.triggerOperator,
          value: entry.triggerValue,
        },
        fieldIds,
      )
      if (fallback) conditions.push(fallback)
    }
    const actions: BitableAutomationAction[] = []
    if (Array.isArray(entry.actions)) {
      for (const rawAction of entry.actions) {
        const action = sanitizeAutomationAction(rawAction, writableIds)
        if (!action) continue
        actions.push(action)
        if (actions.length >= BITABLE_AUTOMATION_MAX_ACTIONS) break
      }
    }
    if (actions.length === 0) {
      const fallback = sanitizeAutomationAction(
        { fieldId: entry.actionFieldId, value: entry.actionValue },
        writableIds,
      )
      if (fallback) actions.push(fallback)
    }
    if (conditions.length === 0 || actions.length === 0) continue
    const firstCondition = conditions[0]!
    const firstAction = actions[0]!
    const rawId =
      typeof entry.id === 'string' && entry.id.trim() && !seenIds.has(entry.id.trim())
        ? entry.id.trim()
        : makeId('aut')
    seenIds.add(rawId)
    const rule: BitableAutomationRule = {
      id: rawId,
      enabled: entry.enabled !== false,
      triggerFieldId: firstCondition.fieldId,
      triggerOperator: firstCondition.operator,
      triggerConditions: conditions,
      actionFieldId: firstAction.fieldId,
      actionValue: firstAction.value,
      actions,
    }
    if (
      entry.triggerEvent === 'created' ||
      entry.triggerEvent === 'updated' ||
      entry.triggerEvent === 'field_changed' ||
      entry.triggerEvent === 'scheduled'
    ) {
      rule.triggerEvent = entry.triggerEvent
    }
    if (entry.triggerEvent === 'field_changed' && Array.isArray(entry.triggerChangedFieldIds)) {
      const watched: string[] = []
      for (const rawFieldId of entry.triggerChangedFieldIds) {
        if (typeof rawFieldId !== 'string' || !fieldIds.has(rawFieldId)) continue
        if (!watched.includes(rawFieldId)) watched.push(rawFieldId)
      }
      if (watched.length > 0) rule.triggerChangedFieldIds = watched
    }
    if (entry.triggerEvent === 'scheduled') {
      rule.scheduleInterval = isAutomationScheduleInterval(entry.scheduleInterval)
        ? entry.scheduleInterval
        : 'daily'
      if (typeof entry.lastRunAt === 'string' && Number.isFinite(Date.parse(entry.lastRunAt))) {
        rule.lastRunAt = new Date(entry.lastRunAt).toISOString()
      }
    }
    if (entry.triggerLogic === 'or') rule.triggerLogic = 'or'
    if (firstCondition.value !== undefined) rule.triggerValue = firstCondition.value
    if (typeof entry.name === 'string' && entry.name.trim()) {
      rule.name = entry.name.trim().slice(0, MAX_AUTOMATION_NAME)
    }
    rules.push(rule)
    if (rules.length >= MAX_AUTOMATIONS) break
  }
  return rules
}

/** 清洗自动化执行记录：只保留结构完整、至少写入一个字段的记录，最多 50 条。 */
function sanitizeBitableAutomationLogs(raw: unknown): BitableAutomationLogEntry[] {
  if (!Array.isArray(raw)) return []
  const logs: BitableAutomationLogEntry[] = []
  const seenIds = new Set<string>()
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const entry = item as Record<string, unknown>
    const ruleId = typeof entry.ruleId === 'string' ? entry.ruleId.trim() : ''
    const recordId = typeof entry.recordId === 'string' ? entry.recordId.trim() : ''
    const at = typeof entry.at === 'string' ? entry.at.trim() : ''
    if (!ruleId || !recordId || !at) continue
    const changes: BitableAutomationLogChange[] = []
    if (Array.isArray(entry.changes)) {
      for (const rawChange of entry.changes) {
        if (!rawChange || typeof rawChange !== 'object') continue
        const change = rawChange as Record<string, unknown>
        if (typeof change.fieldId !== 'string' || !change.fieldId.trim()) continue
        changes.push({
          fieldId: change.fieldId.trim(),
          value: typeof change.value === 'string' ? change.value.trim().slice(0, 500) : '',
        })
        if (changes.length >= BITABLE_AUTOMATION_MAX_ACTIONS) break
      }
    }
    const botMessage =
      typeof entry.botMessage === 'string' && entry.botMessage.trim()
        ? entry.botMessage.trim().slice(0, 500)
        : undefined
    const status = entry.status === 'failed' ? ('failed' as const) : undefined
    const error =
      typeof entry.error === 'string' && entry.error.trim()
        ? entry.error.trim().slice(0, 300)
        : undefined
    if (changes.length === 0 && !(status === 'failed' && error) && !botMessage) continue
    const rawId =
      typeof entry.id === 'string' && entry.id.trim() && !seenIds.has(entry.id.trim())
        ? entry.id.trim()
        : makeId('log')
    seenIds.add(rawId)
    const log: BitableAutomationLogEntry = {
      id: rawId,
      ruleId,
      recordId,
      at: at.slice(0, 64),
      event:
        entry.event === 'created'
          ? 'created'
          : entry.event === 'scheduled'
            ? 'scheduled'
            : 'updated',
      changes,
    }
    if (botMessage) log.botMessage = botMessage
    if (typeof entry.ruleName === 'string' && entry.ruleName.trim()) {
      log.ruleName = entry.ruleName.trim().slice(0, MAX_AUTOMATION_NAME)
    }
    if (status === 'failed' && error) {
      log.status = 'failed'
      log.error = error
    }
    const attempts = typeof entry.attempts === 'number' ? Math.floor(entry.attempts) : 0
    if (attempts > 1) log.attempts = Math.min(attempts, 99)
    logs.push(log)
    if (logs.length >= BITABLE_AUTOMATION_MAX_LOGS) break
  }
  return logs
}

/** 把新执行记录合并到队首，并限制总条数；无新增时原样返回。 */
function appendBitableAutomationLogs(
  existing: BitableAutomationLogEntry[] | undefined,
  added: readonly BitableAutomationLogEntry[],
): BitableAutomationLogEntry[] | undefined {
  if (added.length === 0) return existing
  return [...added, ...(existing ?? [])].slice(0, BITABLE_AUTOMATION_MAX_LOGS)
}

interface BitableAutomationApplyOptions {
  changedFieldIds?: ReadonlySet<string>
  at?: string
  doc?: BitableDoc
  /** 手动重试时忽略启用状态与触发时机，只按当前条件与动作重新执行。 */
  force?: boolean
  attempts?: number
}

function automationRuleMatchesEvent(
  rule: BitableAutomationRule,
  event: 'created' | 'updated' | 'scheduled',
  changedFieldIds?: ReadonlySet<string>,
): boolean {
  if (!rule.enabled) return false
  const trigger = rule.triggerEvent ?? 'any'
  if (event === 'scheduled') return trigger === 'scheduled'
  if (trigger === 'scheduled') return false
  if (trigger === 'any') return true
  if (trigger === 'created') return event === 'created'
  if (trigger === 'updated') return event === 'updated'
  if (trigger === 'field_changed') {
    if (event !== 'updated' || !changedFieldIds || changedFieldIds.size === 0) return false
    const watched = rule.triggerChangedFieldIds ?? []
    return watched.length === 0 || watched.some((fieldId) => changedFieldIds.has(fieldId))
  }
  return false
}

function validateAutomationActionValue(
  doc: BitableDoc | undefined,
  field: BitableField,
  value: string,
): string | null {
  if (field.type === 'number') {
    const text = value.trim()
    return text && Number.isFinite(Number(text)) ? null : '数字格式无效'
  }
  if (field.type === 'date') {
    const text = value.trim()
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
    if (!match) return '日期格式无效'
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
    if (
      date.getUTCFullYear() !== Number(match[1]) ||
      date.getUTCMonth() !== Number(match[2]) - 1 ||
      date.getUTCDate() !== Number(match[3])
    ) {
      return '日期格式无效'
    }
    return null
  }
  if (field.type === 'checkbox') {
    const text = value.trim().toLowerCase()
    return text === '是' || text === '否' || text === 'true' || text === 'false'
      ? null
      : '复选框只能填写是或否'
  }
  if (field.type === 'link') {
    if (!doc) return null
    const ids = bitableLinkIds(value)
    if (ids.length === 0) return '关联记录为空'
    const target = doc.tables.find((item) => item.id === field.linkTableId)
    if (!target || !field.linkTableId) return '关联数据表不存在'
    const recordIds = new Set(target.records.map((record) => record.id))
    return ids.every((id) => recordIds.has(id)) ? null : '关联目标记录不存在'
  }
  return null
}

/** 执行自动化规则：按触发时机与多条件判断，满足后写入所有动作字段并生成执行记录；只跑一轮，公式字段不可写。 */
function applyBitableAutomations(
  table: BitableTable,
  record: BitableRecord,
  event: 'created' | 'updated' | 'scheduled',
  options: BitableAutomationApplyOptions = {},
): { record: BitableRecord; logs: BitableAutomationLogEntry[] } {
  const rules = table.automations ?? []
  if (rules.length === 0) return { record, logs: [] }
  let cells = record.cells
  let changed = false
  const logs: BitableAutomationLogEntry[] = []
  const at = options.at ?? new Date().toISOString()
  for (const rule of rules) {
    if (!options.force && !automationRuleMatchesEvent(rule, event, options.changedFieldIds))
      continue
    const conditions = bitableAutomationTriggerConditions(rule)
    if (conditions.length === 0) continue
    if (
      conditions.some(
        (condition) =>
          condition.operator !== 'is_empty' &&
          condition.operator !== 'is_not_empty' &&
          !condition.value?.trim(),
      )
    ) {
      continue
    }
    const actions = bitableAutomationActions(rule)
    if (
      actions.length === 0 ||
      actions.some((action) => action.kind !== 'bot' && !action.value.trim())
    )
      continue
    const matched = conditions.map((condition) =>
      matchesBitableCondition(table, { ...record, cells }, condition),
    )
    const ok = rule.triggerLogic === 'or' ? matched.some(Boolean) : matched.every(Boolean)
    if (!ok) continue
    const pending: { fieldId: string; nextValue: BitableCellValue; text: string }[] = []
    const botMessages: string[] = []
    const actionErrors: string[] = []
    for (const action of actions) {
      if (action.kind === 'bot') {
        const message = (action.message ?? '').trim()
        if (message) botMessages.push(message)
        continue
      }
      const actionField = table.fields.find((field) => field.id === action.fieldId)
      if (!actionField || isBitableComputedField(actionField)) {
        actionErrors.push('写入字段不存在或不可写')
        continue
      }
      const error = validateAutomationActionValue(options.doc, actionField, action.value)
      if (error) {
        actionErrors.push(`${actionField.name}：${error}`)
        continue
      }
      const nextValue = normalizeCellForField(actionField, action.value)
      const currentValue = cells[actionField.id]
      const same = Array.isArray(nextValue)
        ? Array.isArray(currentValue) && nextValue.join('\u0000') === currentValue.join('\u0000')
        : currentValue === nextValue
      if (same) continue
      pending.push({
        fieldId: actionField.id,
        nextValue,
        text: bitableCellText(nextValue),
      })
    }
    if (actionErrors.length > 0) {
      const log: BitableAutomationLogEntry = {
        id: makeId('log'),
        ruleId: rule.id,
        recordId: record.id,
        at,
        event,
        changes: [],
        status: 'failed',
        error: actionErrors.join('；').slice(0, 300),
      }
      if (rule.name?.trim()) log.ruleName = rule.name.trim()
      if (options.attempts && options.attempts > 1) log.attempts = options.attempts
      logs.push(log)
      continue
    }
    const changes: BitableAutomationLogChange[] = []
    for (const item of pending) {
      cells = { ...cells, [item.fieldId]: item.nextValue }
      changed = true
      changes.push({ fieldId: item.fieldId, value: item.text })
    }
    if (changes.length > 0 || botMessages.length > 0) {
      const log: BitableAutomationLogEntry = {
        id: makeId('log'),
        ruleId: rule.id,
        recordId: record.id,
        at,
        event,
        changes,
        ...(botMessages.length > 0 ? { botMessage: botMessages.join('；').slice(0, 500) } : {}),
      }
      if (rule.name?.trim()) log.ruleName = rule.name.trim()
      if (options.attempts && options.attempts > 1) log.attempts = options.attempts
      logs.push(log)
    }
  }
  return { record: changed ? { ...record, cells } : record, logs }
}

function isAutomationScheduleDue(rule: BitableAutomationRule, now: Date): boolean {
  const lastMs = rule.lastRunAt ? Date.parse(rule.lastRunAt) : NaN
  if (!Number.isFinite(lastMs)) return true
  const nowMs = now.getTime()
  if (!Number.isFinite(nowMs)) return false
  const elapsed = nowMs - lastMs
  const interval = bitableAutomationScheduleInterval(rule)
  if (interval === 'hourly') return elapsed >= 60 * 60 * 1000
  if (interval === 'daily') return elapsed >= 24 * 60 * 60 * 1000
  if (interval === 'weekly') return elapsed >= 7 * 24 * 60 * 60 * 1000
  const last = new Date(lastMs)
  return (
    now.getFullYear() > last.getFullYear() ||
    (now.getFullYear() === last.getFullYear() && now.getMonth() > last.getMonth())
  )
}

function applyScheduledRules(
  table: BitableTable,
  rules: readonly BitableAutomationRule[],
  at: string,
  doc: BitableDoc,
): BitableTable {
  let records = table.records
  const logs: BitableAutomationLogEntry[] = []
  for (const rule of rules) {
    const scopedTable: BitableTable = { ...table, automations: [rule], records }
    records = records.map((record) => {
      const applied = applyBitableAutomations(scopedTable, record, 'scheduled', { at, doc })
      logs.push(...applied.logs)
      return applied.record === record
        ? record
        : applyUpdatedTimeFields(table.fields, applied.record, new Date(at))
    })
  }
  const automationLogs = appendBitableAutomationLogs(table.automationLogs, logs)
  return {
    ...table,
    records,
    ...(automationLogs && automationLogs.length > 0 ? { automationLogs } : {}),
  }
}

/** 检查所有已启用的定时规则，到期的按当前记录条件执行并写入执行记录。 */
export function runBitableScheduledAutomations(doc: BitableDoc, now = new Date()): BitableDoc {
  if (!Number.isFinite(now.getTime())) return doc
  const at = now.toISOString()
  let anyDue = false
  const tables = doc.tables.map((table) => {
    const rules = table.automations ?? []
    const due = rules.filter(
      (rule) =>
        rule.enabled && rule.triggerEvent === 'scheduled' && isAutomationScheduleDue(rule, now),
    )
    if (due.length === 0) return table
    anyDue = true
    const dueIds = new Set(due.map((rule) => rule.id))
    const nextRules = rules.map((rule) => (dueIds.has(rule.id) ? { ...rule, lastRunAt: at } : rule))
    const nextTable = applyScheduledRules({ ...table, automations: nextRules }, due, at, doc)
    return { ...nextTable, automations: nextRules }
  })
  return anyDue ? { ...doc, tables } : doc
}

/** 立即运行单条定时规则（不等待下一个周期），并记录本次运行时间。 */
export function runBitableScheduledRule(
  doc: BitableDoc,
  tableId: string,
  ruleId: string,
  now = new Date(),
): BitableDoc {
  if (!Number.isFinite(now.getTime())) return doc
  const table = doc.tables.find((item) => item.id === tableId)
  const rule = table?.automations?.find((item) => item.id === ruleId)
  if (!table || !rule || !rule.enabled || rule.triggerEvent !== 'scheduled') return doc
  const at = now.toISOString()
  const nextRule: BitableAutomationRule = { ...rule, lastRunAt: at }
  const tables = doc.tables.map((item) => {
    if (item.id !== tableId) return item
    const nextRules = (item.automations ?? []).map((entry) =>
      entry.id === ruleId ? nextRule : entry,
    )
    const nextTable = applyScheduledRules({ ...item, automations: nextRules }, [nextRule], at, doc)
    return { ...nextTable, automations: nextRules }
  })
  return { ...doc, tables }
}

/** 重试一条失败的自动化执行记录：按当前规则与记录重新计算，成功则写入字段并替换为成功记录，失败则累计重试次数。 */
export function retryBitableAutomationLog(
  doc: BitableDoc,
  tableId: string,
  logId: string,
  now = new Date(),
): BitableDoc {
  if (!Number.isFinite(now.getTime())) return doc
  const table = doc.tables.find((item) => item.id === tableId)
  const logs = table?.automationLogs ?? []
  const failed = logs.find((entry) => entry.id === logId && entry.status === 'failed')
  if (!table || !failed) return doc
  const rule = table.automations?.find((entry) => entry.id === failed.ruleId)
  const record = table.records.find((entry) => entry.id === failed.recordId)
  if (!rule || !record) return doc
  const attempts = (failed.attempts ?? 1) + 1
  const applied = applyBitableAutomations({ ...table, automations: [rule] }, record, failed.event, {
    doc,
    at: now.toISOString(),
    force: true,
    attempts,
  })
  const outcome = applied.logs[0]
  if (!outcome) return doc
  const nextOutcome: BitableAutomationLogEntry = {
    ...outcome,
    id: failed.id,
  }
  if (!nextOutcome.ruleName && failed.ruleName) nextOutcome.ruleName = failed.ruleName
  const automationLogs = [nextOutcome, ...logs.filter((entry) => entry.id !== failed.id)].slice(
    0,
    BITABLE_AUTOMATION_MAX_LOGS,
  )
  return {
    ...doc,
    tables: doc.tables.map((item) =>
      item.id !== tableId
        ? item
        : {
            ...item,
            records: item.records.map((entry) =>
              entry.id === record.id
                ? applied.record === record
                  ? entry
                  : applyUpdatedTimeFields(item.fields, applied.record, now)
                : entry,
            ),
            automationLogs,
          },
    ),
  }
}

/** 读取视图的排序列表：多字段排序优先，旧文件只有单排序时回退为单元素列表。 */
export function bitableViewSorts(
  view?: Pick<BitableView, 'sort' | 'sorts'> | null,
): BitableViewSort[] {
  if (!view) return []
  if (Array.isArray(view.sorts) && view.sorts.length > 0) {
    return view.sorts.map((item) => ({ fieldId: item.fieldId, direction: item.direction }))
  }
  return view.sort ? [{ fieldId: view.sort.fieldId, direction: view.sort.direction }] : []
}

function defaultCalendarFields(fields: BitableField[]): {
  dateFieldId?: string
  titleFieldId?: string
} {
  const dateField =
    fields.find((field) => field.type === 'date' && /截止|日期|due|date/i.test(field.name)) ??
    fields.find((field) => field.type === 'date')
  const titleField =
    fields.find((field) => field.type === 'text') ??
    fields.find((field) => !isBitableComputedField(field)) ??
    fields[0]
  return { dateFieldId: dateField?.id, titleFieldId: titleField?.id }
}

function defaultGanttFields(fields: BitableField[]): {
  startFieldId?: string
  endFieldId?: string
} {
  const dateFields = fields.filter((field) => field.type === 'date')
  const startField = dateFields.find((field) => /开始|start/i.test(field.name)) ?? dateFields[0]
  const endField =
    dateFields.find(
      (field) => field.id !== startField?.id && /结束|end|finish/i.test(field.name),
    ) ??
    dateFields.find((field) => field.id !== startField?.id && /截止|完成|due/i.test(field.name)) ??
    dateFields.find((field) => field.id !== startField?.id) ??
    startField
  return {
    ...(startField ? { startFieldId: startField.id } : {}),
    ...(endField ? { endFieldId: endField.id } : {}),
  }
}

function isConditionalStyle(value: unknown): value is BitableConditionalStyle {
  return (
    typeof value === 'string' && (BITABLE_CONDITIONAL_STYLES as readonly string[]).includes(value)
  )
}

export function sanitizeBitableConditionalFormats(
  raw: unknown,
  fields: readonly BitableField[],
): BitableConditionalFormat[] {
  if (!Array.isArray(raw)) return []
  const fieldIds = new Set(fields.map((field) => field.id))
  const formats: BitableConditionalFormat[] = []
  const seenIds = new Set<string>()
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const entry = item as Record<string, unknown>
    if (typeof entry.fieldId !== 'string' || !fieldIds.has(entry.fieldId)) continue
    const operator = isBitableFilterOperator(entry.operator) ? entry.operator : 'contains'
    const style = isConditionalStyle(entry.style) ? entry.style : 'danger'
    const rawId =
      typeof entry.id === 'string' && entry.id.trim() && !seenIds.has(entry.id.trim())
        ? entry.id.trim()
        : makeId('cfm')
    seenIds.add(rawId)
    const format: BitableConditionalFormat = {
      id: rawId,
      fieldId: entry.fieldId,
      operator,
      style,
    }
    if (operator !== 'is_empty' && operator !== 'is_not_empty') {
      format.value = typeof entry.value === 'string' ? entry.value.trim().slice(0, 500) : ''
    }
    if (entry.scope === 'row') format.scope = 'row'
    formats.push(format)
    if (formats.length >= BITABLE_CONDITIONAL_FORMATS_MAX) break
  }
  return formats
}

export function createBitableConditionalFormat(
  fields: readonly BitableField[],
  draft: Partial<Omit<BitableConditionalFormat, 'id'>> = {},
): BitableConditionalFormat | null {
  const field =
    fields.find((item) => item.id === draft.fieldId) ??
    fields.find((item) => item.type === 'single_select') ??
    fields.find((item) => item.type === 'checkbox') ??
    fields[0]
  if (!field) return null
  const operator = isBitableFilterOperator(draft.operator) ? draft.operator : 'contains'
  const style = isConditionalStyle(draft.style) ? draft.style : 'danger'
  const format: BitableConditionalFormat = {
    id: makeId('cfm'),
    fieldId: field.id,
    operator,
    style,
  }
  if (operator !== 'is_empty' && operator !== 'is_not_empty') format.value = draft.value ?? ''
  if (draft.scope === 'row') format.scope = 'row'
  return format
}

export function orderedBitableFields(
  fields: readonly BitableField[],
  fieldOrder?: readonly string[] | null,
): BitableField[] {
  if (!fieldOrder || fieldOrder.length === 0) return [...fields]
  const fieldById = new Map(fields.map((field) => [field.id, field] as const))
  const seen = new Set<string>()
  const ordered: BitableField[] = []
  for (const id of fieldOrder) {
    const field = fieldById.get(id)
    if (!field || seen.has(id)) continue
    seen.add(id)
    ordered.push(field)
  }
  for (const field of fields) {
    if (!seen.has(field.id)) ordered.push(field)
  }
  return ordered
}

export function moveBitableFieldOrder(
  fields: readonly BitableField[],
  fieldOrder: readonly string[] | null | undefined,
  fieldId: string,
  direction: 'up' | 'down',
): string[] {
  const order = orderedBitableFields(fields, fieldOrder).map((field) => field.id)
  const index = order.indexOf(fieldId)
  if (index < 0) return order
  const target = index + (direction === 'up' ? -1 : 1)
  if (target < 0 || target >= order.length) return order
  const current = order[index]!
  order[index] = order[target]!
  order[target] = current
  return order
}

function sanitizeBitableColumnWidths(
  fields: readonly Pick<BitableField, 'id'>[],
  raw: unknown,
): Record<string, number> {
  const result: Record<string, number> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result
  const widths = raw as Record<string, unknown>
  for (const field of fields) {
    if (!Object.prototype.hasOwnProperty.call(widths, field.id)) continue
    const width = widths[field.id]
    if (typeof width !== 'number' || !Number.isFinite(width)) continue
    const clamped = clampBitableColumnWidth(width)
    if (clamped !== BITABLE_COLUMN_WIDTH_DEFAULT) result[field.id] = clamped
  }
  return result
}

function normalizeViews(table: Pick<BitableTable, 'views' | 'fields'>): BitableView[] {
  const fields = table.fields
  const fieldIds = new Set(fields.map((field) => field.id))
  const selectIds = new Set(
    fields.filter((field) => field.type === 'single_select').map((field) => field.id),
  )
  const dateFields = fields.filter((field) => field.type === 'date')
  const dateIds = new Set(dateFields.map((field) => field.id))
  const numberIds = new Set(
    fields
      .filter((field) => field.type === 'number' || field.type === 'rollup')
      .map((field) => field.id),
  )
  const firstSelect = fields.find((field) => field.type === 'single_select')?.id
  const firstNumber = fields.find((field) => field.type === 'number' || field.type === 'rollup')?.id
  const ganttDefaults = defaultGanttFields(fields)
  const calendarDefaults = defaultCalendarFields(fields)
  const source = Array.isArray(table.views) && table.views.length > 0 ? table.views : []
  const views: BitableView[] = []
  for (const raw of source) {
    if (!raw || typeof raw !== 'object') continue
    const view = raw as BitableView
    const type: BitableViewType = isViewType(view.type) ? view.type : 'grid'
    const name =
      typeof view.name === 'string' && view.name.trim() ? view.name.trim() : defaultViewName(type)
    const next: BitableView = {
      id: typeof view.id === 'string' && view.id ? view.id : makeId('viw'),
      name,
      type,
    }
    if (
      typeof view.groupBy === 'string' &&
      (type === 'grid' ? fieldIds : selectIds).has(view.groupBy)
    ) {
      next.groupBy = view.groupBy
    }
    if (Array.isArray(view.collapsedGroupKeys)) {
      const collapsed: string[] = []
      for (const rawKey of view.collapsedGroupKeys) {
        if (typeof rawKey !== 'string') continue
        const key = rawKey.trim()
        if (collapsed.includes(key)) continue
        collapsed.push(key)
      }
      if (collapsed.length > 0) next.collapsedGroupKeys = collapsed.slice(0, 50)
    }
    if (Array.isArray(view.hiddenFieldIds)) {
      const hidden: string[] = []
      for (const rawId of view.hiddenFieldIds) {
        if (typeof rawId !== 'string' || !fieldIds.has(rawId) || hidden.includes(rawId)) continue
        hidden.push(rawId)
      }
      const trimmed = hidden.slice(0, Math.max(0, fields.length - 1))
      if (trimmed.length > 0) next.hiddenFieldIds = trimmed
    }
    if (isBitableRowHeight(view.rowHeight)) next.rowHeight = view.rowHeight
    if (view.freezeFirstColumn === true) next.freezeFirstColumn = true
    if (Array.isArray(view.fieldOrder)) {
      const ordered = orderedBitableFields(fields, view.fieldOrder).map((field) => field.id)
      const defaultOrder = fields.map((field) => field.id)
      if (ordered.some((id, index) => id !== defaultOrder[index])) next.fieldOrder = ordered
    }
    if (view.columnWidths && typeof view.columnWidths === 'object') {
      const widths = sanitizeBitableColumnWidths(fields, view.columnWidths)
      if (Object.keys(widths).length > 0) next.columnWidths = widths
    }
    const sorts = sanitizeBitableSortList(view.sorts, fieldIds)
    if (sorts.length >= 2) {
      next.sorts = sorts
      next.sort = sorts[0]!
    } else if (sorts.length === 1) {
      next.sort = sorts[0]
    } else if (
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
    if (Array.isArray(view.conditionalFormats)) {
      const formats = sanitizeBitableConditionalFormats(view.conditionalFormats, fields)
      if (formats.length > 0) next.conditionalFormats = formats
    }
    if (type === 'gantt') {
      const startFieldId =
        typeof view.startFieldId === 'string' && dateIds.has(view.startFieldId)
          ? view.startFieldId
          : ganttDefaults.startFieldId
      const endFieldId =
        typeof view.endFieldId === 'string' && dateIds.has(view.endFieldId)
          ? view.endFieldId
          : (ganttDefaults.endFieldId ?? startFieldId)
      if (startFieldId) next.startFieldId = startFieldId
      if (endFieldId) next.endFieldId = endFieldId
    }
    if (type === 'calendar') {
      const dateFieldId =
        typeof view.calendarDateFieldId === 'string' && dateIds.has(view.calendarDateFieldId)
          ? view.calendarDateFieldId
          : calendarDefaults.dateFieldId
      const titleFieldId =
        typeof view.calendarTitleFieldId === 'string' && fieldIds.has(view.calendarTitleFieldId)
          ? view.calendarTitleFieldId
          : calendarDefaults.titleFieldId
      if (dateFieldId) next.calendarDateFieldId = dateFieldId
      if (titleFieldId) next.calendarTitleFieldId = titleFieldId
    }
    if (type === 'pivot') {
      const rowFieldId =
        typeof view.pivotRowFieldId === 'string' && fieldIds.has(view.pivotRowFieldId)
          ? view.pivotRowFieldId
          : (firstSelect ?? fields[0]?.id)
      const columnFieldId =
        typeof view.pivotColumnFieldId === 'string' && fieldIds.has(view.pivotColumnFieldId)
          ? view.pivotColumnFieldId
          : undefined
      const valueFieldId =
        typeof view.pivotValueFieldId === 'string' && numberIds.has(view.pivotValueFieldId)
          ? view.pivotValueFieldId
          : firstNumber
      const aggregation = isPivotAggregation(view.pivotAggregation)
        ? view.pivotAggregation
        : valueFieldId
          ? 'sum'
          : 'count'
      if (rowFieldId) next.pivotRowFieldId = rowFieldId
      if (columnFieldId) next.pivotColumnFieldId = columnFieldId
      if (valueFieldId) next.pivotValueFieldId = valueFieldId
      next.pivotAggregation =
        aggregation === 'count' ? 'count' : valueFieldId ? aggregation : 'count'
    }
    if (type === 'dashboard') {
      next.dashboardWidgets = Array.isArray(view.dashboardWidgets)
        ? sanitizeDashboardWidgets(view.dashboardWidgets, fields)
        : defaultDashboardWidgets(fields)
    }
    if (type === 'form') {
      next.formConfig = sanitizeBitableFormConfig(view.formConfig, fields)
    }
    views.push(next)
    if (views.length >= MAX_VIEWS) break
  }
  if (views.length === 0) views.push(createBitableView('表格视图', 'grid'))
  return views
}

function parseViews(raw: unknown, fields: BitableField[]): BitableView[] {
  if (!Array.isArray(raw)) return normalizeViews({ fields, views: [] })
  return normalizeViews({ fields, views: raw as BitableView[] })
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
  if (typeof field.description === 'string' && field.description.trim()) {
    base.description = field.description.trim().slice(0, BITABLE_FIELD_DESCRIPTION_MAX)
  }
  if (isOptionFieldType(field.type)) {
    const options = Array.isArray(field.options)
      ? field.options
          .filter((item): item is string => typeof item === 'string' && item.trim() !== '')
          .map((item) => item.trim())
      : []
    base.options = options.length > 0 ? options : defaultFieldOptions(field.type)
  }
  if (field.type === 'formula') {
    base.formula = typeof field.formula === 'string' ? field.formula : ''
  }
  if (field.type === 'link') {
    if (typeof field.linkTableId === 'string' && field.linkTableId.trim()) {
      base.linkTableId = field.linkTableId.trim()
    }
    if (field.linkMultiple === true) base.linkMultiple = true
    if (typeof field.linkReverseFieldId === 'string' && field.linkReverseFieldId.trim()) {
      base.linkReverseFieldId = field.linkReverseFieldId.trim()
    }
  }
  if (field.type === 'lookup' || field.type === 'rollup') {
    if (typeof field.lookupLinkFieldId === 'string' && field.lookupLinkFieldId.trim()) {
      base.lookupLinkFieldId = field.lookupLinkFieldId.trim()
    }
    if (typeof field.lookupTargetFieldId === 'string' && field.lookupTargetFieldId.trim()) {
      base.lookupTargetFieldId = field.lookupTargetFieldId.trim()
    }
    if (field.type === 'rollup') {
      base.rollupFunction = isPivotAggregation(field.rollupFunction)
        ? field.rollupFunction
        : 'count'
    }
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
    } else if (field.type === 'multi_select' || field.type === 'person') {
      cells[field.id] = normalizeMultiValue(value)
    } else if (field.type === 'link') {
      const ids = bitableLinkIds(value)
      cells[field.id] = field.linkMultiple ? ids : (ids[0] ?? '')
    } else if (isBitableSystemField(field)) {
      cells[field.id] = typeof value === 'string' || typeof value === 'number' ? String(value) : ''
    } else if (isBitableComputedField(field)) {
      cells[field.id] = ''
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
  mapper: (table: BitableTable, currentDoc: BitableDoc) => BitableTable,
): BitableDoc {
  return {
    ...doc,
    tables: doc.tables.map((table) => (table.id === tableId ? mapper(table, doc) : table)),
  }
}

/** 清理失效的查找引用/汇总统计配置：来源关联字段或目标字段被删除后自动移除引用。 */
function pruneComputedFieldConfigs(doc: BitableDoc): BitableDoc {
  let changed = false
  const tables = doc.tables.map((table) => {
    const linkFields = new Map(
      table.fields
        .filter((field) => field.type === 'link' && field.linkTableId)
        .map((field) => [field.id, field]),
    )
    let tableChanged = false
    const fields = table.fields.map((field) => {
      if (field.type !== 'lookup' && field.type !== 'rollup') return field
      const linkField = linkFields.get(field.lookupLinkFieldId ?? '')
      const targetTable = linkField
        ? doc.tables.find((item) => item.id === linkField.linkTableId)
        : undefined
      const targetOk = !!targetTable?.fields.some((item) => item.id === field.lookupTargetFieldId)
      if (linkField && targetOk) return field
      tableChanged = true
      const next = { ...field }
      if (!linkField) {
        delete next.lookupLinkFieldId
        delete next.lookupTargetFieldId
      } else if (!targetOk) {
        delete next.lookupTargetFieldId
      }
      return next
    })
    if (!tableChanged) return table
    changed = true
    return { ...table, fields }
  })
  return changed ? { ...doc, tables } : doc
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

/** 设置数据表自定义图标；传空串表示清除图标（回到默认表格标记）。 */
export function setBitableTableIcon(doc: BitableDoc, tableId: string, icon: string): BitableDoc {
  const next = icon.trim().slice(0, 16)
  return mapTable(doc, tableId, (table) => {
    if (next) return { ...table, icon: next }
    const { icon: _dropped, ...rest } = table
    void _dropped
    return rest
  })
}

/** 切换多维表格「高级权限」总开关；关闭时保留只读字段配置，再次开启可恢复。 */
export function setBitableAdvancedPermissionEnabled(doc: BitableDoc, enabled: boolean): BitableDoc {
  const current = sanitizeBitablePermissions(doc.permissions) ?? {
    enabled: false,
    readOnlyFieldIds: [],
  }
  return { ...doc, permissions: { ...current, enabled } }
}

/** 设置某字段在「高级权限」下是否只读（需先启用总开关才生效）。 */
export function setBitableFieldReadOnly(
  doc: BitableDoc,
  fieldId: string,
  readOnly: boolean,
): BitableDoc {
  const current = sanitizeBitablePermissions(doc.permissions) ?? {
    enabled: false,
    readOnlyFieldIds: [],
  }
  const has = current.readOnlyFieldIds.includes(fieldId)
  const nextIds = readOnly
    ? has
      ? current.readOnlyFieldIds
      : [...current.readOnlyFieldIds, fieldId]
    : current.readOnlyFieldIds.filter((id) => id !== fieldId)
  return { ...doc, permissions: { ...current, readOnlyFieldIds: nextIds } }
}

/** 字段是否处于「高级权限」只读状态（未启用总开关时恒为 false）。 */
export function isBitableFieldReadOnly(doc: BitableDoc, fieldId: string): boolean {
  return doc.permissions?.enabled === true && doc.permissions.readOnlyFieldIds.includes(fieldId)
}

/** 设置「高级权限」下是否禁止导出（CSV）。 */
export function setBitableBlockExport(doc: BitableDoc, blocked: boolean): BitableDoc {
  const current = sanitizeBitablePermissions(doc.permissions) ?? {
    enabled: false,
    readOnlyFieldIds: [],
  }
  const nextPermissions: BitablePermissions = { ...current }
  if (blocked) nextPermissions.blockExport = true
  else delete nextPermissions.blockExport
  return { ...doc, permissions: nextPermissions }
}

/** 是否禁止导出（未启用总开关时恒为 false）。 */
export function isBitableExportBlocked(doc: BitableDoc): boolean {
  return doc.permissions?.enabled === true && doc.permissions.blockExport === true
}

/** 设置「高级权限」下是否禁止复制记录。 */
export function setBitableBlockRecordCopy(doc: BitableDoc, blocked: boolean): BitableDoc {
  const current = sanitizeBitablePermissions(doc.permissions) ?? {
    enabled: false,
    readOnlyFieldIds: [],
  }
  const nextPermissions: BitablePermissions = { ...current }
  if (blocked) nextPermissions.blockRecordCopy = true
  else delete nextPermissions.blockRecordCopy
  return { ...doc, permissions: nextPermissions }
}

/** 是否禁止复制记录（未启用总开关时恒为 false）。 */
export function isBitableRecordCopyBlocked(doc: BitableDoc): boolean {
  return doc.permissions?.enabled === true && doc.permissions.blockRecordCopy === true
}

/** 设置「高级权限」下是否禁止删除记录。 */
export function setBitableBlockRecordDelete(doc: BitableDoc, blocked: boolean): BitableDoc {
  const current = sanitizeBitablePermissions(doc.permissions) ?? {
    enabled: false,
    readOnlyFieldIds: [],
  }
  const nextPermissions: BitablePermissions = { ...current }
  if (blocked) nextPermissions.blockRecordDelete = true
  else delete nextPermissions.blockRecordDelete
  return { ...doc, permissions: nextPermissions }
}

/** 是否禁止删除记录（未启用总开关时恒为 false）。 */
export function isBitableRecordDeleteBlocked(doc: BitableDoc): boolean {
  return doc.permissions?.enabled === true && doc.permissions.blockRecordDelete === true
}

/** 设置「高级权限」下是否禁止新增记录。 */
export function setBitableBlockAddRecord(doc: BitableDoc, blocked: boolean): BitableDoc {
  const current = sanitizeBitablePermissions(doc.permissions) ?? {
    enabled: false,
    readOnlyFieldIds: [],
  }
  const nextPermissions: BitablePermissions = { ...current }
  if (blocked) nextPermissions.blockAddRecord = true
  else delete nextPermissions.blockAddRecord
  return { ...doc, permissions: nextPermissions }
}

/** 是否禁止新增记录（未启用总开关时恒为 false）。 */
export function isBitableAddRecordBlocked(doc: BitableDoc): boolean {
  return doc.permissions?.enabled === true && doc.permissions.blockAddRecord === true
}

/** 设置「高级权限」下是否禁止分享记录链接。 */
export function setBitableBlockShare(doc: BitableDoc, blocked: boolean): BitableDoc {
  const current = sanitizeBitablePermissions(doc.permissions) ?? {
    enabled: false,
    readOnlyFieldIds: [],
  }
  const nextPermissions: BitablePermissions = { ...current }
  if (blocked) nextPermissions.blockShare = true
  else delete nextPermissions.blockShare
  return { ...doc, permissions: nextPermissions }
}

/** 是否禁止分享记录链接（未启用总开关时恒为 false）。 */
export function isBitableShareBlocked(doc: BitableDoc): boolean {
  return doc.permissions?.enabled === true && doc.permissions.blockShare === true
}

/** 设置「高级权限」下行级保护：锁定/解锁某条记录。 */
export function setBitableRecordLocked(
  doc: BitableDoc,
  recordId: string,
  locked: boolean,
): BitableDoc {
  const current = sanitizeBitablePermissions(doc.permissions) ?? {
    enabled: false,
    readOnlyFieldIds: [],
  }
  const currentIds = current.lockedRecordIds ?? []
  const has = currentIds.includes(recordId)
  const nextIds = locked
    ? has
      ? currentIds
      : [...currentIds, recordId]
    : currentIds.filter((id) => id !== recordId)
  const nextPermissions: BitablePermissions = { ...current }
  if (nextIds.length > 0) nextPermissions.lockedRecordIds = nextIds
  else delete nextPermissions.lockedRecordIds
  return { ...doc, permissions: nextPermissions }
}

/** 记录是否被行级保护锁定（未启用总开关时恒为 false）。 */
export function isBitableRecordLocked(doc: BitableDoc, recordId: string): boolean {
  return (
    doc.permissions?.enabled === true &&
    (doc.permissions.lockedRecordIds?.includes(recordId) ?? false)
  )
}

/** 是否已订阅某条记录的变更提醒。 */
export function isBitableRecordSubscribed(
  doc: BitableDoc,
  tableId: string,
  recordId: string,
): boolean {
  return (doc.subscriptions ?? []).some(
    (item) => item.tableId === tableId && item.recordId === recordId,
  )
}

/** 订阅某条记录：字段变更时自动写入一条订阅提醒。 */
export function subscribeBitableRecord(
  doc: BitableDoc,
  tableId: string,
  recordId: string,
  now = new Date(),
): BitableDoc {
  if (isBitableRecordSubscribed(doc, tableId, recordId)) return doc
  const list = sanitizeBitableSubscriptions(doc.subscriptions)
  if (list.length >= MAX_SUBSCRIPTIONS) return doc
  return {
    ...doc,
    subscriptions: [
      ...list,
      { id: makeId('sub'), tableId, recordId, createdAt: now.toISOString() },
    ],
  }
}

/** 取消订阅某条记录。 */
export function unsubscribeBitableRecord(
  doc: BitableDoc,
  tableId: string,
  recordId: string,
): BitableDoc {
  if (!isBitableRecordSubscribed(doc, tableId, recordId)) return doc
  const list = (doc.subscriptions ?? []).filter(
    (item) => !(item.tableId === tableId && item.recordId === recordId),
  )
  const next: BitableDoc = { ...doc }
  if (list.length > 0) next.subscriptions = list
  else delete next.subscriptions
  return next
}

/** 清空订阅提醒（保留订阅关系）。 */
export function clearBitableSubscriptionNotices(doc: BitableDoc): BitableDoc {
  if (!doc.subscriptionNotices || doc.subscriptionNotices.length === 0) return doc
  const next: BitableDoc = { ...doc }
  delete next.subscriptionNotices
  return next
}

export function removeBitableTable(doc: BitableDoc, tableId: string): BitableDoc {
  if (doc.tables.length <= 1) return doc
  const tables = doc.tables
    .filter((table) => table.id !== tableId)
    .map((table) => {
      const dropped = table.fields.filter(
        (field) => field.type === 'link' && field.linkTableId === tableId,
      )
      if (dropped.length === 0) return table
      const droppedIds = new Set(dropped.map((field) => field.id))
      return {
        ...table,
        fields: table.fields.map((field) => {
          if (field.type !== 'link' || field.linkTableId !== tableId) return field
          const next: BitableField = { ...field, linkTableId: '' }
          delete next.linkReverseFieldId
          return next
        }),
        records: table.records.map((record) => {
          const cells = { ...record.cells }
          for (const field of table.fields) {
            if (!droppedIds.has(field.id)) continue
            cells[field.id] = emptyCellForField(field)
          }
          return { ...record, cells }
        }),
      }
    })
  return pruneComputedFieldConfigs({ ...doc, tables })
}

/** 关联记录字段展示文本：按记录 ID 找到目标表记录标题；多记录关联按顺序以顿号连接。 */
export function bitableLinkLabel(
  doc: BitableDoc,
  field: BitableField,
  value: BitableCellValue | undefined,
): string {
  const ids = bitableLinkIds(value)
  if (ids.length === 0) return ''
  if (field.type !== 'link' || !field.linkTableId) return ids.join('、')
  const target = doc.tables.find((table) => table.id === field.linkTableId)
  if (!target) return ids.join('、')
  return ids
    .map((raw) => {
      const record = target.records.find((item) => item.id === raw)
      return record ? bitableRecordTitle(target, record) || raw : raw
    })
    .join('、')
}

export function defaultAutomationActionValue(field: BitableField): string {
  if (field.type === 'checkbox') return '是'
  if (field.type === 'number') return '0'
  if (field.type === 'date') return new Date().toISOString().slice(0, 10)
  if (
    field.type === 'single_select' ||
    field.type === 'multi_select' ||
    field.type === 'person'
  ) {
    return field.options?.[0] ?? '选项一'
  }
  return '已处理'
}

/** 新增自动化规则：默认「字段不为空时写入动作字段」，缺省值立即可用，后续可在面板中修改。 */
export function addBitableAutomation(
  doc: BitableDoc,
  tableId: string,
  draft: Partial<Omit<BitableAutomationRule, 'id'>> = {},
): BitableDoc {
  return mapTable(doc, tableId, (table) => {
    const existing = table.automations ?? []
    if (existing.length >= MAX_AUTOMATIONS) return table
    const writable = table.fields.filter((field) => !isBitableComputedField(field))
    if (writable.length === 0) return table
    const triggerField =
      writable.find((field) => field.id === draft.triggerFieldId) ??
      writable.find((field) => field.type === 'single_select') ??
      writable[0]!
    const actionField =
      writable.find((field) => field.id === draft.actionFieldId) ??
      writable.find((field) => field.id !== triggerField.id && field.type === 'checkbox') ??
      writable.find((field) => field.id !== triggerField.id) ??
      triggerField
    const candidate: BitableAutomationRule = {
      id: makeId('aut'),
      enabled: draft.enabled !== false,
      triggerFieldId: triggerField.id,
      triggerOperator: isBitableFilterOperator(draft.triggerOperator)
        ? draft.triggerOperator
        : 'is_not_empty',
      actionFieldId: actionField.id,
      actionValue:
        draft.actionValue !== undefined
          ? draft.actionValue
          : defaultAutomationActionValue(actionField),
      ...(draft.name !== undefined ? { name: draft.name } : {}),
      ...(draft.triggerEvent !== undefined ? { triggerEvent: draft.triggerEvent } : {}),
      ...(draft.triggerChangedFieldIds !== undefined
        ? { triggerChangedFieldIds: draft.triggerChangedFieldIds }
        : {}),
      ...(draft.scheduleInterval !== undefined ? { scheduleInterval: draft.scheduleInterval } : {}),
      ...(draft.lastRunAt !== undefined ? { lastRunAt: draft.lastRunAt } : {}),
      ...(draft.triggerValue !== undefined ? { triggerValue: draft.triggerValue } : {}),
    }
    const sanitized = sanitizeBitableAutomations([candidate], table.fields)[0]
    if (!sanitized) return table
    return { ...table, automations: [...existing, sanitized] }
  })
}

export function updateBitableAutomation(
  doc: BitableDoc,
  tableId: string,
  ruleId: string,
  patch: Partial<Omit<BitableAutomationRule, 'id'>>,
): BitableDoc {
  return mapTable(doc, tableId, (table) => {
    const rules = table.automations ?? []
    const index = rules.findIndex((rule) => rule.id === ruleId)
    if (index < 0) return table
    const current = rules[index]!
    let conditions = patch.triggerConditions ?? bitableAutomationTriggerConditions(current)
    const legacyTriggerPatch =
      patch.triggerConditions === undefined &&
      (patch.triggerFieldId !== undefined ||
        patch.triggerOperator !== undefined ||
        patch.triggerValue !== undefined)
    if (legacyTriggerPatch) {
      const next = conditions.map((condition) => ({ ...condition }))
      const first = {
        ...(next[0] ?? { fieldId: current.triggerFieldId, operator: current.triggerOperator }),
      }
      if (patch.triggerFieldId !== undefined) first.fieldId = patch.triggerFieldId
      if (patch.triggerOperator !== undefined) first.operator = patch.triggerOperator
      if (patch.triggerValue !== undefined) first.value = patch.triggerValue
      if (
        patch.triggerOperator !== undefined &&
        patch.triggerValue === undefined &&
        first.operator !== 'is_empty' &&
        first.operator !== 'is_not_empty'
      ) {
        first.value = ''
      }
      if (first.operator === 'is_empty' || first.operator === 'is_not_empty') delete first.value
      next[0] = first
      conditions = next
    }
    let actions = patch.actions ?? bitableAutomationActions(current)
    const legacyActionPatch =
      patch.actions === undefined &&
      (patch.actionFieldId !== undefined || patch.actionValue !== undefined)
    if (legacyActionPatch) {
      const next = actions.map((action) => ({ ...action }))
      const first = {
        ...(next[0] ?? { fieldId: current.actionFieldId, value: current.actionValue }),
      }
      if (patch.actionFieldId !== undefined) first.fieldId = patch.actionFieldId
      if (patch.actionValue !== undefined) first.value = patch.actionValue
      next[0] = first
      actions = next
    }
    const merged: BitableAutomationRule = {
      ...current,
      ...patch,
      id: current.id,
      triggerConditions: conditions,
      actions,
    }
    const sanitized = sanitizeBitableAutomations([merged], table.fields)[0]
    if (!sanitized) return table
    const next = rules.map((rule, position) => (position === index ? sanitized : rule))
    return { ...table, automations: next }
  })
}

export function removeBitableAutomation(
  doc: BitableDoc,
  tableId: string,
  ruleId: string,
): BitableDoc {
  return mapTable(doc, tableId, (table) => {
    const rules = table.automations ?? []
    const next = rules.filter((rule) => rule.id !== ruleId)
    if (next.length === rules.length) return table
    const logs = (table.automationLogs ?? []).filter((entry) => entry.ruleId !== ruleId)
    const nextTable: BitableTable = { ...table, automations: next }
    if (logs.length > 0) nextTable.automationLogs = logs
    else delete nextTable.automationLogs
    return nextTable
  })
}

function normalizeCellForField(
  field: BitableField,
  value: BitableCellValue | unknown,
): BitableCellValue {
  if (field.type === 'checkbox') {
    return value === true || value === '是' || value === 'true'
  }
  if (field.type === 'multi_select' || field.type === 'person') return normalizeMultiValue(value)
  if (field.type === 'link') {
    const ids = bitableLinkIds(value)
    return field.linkMultiple ? ids : (ids[0] ?? '')
  }
  if (isBitableComputedField(field)) return ''
  if (Array.isArray(value)) return value.join('、')
  if (typeof value === 'boolean') return value ? '是' : ''
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
}

function uniqueBitableFieldName(fields: readonly BitableField[], base: string): string {
  const root = base.trim() || '未命名字段'
  let candidate = root
  let index = 2
  while (fields.some((field) => field.name === candidate)) {
    candidate = `${root} ${index}`
    index += 1
  }
  return candidate
}

export function addBitableField(
  doc: BitableDoc,
  tableId: string,
  name: string,
  type: BitableFieldType,
  options: string[] = [],
  formula = '',
  linkTableId = '',
  computed: BitableFieldComputedConfig = {},
  linkOptions: BitableLinkOptions = {},
  now = new Date(),
): BitableDoc {
  const sourceTable = doc.tables.find((item) => item.id === tableId)
  if (!sourceTable || sourceTable.fields.length >= MAX_FIELDS) return doc
  const field = createBitableField(name, type, options, formula, linkTableId, computed, linkOptions)
  let reverseField: BitableField | undefined
  let reverseTableId = ''
  if (type === 'link' && linkOptions.linkBidirectional && field.linkTableId) {
    const targetTable = doc.tables.find(
      (item) => item.id === field.linkTableId && item.id !== sourceTable.id,
    )
    if (targetTable && targetTable.fields.length < MAX_FIELDS) {
      reverseField = createBitableField(
        uniqueBitableFieldName(targetTable.fields, `${sourceTable.name.trim() || '数据表'}关联`),
        'link',
        [],
        '',
        sourceTable.id,
        {},
        { linkMultiple: true },
      )
      reverseField.linkReverseFieldId = field.id
      field.linkReverseFieldId = reverseField.id
      reverseTableId = targetTable.id
    }
  }
  const tables = doc.tables.map((table) => {
    if (table.id === sourceTable.id) {
      const nextRecords = table.records.map((record) => ({
        ...record,
        cells: { ...record.cells, [field.id]: emptyCellForField(field) },
      }))
      return {
        ...table,
        fields: [...table.fields, field],
        records: isBitableSystemField(field)
          ? fillSystemFieldValues(field, nextRecords, now)
          : nextRecords,
      }
    }
    if (reverseField && table.id === reverseTableId) {
      return {
        ...table,
        fields: [...table.fields, reverseField],
        records: table.records.map((record) => ({
          ...record,
          cells: { ...record.cells, [reverseField.id]: [] },
        })),
      }
    }
    return table
  })
  return { ...doc, tables }
}

export function updateBitableField(
  doc: BitableDoc,
  tableId: string,
  fieldId: string,
  patch: Partial<
    Pick<
      BitableField,
      | 'name'
      | 'type'
      | 'options'
      | 'formula'
      | 'linkTableId'
      | 'linkMultiple'
      | 'linkReverseFieldId'
      | 'lookupLinkFieldId'
      | 'lookupTargetFieldId'
      | 'rollupFunction'
      | 'description'
    >
  >,
  now = new Date(),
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
      if (patch.description !== undefined) {
        const description = patch.description.trim().slice(0, BITABLE_FIELD_DESCRIPTION_MAX)
        if (description) next.description = description
        else delete next.description
      }
      if (isOptionFieldType(nextType)) {
        const options = (patch.options ?? field.options ?? defaultFieldOptions(nextType))
          .map((item) => item.trim())
          .filter(Boolean)
        next.options = options.length > 0 ? options : defaultFieldOptions(nextType)
      } else {
        delete next.options
      }
      if (nextType === 'formula') {
        next.formula =
          patch.formula !== undefined
            ? patch.formula
            : typeof field.formula === 'string'
              ? field.formula
              : ''
      } else {
        delete next.formula
      }
      if (nextType === 'link') {
        const linkTableId =
          patch.linkTableId !== undefined ? patch.linkTableId.trim() : (field.linkTableId ?? '')
        if (linkTableId) next.linkTableId = linkTableId
        else delete next.linkTableId
        const linkMultiple =
          patch.linkMultiple !== undefined ? patch.linkMultiple : field.linkMultiple === true
        if (linkMultiple) next.linkMultiple = true
        else delete next.linkMultiple
        const linkReverseFieldId =
          patch.linkReverseFieldId !== undefined
            ? patch.linkReverseFieldId.trim()
            : (field.linkReverseFieldId ?? '')
        if (linkReverseFieldId) next.linkReverseFieldId = linkReverseFieldId
        else delete next.linkReverseFieldId
      } else {
        delete next.linkTableId
        delete next.linkMultiple
        delete next.linkReverseFieldId
      }
      if (nextType === 'lookup' || nextType === 'rollup') {
        const lookupLinkFieldId =
          patch.lookupLinkFieldId !== undefined
            ? patch.lookupLinkFieldId.trim()
            : (field.lookupLinkFieldId ?? '')
        const lookupTargetFieldId =
          patch.lookupTargetFieldId !== undefined
            ? patch.lookupTargetFieldId.trim()
            : (field.lookupTargetFieldId ?? '')
        if (lookupLinkFieldId) next.lookupLinkFieldId = lookupLinkFieldId
        else delete next.lookupLinkFieldId
        if (lookupTargetFieldId) next.lookupTargetFieldId = lookupTargetFieldId
        else delete next.lookupTargetFieldId
        if (nextType === 'rollup') {
          next.rollupFunction = isPivotAggregation(patch.rollupFunction)
            ? patch.rollupFunction
            : isPivotAggregation(field.rollupFunction)
              ? field.rollupFunction
              : 'count'
        } else {
          delete next.rollupFunction
        }
      } else {
        delete next.lookupLinkFieldId
        delete next.lookupTargetFieldId
        delete next.rollupFunction
      }
      return next
    })
    let records = table.records.map((record) => {
      const cells = { ...record.cells }
      if (patch.type !== undefined) {
        for (const field of fields) {
          if (!(field.id in cells)) continue
          cells[field.id] = normalizeCellForField(field, cells[field.id])
        }
      }
      return { ...record, cells }
    })
    if (patch.type !== undefined) {
      const changedField = fields.find((field) => field.id === fieldId)
      if (changedField && isBitableSystemField(changedField)) {
        records = fillSystemFieldValues(changedField, records, now)
      }
    }
    return { ...table, fields, records }
  })
}

function removeFieldFromTable(table: BitableTable, fieldId: string): BitableTable {
  if (table.fields.length <= 1) return table
  const fields = table.fields.filter((field) => field.id !== fieldId)
  if (fields.length === table.fields.length) return table
  const records = table.records.map((record) => {
    const cells = { ...record.cells }
    delete cells[fieldId]
    return { ...record, cells }
  })
  const automations = sanitizeBitableAutomations(table.automations, fields)
  return { ...table, fields, records, automations }
}

export function removeBitableField(doc: BitableDoc, tableId: string, fieldId: string): BitableDoc {
  const sourceTable = doc.tables.find((table) => table.id === tableId)
  const field = sourceTable?.fields.find((item) => item.id === fieldId)
  let next = doc
  if (field?.type === 'link' && field.linkReverseFieldId && field.linkTableId) {
    const targetTable = next.tables.find((table) => table.id === field.linkTableId)
    if (targetTable?.fields.some((item) => item.id === field.linkReverseFieldId)) {
      next = mapTable(next, targetTable.id, (table) =>
        removeFieldFromTable(table, field.linkReverseFieldId!),
      )
    }
  }
  next = mapTable(next, tableId, (table) => removeFieldFromTable(table, fieldId))
  return pruneComputedFieldConfigs(next)
}

export function addBitableRecord(doc: BitableDoc, tableId: string, now = new Date()): BitableDoc {
  return mapTable(doc, tableId, (table, currentDoc) => {
    if (table.records.length >= MAX_RECORDS) return table
    const cells: Record<string, BitableCellValue> = {}
    for (const field of table.fields) cells[field.id] = emptyCellForField(field)
    const baseRecord = applySystemFieldsOnCreate(
      table.fields,
      { id: makeId('rec'), cells },
      table.records,
      now,
    )
    const applied = applyBitableAutomations(table, baseRecord, 'created', {
      doc: currentDoc,
    })
    const automationLogs = appendBitableAutomationLogs(table.automationLogs, applied.logs)
    return {
      ...table,
      records: [...table.records, applied.record],
      ...(automationLogs && automationLogs.length > 0 ? { automationLogs } : {}),
    }
  })
}

function syncBackLinkValue(
  field: BitableField,
  current: BitableCellValue | undefined,
  sourceRecordId: string,
  shouldLink: boolean,
): BitableCellValue {
  if (field.type !== 'link') return current ?? ''
  const ids = bitableLinkIds(current)
  if (field.linkMultiple) {
    if (shouldLink) return ids.includes(sourceRecordId) ? ids : [...ids, sourceRecordId]
    return ids.includes(sourceRecordId) ? ids.filter((id) => id !== sourceRecordId) : ids
  }
  const currentId = ids[0] ?? ''
  if (shouldLink) return currentId === sourceRecordId ? currentId : sourceRecordId
  return currentId === sourceRecordId ? '' : currentId
}

export function updateBitableCell(
  doc: BitableDoc,
  tableId: string,
  recordId: string,
  fieldId: string,
  value: BitableCellValue,
  now = new Date(),
): BitableDoc {
  const sourceTableBefore = doc.tables.find((table) => table.id === tableId)
  const fieldBefore = sourceTableBefore?.fields.find((field) => field.id === fieldId)
  const recordBefore = sourceTableBefore?.records.find((record) => record.id === recordId)
  if (fieldBefore && isBitableSystemField(fieldBefore)) return doc
  if (fieldBefore && isBitableFieldReadOnly(doc, fieldId)) return doc
  if (recordBefore && isBitableRecordLocked(doc, recordId)) return doc
  let updated = mapTable(doc, tableId, (table, currentDoc) => {
    const targetField = table.fields.find((field) => field.id === fieldId)
    const normalized = targetField ? normalizeCellForField(targetField, value) : value
    let newLogs: BitableAutomationLogEntry[] = []
    const records = table.records.map((record) => {
      if (record.id !== recordId) return record
      const previousValue = record.cells[fieldId]
      const valueChanged = JSON.stringify(previousValue ?? '') !== JSON.stringify(normalized ?? '')
      const applied = applyBitableAutomations(
        table,
        { ...record, cells: { ...record.cells, [fieldId]: normalized } },
        'updated',
        { changedFieldIds: valueChanged ? new Set([fieldId]) : new Set(), doc: currentDoc },
      )
      newLogs = applied.logs
      return applyUpdatedTimeFields(table.fields, applied.record, now)
    })
    const automationLogs = appendBitableAutomationLogs(table.automationLogs, newLogs)
    return {
      ...table,
      records,
      ...(automationLogs && automationLogs.length > 0 ? { automationLogs } : {}),
    }
  })
  const updatedRecord = updated.tables
    .find((table) => table.id === tableId)
    ?.records.find((record) => record.id === recordId)
  const beforeValue = recordBefore?.cells[fieldId]
  const afterValue = updatedRecord?.cells[fieldId]
  const valueChanged = JSON.stringify(beforeValue ?? '') !== JSON.stringify(afterValue ?? '')
  if (valueChanged && fieldBefore) {
    updated = appendBitableEditHistory(updated, {
      id: makeId('hist'),
      tableId,
      recordId,
      fieldId,
      fieldName: fieldBefore.name,
      before: bitableCellText(beforeValue),
      after: bitableCellText(afterValue),
      at: now.toISOString(),
    })
  }
  if (valueChanged && isBitableRecordSubscribed(updated, tableId, recordId)) {
    const notice: BitableSubscriptionNotice = {
      id: makeId('note'),
      tableId,
      recordId,
      fieldId,
      createdAt: now.toISOString(),
    }
    updated = {
      ...updated,
      subscriptionNotices: [...(updated.subscriptionNotices ?? []), notice].slice(
        -MAX_SUBSCRIPTION_NOTICES,
      ),
    }
  }
  if (
    !fieldBefore ||
    fieldBefore.type !== 'link' ||
    !fieldBefore.linkReverseFieldId ||
    !fieldBefore.linkTableId
  ) {
    return updated
  }
  const oldIds = bitableLinkIds(recordBefore?.cells[fieldId])
  const newIds = bitableLinkIds(normalizeCellForField(fieldBefore, value))
  const added = newIds.filter((id) => !oldIds.includes(id))
  const removed = oldIds.filter((id) => !newIds.includes(id))
  if (added.length === 0 && removed.length === 0) return updated
  return {
    ...updated,
    tables: updated.tables.map((table) => {
      if (table.id !== fieldBefore.linkTableId) return table
      const reverseField = table.fields.find((field) => field.id === fieldBefore.linkReverseFieldId)
      if (!reverseField) return table
      return {
        ...table,
        records: table.records.map((record) => {
          const isAdded = added.includes(record.id)
          const isRemoved = removed.includes(record.id)
          if (!isAdded && !isRemoved) return record
          const nextValue = syncBackLinkValue(
            reverseField,
            record.cells[reverseField.id],
            recordId,
            isAdded,
          )
          return { ...record, cells: { ...record.cells, [reverseField.id]: nextValue } }
        }),
      }
    }),
  }
}

/**
 * 批量修改多条记录的同一字段值：复用单元格更新逻辑（含类型归一化、系统字段保护与自动化联动）。
 * 未知记录、重复记录或不可写字段会被忽略；没有可写目标时保持原文档引用不变。
 */
export function updateBitableRecordsCell(
  doc: BitableDoc,
  tableId: string,
  recordIds: readonly string[],
  fieldId: string,
  value: BitableCellValue,
  now = new Date(),
): BitableDoc {
  const table = doc.tables.find((item) => item.id === tableId)
  const field = table?.fields.find((item) => item.id === fieldId)
  if (!table || !field || isBitableComputedField(field)) return doc
  const targets = new Set(recordIds)
  if (targets.size === 0) return doc
  const orderedIds = table.records
    .filter((record) => targets.has(record.id))
    .map((record) => record.id)
  if (orderedIds.length === 0) return doc
  let next = doc
  for (const recordId of orderedIds) {
    next = updateBitableCell(next, tableId, recordId, fieldId, value, now)
  }
  return next
}

/** 删除目标记录后清空全文档所有指向这些记录的关联引用（单记录与多记录关联均处理）。 */
function stripLinkRecordRefs(
  doc: BitableDoc,
  targetTableId: string,
  removedIds: readonly string[],
): BitableDoc {
  if (removedIds.length === 0) return doc
  const removed = new Set(removedIds)
  let anyChanged = false
  const tables = doc.tables.map((table) => {
    const linkFields = table.fields.filter(
      (field) => field.type === 'link' && field.linkTableId === targetTableId,
    )
    if (linkFields.length === 0) return table
    let tableChanged = false
    const records = table.records.map((record) => {
      let cells = record.cells
      let recordChanged = false
      for (const field of linkFields) {
        const ids = bitableLinkIds(cells[field.id])
        if (field.linkMultiple) {
          const next = ids.filter((id) => !removed.has(id))
          if (next.length === ids.length) continue
          if (!recordChanged) {
            cells = { ...cells }
            recordChanged = true
          }
          cells[field.id] = next
        } else if (ids[0] && removed.has(ids[0])) {
          if (!recordChanged) {
            cells = { ...cells }
            recordChanged = true
          }
          cells[field.id] = ''
        }
      }
      if (!recordChanged) return record
      tableChanged = true
      return { ...record, cells }
    })
    if (!tableChanged) return table
    anyChanged = true
    return { ...table, records }
  })
  return anyChanged ? { ...doc, tables } : doc
}

export function removeBitableRecord(
  doc: BitableDoc,
  tableId: string,
  recordId: string,
): BitableDoc {
  if (isBitableRecordLocked(doc, recordId)) return doc
  const next = mapTable(doc, tableId, (table) => ({
    ...table,
    records: table.records.filter((record) => record.id !== recordId),
  }))
  return stripLinkRecordRefs(next, tableId, [recordId])
}

/** 批量删除记录；未知或重复的记录 ID 会被忽略。 */
export function removeBitableRecords(
  doc: BitableDoc,
  tableId: string,
  recordIds: readonly string[],
): BitableDoc {
  const targets = new Set(recordIds.filter((id) => !isBitableRecordLocked(doc, id)))
  if (targets.size === 0) return doc
  const next = mapTable(doc, tableId, (table) => {
    const records = table.records.filter((record) => !targets.has(record.id))
    if (records.length === table.records.length) return table
    return { ...table, records }
  })
  return stripLinkRecordRefs(next, tableId, Array.from(targets))
}

/** 批量复制记录：按原表顺序追加副本，保留所有字段值并遵守记录上限。 */
/** 复制字段：副本紧随原字段插入，名称自动去重（X 副本 / X 副本 2），并复制每条记录对应单元格值。 */
export function duplicateBitableField(
  doc: BitableDoc,
  tableId: string,
  fieldId: string,
): BitableDoc {
  return mapTable(doc, tableId, (table) => {
    const index = table.fields.findIndex((item) => item.id === fieldId)
    if (index < 0 || table.fields.length >= MAX_FIELDS) return table
    const source = table.fields[index]!
    let name = `${source.name} 副本`
    let suffix = 2
    while (table.fields.some((item) => item.name === name)) name = `${source.name} 副本 ${suffix++}`
    const copy: BitableField = {
      ...source,
      id: makeId('fld'),
      name,
      ...(source.options ? { options: [...source.options] } : {}),
    }
    // 关联反向字段仍指向原字段，副本不能沿用反向映射，避免双向关联错乱
    delete copy.linkReverseFieldId
    const fields = [...table.fields.slice(0, index + 1), copy, ...table.fields.slice(index + 1)]
    const records = table.records.map((record) => {
      if (!(fieldId in record.cells)) return record
      const value = record.cells[fieldId]
      if (value === undefined) return record
      return {
        ...record,
        cells: { ...record.cells, [copy.id]: Array.isArray(value) ? [...value] : value },
      }
    })
    const views = table.views.map((view) => {
      if (!view.fieldOrder || view.fieldOrder.length === 0) return view
      const at = view.fieldOrder.indexOf(fieldId)
      if (at < 0 || view.fieldOrder.includes(copy.id)) return view
      const fieldOrder = [...view.fieldOrder]
      fieldOrder.splice(at + 1, 0, copy.id)
      return { ...view, fieldOrder }
    })
    return { ...table, fields, records, views }
  })
}

export function duplicateBitableRecords(
  doc: BitableDoc,
  tableId: string,
  recordIds: readonly string[],
  now = new Date(),
): BitableDoc {
  const targets = new Set(recordIds)
  if (targets.size === 0) return doc
  return mapTable(doc, tableId, (table) => {
    const selected = table.records.filter((record) => targets.has(record.id))
    if (selected.length === 0 || table.records.length >= MAX_RECORDS) return table
    const accumulated = [...table.records]
    const copies = selected.slice(0, MAX_RECORDS - table.records.length).map((record) => {
      const cells: Record<string, BitableCellValue> = {}
      for (const [fieldId, value] of Object.entries(record.cells)) {
        cells[fieldId] = Array.isArray(value) ? [...value] : value
      }
      const copy = applySystemFieldsOnCreate(
        table.fields,
        { id: makeId('rec'), cells },
        accumulated,
        now,
      )
      accumulated.push(copy)
      return copy
    })
    return { ...table, records: [...table.records, ...copies] }
  })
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
    const baseName = defaultViewName(type)
    const viewName = name?.trim() || (sameType === 0 ? baseName : `${baseName} ${sameType + 1}`)
    const groupBy =
      type === 'kanban'
        ? table.fields.find((field) => field.type === 'single_select')?.id
        : undefined
    const view = createBitableView(viewName, type, groupBy)
    if (type === 'gantt') {
      const range = defaultGanttFields(table.fields)
      if (range.startFieldId) view.startFieldId = range.startFieldId
      if (range.endFieldId) view.endFieldId = range.endFieldId
    }
    if (type === 'pivot') {
      const rowField =
        table.fields.find((field) => field.type === 'single_select') ?? table.fields[0]
      const valueField = table.fields.find((field) => field.type === 'number')
      if (rowField) view.pivotRowFieldId = rowField.id
      if (valueField) {
        view.pivotValueFieldId = valueField.id
        view.pivotAggregation = 'sum'
      } else {
        view.pivotAggregation = 'count'
      }
    }
    if (type === 'calendar') {
      const fields = defaultCalendarFields(table.fields)
      if (fields.dateFieldId) view.calendarDateFieldId = fields.dateFieldId
      if (fields.titleFieldId) view.calendarTitleFieldId = fields.titleFieldId
    }
    if (type === 'dashboard') view.dashboardWidgets = defaultDashboardWidgets(table.fields)
    if (type === 'form') view.formConfig = defaultBitableFormConfig(table.fields)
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
      ...(source.hiddenFieldIds ? { hiddenFieldIds: [...source.hiddenFieldIds] } : {}),
      ...(source.fieldOrder ? { fieldOrder: [...source.fieldOrder] } : {}),
      ...(source.columnWidths ? { columnWidths: { ...source.columnWidths } } : {}),
      ...(source.collapsedGroupKeys ? { collapsedGroupKeys: [...source.collapsedGroupKeys] } : {}),
      ...(source.dashboardWidgets
        ? { dashboardWidgets: source.dashboardWidgets.map((widget) => ({ ...widget })) }
        : {}),
      ...(source.formConfig
        ? {
            formConfig: {
              ...source.formConfig,
              ...(source.formConfig.fieldIds ? { fieldIds: [...source.formConfig.fieldIds] } : {}),
              ...(source.formConfig.requiredFieldIds
                ? { requiredFieldIds: [...source.formConfig.requiredFieldIds] }
                : {}),
            },
          }
        : {}),
      ...(source.conditionalFormats
        ? {
            conditionalFormats: source.conditionalFormats.map((format) => ({
              ...format,
              id: makeId('cfm'),
            })),
          }
        : {}),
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
    sorts?: BitableViewSort[] | null
    filterFieldId?: string | null
    filterOp?: BitableFilterOperator | null
    filterValue?: string | null
    filters?: BitableFilterCondition[] | null
    filterLogic?: BitableFilterLogic | null
    conditionalFormats?: BitableConditionalFormat[] | null
    startFieldId?: string | null
    endFieldId?: string | null
    calendarDateFieldId?: string | null
    calendarTitleFieldId?: string | null
    pivotRowFieldId?: string | null
    pivotColumnFieldId?: string | null
    pivotValueFieldId?: string | null
    pivotAggregation?: BitablePivotAggregation | null
    dashboardWidgets?: BitableDashboardWidget[] | null
    formConfig?: BitableFormConfig | null
    hiddenFieldIds?: string[] | null
    rowHeight?: BitableRowHeight | null
    freezeFirstColumn?: boolean | null
    fieldOrder?: string[] | null
    columnWidths?: Record<string, number | null> | null
    collapsedGroupKeys?: string[] | null
  },
): BitableDoc {
  return mapTable(doc, tableId, (table) => {
    const fieldIds = new Set(table.fields.map((field) => field.id))
    const selectIds = new Set(
      table.fields.filter((field) => field.type === 'single_select').map((field) => field.id),
    )
    const dateIds = new Set(
      table.fields.filter((field) => field.type === 'date').map((field) => field.id),
    )
    const numberIds = new Set(
      table.fields
        .filter((field) => field.type === 'number' || field.type === 'rollup')
        .map((field) => field.id),
    )
    const views = (table.views ?? []).map((view) => {
      if (view.id !== viewId) return view
      const previousType = view.type
      const nextType = patch.type ?? view.type
      const next: BitableView = {
        ...view,
        ...(patch.name !== undefined
          ? { name: patch.name.trim() || defaultViewName(nextType) }
          : {}),
        ...(patch.type !== undefined ? { type: patch.type } : {}),
      }
      if (patch.groupBy !== undefined) {
        const groupableIds = next.type === 'grid' ? fieldIds : selectIds
        if (patch.groupBy && groupableIds.has(patch.groupBy)) next.groupBy = patch.groupBy
        else delete next.groupBy
      }
      if (next.type === 'kanban' && !next.groupBy) {
        const fallback = table.fields.find((field) => field.type === 'single_select')?.id
        if (fallback) next.groupBy = fallback
      }
      if (patch.startFieldId !== undefined) {
        if (patch.startFieldId && dateIds.has(patch.startFieldId)) {
          next.startFieldId = patch.startFieldId
        } else {
          delete next.startFieldId
        }
      }
      if (patch.endFieldId !== undefined) {
        if (patch.endFieldId && dateIds.has(patch.endFieldId)) next.endFieldId = patch.endFieldId
        else delete next.endFieldId
      }
      if (patch.calendarDateFieldId !== undefined) {
        if (patch.calendarDateFieldId && dateIds.has(patch.calendarDateFieldId)) {
          next.calendarDateFieldId = patch.calendarDateFieldId
        } else {
          delete next.calendarDateFieldId
        }
      }
      if (patch.calendarTitleFieldId !== undefined) {
        if (patch.calendarTitleFieldId && fieldIds.has(patch.calendarTitleFieldId)) {
          next.calendarTitleFieldId = patch.calendarTitleFieldId
        } else {
          delete next.calendarTitleFieldId
        }
      }
      if (patch.pivotRowFieldId !== undefined) {
        if (patch.pivotRowFieldId && fieldIds.has(patch.pivotRowFieldId)) {
          next.pivotRowFieldId = patch.pivotRowFieldId
        } else {
          delete next.pivotRowFieldId
        }
      }
      if (patch.pivotColumnFieldId !== undefined) {
        if (patch.pivotColumnFieldId && fieldIds.has(patch.pivotColumnFieldId)) {
          next.pivotColumnFieldId = patch.pivotColumnFieldId
        } else {
          delete next.pivotColumnFieldId
        }
      }
      if (patch.pivotValueFieldId !== undefined) {
        if (patch.pivotValueFieldId && numberIds.has(patch.pivotValueFieldId)) {
          next.pivotValueFieldId = patch.pivotValueFieldId
        } else {
          delete next.pivotValueFieldId
        }
      }
      if (patch.pivotAggregation !== undefined) {
        if (patch.pivotAggregation && isPivotAggregation(patch.pivotAggregation)) {
          next.pivotAggregation = patch.pivotAggregation
        } else {
          delete next.pivotAggregation
        }
      }
      if (patch.dashboardWidgets !== undefined) {
        if (patch.dashboardWidgets === null) {
          delete next.dashboardWidgets
        } else {
          next.dashboardWidgets = sanitizeDashboardWidgets(patch.dashboardWidgets, table.fields)
        }
      }
      if (patch.formConfig !== undefined) {
        if (patch.formConfig === null) {
          delete next.formConfig
        } else {
          next.formConfig = sanitizeBitableFormConfig(patch.formConfig, table.fields)
        }
      }
      if (patch.hiddenFieldIds !== undefined) {
        if (patch.hiddenFieldIds === null) {
          delete next.hiddenFieldIds
        } else {
          const hidden: string[] = []
          for (const rawId of patch.hiddenFieldIds) {
            if (!fieldIds.has(rawId) || hidden.includes(rawId)) continue
            hidden.push(rawId)
          }
          const trimmed = hidden.slice(0, Math.max(0, table.fields.length - 1))
          if (trimmed.length > 0) next.hiddenFieldIds = trimmed
          else delete next.hiddenFieldIds
        }
      }
      if (patch.rowHeight !== undefined) {
        if (isBitableRowHeight(patch.rowHeight)) next.rowHeight = patch.rowHeight
        else delete next.rowHeight
      }
      if (patch.freezeFirstColumn !== undefined) {
        if (patch.freezeFirstColumn === true) next.freezeFirstColumn = true
        else delete next.freezeFirstColumn
      }
      if (patch.fieldOrder !== undefined) {
        if (patch.fieldOrder === null) {
          delete next.fieldOrder
        } else {
          const ordered = orderedBitableFields(table.fields, patch.fieldOrder).map(
            (field) => field.id,
          )
          const defaultOrder = table.fields.map((field) => field.id)
          if (ordered.some((id, index) => id !== defaultOrder[index])) {
            next.fieldOrder = ordered
          } else {
            delete next.fieldOrder
          }
        }
      }
      if (patch.columnWidths !== undefined) {
        if (patch.columnWidths === null) {
          delete next.columnWidths
        } else {
          const widths: Record<string, number> = { ...(next.columnWidths ?? {}) }
          for (const [fieldId, rawWidth] of Object.entries(patch.columnWidths)) {
            if (!fieldIds.has(fieldId)) continue
            if (rawWidth === null || typeof rawWidth !== 'number' || !Number.isFinite(rawWidth)) {
              delete widths[fieldId]
              continue
            }
            const width = clampBitableColumnWidth(rawWidth)
            if (width === BITABLE_COLUMN_WIDTH_DEFAULT) delete widths[fieldId]
            else widths[fieldId] = width
          }
          const orderedWidths: Record<string, number> = {}
          for (const field of table.fields) {
            if (widths[field.id] !== undefined) orderedWidths[field.id] = widths[field.id]!
          }
          if (Object.keys(orderedWidths).length > 0) next.columnWidths = orderedWidths
          else delete next.columnWidths
        }
      }
      if (patch.collapsedGroupKeys !== undefined) {
        if (patch.collapsedGroupKeys === null) {
          delete next.collapsedGroupKeys
        } else {
          const collapsed: string[] = []
          for (const rawKey of patch.collapsedGroupKeys) {
            if (typeof rawKey !== 'string') continue
            const key = rawKey.trim()
            if (collapsed.includes(key)) continue
            collapsed.push(key)
          }
          if (collapsed.length > 0) next.collapsedGroupKeys = collapsed.slice(0, 50)
          else delete next.collapsedGroupKeys
        }
      }
      if (next.type === 'gantt') {
        const range = defaultGanttFields(table.fields)
        if (!next.startFieldId || !dateIds.has(next.startFieldId)) {
          if (range.startFieldId) next.startFieldId = range.startFieldId
          else delete next.startFieldId
        }
        if (!next.endFieldId || !dateIds.has(next.endFieldId)) {
          const fallbackEnd = range.endFieldId ?? range.startFieldId
          if (fallbackEnd) next.endFieldId = fallbackEnd
          else delete next.endFieldId
        }
      }
      if (next.type === 'calendar') {
        const range = defaultCalendarFields(table.fields)
        if (!next.calendarDateFieldId || !dateIds.has(next.calendarDateFieldId)) {
          if (range.dateFieldId) next.calendarDateFieldId = range.dateFieldId
          else delete next.calendarDateFieldId
        }
        if (!next.calendarTitleFieldId || !fieldIds.has(next.calendarTitleFieldId)) {
          if (range.titleFieldId) next.calendarTitleFieldId = range.titleFieldId
          else delete next.calendarTitleFieldId
        }
      }
      if (next.type === 'pivot') {
        if (!next.pivotRowFieldId || !fieldIds.has(next.pivotRowFieldId)) {
          const fallbackRow =
            table.fields.find((field) => field.type === 'single_select') ?? table.fields[0]
          if (fallbackRow) next.pivotRowFieldId = fallbackRow.id
        }
        if (!next.pivotAggregation) {
          next.pivotAggregation = next.pivotValueFieldId ? 'sum' : 'count'
        }
        if (next.pivotAggregation !== 'count' && !next.pivotValueFieldId) {
          next.pivotAggregation = 'count'
        }
      }
      if (
        previousType !== next.type &&
        next.type === 'pivot' &&
        patch.pivotValueFieldId === undefined
      ) {
        const valueField = table.fields.find((field) => field.type === 'number')
        if (valueField) {
          next.pivotValueFieldId = valueField.id
          next.pivotAggregation = 'sum'
        } else {
          next.pivotAggregation = 'count'
        }
      }
      if (next.type === 'dashboard' && !Array.isArray(next.dashboardWidgets)) {
        next.dashboardWidgets = defaultDashboardWidgets(table.fields)
      }
      if (next.type !== 'dashboard') delete next.dashboardWidgets
      if (next.type === 'form' && !next.formConfig) {
        next.formConfig = defaultBitableFormConfig(table.fields)
      }
      if (next.type !== 'form') delete next.formConfig
      if (patch.sorts !== undefined) {
        const sorts = sanitizeBitableSortList(patch.sorts, fieldIds)
        if (sorts.length >= 2) {
          next.sorts = sorts
          next.sort = sorts[0]!
        } else if (sorts.length === 1) {
          delete next.sorts
          next.sort = sorts[0]
        } else {
          delete next.sorts
          delete next.sort
        }
      }
      if (patch.sort !== undefined) {
        if (patch.sort && fieldIds.has(patch.sort.fieldId)) {
          next.sort = { fieldId: patch.sort.fieldId, direction: patch.sort.direction }
          delete next.sorts
        } else {
          delete next.sort
          delete next.sorts
        }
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
      if (patch.conditionalFormats !== undefined) {
        const formats = Array.isArray(patch.conditionalFormats)
          ? sanitizeBitableConditionalFormats(patch.conditionalFormats, table.fields)
          : []
        if (formats.length > 0) next.conditionalFormats = formats
        else delete next.conditionalFormats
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

type FormulaValue = number | string | boolean

interface FormulaToken {
  type: 'number' | 'string' | 'ref' | 'ident' | 'op' | 'eof'
  value: string
  numberValue?: number
}

interface FormulaContext {
  table: BitableTable
  record: BitableRecord
  seen: Set<string>
  doc?: BitableDoc
}

function tokenizeBitableFormula(source: string): FormulaToken[] {
  const tokens: FormulaToken[] = []
  let cursor = 0
  const twoCharOps = new Set(['>=', '<=', '!=', '<>', '=='])
  const oneCharOps = new Set(['+', '-', '*', '/', '%', '^', '(', ')', ',', '=', '<', '>', '&'])
  while (cursor < source.length) {
    const ch = source[cursor] ?? ''
    if (/\s/.test(ch)) {
      cursor += 1
      continue
    }
    if (ch === '{') {
      const end = source.indexOf('}', cursor + 1)
      if (end < 0) throw new Error('公式缺少右花括号')
      const value = source.slice(cursor + 1, end).trim()
      if (!value) throw new Error('公式字段引用为空')
      tokens.push({ type: 'ref', value })
      cursor = end + 1
      continue
    }
    if (ch === '"' || ch === "'") {
      let value = ''
      let closed = false
      cursor += 1
      while (cursor < source.length) {
        const nextChar = source[cursor] ?? ''
        if (nextChar === '\\' && cursor + 1 < source.length) {
          value += source[cursor + 1] ?? ''
          cursor += 2
          continue
        }
        if (nextChar === ch) {
          closed = true
          cursor += 1
          break
        }
        value += nextChar
        cursor += 1
      }
      if (!closed) throw new Error('公式字符串未闭合')
      tokens.push({ type: 'string', value })
      continue
    }
    const numeric = source.slice(cursor).match(/^(?:\d+\.?\d*|\.\d+)/)
    if (numeric) {
      tokens.push({ type: 'number', value: numeric[0], numberValue: Number(numeric[0]) })
      cursor += numeric[0].length
      continue
    }
    const ident = source.slice(cursor).match(/^[\p{L}_][\p{L}\p{N}_$]*/u)
    if (ident) {
      tokens.push({ type: 'ident', value: ident[0] })
      cursor += ident[0].length
      continue
    }
    const pair = source.slice(cursor, cursor + 2)
    if (twoCharOps.has(pair)) {
      tokens.push({ type: 'op', value: pair === '==' ? '=' : pair === '<>' ? '!=' : pair })
      cursor += 2
      continue
    }
    if (oneCharOps.has(ch)) {
      tokens.push({ type: 'op', value: ch })
      cursor += 1
      continue
    }
    throw new Error(`公式包含无法识别的字符:${ch}`)
  }
  tokens.push({ type: 'eof', value: '' })
  return tokens
}

function formulaNumber(value: FormulaValue): number {
  if (typeof value === 'number') return value
  if (typeof value === 'boolean') return value ? 1 : 0
  const text = value.trim()
  if (!text) return 0
  const parsed = Number(text)
  if (!Number.isFinite(parsed)) throw new Error('公式需要数字')
  return parsed
}

function formatFormulaNumber(value: number): string {
  if (!Number.isFinite(value)) return '#公式错误'
  const rounded = Math.round(value * 1e10) / 1e10
  return String(Object.is(rounded, -0) ? 0 : rounded)
}

function formulaText(value: FormulaValue): string {
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'number') return formatFormulaNumber(value)
  return value
}

function formulaTruthy(value: FormulaValue): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  return value.trim() !== ''
}

function formulaEquals(left: FormulaValue, right: FormulaValue): boolean {
  if (typeof left === 'number' && typeof right === 'number') return left === right
  return formulaText(left).trim() === formulaText(right).trim()
}

function formulaCompare(left: FormulaValue, right: FormulaValue, op: string): boolean {
  if (op === '=') return formulaEquals(left, right)
  if (op === '!=') return !formulaEquals(left, right)
  let order: number
  try {
    const a = formulaNumber(left)
    const b = formulaNumber(right)
    order = a === b ? 0 : a < b ? -1 : 1
  } catch {
    order = formulaText(left).localeCompare(formulaText(right), 'zh-CN', { numeric: true })
  }
  if (op === '>') return order > 0
  if (op === '>=') return order >= 0
  if (op === '<') return order < 0
  return order <= 0
}

function callFormulaFunction(name: string, args: FormulaValue[]): FormulaValue {
  const fn = name.toUpperCase()
  const numbers = (): number[] => args.map((item) => formulaNumber(item))
  if (fn === 'SUM') return numbers().reduce((total, item) => total + item, 0)
  if (fn === 'AVG' || fn === 'AVERAGE') {
    const list = numbers()
    return list.length > 0 ? list.reduce((total, item) => total + item, 0) / list.length : 0
  }
  if (fn === 'MIN') {
    const list = numbers()
    return list.length > 0 ? Math.min(...list) : 0
  }
  if (fn === 'MAX') {
    const list = numbers()
    return list.length > 0 ? Math.max(...list) : 0
  }
  if (fn === 'ABS') return Math.abs(formulaNumber(args[0] ?? 0))
  if (fn === 'ROUND') {
    const value = formulaNumber(args[0] ?? 0)
    const digits = Math.trunc(formulaNumber(args[1] ?? 0))
    const factor = 10 ** Math.max(-10, Math.min(10, digits))
    return Math.round(value * factor) / factor
  }
  if (fn === 'IF') return formulaTruthy(args[0] ?? false) ? (args[1] ?? '') : (args[2] ?? '')
  if (fn === 'AND') return args.length > 0 && args.every(formulaTruthy)
  if (fn === 'OR') return args.some(formulaTruthy)
  if (fn === 'NOT') return !formulaTruthy(args[0] ?? false)
  if (fn === 'CONCAT') return args.map(formulaText).join('')
  if (fn === 'LEN') return formulaText(args[0] ?? '').length
  throw new Error(`不支持的公式函数:${name}`)
}

function evaluateBitableFormula(source: string, context: FormulaContext): FormulaValue {
  const tokens = tokenizeBitableFormula(source)
  let position = 0
  const peek = (): FormulaToken => tokens[position] ?? { type: 'eof', value: '' }
  const advance = (): FormulaToken => {
    const token = peek()
    if (position < tokens.length) position += 1
    return token
  }
  const isOp = (token: FormulaToken, ...ops: string[]): boolean =>
    token.type === 'op' && ops.includes(token.value)
  const expectOp = (op: string): void => {
    const token = advance()
    if (!isOp(token, op)) throw new Error(`公式缺少 ${op}`)
  }
  const resolveRef = (reference: string): FormulaValue => {
    const field = context.table.fields.find(
      (item) => item.id === reference || item.name === reference,
    )
    if (!field) throw new Error(`公式引用了不存在的字段:${reference}`)
    if (isBitableComputedField(field) && context.seen.has(field.id)) return '#公式错误'
    const value = resolveBitableFieldValue(
      context.table,
      field,
      context.record,
      new Set(context.seen),
      context.doc,
    )
    if (Array.isArray(value)) return value.join('、')
    return value
  }
  const parsePrimary = (): FormulaValue => {
    const token = advance()
    if (token.type === 'number') return token.numberValue ?? 0
    if (token.type === 'string') return token.value
    if (token.type === 'ref') return resolveRef(token.value)
    if (token.type === 'ident') {
      if (isOp(peek(), '(')) {
        advance()
        const args: FormulaValue[] = []
        if (!isOp(peek(), ')')) {
          args.push(parseComparison())
          while (isOp(peek(), ',')) {
            advance()
            args.push(parseComparison())
          }
        }
        expectOp(')')
        return callFormulaFunction(token.value, args)
      }
      const upper = token.value.toUpperCase()
      if (upper === 'TRUE') return true
      if (upper === 'FALSE') return false
      if (upper === 'PI') return Math.PI
      return resolveRef(token.value)
    }
    if (isOp(token, '(')) {
      const value = parseComparison()
      expectOp(')')
      return value
    }
    throw new Error('公式表达式不完整')
  }
  const parseUnary = (): FormulaValue => {
    if (isOp(peek(), '+')) {
      advance()
      return formulaNumber(parseUnary())
    }
    if (isOp(peek(), '-')) {
      advance()
      return -formulaNumber(parseUnary())
    }
    return parsePrimary()
  }
  const parsePower = (): FormulaValue => {
    const base = parseUnary()
    if (isOp(peek(), '^')) {
      advance()
      return Math.pow(formulaNumber(base), formulaNumber(parseUnary()))
    }
    return base
  }
  const parseMul = (): FormulaValue => {
    let left = parsePower()
    while (isOp(peek(), '*', '/', '%')) {
      const op = advance().value
      const right = parsePower()
      const a = formulaNumber(left)
      const b = formulaNumber(right)
      left = op === '*' ? a * b : op === '/' ? a / b : a % b
    }
    return left
  }
  const parseAdd = (): FormulaValue => {
    let left = parseMul()
    while (isOp(peek(), '+', '-')) {
      const op = advance().value
      const right = parseMul()
      left =
        op === '+'
          ? formulaNumber(left) + formulaNumber(right)
          : formulaNumber(left) - formulaNumber(right)
    }
    return left
  }
  const parseConcat = (): FormulaValue => {
    let left = parseAdd()
    while (isOp(peek(), '&')) {
      advance()
      left = formulaText(left) + formulaText(parseAdd())
    }
    return left
  }
  function parseComparison(): FormulaValue {
    let left = parseConcat()
    while (isOp(peek(), '=', '!=', '>', '>=', '<', '<=')) {
      const op = advance().value
      const right = parseConcat()
      left = formulaCompare(left, right, op)
    }
    return left
  }
  const result = parseComparison()
  if (peek().type !== 'eof') throw new Error('公式包含多余内容')
  return result
}

/** 计算字段值：普通字段直接返回原始值，公式/查找引用/汇总统计字段按当前记录与文档上下文计算。 */
export function resolveBitableFieldValue(
  table: BitableTable,
  field: BitableField,
  record: BitableRecord,
  seen: Set<string> = new Set(),
  doc?: BitableDoc,
): BitableCellValue {
  if (field.type === 'lookup' || field.type === 'rollup') {
    if (seen.has(field.id)) return ''
    const nextSeen = new Set(seen)
    nextSeen.add(field.id)
    const linkField = table.fields.find(
      (item) => item.id === field.lookupLinkFieldId && item.type === 'link',
    )
    if (!linkField || !linkField.linkTableId || !doc) return ''
    const targetTable = doc.tables.find((item) => item.id === linkField.linkTableId)
    if (!targetTable) return ''
    const linkedRaw = record.cells[linkField.id]
    const linkedIds = bitableLinkIds(linkedRaw)
    if (linkedIds.length === 0) {
      return field.type === 'rollup' && field.rollupFunction === 'count' ? '0' : ''
    }
    const targetField = targetTable.fields.find((item) => item.id === field.lookupTargetFieldId)
    if (field.type === 'lookup') {
      if (!targetField) return ''
      const parts: string[] = []
      for (const linkedId of linkedIds) {
        const targetRecord = targetTable.records.find((item) => item.id === linkedId)
        if (!targetRecord) continue
        const raw = resolveBitableFieldValue(targetTable, targetField, targetRecord, nextSeen, doc)
        const text = Array.isArray(raw)
          ? raw.join('、')
          : typeof raw === 'boolean'
            ? raw
              ? '是'
              : '否'
            : typeof raw === 'string'
              ? raw
              : ''
        if (text.trim()) parts.push(text)
      }
      return parts.join('、')
    }
    const fn = isPivotAggregation(field.rollupFunction) ? field.rollupFunction : 'count'
    if (fn === 'count') return String(linkedIds.length)
    if (!targetField) return ''
    const values: number[] = []
    for (const linkedId of linkedIds) {
      const targetRecord = targetTable.records.find((item) => item.id === linkedId)
      if (!targetRecord) continue
      const text = bitableResolvedText(targetTable, targetField, targetRecord, doc).trim()
      if (!text) continue
      const parsed = Number(text)
      if (Number.isFinite(parsed)) values.push(parsed)
    }
    if (values.length === 0) return ''
    return formatFormulaNumber(aggregatePivotValues(values, fn))
  }
  if (field.type !== 'formula') {
    const raw = record.cells[field.id]
    if (field.type === 'checkbox') return raw === true
    if (field.type === 'multi_select' || field.type === 'person') return normalizeMultiValue(raw)
    if (field.type === 'link') {
      const ids = bitableLinkIds(raw)
      return field.linkMultiple ? ids : (ids[0] ?? '')
    }
    return typeof raw === 'string' ? raw : ''
  }
  if (seen.has(field.id)) return '#公式错误'
  const formula = typeof field.formula === 'string' ? field.formula.trim() : ''
  if (!formula) return ''
  const nextSeen = new Set(seen)
  nextSeen.add(field.id)
  try {
    const result = evaluateBitableFormula(formula, { table, record, seen: nextSeen, doc })
    if (typeof result === 'number') return formatFormulaNumber(result)
    return formulaText(result)
  } catch {
    return '#公式错误'
  }
}

function bitableCellText(value: BitableCellValue | undefined): string {
  if (Array.isArray(value)) return value.join('、')
  if (typeof value === 'boolean') return value ? '是' : '否'
  return typeof value === 'string' ? value : ''
}

/** 表格上下文相关的单元格展示文本：公式、查找引用、汇总统计字段会自动求值。 */
export function bitableResolvedText(
  table: BitableTable,
  field: BitableField,
  record: BitableRecord,
  doc?: BitableDoc,
): string {
  const value = resolveBitableFieldValue(table, field, record, new Set(), doc)
  if (field.type === 'link' && doc) return bitableLinkLabel(doc, field, value)
  return bitableCellText(value)
}

function bitableNumberValue(
  table: BitableTable,
  field: BitableField,
  record: BitableRecord,
  doc?: BitableDoc,
): number | undefined {
  const text = bitableResolvedText(table, field, record, doc).trim()
  if (!text) return undefined
  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : undefined
}

/** 按全局关键词与字段筛选条件过滤记录；所有字段都参与关键词匹配。 */
function matchesBitableCondition(
  table: BitableTable,
  record: BitableRecord,
  condition: BitableFilterCondition,
  doc?: BitableDoc,
): boolean {
  const operator = condition.operator ?? BITABLE_DEFAULT_FILTER_OPERATOR
  const field = table.fields.find((item) => item.id === condition.fieldId)
  const cell = (
    field
      ? bitableResolvedText(table, field, record, doc)
      : bitableCellText(record.cells[condition.fieldId])
  )
    .trim()
    .toLowerCase()
  if (operator === 'is_empty') return !cell
  if (operator === 'is_not_empty') return !!cell
  const value = condition.value?.trim().toLowerCase() ?? ''
  if (!value) return true
  if (operator === 'not_contains') return !cell.includes(value)
  if (operator === 'equals') return cell === value
  if (operator === 'not_equals') return cell !== value
  return cell.includes(value)
}

/** 判断一条条件格式规则是否命中当前记录；需要比较值的运算符在值为空时不命中。 */
export function matchesBitableConditionalFormat(
  table: BitableTable,
  record: BitableRecord,
  format: BitableConditionalFormat,
  doc?: BitableDoc,
): boolean {
  if (!table.fields.some((field) => field.id === format.fieldId)) return false
  if (
    format.operator !== 'is_empty' &&
    format.operator !== 'is_not_empty' &&
    !format.value?.trim()
  ) {
    return false
  }
  return matchesBitableCondition(
    table,
    record,
    { fieldId: format.fieldId, operator: format.operator, value: format.value },
    doc,
  )
}

/** 计算记录命中的条件格式：整行样式与逐字段单元格样式分别返回。 */
export function bitableConditionalFormatStyles(
  table: BitableTable,
  record: BitableRecord,
  formats: readonly BitableConditionalFormat[] | undefined,
  doc?: BitableDoc,
): { row?: BitableConditionalStyle; cells: Record<string, BitableConditionalStyle> } {
  if (!formats || formats.length === 0) return { cells: {} }
  const matched = formats.filter((format) =>
    matchesBitableConditionalFormat(table, record, format, doc),
  )
  const rowFormat = matched.find((format) => format.scope === 'row')
  const cells: Record<string, BitableConditionalStyle> = {}
  for (const field of table.fields) {
    const cellFormat = matched.find(
      (format) => (format.scope ?? 'cell') === 'cell' && format.fieldId === field.id,
    )
    if (cellFormat) cells[field.id] = cellFormat.style
  }
  return rowFormat ? { row: rowFormat.style, cells } : { cells }
}

/** 按全局关键词与字段筛选条件过滤记录；支持单条件与多条件（且/或），所有字段都参与关键词匹配。 */
export function filterBitableRecords(
  table: BitableTable,
  filter: BitableViewFilter = {},
  doc?: BitableDoc,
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
        bitableResolvedText(table, field, record, doc).toLowerCase().includes(query),
      )
      if (!hit) return false
    }
    if (conditions.length > 0) {
      const matched = conditions.map((condition) =>
        matchesBitableCondition(table, record, condition, doc),
      )
      const ok = filter.logic === 'or' ? matched.some(Boolean) : matched.every(Boolean)
      if (!ok) return false
    }
    return true
  })
}

export function sortBitableRecords(
  table: BitableTable,
  records: BitableRecord[],
  sort?: BitableViewSort | readonly BitableViewSort[],
  doc?: BitableDoc,
): BitableRecord[] {
  const sorts = (Array.isArray(sort) ? sort : sort ? [sort] : []).filter((item) =>
    table.fields.some((field) => field.id === item.fieldId),
  )
  if (sorts.length === 0) return records
  const sorters = sorts.map((sortItem) => {
    const field = table.fields.find((item) => item.id === sortItem.fieldId)!
    const direction = sortItem.direction === 'desc' ? -1 : 1
    const valueOf = (record: BitableRecord): number | string => {
      const raw = resolveBitableFieldValue(table, field, record, new Set(), doc)
      if (field.type === 'checkbox') return raw === true ? 1 : 0
      if (field.type === 'number' || field.type === 'formula' || field.type === 'rollup') {
        const parsed = bitableNumberValue(table, field, record, doc)
        if (parsed !== undefined) return parsed
        return field.type === 'number' ? Number.NEGATIVE_INFINITY : bitableCellText(raw)
      }
      return bitableCellText(raw)
    }
    return { direction, valueOf }
  })
  return [...records].sort((a, b) => {
    for (const sorter of sorters) {
      const av = sorter.valueOf(a)
      const bv = sorter.valueOf(b)
      const diff =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv), 'zh-CN', { numeric: true })
      if (diff !== 0) return diff * sorter.direction
    }
    return 0
  })
}

/** 执行视图配置：持久筛选 → 搜索框关键词 → 视图排序。 */
export function queryBitableRecords(
  table: BitableTable,
  view?: BitableView | null,
  query = '',
  doc?: BitableDoc,
): BitableRecord[] {
  const filtered = filterBitableRecords(
    table,
    {
      query,
      ...(view?.filters && view.filters.length > 0
        ? { conditions: view.filters, logic: view.filterLogic }
        : {
            fieldId: view?.filterFieldId,
            operator: view?.filterOp,
            value: view?.filterValue,
          }),
    },
    doc,
  )
  return sortBitableRecords(table, filtered, bitableViewSorts(view), doc)
}

/** 导出当前数据表（可传入当前视图筛选排序后的记录）为 RFC 4180 CSV 文本。 */
export function bitableTableToCsv(
  table: BitableTable,
  records: BitableRecord[] = table.records,
  doc?: BitableDoc,
): string {
  const lines: string[] = [table.fields.map((field) => escapeCsvText(field.name)).join(',')]
  for (const record of records) {
    lines.push(
      table.fields
        .map((field) => {
          const raw = resolveBitableFieldValue(table, field, record, new Set(), doc)
          if (field.type === 'checkbox') return escapeCsvText(raw === true ? '是' : '否')
          if (field.type === 'link' && doc) {
            return escapeCsvText(bitableLinkLabel(doc, field, raw))
          }
          return escapeCsvText(bitableCellText(raw))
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
  now = new Date(),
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

  const dataRows = rows
    .slice(1)
    .map((row, index) => ({ row, line: index + 2 }))
    .filter((item) => item.row.some((cell) => cell.trim() !== ''))
  if (table.records.length + dataRows.length > MAX_RECORDS) {
    throw new BitableFormatError('记录数量超过上限')
  }

  const issues: BitableCsvImportIssue[] = []
  const failedRows: string[][] = []
  const validRows: Array<{ row: string[]; line: number }> = []
  for (const item of dataRows) {
    let issue: BitableCsvImportIssue | null = null
    columnFields.forEach((field, columnIndex) => {
      if (!field || isBitableComputedField(field) || issue) return
      const raw = (item.row[columnIndex] ?? '').trim()
      if (!raw) return
      if (field.type === 'number') {
        const normalized = raw.replace(/,/g, '')
        if (!Number.isFinite(Number(normalized))) {
          issue = { row: item.line, column: field.name, reason: 'invalid_number' }
        }
      } else if (field.type === 'date' && !Number.isFinite(Date.parse(raw))) {
        issue = { row: item.line, column: field.name, reason: 'invalid_date' }
      }
    })
    if (issue) {
      issues.push(issue)
      failedRows.push(item.row)
    } else {
      validRows.push(item)
    }
  }

  const addedRecords: BitableRecord[] = validRows.map((item) => {
    const cells: Record<string, BitableCellValue> = {}
    for (const field of nextFields) cells[field.id] = emptyCellForField(field)
    columnFields.forEach((field, columnIndex) => {
      if (!field) return
      const raw = (item.row[columnIndex] ?? '').trim()
      if (isBitableComputedField(field)) return
      if (field.type === 'checkbox') {
        cells[field.id] = csvCheckbox(raw)
        return
      }
      if (field.type === 'multi_select' || field.type === 'person') {
        const values = splitMultiValue(raw)
        if (values.length > 0) {
          const options = field.options ?? []
          const merged = [...options]
          for (const value of values) if (!merged.includes(value)) merged.push(value)
          if (merged.length !== options.length) field.options = merged
        }
        cells[field.id] = values
        return
      }
      if (field.type === 'single_select' && raw) {
        const options = field.options ?? []
        if (!options.includes(raw)) field.options = [...options, raw]
      }
      if (field.type === 'link' && field.linkMultiple) {
        cells[field.id] = splitMultiValue(raw)
        return
      }
      cells[field.id] = raw
    })
    return { id: makeId('rec'), cells }
  })

  const baseTable: BitableTable = { ...table, fields: nextFields }
  const appliedRecords: BitableRecord[] = []
  const addedLogs: BitableAutomationLogEntry[] = []
  const accumulatedRecords = [...table.records]
  for (const rawRecord of addedRecords) {
    const record = applySystemFieldsOnCreate(baseTable.fields, rawRecord, accumulatedRecords, now)
    const applied = applyBitableAutomations(baseTable, record, 'created', { doc })
    const nextRecord = applyUpdatedTimeFields(baseTable.fields, applied.record, now)
    accumulatedRecords.push(nextRecord)
    appliedRecords.push(nextRecord)
    addedLogs.push(...applied.logs)
  }
  const automationLogs = appendBitableAutomationLogs(table.automationLogs, addedLogs)
  const nextTable: BitableTable = {
    ...baseTable,
    records: [...table.records, ...appliedRecords],
    ...(automationLogs && automationLogs.length > 0 ? { automationLogs } : {}),
  }
  const csvCell = (value: string): string =>
    /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
  const errorCsv =
    failedRows.length > 0
      ? [
          headers.map(csvCell).join(','),
          ...failedRows.map((row) => row.map((cell) => csvCell(cell ?? '')).join(',')),
        ].join('\r\n')
      : ''
  return {
    doc: {
      ...doc,
      tables: doc.tables.map((item) => (item.id === tableId ? nextTable : item)),
    },
    addedRecords: addedRecords.length,
    addedFields,
    skippedRows: issues.length,
    issues,
    errorCsv,
  }
}

export function groupBitableRecords(
  table: BitableTable,
  records: BitableRecord[],
  groupById?: string | null,
  doc?: BitableDoc,
): BitableGroup[] {
  const field =
    table.fields.find((item) => item.id === groupById) ??
    (groupById ? undefined : table.fields.find((item) => item.type === 'single_select'))
  if (!field) return [{ key: '', records }]
  const buckets = new Map<string, BitableRecord[]>()
  for (const option of field.options ?? []) buckets.set(option, [])
  for (const record of records) {
    const key = bitableResolvedText(table, field, record, doc).trim()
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

export interface BitablePageResult<T> {
  items: T[]
  page: number
  pageCount: number
  pageSize: number
}

/** 通用分页切片：页码与每页条数越界时自动夹紧到合法范围。 */
export function paginateBitableRecords<T>(
  records: readonly T[],
  page: number,
  pageSize: number,
): BitablePageResult<T> {
  const safeSize = Math.max(1, Math.floor(pageSize) || 1)
  const pageCount = Math.max(1, Math.ceil(records.length / safeSize))
  const safePage = Math.min(pageCount, Math.max(1, Math.floor(page) || 1))
  const start = (safePage - 1) * safeSize
  return {
    items: records.slice(start, start + safeSize),
    page: safePage,
    pageCount,
    pageSize: safeSize,
  }
}

export function bitableRecordTitle(
  table: BitableTable,
  record: BitableRecord,
  doc?: BitableDoc,
): string {
  const preferred =
    table.fields.find((field) => field.type === 'text') ??
    table.fields.find((field) => !isBitableComputedField(field)) ??
    table.fields[0]
  if (!preferred) return ''
  const value = bitableResolvedText(table, preferred, record, doc).trim()
  return value ? value.slice(0, 80) : ''
}

/** 把一条记录格式化为可粘贴分享的纯文本（按字段顺序，跳过空值）。 */
export function formatBitableRecordText(
  table: BitableTable,
  record: BitableRecord,
  doc?: BitableDoc,
): string {
  const lines: string[] = []
  for (const field of table.fields) {
    const text = bitableResolvedText(table, field, record, doc).trim()
    if (text) lines.push(`${field.name}: ${text}`)
  }
  return lines.join('\n')
}

export function summarizeBitableRecords(
  table: BitableTable,
  records: BitableRecord[],
  doc?: BitableDoc,
): BitableRecordSummary {
  let checked = 0
  const numbers: Array<{ fieldId: string; name: string; sum: number }> = []
  for (const field of table.fields) {
    if (field.type === 'checkbox') {
      for (const record of records) if (record.cells[field.id] === true) checked += 1
    }
    if (field.type === 'number' || field.type === 'rollup') {
      let sum = 0
      for (const record of records) {
        const value = bitableNumberValue(table, field, record, doc)
        if (value !== undefined) sum += value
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
            const value = bitableResolvedText(table, field, record, doc)
            return value ? value : field.type === 'checkbox' ? '否' : '—'
          })
          .join(' | '),
      )
    }
    if (table.records.length === 0) lines.push('（暂无记录）')
  }
  return lines.join('\n')
}

function aggregatePivotValues(values: number[], aggregation: BitablePivotAggregation): number {
  if (aggregation === 'count') return values.length
  if (values.length === 0) return 0
  if (aggregation === 'sum') return values.reduce((total, value) => total + value, 0)
  if (aggregation === 'avg') {
    return values.reduce((total, value) => total + value, 0) / values.length
  }
  if (aggregation === 'min') return Math.min(...values)
  return Math.max(...values)
}

function orderedPivotKeys(keys: Set<string>, field: BitableField): string[] {
  const options = isOptionFieldType(field.type) ? (field.options ?? []) : []
  const ordered: string[] = []
  for (const option of options) {
    if (keys.has(option)) {
      ordered.push(option)
      keys.delete(option)
    }
  }
  for (const key of Array.from(keys)) {
    if (key !== '') ordered.push(key)
  }
  if (keys.has('')) ordered.push('')
  return ordered
}

/** 透视视图：按行字段、可选列字段与汇总字段聚合记录，供交叉表直接渲染。 */
export function buildBitablePivot(
  table: BitableTable,
  records: BitableRecord[],
  view?: Pick<
    BitableView,
    'pivotRowFieldId' | 'pivotColumnFieldId' | 'pivotValueFieldId' | 'pivotAggregation'
  > | null,
  doc?: BitableDoc,
): BitablePivotResult {
  const empty: BitablePivotResult = {
    rowFieldId: '',
    aggregation: 'count',
    rows: [],
    columns: [],
    cells: {},
    rowTotals: {},
    columnTotals: {},
    grandTotal: 0,
  }
  const rowField =
    table.fields.find((field) => field.id === view?.pivotRowFieldId) ??
    table.fields.find((field) => field.type === 'single_select') ??
    table.fields[0]
  if (!rowField) return empty
  const columnField = table.fields.find((field) => field.id === view?.pivotColumnFieldId)
  const valueField = table.fields.find(
    (field) =>
      field.id === view?.pivotValueFieldId && (field.type === 'number' || field.type === 'rollup'),
  )
  let aggregation: BitablePivotAggregation = isPivotAggregation(view?.pivotAggregation)
    ? view.pivotAggregation
    : valueField
      ? 'sum'
      : 'count'
  if (aggregation !== 'count' && !valueField) aggregation = 'count'
  const allColumnKey = '__all__'
  const rowKeySet = new Set<string>()
  const columnKeySet = new Set<string>()
  const cellValues = new Map<string, Map<string, number[]>>()
  const rowValues = new Map<string, number[]>()
  const columnValues = new Map<string, number[]>()
  const allValues: number[] = []
  const addToMap = (map: Map<string, number[]>, key: string, value: number): void => {
    const list = map.get(key)
    if (list) list.push(value)
    else map.set(key, [value])
  }
  for (const record of records) {
    const rowKey = bitableResolvedText(table, rowField, record, doc).trim()
    const columnKey = columnField
      ? bitableResolvedText(table, columnField, record, doc).trim()
      : allColumnKey
    rowKeySet.add(rowKey)
    if (columnField) columnKeySet.add(columnKey)
    let contribution: number | undefined
    if (aggregation === 'count') {
      contribution = 1
    } else if (valueField) {
      contribution = bitableNumberValue(table, valueField, record, doc)
    }
    if (contribution === undefined) continue
    let rowBuckets = cellValues.get(rowKey)
    if (!rowBuckets) {
      rowBuckets = new Map()
      cellValues.set(rowKey, rowBuckets)
    }
    const bucket = rowBuckets.get(columnKey)
    if (bucket) bucket.push(contribution)
    else rowBuckets.set(columnKey, [contribution])
    addToMap(rowValues, rowKey, contribution)
    addToMap(columnValues, columnKey, contribution)
    allValues.push(contribution)
  }
  const rows = orderedPivotKeys(rowKeySet, rowField)
  const columns = columnField
    ? orderedPivotKeys(columnKeySet, columnField)
    : rows.length > 0
      ? [allColumnKey]
      : []
  const cells: Record<string, Record<string, number>> = {}
  const rowTotals: Record<string, number> = {}
  const columnTotals: Record<string, number> = {}
  for (const rowKey of rows) {
    cells[rowKey] = {}
    for (const columnKey of columns) {
      cells[rowKey]![columnKey] = aggregatePivotValues(
        cellValues.get(rowKey)?.get(columnKey) ?? [],
        aggregation,
      )
    }
    rowTotals[rowKey] = aggregatePivotValues(rowValues.get(rowKey) ?? [], aggregation)
  }
  for (const columnKey of columns) {
    columnTotals[columnKey] = aggregatePivotValues(columnValues.get(columnKey) ?? [], aggregation)
  }
  return {
    rowFieldId: rowField.id,
    ...(columnField ? { columnFieldId: columnField.id } : {}),
    ...(valueField ? { valueFieldId: valueField.id } : {}),
    aggregation,
    rows,
    columns,
    cells,
    rowTotals,
    columnTotals,
    grandTotal: aggregatePivotValues(allValues, aggregation),
  }
}

/** 仪表盘视图：按组件配置计算指标卡数值与分组图表切片，只统计当前筛选后的记录。 */
export function buildBitableDashboard(
  table: BitableTable,
  records: BitableRecord[],
  view?: Pick<BitableView, 'dashboardWidgets'> | null,
  doc?: BitableDoc,
): BitableDashboardWidgetResult[] {
  const widgets =
    view?.dashboardWidgets === undefined
      ? defaultDashboardWidgets(table.fields)
      : sanitizeDashboardWidgets(view.dashboardWidgets, table.fields)
  return widgets.map((widget) => {
    if (widget.chart === 'text') {
      return { widget, value: 0, slices: [] }
    }
    const valueField = widget.valueFieldId
      ? table.fields.find(
          (field) =>
            field.id === widget.valueFieldId &&
            (field.type === 'number' || field.type === 'rollup'),
        )
      : undefined
    if (widget.chart === 'kpi') {
      if (widget.aggregation === 'count') {
        return { widget, value: records.length, slices: [] }
      }
      const values: number[] = []
      if (valueField) {
        for (const record of records) {
          const value = bitableNumberValue(table, valueField, record, doc)
          if (value !== undefined) values.push(value)
        }
      }
      return {
        widget,
        value: aggregatePivotValues(values, widget.aggregation),
        slices: [],
      }
    }
    const groupField = widget.groupBy
      ? table.fields.find((field) => field.id === widget.groupBy && isGroupableField(field))
      : undefined
    if (!groupField) return { widget, value: 0, slices: [] }
    const buckets = new Map<string, number[]>()
    for (const record of records) {
      let keys: string[]
      if (groupField.type === 'multi_select' || groupField.type === 'person') {
        const raw = resolveBitableFieldValue(table, groupField, record, new Set(), doc)
        const values = Array.isArray(raw)
          ? raw.filter((item): item is string => typeof item === 'string' && !!item.trim())
          : []
        keys = values.length > 0 ? values : ['']
      } else if (groupField.type === 'checkbox') {
        keys = [
          resolveBitableFieldValue(table, groupField, record, new Set(), doc) === true
            ? 'true'
            : 'false',
        ]
      } else {
        keys = [bitableResolvedText(table, groupField, record, doc).trim()]
      }
      let contribution: number | undefined
      if (widget.aggregation === 'count') contribution = 1
      else if (valueField) contribution = bitableNumberValue(table, valueField, record, doc)
      if (contribution === undefined) continue
      for (const key of keys) {
        const list = buckets.get(key)
        if (list) list.push(contribution)
        else buckets.set(key, [contribution])
      }
    }
    const slices = Array.from(buckets.entries())
      .map(([key, values]) => ({ key, value: aggregatePivotValues(values, widget.aggregation) }))
      .sort((a, b) => b.value - a.value)
    return { widget, value: 0, slices }
  })
}

function parseDateMs(value: string): number | undefined {
  const text = value.trim()
  if (!text) return undefined
  const parsed = Date.parse(text)
  return Number.isFinite(parsed) ? parsed : undefined
}

function formatBitableCalendarDateKey(ms: number): string {
  const date = new Date(ms)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** 日历视图：按日期字段把记录挂到对应日期，标题字段可单独配置。 */
export function buildBitableCalendar(
  table: BitableTable,
  records: BitableRecord[],
  view?: Pick<BitableView, 'calendarDateFieldId' | 'calendarTitleFieldId'> | null,
  doc?: BitableDoc,
): BitableCalendarResult {
  const defaults = defaultCalendarFields(table.fields)
  const dateField =
    table.fields.find((field) => field.type === 'date' && field.id === view?.calendarDateFieldId) ??
    table.fields.find((field) => field.type === 'date' && field.id === defaults.dateFieldId) ??
    table.fields.find((field) => field.type === 'date')
  const titleField =
    table.fields.find((field) => field.id === view?.calendarTitleFieldId) ??
    table.fields.find((field) => field.id === defaults.titleFieldId)
  if (!dateField) {
    return { ...(titleField ? { titleFieldId: titleField.id } : {}), items: [] }
  }
  const items: BitableCalendarItem[] = []
  for (const record of records) {
    const rawDate = bitableResolvedText(table, dateField, record, doc).trim()
    const ms = parseDateMs(rawDate)
    if (ms === undefined) continue
    const rawTitle = titleField
      ? bitableResolvedText(table, titleField, record, doc).trim().slice(0, 80)
      : ''
    items.push({
      recordId: record.id,
      title: rawTitle || bitableRecordTitle(table, record, doc),
      date: formatBitableCalendarDateKey(ms),
      ms,
    })
  }
  items.sort((a, b) => a.ms - b.ms || a.recordId.localeCompare(b.recordId))
  return {
    dateFieldId: dateField.id,
    ...(titleField ? { titleFieldId: titleField.id } : {}),
    items,
  }
}

/** 甘特视图：按开始/结束日期字段生成时间轴条目与统一时间范围。 */
export function buildBitableGantt(
  table: BitableTable,
  records: BitableRecord[],
  view?: Pick<BitableView, 'startFieldId' | 'endFieldId'> | null,
  doc?: BitableDoc,
): BitableGanttResult {
  const dateFields = table.fields.filter((field) => field.type === 'date')
  const defaults = defaultGanttFields(table.fields)
  const startField =
    dateFields.find((field) => field.id === view?.startFieldId) ??
    dateFields.find((field) => field.id === defaults.startFieldId) ??
    dateFields[0]
  const endField =
    dateFields.find((field) => field.id === view?.endFieldId) ??
    dateFields.find((field) => field.id === defaults.endFieldId) ??
    startField
  if (!startField) {
    return { items: [], minMs: 0, maxMs: 24 * 60 * 60 * 1000 }
  }
  const dayMs = 24 * 60 * 60 * 1000
  const items: BitableGanttItem[] = records.map((record) => {
    const startText = bitableResolvedText(table, startField, record, doc)
    const endText =
      endField && endField.id !== startField.id
        ? bitableResolvedText(table, endField, record, doc)
        : startText
    let startMs = parseDateMs(startText)
    let endMs = parseDateMs(endText)
    if (startMs === undefined && endMs !== undefined) startMs = endMs
    if (endMs === undefined && startMs !== undefined) endMs = startMs
    if (startMs !== undefined && endMs !== undefined && endMs < startMs) {
      ;[startMs, endMs] = [endMs, startMs]
    }
    return {
      recordId: record.id,
      title: bitableRecordTitle(table, record, doc),
      start: startText,
      end: endText,
      ...(startMs !== undefined ? { startMs } : {}),
      ...(endMs !== undefined ? { endMs } : {}),
    }
  })
  const valid = items.filter(
    (item): item is BitableGanttItem & { startMs: number; endMs: number } =>
      item.startMs !== undefined && item.endMs !== undefined,
  )
  if (valid.length === 0) {
    return {
      startFieldId: startField.id,
      ...(endField ? { endFieldId: endField.id } : {}),
      items,
      minMs: 0,
      maxMs: dayMs,
    }
  }
  const minMs = Math.min(...valid.map((item) => item.startMs))
  const rawMax = Math.max(...valid.map((item) => item.endMs))
  return {
    startFieldId: startField.id,
    ...(endField ? { endFieldId: endField.id } : {}),
    items,
    minMs,
    maxMs: rawMax > minMs ? rawMax : minMs + dayMs,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
