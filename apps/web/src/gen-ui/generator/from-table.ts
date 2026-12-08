// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 表结构 → CrudSpec 生成器（纯函数，零 DB、零网络）
 *
 * 输入形状对齐 apps/api/src/routes/gen-table.ts 读出的 information_schema 列元数据：
 *   information_schema.columns → { column_name, data_type, is_nullable, column_default, column_comment }
 * 所以接线上只需要把那个接口的返回值映射成 TableMeta，不需要另建第二份元数据源。
 *
 * 生成物是"待审"的：i18n key 一律用 fallback 兜底（真实语言包里还没有这些键），
 * validate.ts 会把它们全部列成 warning —— 这正是"生成 → 审 → 补翻译"的工作流。
 */

import type {
  SpecColumn,
  SpecFilter,
  SpecFormField,
  SpecLabel,
  CrudSpecInput,
} from '../spec/schema'
import type { CapabilityDef } from '../spec/capabilities'
import { parseStaticDefault, type StaticDefault } from './defaults'

export interface TableColumnMeta {
  name: string
  /** information_schema.columns.data_type，如 'character varying' / 'timestamp with time zone' */
  dataType: string
  nullable: boolean
  defaultValue?: string | null
  comment?: string | null
  isPrimaryKey?: boolean
  /** 枚举候选值（来自 pg enum 或 COMMENT 约定），有值时生成 select/tabs */
  enumValues?: string[]
  /** 枚举值 → 展示文案（字典 label；缺省用值本身） */
  enumLabels?: Record<string, string>
  /** gen-table 的 is_list：false 表示不进列表（默认 true） */
  listVisible?: boolean
  /** gen-table 的 is_edit：false 表示不进表单（默认 true） */
  formVisible?: boolean
  /** gen-table 的 is_query：true 表示可作为筛选条件 */
  queryable?: boolean
}

export interface TableMeta {
  tableName: string
  comment?: string | null
  columns: TableColumnMeta[]
}

export interface GenerateOptions {
  /** 能力 ID 前缀，缺省 admin.<businessName> */
  prefix?: string
  /** 接口基路径，如 /api/admin/carousel（缺省由表名推导） */
  apiBase?: string
  /** 权限点 */
  permission?: string
  /** 每页条数 */
  pageSize?: number
  /** 只读保护：只生成列表能力，不生成 create/update/delete */
  readOnly?: boolean
}

export interface GeneratedPage {
  spec: CrudSpecInput
  /** 与 spec 配套的能力定义，调用方注册进 capabilities 后 spec 才可通过校验 */
  capabilities: CapabilityDef[]
  /** 生成过程中做的判断，便于人审 */
  notes: string[]
  /** 被跳过的列及原因 */
  skipped: Array<{ column: string; reason: string }>
}

/** 这些列不进列表/表单：审计字段与主键 */
const AUDIT_COLUMNS = new Set([
  'id',
  'created_at',
  'updated_at',
  'deleted_at',
  'created_by',
  'updated_by',
  'tenant_id',
  'version',
  'is_deleted',
])

/** status / type / state 这类列优先渲染成徽标 */
const BADGE_HINTS = ['status', 'state', 'type', 'kind', 'level', 'category']

function snakeToCamel(input: string): string {
  const pascal = input
    .split('_')
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join('')
  return pascal.charAt(0).toLowerCase() + pascal.slice(1)
}

function humanize(name: string): string {
  return name.split('_').filter(Boolean).join(' ')
}

function isBoolType(dataType: string): boolean {
  return dataType.toLowerCase().includes('bool')
}

function isNumberType(dataType: string): boolean {
  const t = dataType.toLowerCase()
  return (
    t.includes('int') ||
    t.includes('numeric') ||
    t.includes('decimal') ||
    t.includes('double') ||
    t.includes('real') ||
    t.includes('float')
  )
}

function isDateType(dataType: string): boolean {
  const t = dataType.toLowerCase()
  return t.includes('timestamp') || t.includes('date') || t.includes('time')
}

function isTimestampType(dataType: string): boolean {
  return dataType.toLowerCase().includes('timestamp')
}

/** 纯 time / time with time zone；timestamp 不在此列 */
function isTimeType(dataType: string): boolean {
  const t = dataType.toLowerCase()
  return t.includes('time') && !t.includes('timestamp')
}

