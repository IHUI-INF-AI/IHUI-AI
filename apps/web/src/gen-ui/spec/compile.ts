// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * spec → 视图模型（纯函数，零 DOM、零网络，node 可直接测）
 *
 * 这一层是"AI 生成"与"React 渲染"之间的防火墙：
 *  - 渲染器只消费 CompiledCrud，不再接触原始 spec 里的可选字段与默认值；
 *  - 文案在这里一次性解析成字符串，渲染时不再做 key 拼接（避免动态 key 导致的漏翻译）。
 */

import type {
  CrudSpec,
  SpecAction,
  SpecColumn,
  SpecFilter,
  SpecFormField,
  SpecLabel,
  SpecOption,
} from './schema'
import {
  fieldHint,
  fieldPlaceholder,
  localizeFieldLabel,
  localizeOptionLabel,
  localizeTitle,
} from './labels'

export type Translate = (key: string, fallback?: string) => string
export type FormValue = string | number | boolean | null

export interface CompiledOption {
  value: string
  label: string
}

export interface CompiledColumn {
  key: string
  header: string
  format: SpecColumn['format']
  align: SpecColumn['align']
  width?: string
  sortable: boolean
  valueLabels?: Record<string, string>
}

export interface CompiledFilter {
  key: string
  param: string
  kind: SpecFilter['kind']
  scope: 'client' | 'server'
  label?: string
  allLabel?: string
  placeholder?: string
  options: CompiledOption[]
}

export interface CompiledField {
  key: string
  label: string
  kind: SpecFormField['kind']
  required: boolean
  hint?: string
  placeholder?: string
  options: CompiledOption[]
  defaultValue: FormValue
  mono: boolean
  colSpan: 1 | 2
  maxLength?: number
}

export interface CompiledAction {
  id: SpecAction['id']
  label: string
  capability: string
  confirm?: string
}

export interface CompiledCrud {
  id: string
  title: string
  subtitle?: string
  permission?: string
  /** update/delete 用的主键列名 */
  primaryKey: string
  list: {
    capability: string
    params: Record<string, string>
    itemsPath?: string
  }
  columns: CompiledColumn[]
  filters: CompiledFilter[]
  form: {
    fields: CompiledField[]
    createTitle: string
    editTitle: string
    submit: string
  }
  actions: CompiledAction[]
  texts: {
    loading: string
    empty: string
    error: string
    create?: string
    actions?: string
    searchPlaceholder?: string
  }
  pagination: { mode: 'none' | 'client'; pageSize: number }
}

/** key 优先，fallback 兜底，最后退化成 key 本身（至少可见、可定位） */
export function resolveLabel(label: SpecLabel | undefined, t: Translate): string | undefined {
  if (!label) return undefined
  return t(label.key, label.fallback)
}

function compileOptions(options: SpecOption[] | undefined, t: Translate): CompiledOption[] {
  return (options ?? []).map((option) => {
    const resolved = resolveLabel(option.label, t)
    return {
      value: option.value,
      label: localizeOptionLabel(option.value, resolved ?? option.value),
    }
  })
}

