// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { apiOrThrow as api } from '@/lib/api'
import { bizThisMonthKey } from '@/lib/biz-day'

/** 考勤数据导入(飞书/钉钉/企业微信打卡表)。 */
export const IMPORT_RESOURCE = '/api/hr-import'
/** 考勤结算(日结 / 月结)。 */
export const SETTLE_RESOURCE = '/api/hr-settle'
/** 薪资计算与工资单。 */
export const PAYROLL_RESOURCE = '/api/hr-payroll'

/** 流程待办(需人工决策的点)。 */
export const TODO_RESOURCE = '/api/workflow-todos'

export const IMPORT_PERM = 'hr:attendance:manage'
export const PAYROLL_PERM = 'hr:payroll:manage'

/** 导入类型(与后端 importKind 一致) */
export const IMPORT_KINDS = ['attendance', 'leave', 'overtime', 'outgoing'] as const
export type ImportKind = (typeof IMPORT_KINDS)[number]

/** 批次状态 → 语义色。verified 绿(已完成)、rejected 红(作废)、其余灰(待处理)。 */
export function batchStatusTone(status: string): 'ok' | 'warn' | 'muted' | 'danger' {
  if (status === 'verified') return 'ok'
  if (status === 'pending_review') return 'warn'
  if (status === 'rejected') return 'danger'
  return 'muted'
}

/** 行匹配状态 → 语义色。conflict 必须人工裁决,用 danger 强制视觉提示。 */
export function rowStatusTone(status: string): 'ok' | 'warn' | 'muted' | 'danger' {
  if (status === 'matched') return 'ok'
  if (status === 'conflict') return 'danger'
  if (status === 'duplicate') return 'warn'
  if (status === 'not_found') return 'warn'
  return 'muted'
}

/** 金额格式化:统一两位小数 + 千分位,避免各页面各写一套。 */
export function fmtMoney(value: string | number | null | undefined): string {
  const n = Number(value ?? 0)
  if (!Number.isFinite(n)) return '0.00'
  return n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** 当月 YYYY-MM（业务时区，单一出口见 lib/biz-day） */
export function currentMonth(): string {
  return bizThisMonthKey()
}

export { api }

/** 待办严重度 → 语义色。blocker 用 danger 强制提示(不能继续),warn 用 warning。 */
export type TodoSeverity = 'blocker' | 'warn' | 'info'

export function severityTone(severity: string): 'danger' | 'warn' | 'muted' {
  if (severity === 'blocker') return 'danger'
  if (severity === 'warn') return 'warn'
  return 'muted'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