/**
 * date/datetime/time 控件只接受特定格式；PG 默认值可能是带类型后缀的字面量，直接塞进 input 会静默变空。
 * 这里只做「能安全落进控件」的格式转换，不做时区换算：
 * - `2026-01-01` → `2026-01-01`（date）/ `2026-01-01T00:00`（datetime）
 * - `2026-01-01 08:30[:00]` → `2026-01-01T08:30`（秒不被 datetime-local 默认步长接收）
 * - `08:30[:00]` → `08:30[:00]`（time 控件 step=1，保留秒）
 * - 带 +00/Z/时区偏移的 timestamp 不猜本地时间，返回 undefined 并留一条 notes。
 */
function toDateTimeInput(value: string): string | undefined {
  const match = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?)?$/.exec(
    value.trim(),
  )
  if (!match) return undefined
  return `${match[1]}T${match[2] ?? '00:00'}`
}

function toTimeInput(value: string): string | undefined {
  const match = /^(\d{2}:\d{2})(?::(\d{2})(?:\.\d+)?)?$/.exec(value.trim())
  if (!match) return undefined
  return match[2] ? `${match[1]}:${match[2]}` : match[1]
}

function toDateInput(value: string): string | undefined {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim())
  return match?.[1]
}

function normalizeDefaultForKind(value: StaticDefault, kind: SpecFormField['kind']): StaticDefault {
  if (typeof value !== 'string') return value
  if (kind === 'datetime') return toDateTimeInput(value)
  if (kind === 'time') return toTimeInput(value)
  if (kind === 'date') return toDateInput(value)
  return value
}

function isJsonType(dataType: string): boolean {
  return dataType.toLowerCase().includes('json')
}

function isLongText(dataType: string): boolean {
  return dataType.toLowerCase().includes('text')
}

function formatOf(column: TableColumnMeta): SpecColumn['format'] {
  if (isBoolType(column.dataType)) return 'boolean'
  if (column.enumValues && column.enumValues.length > 0) return 'badge'
  if (isJsonType(column.dataType)) return 'code'
  if (isTimestampType(column.dataType)) return 'datetime'
  if (isTimeType(column.dataType)) return 'time'
  if (isDateType(column.dataType)) return 'date'
  if (isNumberType(column.dataType)) return 'number'
  const badgeHint = BADGE_HINTS.some((hint) => column.name.includes(hint))
  const commentHint = Boolean(column.comment && /状态|类型|类别|分类/.test(column.comment))
  if (badgeHint || commentHint) return 'badge'
  if (isLongText(column.dataType)) return 'truncate'
  return 'text'
}

function kindOf(column: TableColumnMeta): SpecFormField['kind'] {
  if (isBoolType(column.dataType)) return 'boolean'
  if (isJsonType(column.dataType)) return 'json'
  if (column.enumValues && column.enumValues.length > 0) return 'select'
  if (isTimestampType(column.dataType)) return 'datetime'
  if (isTimeType(column.dataType)) return 'time'
  if (isDateType(column.dataType)) return 'date'
  if (isNumberType(column.dataType)) return 'number'
  if (isLongText(column.dataType)) return 'textarea'
  return 'text'
}

function labelFor(prefix: string, field: string, comment?: string | null): SpecLabel {
  return {
    key: `${prefix}.cols.${field}`,
    fallback: (comment ?? '').trim() || humanize(field),
  }
}

function optionLabel(prefix: string, column: string, value: string, label?: string): SpecLabel {
  const slug = value.replace(/[^A-Za-z0-9_]/g, '_') || 'value'
  return { key: `${prefix}.opts.${column}.${slug}`, fallback: (label ?? value).trim() || value }
}

