// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 注册台文案与影响分析：把接口状态翻成人话，审批列表与弹窗共用这一份。 */

import { hasHan } from './master-utils'
import type {
  ApprovalView,
  ConsoleView,
  ImpactFinding,
  MasterOpsView,
} from './registry-console-types'

export const DEFAULT_MASTER_NAME = '总管'

/** 运营四屏（2026-12-18 并入总管工作区同一条页签）：体检 / 经营账本 / 扩编 / 变现。 */
export const MASTER_OPS_VIEWS: readonly MasterOpsView[] = ['health', 'ledger', 'expand', 'monetize']

export function isMasterOpsView(view: ConsoleView): view is MasterOpsView {
  return (MASTER_OPS_VIEWS as readonly string[]).includes(view)
}

export function statusText(status: string) {
  if (status === 'active') return '可用'
  if (status === 'disabled') return '已停用'
  if (status === 'deleted') return '已删除'
  return status
}

/** 审批记录时间，用用户能直接对照的本地时间。 */
export function formatMoment(value?: string) {
  if (!value) return '刚刚'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/** 到期时间带“前”，历史记录时间不带。 */
export function formatWhen(value?: string) {
  if (!value) return '尽快确认'
  return `${formatMoment(value)} 前`
}

export function approvalStatusText(status: string) {
  if (status === 'pending') return '等你确认'
  if (status === 'approved') return '已批准，执行中'
  if (status === 'consumed') return '已执行'
  if (status === 'rejected') return '已拒绝'
  if (status === 'expired') return '已过期'
  if (status === 'failed') return '执行失败'
  return '状态未知'
}

export function approvalStatusStyle(status: string) {
  if (status === 'consumed') return 'bg-master-green-soft text-master-green'
  if (status === 'approved') return 'bg-master-gold-soft text-master-gold'
  if (status === 'rejected' || status === 'failed') return 'bg-master-red-soft text-master-red'
  return 'bg-master-soft text-master-ink-muted'
}

export function findingsOf(value: unknown): ImpactFinding[] {
  return Array.isArray(value) ? (value as ImpactFinding[]) : []
}

/** 审批列表只给一句人话，详细项留给弹窗。 */
export function impactSummary(snapshot?: Record<string, unknown>): string {
  if (!snapshot) return '删除前会重新检查运行、任务和会话引用'
  const blocking = findingsOf(snapshot.blocking)
  const warnings = findingsOf(snapshot.warnings)
  const unverified = findingsOf(snapshot.unverified)
  const parts: string[] = []
  if (blocking.length > 0) parts.push(`${blocking.length} 个阻断项`)
  if (warnings.length > 0) parts.push(`${warnings.length} 个提醒`)
  if (unverified.length > 0) parts.push(`${unverified.length} 个未验证`)
  return parts.length > 0 ? `影响检查：${parts.join('、')}` : '影响检查：没有发现阻断项'
}

export function impactDetails(snapshot?: Record<string, unknown>): string[] {
  if (!snapshot) return []
  const blocking = findingsOf(snapshot.blocking)
  const warnings = findingsOf(snapshot.warnings)
  const unverified = findingsOf(snapshot.unverified)
  return [
    ...blocking.map((item) => `阻断：${item.hint || item.domain || '有引用'}`),
    ...warnings.map((item) => `提醒：${item.hint || item.domain || '有引用'}`),
    ...unverified.map((item) => `未验证：${item.domain || '未知范围'}`),
  ].slice(0, 5)
}

/** 审批目标优先用中文展示名；找不到时明确说“已停用或已删除”，不甩英文 slug。 */
export function approvalDisplayName(item: ApprovalView, names: Record<string, string>): string {
  const mapped = item.definitionId ? names[item.definitionId] : ''
  if (mapped) return mapped
  if (item.definitionName && hasHan(item.definitionName)) return item.definitionName
  return '一个已停用或已删除的智能体'
}
