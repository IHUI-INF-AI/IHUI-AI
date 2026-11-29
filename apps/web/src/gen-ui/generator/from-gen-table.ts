// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * gen-table 返回结构 → TableMeta 适配层
 *
 * 数据形状取自 apps/api/src/routes/gen-table.ts：
 *   POST /api/gen-table/import          → { tableId, tableName, columnCount }
 *   GET  /api/gen-table/tables/:id      → { table: genTableRow, columns: genTableColumn[] }
 *   gen_table_column 关键字段：columnName / columnComment / columnType(短类型) /
 *                              isPk / isRequired / isList / isEdit / isQuery(均为 '0'|'1')
 *
 * 这一层刻意只做字段翻译，不做任何业务判断（判断在 from-table.ts）。
 */

import {
  generateCrudSpec,
  type GenerateOptions,
  type GeneratedPage,
  type TableMeta,
} from './from-table'

export interface GenTableColumnPayload {
  columnName: string
  columnComment?: string | null
  /** 短类型：varchar / int4 / int8 / bool / timestamptz / jsonb / numeric / text / uuid */
  columnType: string
  isPk?: string
  isRequired?: string
  isList?: string
  isEdit?: string
  isQuery?: string
  htmlType?: string
  /** 关联字典类型；提供 dictionaries 时映射成 enumValues */
  dictType?: string
  /** information_schema.columns.column_default（SQL 表达式，生成器只取静态字面量） */
  columnDefault?: string | null
  /** 真实列可空性；gen_table_column.isRequired 是导入时的表单必填口径 */
  isNullable?: boolean | null
  /** information_schema.columns.data_type，例如 character varying / numeric / timestamp with time zone */
  actualDataType?: string | null
  /** varchar/char 的最大长度 */
  characterMaximumLength?: number | null
  /** numeric/decimal 的精度与小数位 */
  numericPrecision?: number | null
  numericScale?: number | null
  sort?: number
}

/** 字典候选值：兼容旧版 string[] 与新版 { value, label }[] */
export type DictionaryEntry = string | { value: string; label?: string }

export interface GenTablePayload {
  table: {
    tableName: string
    tableComment?: string | null
    className?: string
    moduleName?: string
    businessName?: string
  }
  columns: GenTableColumnPayload[]
  /** 按表结构命中的字典，dict_type → 候选值；由 API 详情接口返回 */
  dictionaries?: DictionaryMap
  /** 表级只读保护；为 true 时只生成列表能力 */
  readOnly?: boolean
}

/** 字典表（sys_dict_data）映射：dict_type → 候选值。缺省时不生成枚举控件 */
export type DictionaryMap = Record<string, DictionaryEntry[]>

function normalizeDictionary(entries: DictionaryEntry[] | undefined): {
  values: string[]
  labels: Record<string, string>
} {
  const values: string[] = []
  const labels: Record<string, string> = {}
  for (const entry of entries ?? []) {
    const value = typeof entry === 'string' ? entry : entry.value
    if (!value) continue
    if (!values.includes(value)) values.push(value)
    const label = typeof entry === 'string' ? undefined : entry.label
    if (label) labels[value] = label
  }
  return { values, labels }
}

export interface GenerateFromGenTableOptions extends GenerateOptions {
  dictionaries?: DictionaryMap
  /**
   * true：产出指向通用数据接口的能力（gen.<table>.list/create/update/delete → /api/gen-data/<table>）。
   * 这是「不写后端也能跑」的开关；false 时仍按 admin.<business> 生成，需要自己实现接口。
   */
  generic?: boolean
}

/** '0'|'1' 字符串 → 布尔；缺省按 true（未标注视为可见） */
function flag(value: string | undefined, fallback = true): boolean {
  if (value === undefined) return fallback
  return value !== '0'
}

export function tableMetaFromGenTable(
  payload: GenTablePayload,
  dictionaries: DictionaryMap = {},
): TableMeta {
  const tableName = payload.table?.tableName
  if (!tableName) throw new Error('gen-table 记录缺少 tableName')

  return {
    tableName,
    comment: payload.table.tableComment ?? null,
    columns: payload.columns.map((column) => {
      const dict = normalizeDictionary(
        column.dictType ? dictionaries[column.dictType] : undefined,
      )
      return {
        name: column.columnName,
        dataType: column.columnType,
        nullable: column.isRequired !== '1',
        defaultValue: column.columnDefault ?? null,
        comment: column.columnComment ?? null,
        isPrimaryKey: column.isPk === '1',
        listVisible: flag(column.isList),
        formVisible: flag(column.isEdit),
        queryable: column.isQuery === '1',
        enumValues: dict.values.length > 0 ? dict.values : undefined,
        enumLabels: Object.keys(dict.labels).length > 0 ? dict.labels : undefined,
      }
    }),
  }
}

/** sys_carousel → carousel，用于推导默认 apiBase */
function stripModulePrefix(tableName: string): string {
  const segments = tableName.split('_').filter(Boolean)
  return segments.length > 1 ? segments.slice(1).join('_') : tableName
}

/** 审计列不进表单：它们由数据库/审计钩子维护，让用户填只会制造脏数据 */
const AUDIT_COLUMNS = new Set([
  'created_at',
  'updated_at',
  'create_time',
  'update_time',
  'create_by',
  'update_by',
  'deleted_at',
  'deleted',
])

/** 单行化注释，避免把换行带进提示词/表格 */
function oneLine(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim()
}