export function compileSpec(spec: CrudSpec, t: Translate): CompiledCrud {
  const columns: CompiledColumn[] = spec.columns.map((column) => ({
    key: column.key,
    header: localizeFieldLabel(column.key, resolveLabel(column.label, t)),
    format: column.format,
    align: column.align,
    width: column.width,
    sortable: column.sortable,
    valueLabels: column.valueLabels
      ? Object.fromEntries(
          Object.entries(column.valueLabels).map(([value, label]) => {
            const resolved = resolveLabel(label, t) ?? value
            return [value, localizeOptionLabel(value, resolved)]
          }),
        )
      : undefined,
  }))

  const filters: CompiledFilter[] = spec.filters.map((filter) => ({
    key: filter.key,
    param: filter.param,
    kind: filter.kind,
    scope: filter.scope,
    label: resolveLabel(filter.label, t),
    allLabel: resolveLabel(filter.allLabel, t),
    placeholder: resolveLabel(filter.placeholder, t),
    options: compileOptions(filter.options, t),
  }))

  const fields: CompiledField[] = spec.form.fields.map((field) => {
    const rawLabel = resolveLabel(field.label, t)
    const label = localizeFieldLabel(field.key, rawLabel)
    return {
      key: field.key,
      label,
      kind: field.kind,
      required: field.required,
      hint: fieldHint(field.key, label, field.kind),
      placeholder:
        resolveLabel(field.placeholder, t) ?? fieldPlaceholder(field.key, label, field.kind),
      options: compileOptions(field.options, t),
      defaultValue: field.defaultValue ?? (field.kind === 'boolean' ? false : ''),
      mono: field.mono,
      colSpan: field.colSpan,
      maxLength: field.maxLength,
    }
  })

  const actions: CompiledAction[] = spec.actions.map((action) => ({
    id: action.id,
    label: resolveLabel(action.label, t) ?? action.id,
    capability: action.capability,
    confirm: resolveLabel(action.confirm, t),
  }))

  return {
    id: spec.id,
    title: localizeTitle(spec.title?.fallback ?? spec.id, resolveLabel(spec.title, t)),
    subtitle: resolveLabel(spec.subtitle, t),
    permission: spec.permission,
    primaryKey: spec.primaryKey,
    list: {
      capability: spec.list.capability,
      params: spec.list.params ?? {},
      itemsPath: spec.list.itemsPath,
    },
    columns,
    filters,
    form: {
      fields,
      createTitle: resolveLabel(spec.form.createTitle, t) ?? 'Create',
      editTitle: resolveLabel(spec.form.editTitle, t) ?? 'Edit',
      submit: resolveLabel(spec.form.submit, t) ?? 'Save',
    },
    actions,
    texts: {
      loading: resolveLabel(spec.texts.loading, t) ?? 'Loading…',
      empty: resolveLabel(spec.texts.empty, t) ?? 'No data',
      error: resolveLabel(spec.texts.error, t) ?? 'Load failed',
      create: resolveLabel(spec.texts.create, t),
      actions: resolveLabel(spec.texts.actions, t),
      searchPlaceholder: resolveLabel(spec.texts.searchPlaceholder, t),
    },
    pagination: spec.pagination ?? { mode: 'none', pageSize: 20 },
  }
}

/** 新建/重置时的初始值 */
export function buildInitialValues(fields: CompiledField[]): Record<string, FormValue> {
  const values: Record<string, FormValue> = {}
  for (const field of fields) values[field.key] = field.defaultValue
  return values
}

/** 编辑时把行数据回填成表单值（布尔保持布尔，其余转字符串） */
export function rowToFormValues(
  fields: CompiledField[],
  row: Record<string, unknown>,
): Record<string, FormValue> {
  const values: Record<string, FormValue> = {}
  for (const field of fields) {
    const raw = row[field.key]
    if (field.kind === 'boolean') values[field.key] = raw === true || raw === 'true'
    else if (raw === undefined || raw === null) values[field.key] = field.defaultValue
    else values[field.key] = String(raw)
  }
  return values
}

/** 表单值 → 请求体（只做类型收窄，不做业务校验；业务校验在 API） */
export function formValuesToPayload(
  fields: CompiledField[],
  values: Record<string, FormValue>,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {}
  for (const field of fields) {
    const value = values[field.key]
    if (field.kind === 'number') {
      payload[field.key] = value === '' || value === null ? null : Number(value)
    } else if (field.kind === 'boolean') {
      payload[field.key] = value === true || value === 'true'
    } else {
      payload[field.key] = value ?? ''
    }
  }
  return payload
}

/** 列表响应提取：array 本身 / 指定路径 / list·items·data·rows 兜底 */
export function pickItems(payload: unknown, itemsPath?: string): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload as Record<string, unknown>[]
  if (typeof payload !== 'object' || payload === null) return []
  const record = payload as Record<string, unknown>
  if (itemsPath) {
    const hit = record[itemsPath]
    if (Array.isArray(hit)) return hit as Record<string, unknown>[]
  }
  for (const key of ['list', 'items', 'data', 'rows']) {
    const hit = record[key]
    if (Array.isArray(hit)) return hit as Record<string, unknown>[]
  }
  return []
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
