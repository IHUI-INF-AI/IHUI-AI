// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI 表结构漂移检查（跨端共享纯函数）。
 *
 * 第二十六轮先在 web 端实现；第三十三轮补后台巡检时抽到 @ihui/shared，
 * 让 API 定时巡检与页面打开时的检查使用同一份判据，避免两边各写一套后漂移。
 *
 * 只做静态结构核对，不执行 SQL、不改 spec：
 * - error：源表列/主键消失、来源表只读但 spec 仍有写能力 → 阻断发布；
 * - warning：新增列、类型族变化、可空性/长度/默认值/字典候选不一致 → 提示不阻断。
 */

export type DriftStatus = 'ok' | 'warning' | 'error' | 'unavailable'

export interface SpecDriftIssue {
  level: 'error' | 'warning'
  code: string
  message: string
  column?: string
}

export interface SpecDriftReport {
  applicable: boolean
  table: string | null
  status: DriftStatus
  blocking: boolean
  /** 仅“结构检查本身不可用”时为 true：管理员确认后可强制发布 */
  overridable?: boolean
  errors: string[]
  warnings: string[]
  issues: SpecDriftIssue[]
  specColumns: number
  tableColumns: number
}

export interface DriftSpecColumnLike {
  key: string
  format: string
}

export interface DriftFormFieldLike {
  key: string
  required: boolean
  maxLength?: number
  defaultValue?: string | number | boolean | null
  options?: ReadonlyArray<{ value: string }>
}

/** CrudSpec 的结构子集：只声明漂移检查真正读取的字段 */
export interface DriftSpecLike {
  list: { capability: string }
  primaryKey: string
  columns: ReadonlyArray<DriftSpecColumnLike>
  form: { fields: ReadonlyArray<DriftFormFieldLike> }
  actions: ReadonlyArray<unknown>
}

export interface DriftTableColumnLike {
  columnName: string
  columnType: string
  dictType?: string | null
  columnDefault?: string | null
  isNullable?: boolean | null
  actualDataType?: string | null
  characterMaximumLength?: number | null
}

/** GenTablePayload 的结构子集：兼容 API 详情接口与本地夹具 */
export interface DriftTablePayloadLike {
  table: { tableName: string }
  columns: ReadonlyArray<DriftTableColumnLike>
  dictionaries?: Record<string, ReadonlyArray<string | { value: string }>>
  readOnly?: boolean
}

export function sourceTableFromSpec(spec: Pick<DriftSpecLike, 'list'>): string | null {
  const match = /^gen\.([a-z][a-z0-9_]{0,62})\.list$/.exec(spec.list.capability)
  return match?.[1] ?? null
}

function typeFamily(sqlType: string): string {
  const type = sqlType.toLowerCase()
  if (/^(bool|boolean)$/.test(type)) return 'boolean'
  if (
    /^(int|int2|int4|int8|integer|bigint|smallint|serial|bigserial|numeric|decimal|real|float|double)/.test(
      type,
    )
  ) {
    return 'number'
  }
  if (/^(date)$/.test(type)) return 'date'
  if (/^(timestamp|timestamptz)/.test(type)) return 'datetime'
  if (/^(time|timetz)/.test(type)) return 'time'
  if (/^(json|jsonb)$/.test(type)) return 'json'
  if (/^(varchar|char|character|text|uuid|citext)/.test(type)) return 'text'
  return 'unknown'
}

function specFamily(format: string): string | null {
  if (format === 'number') return 'number'
  if (format === 'boolean') return 'boolean'
  if (format === 'date') return 'date'
  if (format === 'datetime') return 'datetime'
  if (format === 'time') return 'time'
  if (['text', 'code', 'badge', 'truncate'].includes(format)) return 'text'
  return null
}

