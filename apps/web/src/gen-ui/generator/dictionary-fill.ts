// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型 spec 的字典补全（安全网）。
 *
 * 模型知道 status 是枚举，但不一定把 sys_dict_data 的 options 写进 form.fields；
 * 校验器要求 select/radio 必须有 options，否则整份 spec 被拒。
 * 这里只补「表结构里确实存在字典」的字段，不猜新字段、不改模型已给的 options。
 */

import type {
  DictionaryEntry,
  GenTableColumnPayload,
  GenTablePayload,
} from './from-gen-table'

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function slug(value: string): string {
  return value.replace(/[^A-Za-z0-9_]/g, '_') || 'value'
}

function normalizeEntries(entries: DictionaryEntry[] | undefined): Array<{ value: string; label: string }> {
  const result: Array<{ value: string; label: string }> = []
  for (const entry of entries ?? []) {
    const value = typeof entry === 'string' ? entry : entry.value
    if (!value) continue
    const label = typeof entry === 'string' ? value : (entry.label || value)
    if (!result.some((item) => item.value === value)) result.push({ value, label })
  }
  return result
}

function optionList(
  specId: string,
  columnKey: string,
  entries: Array<{ value: string; label: string }>,
): Array<{ value: string; label: { key: string; fallback: string } }> {
  return entries.map((entry) => ({
    value: entry.value,
    label: {
      key: `${specId}.opts.${columnKey}.${slug(entry.value)}`,
      fallback: entry.label || entry.value,
    },
  }))
}

function valueLabels(
  specId: string,
  columnKey: string,
  entries: Array<{ value: string; label: string }>,
): Record<string, { key: string; fallback: string }> {
  return Object.fromEntries(
    entries.map((entry) => [
      entry.value,
      {
        key: `${specId}.opts.${columnKey}.${slug(entry.value)}`,
        fallback: entry.label || entry.value,
      },
    ]),
  )
}

/**
 * 入参是模型输出的原始对象；返回补全后的新对象。
 * 只处理 form.fields 的 select/radio 缺 options、columns 的 valueLabels 缺失。
 */
export function fillDictionaryOptions(raw: unknown, payload: GenTablePayload): unknown {
  if (!isRecord(raw)) return raw
  const next = JSON.parse(JSON.stringify(raw)) as JsonRecord
  const specId = typeof next.id === 'string' && next.id ? next.id : 'ai.spec'
  const dictionaries = payload.dictionaries ?? {}
  const byKey = new Map<string, Array<{ value: string; label: string }>>()
  for (const column of payload.columns as GenTableColumnPayload[]) {
    if (!column.dictType) continue
    const entries = normalizeEntries(dictionaries[column.dictType])
    if (entries.length > 0) byKey.set(column.columnName, entries)
  }
  if (byKey.size === 0) return next

  if (Array.isArray(next.columns)) {
    next.columns = next.columns.map((item) => {
      if (!isRecord(item) || typeof item.key !== 'string') return item
      const entries = byKey.get(item.key)
      if (!entries) return item
      const current = isRecord(item.valueLabels) ? item.valueLabels : {}
      return {
        ...item,
        valueLabels: { ...valueLabels(specId, item.key, entries), ...current },
      }
    })
  }

  const form = isRecord(next.form) ? next.form : null
  if (form && Array.isArray(form.fields)) {
    form.fields = form.fields.map((item) => {
      if (!isRecord(item) || typeof item.key !== 'string') return item
      const entries = byKey.get(item.key)
      if (!entries) return item
      if (item.kind !== 'select' && item.kind !== 'radio') return item
      const options = Array.isArray(item.options) ? item.options : []
      if (options.length > 0) return item
      return { ...item, options: optionList(specId, item.key, entries) }
    })
  }

  return next
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
