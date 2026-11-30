// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * spec 校验器：AI 生成物的唯一入口闸门。
 *
 * 两类校验分开：
 *  - 结构校验（zod）：类型、枚举、长度、点分 key 格式；
 *  - 规则校验（本文件）：重复字段、缺 options、能力白名单、i18n key 是否真的存在。
 *
 * 生成期（CI / 生成脚本）应带上 catalog；运行时（浏览器）只需 capabilities。
 */

import { crudSpecSchema, type CrudSpec, type SpecLabel } from './schema'
import { hasCapability } from './capabilities'

export interface ValidateOptions {
  /** 追加能力白名单（生产由 API 路由表注入） */
  extraCapabilities?: readonly string[]
  /** i18n 消息树，如 packages/i18n/messages/web/zh-CN.json 的 JSON.parse 结果 */
  catalog?: Record<string, unknown> | null
  /** true：缺 key 但有 fallback 也算错误（发布前严检用） */
  strictI18n?: boolean
}

export interface ValidateResult {
  ok: boolean
  spec?: CrudSpec
  errors: string[]
  warnings: string[]
}

interface LabelEntry {
  path: string
  label: SpecLabel
}

function collectLabels(spec: CrudSpec): LabelEntry[] {
  const entries: LabelEntry[] = []
  const push = (path: string, label: SpecLabel | undefined) => {
    if (label) entries.push({ path, label })
  }

  push('title', spec.title)
  push('subtitle', spec.subtitle)

  spec.columns.forEach((column, index) => {
    push(`columns[${index}].label`, column.label)
    for (const [value, label] of Object.entries(column.valueLabels ?? {})) {
      push(`columns[${index}].valueLabels['${value}']`, label)
    }
  })

  spec.filters.forEach((filter, index) => {
    push(`filters[${index}].label`, filter.label)
    push(`filters[${index}].allLabel`, filter.allLabel)
    push(`filters[${index}].placeholder`, filter.placeholder)
    filter.options?.forEach((option, optionIndex) => {
      push(`filters[${index}].options[${optionIndex}].label`, option.label)
    })
  })

  spec.form.fields.forEach((field, index) => {
    push(`form.fields[${index}].label`, field.label)
    push(`form.fields[${index}].placeholder`, field.placeholder)
    field.options?.forEach((option, optionIndex) => {
      push(`form.fields[${index}].options[${optionIndex}].label`, option.label)
    })
  })

  push('form.createTitle', spec.form.createTitle)
  push('form.editTitle', spec.form.editTitle)
  push('form.submit', spec.form.submit)

  spec.actions.forEach((action, index) => {
    push(`actions[${index}].label`, action.label)
    push(`actions[${index}].confirm`, action.confirm)
  })

  push('texts.loading', spec.texts.loading)
  push('texts.empty', spec.texts.empty)
  push('texts.error', spec.texts.error)
  push('texts.create', spec.texts.create)
  push('texts.actions', spec.texts.actions)
  push('texts.searchPlaceholder', spec.texts.searchPlaceholder)

  return entries
}

/** 点分路径取值，返回命中的字符串或 null */
export function lookupMessage(catalog: Record<string, unknown>, key: string): string | null {
  const parts = key.split('.')
  let node: unknown = catalog
  for (const part of parts) {
    if (typeof node !== 'object' || node === null || Array.isArray(node)) return null
    node = (node as Record<string, unknown>)[part]
  }
  return typeof node === 'string' ? node : null
}

function duplicates(values: string[]): string[] {
  const seen = new Set<string>()
  const dup: string[] = []
  for (const value of values) {
    if (seen.has(value)) dup.push(value)
    else seen.add(value)
  }
  return dup
}

