// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { formatDate } from '@/lib/date-utils'

import type { PageSpecSource } from '@/gen-ui/spec/store'

export function parseJson(
  text: string,
  fallback: string,
): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch (error) {
    return { ok: false, error: toFriendlyOr(error, fallback) }
  }
}

export function pretty(value: string): string {
  try {
    return JSON.stringify(JSON.parse(value), null, 2)
  } catch {
    return value
  }
}

export const SPEC_SOURCE_KEYS: Record<
  PageSpecSource,
  'sourceManual' | 'sourceAiGenerate' | 'sourceAiRevise' | 'sourceRollback'
> = {
  manual: 'sourceManual',
  'ai-generate': 'sourceAiGenerate',
  'ai-revise': 'sourceAiRevise',
  rollback: 'sourceRollback',
}

export function formatMetaTime(value?: string, locale = 'zh-CN'): string {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(locale, { hour12: false })
}

/** 审计/巡检时间字段：空值显示 —，非法时间原样回显。 */
export function formatGenUiTime(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return formatDate(date)
}

/** 巡检间隔：按分钟/秒/毫秒选择最易读的整数单位。 */
export function formatGenUiInterval(
  ms: number,
  t: (key: string, values?: Record<string, number>) => string,
): string {
  if (ms <= 0) return t('intervalDisabled')
  if (ms % 60_000 === 0) return t('intervalMinutes', { n: ms / 60_000 })
  if (ms % 1_000 === 0) return t('intervalSeconds', { n: ms / 1_000 })
  return t('intervalMilliseconds', { n: ms })
}

/** 巡检耗时：1 秒内显示毫秒，否则保留一位小数的秒。 */
export function formatGenUiDuration(ms: number): string {
  if (ms < 1_000) return `${Math.max(1, Math.round(ms))}ms`
  return `${(ms / 1_000).toFixed(1)}s`
}

export const TEXTAREA_CLASS =
  'h-[440px] w-full resize-y rounded-md border border-line-container bg-transparent p-3 font-mono text-xs leading-relaxed shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus'

/** GET /api/gen-table/tables 的行（只取用到的字段） */
export interface GenTableRow {
  tableId: number
  tableName: string
  tableComment?: string | null
  moduleName?: string
  businessName?: string
}

/** GET /api/gen-table/tables/:id 的列行 */
export interface GenTableColumnRow {
  columnId: number
  columnName: string
  columnComment?: string | null
  columnType: string
  isPk?: string
  isRequired?: string
  isList?: string
  isEdit?: string
  isQuery?: string
  htmlType?: string
  queryType?: string
  dictType?: string
  columnDefault?: string | null
  sort?: number
}

export interface DictTypeOption {
  dictName: string
  dictType: string
  status?: string
}

export interface GenTableDetail {
  table: GenTableRow
  columns: GenTableColumnRow[]
  dictionaries?: Record<string, Array<{ value: string; label?: string }>>
  readOnly?: boolean
}

export interface GenAuditRow {
  id: string
  action: string
  resourceId: string | null
  userId: string | null
  actor: string
  statusCode: number | null
  url: string | null
  changedFields: string[]
  createdAt: string
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