export function generateCrudSpec(table: TableMeta, options: GenerateOptions = {}): GeneratedPage {
  const notes: string[] = []
  const skipped: Array<{ column: string; reason: string }> = []

  const segments = table.tableName.split('_').filter(Boolean)
  const businessRaw = segments.length > 1 ? segments.slice(1).join('_') : table.tableName
  const businessName = snakeToCamel(businessRaw)
  const prefix = options.prefix ?? `admin.${businessName}`
  const apiBase = options.apiBase ?? `/api/admin/${businessRaw.replaceAll('_', '-')}`
  const permission = options.permission ?? `admin:${businessRaw.replaceAll('_', '-')}:manage`

  const visibleColumns: TableColumnMeta[] = []
  for (const column of table.columns) {
    if (column.isPrimaryKey) {
      skipped.push({ column: column.name, reason: '主键（值由接口返回，不参与列表/表单）' })
      continue
    }
    if (AUDIT_COLUMNS.has(column.name)) {
      skipped.push({ column: column.name, reason: '审计字段' })
      continue
    }
    visibleColumns.push(column)
  }

  if (visibleColumns.length === 0) {
    throw new Error(`表 ${table.tableName} 没有可用于列表/表单的业务列`)
  }

  const listColumns = visibleColumns.filter((column) => column.listVisible !== false)
  const formColumns = visibleColumns.filter((column) => column.formVisible !== false)
  if (listColumns.length === 0)
    throw new Error(`表 ${table.tableName} 没有可列表展示的列（is_list 全为 0）`)
  if (formColumns.length === 0)
    throw new Error(`表 ${table.tableName} 没有可编辑的列（is_edit 全为 0）`)

  const sortColumn = table.columns.find((column) => /sort|order|weight|priority/.test(column.name))

  const columns: SpecColumn[] = listColumns.map((column) => ({
    key: column.name,
    label: labelFor(prefix, column.name, column.comment),
    format: formatOf(column),
    align: isNumberType(column.dataType) ? 'right' : 'left',
    sortable: Boolean(sortColumn && column.name === sortColumn.name),
    valueLabels: column.enumValues
      ? Object.fromEntries(
          column.enumValues.map((value) => [
            value,
            optionLabel(prefix, column.name, value, column.enumLabels?.[value]),
          ]),
        )
      : isBoolType(column.dataType)
        ? {
            true: { key: `${prefix}.yes`, fallback: '是' },
            false: { key: `${prefix}.no`, fallback: '否' },
          }
        : undefined,
  }))

  const dateDefaultsWithoutFormValue: string[] = []
  const fields: SpecFormField[] = formColumns.map((column) => {
    const kind = kindOf(column)
    const staticDefault = parseStaticDefault(column.defaultValue, column.dataType)
    const formDefault = normalizeDefaultForKind(staticDefault, kind)
    if (
      typeof staticDefault === 'string' &&
      (kind === 'date' || kind === 'datetime' || kind === 'time') &&
      formDefault === undefined
    ) {
      dateDefaultsWithoutFormValue.push(column.name)
    }
    const defaultFitsEnum =
      formDefault === undefined ||
      !column.enumValues ||
      typeof formDefault !== 'string' ||
      column.enumValues.includes(formDefault)
    return {
      key: column.name,
      label: labelFor(prefix, column.name, column.comment),
      kind,
      required:
        !column.nullable &&
        (column.defaultValue === null || column.defaultValue === undefined) &&
        !column.isPrimaryKey,
      placeholder: column.comment
        ? { key: `${prefix}.ph.${column.name}`, fallback: column.comment }
        : undefined,
      options: column.enumValues?.map((value) => ({
        value,
        label: optionLabel(prefix, column.name, value, column.enumLabels?.[value]),
      })),
      defaultValue: defaultFitsEnum ? formDefault : undefined,
      mono: isJsonType(column.dataType),
      colSpan: kind === 'textarea' || kind === 'json' ? 2 : 1,
    }
  })

  const expressionDefaults = formColumns.filter(
    (column) =>
      column.defaultValue !== null &&
      column.defaultValue !== undefined &&
      parseStaticDefault(column.defaultValue, column.dataType) === undefined,
  )
  if (expressionDefaults.length > 0) {
    notes.push(
      `以下列默认值由数据库表达式生成，表单不预填：${expressionDefaults.map((column) => column.name).join('、')}`,
    )
  }
  if (dateDefaultsWithoutFormValue.length > 0) {
    notes.push(
      `以下日期/时间默认值带时区或格式无法安全落入表单控件，已跳过预填：${dateDefaultsWithoutFormValue.join('、')}`,
    )
  }

  // 有枚举值的列生成 tabs 筛选；否则退化成可搜索列的 search 筛选
  const filters: SpecFilter[] = []
  const enumColumn = listColumns.find(
    (column) => column.enumValues && column.enumValues.length > 0 && column.enumValues.length <= 8,
  )
  if (enumColumn?.enumValues) {
    filters.push({
      key: enumColumn.name,
      param: enumColumn.name,
      kind: 'tabs',
      scope: 'client',
      allLabel: { key: `${prefix}.all`, fallback: '全部' },
      options: enumColumn.enumValues.map((value) => ({
        value,
        label: optionLabel(prefix, enumColumn.name, value, enumColumn.enumLabels?.[value]),
      })),
    })
    notes.push(`筛选器取自枚举列 ${enumColumn.name}（${enumColumn.enumValues.length} 个值）`)
  } else {
    const searchColumn = listColumns.find(
      (column) =>
        column.queryable &&
        (isLongText(column.dataType) ||
          column.dataType.includes('char') ||
          column.dataType.includes('text')),
    )
    if (searchColumn) {
      filters.push({
        key: searchColumn.name,
        param: searchColumn.name,
        kind: 'search',
        scope: 'client',
        placeholder: labelFor(prefix, searchColumn.name, searchColumn.comment),
      })
      notes.push(`筛选器取自 is_query 列 ${searchColumn.name}（全文包含匹配）`)
    } else {
      notes.push('未发现枚举列或 is_query 列，未生成筛选器')
    }
  }

  const capabilities: CapabilityDef[] = [
    {
      id: `${prefix}.list`,
      description: `${table.comment ?? table.tableName} 列表`,
      method: 'GET',
      pathTemplate: apiBase,
      permission,
    },
  ]
  if (!options.readOnly) {
    capabilities.push(
      {
        id: `${prefix}.create`,
        description: `${table.comment ?? table.tableName} 新建`,
        method: 'POST',
        pathTemplate: apiBase,
        permission,
      },
      {
        id: `${prefix}.update`,
        description: `${table.comment ?? table.tableName} 更新`,
        method: 'PATCH',
        pathTemplate: `${apiBase}/:id`,
        permission,
      },
      {
        id: `${prefix}.delete`,
        description: `${table.comment ?? table.tableName} 删除`,
        method: 'DELETE',
        pathTemplate: `${apiBase}/:id`,
        permission,
      },
    )
  } else {
    notes.push('已开启只读保护：仅生成列表能力，不生成新建/编辑/删除')
  }

  if (sortColumn) notes.push(`排序列 ${sortColumn.name}（列表允许排序）`)

  const spec: CrudSpecInput = {
    version: '1.0',
    id: prefix,
    primaryKey: table.columns.find((column) => column.isPrimaryKey)?.name ?? 'id',
    title: {
      key: `${prefix}.title`,
      fallback: (table.comment ?? '').trim() || humanize(businessRaw),
    },
    subtitle: undefined,
    permission,
    list: { capability: `${prefix}.list` },
    columns,
    filters,
    form: {
      createTitle: {
        key: `${prefix}.createTitle`,
        fallback: `新建${table.comment ?? humanize(businessRaw)}`,
      },
      editTitle: {
        key: `${prefix}.editTitle`,
        fallback: `编辑${table.comment ?? humanize(businessRaw)}`,
      },
      submit: { key: `${prefix}.submit`, fallback: '保存' },
      fields,
    },
    actions: options.readOnly
      ? []
      : [
          {
            id: 'create',
            label: { key: `${prefix}.create`, fallback: '新建' },
            capability: `${prefix}.create`,
          },
          {
            id: 'update',
            label: { key: `${prefix}.edit`, fallback: '编辑' },
            capability: `${prefix}.update`,
          },
          {
            id: 'delete',
            label: { key: `${prefix}.delete`, fallback: '删除' },
            capability: `${prefix}.delete`,
            confirm: { key: `${prefix}.deleteConfirm`, fallback: '确认删除该记录？' },
          },
        ],
    texts: {
      loading: { key: `${prefix}.loading`, fallback: '加载中...' },
      empty: { key: `${prefix}.empty`, fallback: '暂无数据' },
      error: { key: `${prefix}.error`, fallback: '加载失败' },
      create: { key: `${prefix}.create`, fallback: '新建' },
      actions: { key: `${prefix}.actions`, fallback: '操作' },
    },
    pagination: { mode: 'client', pageSize: options.pageSize ?? 20 },
  }

  return { spec, capabilities, notes, skipped }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