/** SQL 默认值里只取静态字面量；now()/nextval/表达式一律视为不可比，避免误报。 */
function staticDefaultLiteral(raw: string | null | undefined): string | null {
  if (!raw) return null
  let value = raw.trim()
  value = value
    .replace(/\s*::\s*[A-Za-z_][A-Za-z0-9_ ]*(?:\s*\[\s*\])?(?:\s*\([^)]*\))?\s*$/, '')
    .trim()
  if (value.startsWith("'") && value.endsWith("'") && value.length >= 2) {
    value = value.slice(1, -1).replace(/''/g, "'")
  }
  if (!value || /^(now|current_|nextval|uuid_generate|gen_random)/i.test(value)) return null
  return value.toLowerCase()
}

function specDefaultValue(value: unknown): string | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (typeof value === 'number') return String(value).toLowerCase()
  if (typeof value === 'string') return value.trim().toLowerCase() || null
  return null
}

function dictionaryValues(
  options: ReadonlyArray<string | { value: string }> | undefined,
): string[] {
  return (options ?? [])
    .map((option) => (typeof option === 'string' ? option : option.value))
    .filter((value): value is string => Boolean(value))
}

function formatValueList(values: string[], limit = 4): string {
  const head = values.slice(0, limit).join('/')
  return values.length > limit ? `${head} 等 ${values.length} 个` : head
}

function finish(
  table: string,
  applicable: boolean,
  issues: SpecDriftIssue[],
  specColumns: number,
  tableColumns: number,
): SpecDriftReport {
  const errors = issues.filter((item) => item.level === 'error').map((item) => item.message)
  const warnings = issues.filter((item) => item.level === 'warning').map((item) => item.message)
  return {
    applicable,
    table,
    status: errors.length > 0 ? 'error' : warnings.length > 0 ? 'warning' : 'ok',
    blocking: errors.length > 0,
    overridable: false,
    errors,
    warnings,
    issues,
    specColumns,
    tableColumns,
  }
}