/**
 * gen_table 结构 → 给模型看的紧凑表提示。
 *
 * 为什么单独抽出来：AI 生成页最大的翻车点是"字段名编造"。把 PK / NOT NULL / 注释
 * 直接写进提示词，模型有据可依；提示词短，首帧也快。
 */
export function tableHintFromGenTable(
  payload: GenTablePayload,
  dictionaries: DictionaryMap = {},
): string {
  const tableName = payload.table?.tableName
  if (!tableName) throw new Error('gen-table 记录缺少 tableName')

  const columns = payload.columns.map((column) => {
    const flags = [column.isPk === '1' ? 'PK' : '', column.isRequired === '1' ? 'NOT NULL' : '']
      .filter(Boolean)
      .join(', ')
    const comment = oneLine(column.columnComment)
    const dict = normalizeDictionary(
      column.dictType ? dictionaries[column.dictType] : undefined,
    )
    const dictHint =
      dict.values.length > 0
        ? ` {${dict.values
            .map((value) => (dict.labels[value] ? `${value}=${dict.labels[value]}` : value))
            .join(' | ')}}`
        : ''
    return `${column.columnName}:${column.columnType}${flags ? ` [${flags}]` : ''}${comment ? ` // ${comment}` : ''}${dictHint}`
  })
  const tableComment = oneLine(payload.table.tableComment)
  const head = `${tableName}(${columns.join(', ')})`
  return tableComment ? `${head} // ${tableComment}` : head
}

/**
 * 结构 → 需求草稿（用户可改）。
 *
 * 故意把页面 id 固定成 gen.<table>：这样「从表结构生成」和「AI 生成」产出的页面
 * 落到同一个稳定地址，也不会覆盖用户已有的 admin.* 手写页面。
 */
export function requirementFromGenTable(
  payload: GenTablePayload,
  dictionaries: DictionaryMap = {},
): string {
  const tableName = payload.table?.tableName
  if (!tableName) throw new Error('gen-table 记录缺少 tableName')

  const tableComment = oneLine(payload.table.tableComment) || tableName
  const primaryKey =
    payload.columns.find((column) => column.isPk === '1')?.columnName ?? 'id'

  const shown = payload.columns
    .filter((column) => column.isPk !== '1' && column.isList !== '0')
    .map((column) => {
      const comment = oneLine(column.columnComment)
      return comment ? `${column.columnName}（${comment}）` : column.columnName
    })

  const editable = payload.columns
    .filter(
      (column) =>
        column.isPk !== '1' &&
        column.isEdit !== '0' &&
        !AUDIT_COLUMNS.has(column.columnName),
    )
    .map((column) => {
      const comment = oneLine(column.columnComment)
      const required = column.isRequired === '1' ? '必填' : ''
      const dict = normalizeDictionary(
        column.dictType ? dictionaries[column.dictType] : undefined,
      )
      const dictNote =
        dict.values.length > 0
          ? `可选值：${dict.values
              .map((value) => (dict.labels[value] ? `${value}=${dict.labels[value]}` : value))
              .join('/')}`
          : ''
      const note = [comment, required, dictNote].filter(Boolean).join('，')
      return note ? `${column.columnName}（${note}）` : column.columnName
    })

  return [
    `为「${tableComment}」生成后台管理页（表 ${tableName}，主键 ${primaryKey}）。`,
    `页面 id 使用 gen.${tableName}；能力使用 gen.${tableName}.list/create/update/delete（表已在 gen_table 中导入）。`,
    shown.length > 0 ? `列表展示：${shown.join('、')}。` : '',
    editable.length > 0 ? `表单字段：${editable.join('、')}。` : '',
    '允许新建、编辑、删除，删除需二次确认。',
  ]
    .filter(Boolean)
    .join('\n')
}


export function generateFromGenTable(
  payload: GenTablePayload,
  options: GenerateFromGenTableOptions = {},
): GeneratedPage {
  const dictionaries: DictionaryMap = { ...(payload.dictionaries ?? {}), ...(options.dictionaries ?? {}) }
  const { generic, ...generateOptions } = options
  const meta = tableMetaFromGenTable(payload, dictionaries)

  const genericBase = `/api/gen-data/${meta.tableName}`
  const specOptions: GenerateOptions = { ...generateOptions }
  if (!specOptions.prefix && generic) specOptions.prefix = `gen.${meta.tableName}`
  if (!specOptions.apiBase) {
    specOptions.apiBase = generic
      ? genericBase
      : `/api/admin/${stripModulePrefix(meta.tableName).replaceAll('_', '-')}`
  }
  if (!specOptions.permission && generic) specOptions.permission = 'admin:gen-data:manage'
  if (payload.readOnly) specOptions.readOnly = true

  const generated = generateCrudSpec(meta, specOptions)
  if (generic) {
    generated.notes.push('通用能力模式：接口指向 /api/gen-data/<table>，表未导入 gen_table 时返回 404')
  }

  const unresolvedDicts = Array.from(
    new Set(
      payload.columns
        .filter((column) => column.dictType && !dictionaries[column.dictType])
        .map((column) => column.dictType as string),
    ),
  )

  generated.notes.unshift(
    '输入来自 gen_table/gen_table_column：isRequired→必填，is_list/is_edit→列与表单，is_query→筛选',
  )
  if (unresolvedDicts.length > 0) {
    generated.notes.push(
      `以下字典未提供取值，相关列按普通文本处理：${unresolvedDicts.join('、')}`,
    )
  }
  if (payload.columns.some((column) => column.dictType && dictionaries[column.dictType])) {
    generated.notes.push('dict_type 已映射为枚举：列表渲染 badge，同时生成 tabs 与下拉')
  }
  return generated
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