export function validateSpec(input: unknown, options: ValidateOptions = {}): ValidateResult {
  const errors: string[] = []
  const warnings: string[] = []

  const parsed = crudSpecSchema.safeParse(input)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const path = issue.path.join('.')
      errors.push(`${path ? `${path}: ` : ''}${issue.message}`)
    }
    return { ok: false, errors, warnings }
  }

  const spec = parsed.data
  const allowed = (id: string): boolean =>
    hasCapability(id) || (options.extraCapabilities ?? []).includes(id)

  // 1. 字段唯一性
  for (const key of duplicates(spec.columns.map((column) => column.key))) {
    errors.push(`columns: 列字段 ${key} 重复`)
  }
  for (const key of duplicates(spec.form.fields.map((field) => field.key))) {
    errors.push(`form.fields: 表单字段 ${key} 重复`)
  }
  for (const key of duplicates(spec.filters.map((filter) => filter.key))) {
    errors.push(`filters: 筛选字段 ${key} 重复`)
  }

  // 2. 控件所需 options
  for (const field of spec.form.fields) {
    if ((field.kind === 'select' || field.kind === 'radio') && !field.options) {
      errors.push(`form.fields.${field.key}: ${field.kind} 必须提供 options`)
    }
    if ((field.kind === 'text' || field.kind === 'textarea') && field.options) {
      warnings.push(`form.fields.${field.key}: ${field.kind} 不消费 options，已忽略`)
    }
  }
  for (const filter of spec.filters) {
    if ((filter.kind === 'tabs' || filter.kind === 'select') && !filter.options) {
      errors.push(`filters.${filter.key}: ${filter.kind} 必须提供 options`)
    }
  }

  // 3. 渲染格式缺映射
  for (const column of spec.columns) {
    if ((column.format === 'badge' || column.format === 'boolean') && !column.valueLabels) {
      warnings.push(`columns.${column.key}: ${column.format} 列没有 valueLabels，将渲染原始值`)
    }
  }

  // 4. 能力白名单
  if (!allowed(spec.list.capability)) {
    errors.push(`list.capability: ${spec.list.capability} 不在能力注册表内`)
  }
  for (const action of spec.actions) {
    if (!allowed(action.capability)) {
      errors.push(`actions.${action.id}.capability: ${action.capability} 不在能力注册表内`)
    }
  }

  // 5. i18n key 真实存在（生成期最强的一道闸）
  if (options.catalog) {
    const missing = new Map<
      string,
      { paths: string[]; fallback?: string; allHaveFallback: boolean }
    >()
    for (const entry of collectLabels(spec)) {
      if (lookupMessage(options.catalog, entry.label.key) !== null) continue
      const current = missing.get(entry.label.key) ?? {
        paths: [],
        fallback: entry.label.fallback,
        allHaveFallback: true,
      }
      current.paths.push(entry.path)
      if (!current.fallback && entry.label.fallback) current.fallback = entry.label.fallback
      current.allHaveFallback = current.allHaveFallback && Boolean(entry.label.fallback)
      missing.set(entry.label.key, current)
    }

    for (const [key, info] of missing) {
      if (info.allHaveFallback) {
        const message = `${key} 在语言包中不存在（${info.paths.length} 处引用），已用 fallback「${info.fallback ?? ''}」降级：${info.paths.slice(0, 3).join('、')}${info.paths.length > 3 ? ' 等' : ''}`
        if (options.strictI18n) errors.push(message)
        else warnings.push(message)
      } else {
        errors.push(
          `${key} 在语言包中不存在，且存在无 fallback 的引用：${info.paths.slice(0, 3).join('、')}${info.paths.length > 3 ? ' 等' : ''}`,
        )
      }
    }
  }

  return { ok: errors.length === 0, spec, errors, warnings }
}

/** 把校验结果压成一行，便于日志与 CI 输出 */
export function summarizeValidation(result: ValidateResult): string {
  const lines = [`spec: ${result.ok ? 'PASS' : 'FAIL'}`]
  for (const error of result.errors) lines.push(`  ERROR ${error}`)
  for (const warning of result.warnings) lines.push(`  WARN  ${warning}`)
  return lines.join('\n')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