export function checkSpecDrift(
  spec: DriftSpecLike,
  payload: DriftTablePayloadLike | null,
): SpecDriftReport {
  const table = sourceTableFromSpec(spec)
  if (!table) {
    return finish('', false, [], spec.columns.length, 0)
  }
  if (!payload) {
    return {
      ...finish(table, true, [], spec.columns.length, 0),
      status: 'unavailable',
      warnings: ['未能读取来源表结构，发布前请重试检查。'],
      issues: [
        {
          level: 'warning',
          code: 'source_unavailable',
          message: '未能读取来源表结构，发布前请重试检查。',
        },
      ],
    }
  }

  const issues: SpecDriftIssue[] = []
  const tableColumns = payload.columns ?? []
  const columnMap = new Map(tableColumns.map((column) => [column.columnName, column]))
  const specColumnNames = new Set(spec.columns.map((column) => column.key))
  const formFieldMap = new Map(spec.form.fields.map((field) => [field.key, field]))

  if (payload.table.tableName !== table) {
    issues.push({
      level: 'error',
      code: 'table_mismatch',
      message: `来源表名不一致：spec 指向 ${table}，接口返回 ${payload.table.tableName}`,
    })
  }

  for (const column of spec.columns) {
    const sourceColumn = columnMap.get(column.key)
    if (!sourceColumn) {
      issues.push({
        level: 'error',
        code: 'column_missing',
        column: column.key,
        message: `源表缺少列 ${column.key}，页面运行后会读不到该字段。`,
      })
      continue
    }
    const actual = typeFamily(sourceColumn.actualDataType ?? sourceColumn.columnType)
    const expected = specFamily(column.format)
    if (expected && actual !== 'unknown' && actual !== expected) {
      issues.push({
        level: 'warning',
        code: 'type_changed',
        column: column.key,
        message: `列 ${column.key} 的 SQL 类型族看起来已从 ${expected} 变为 ${actual}，请确认控件仍匹配。`,
      })
    }

    const formField = formFieldMap.get(column.key)
    if (!formField) continue

    // 源表 NOT NULL、但表单没标必填：保存时空值会被数据库拒绝，属于可预见的 400。
    if (sourceColumn.isNullable === false && formField.required === false) {
      issues.push({
        level: 'warning',
        code: 'required_mismatch',
        column: column.key,
        message: `列 ${column.key} 在源表中不允许为空，但表单未标必填；空值提交可能被数据库拒绝。`,
      })
    }

    // varchar/char 长度：表单上限大于真实列长度时，客户端会放行一段必然失败的输入。
    if (
      sourceColumn.characterMaximumLength !== null &&
      sourceColumn.characterMaximumLength !== undefined &&
      formField.maxLength !== undefined &&
      formField.maxLength > sourceColumn.characterMaximumLength
    ) {
      issues.push({
        level: 'warning',
        code: 'length_too_long',
        column: column.key,
        message: `列 ${column.key} 源表最大长度 ${sourceColumn.characterMaximumLength}，表单 maxLength 为 ${formField.maxLength}；超长输入可能保存失败。`,
      })
    }

    // 默认值变化：只比双方都能静态取到字面量的情况，now()/nextval() 不误报。
    const sourceDefault = staticDefaultLiteral(sourceColumn.columnDefault)
    const fieldDefault = specDefaultValue(formField.defaultValue)
    if (fieldDefault !== null && sourceDefault !== null && fieldDefault !== sourceDefault) {
      issues.push({
        level: 'warning',
        code: 'default_changed',
        column: column.key,
        message: `列 ${column.key} 的数据库默认值已变为 ${sourceDefault}，表单默认值仍是 ${fieldDefault}；两者可能不再一致。`,
      })
    }

    // 字典候选变化：源表 dictType 命中的候选值，和 spec 里 select/radio 的 options 对比。
    const dictEntries = sourceColumn.dictType
      ? payload.dictionaries?.[sourceColumn.dictType]
      : undefined
    const sourceOptions = dictionaryValues(dictEntries)
    const specOptions = (formField.options ?? []).map((option) => option.value)
    if (sourceOptions.length > 0 && specOptions.length > 0) {
      const added = sourceOptions.filter((value) => !specOptions.includes(value))
      const removed = specOptions.filter((value) => !sourceOptions.includes(value))
      if (added.length > 0 || removed.length > 0) {
        issues.push({
          level: 'warning',
          code: 'dictionary_changed',
          column: column.key,
          message: `列 ${column.key} 的字典候选已变化：新增 ${added.length ? formatValueList(added) : '无'} / 移除 ${removed.length ? formatValueList(removed) : '无'}；请同步表单选项。`,
        })
      }
    }
  }

  if (!columnMap.has(spec.primaryKey)) {
    issues.push({
      level: 'error',
      code: 'primary_key_missing',
      column: spec.primaryKey,
      message: `主键列 ${spec.primaryKey} 已不在源表中，编辑/删除会失效。`,
    })
  }

  if (payload.readOnly && spec.actions.length > 0) {
    issues.push({
      level: 'error',
      code: 'readonly_conflict',
      message: '来源表已设为只读，但 spec 仍包含写操作；发布后这些按钮会 403。',
    })
  }

  const extraColumns = tableColumns
    .map((column) => column.columnName)
    .filter((name) => !specColumnNames.has(name) && name !== spec.primaryKey)
  for (const name of extraColumns.slice(0, 6)) {
    issues.push({
      level: 'warning',
      code: 'column_extra',
      column: name,
      message: `源表新增列 ${name} 尚未进入页面（可重新导入或手动补列）。`,
    })
  }
  if (extraColumns.length > 6) {
    issues.push({
      level: 'warning',
      code: 'column_extra_more',
      message: `还有 ${extraColumns.length - 6} 个源表列未进入页面。`,
    })
  }

  return finish(table, true, issues, spec.columns.length, tableColumns.length)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
