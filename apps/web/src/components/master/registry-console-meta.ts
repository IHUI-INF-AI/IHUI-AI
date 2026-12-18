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

export type RegistryT = (key: string, values?: Record<string, string | number>) => string

/** 运营四屏（2026-12-18 并入总管工作区同一条页签）：体检 / 经营账本 / 扩编 / 变现。 */
export const MASTER_OPS_VIEWS: readonly MasterOpsView[] = ['health', 'ledger', 'expand', 'monetize']

export function isMasterOpsView(view: ConsoleView): view is MasterOpsView {
  return (MASTER_OPS_VIEWS as readonly string[]).includes(view)
}

export function statusText(status: string, t: RegistryT) {
  if (status === 'active') return t('statusActive')
  if (status === 'disabled') return t('statusDisabled')
  if (status === 'deleted') return t('statusDeleted')
  return status
}

/** 审批记录时间，用用户能直接对照的本地时间。 */
export function formatMoment(value: string | undefined, t: RegistryT) {
  if (!value) return t('momentNow')
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return t('momentFormat', {
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour: String(date.getHours()).padStart(2, '0'),
    minute: String(date.getMinutes()).padStart(2, '0'),
  })
}

/** 到期时间带“前”，历史记录时间不带。 */
export function formatWhen(value: string | undefined, t: RegistryT) {
  if (!value) return t('dueNow')
  return t('dueBefore', { time: formatMoment(value, t) })
}

export function approvalStatusText(status: string, t: RegistryT) {
  if (status === 'pending') return t('statusPending')
  if (status === 'approved') return t('statusApproved')
  if (status === 'consumed') return t('statusConsumed')
  if (status === 'rejected') return t('statusRejected')
  if (status === 'expired') return t('statusExpired')
  if (status === 'failed') return t('statusFailed')
  return t('statusUnknown')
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
export function impactSummary(snapshot: Record<string, unknown> | undefined, t: RegistryT): string {
  if (!snapshot) return t('impactRecheck')
  const blocking = findingsOf(snapshot.blocking)
  const warnings = findingsOf(snapshot.warnings)
  const unverified = findingsOf(snapshot.unverified)
  const parts: string[] = []
  if (blocking.length > 0) parts.push(t('impactBlockingCount', { count: blocking.length }))
  if (warnings.length > 0) parts.push(t('impactWarningCount', { count: warnings.length }))
  if (unverified.length > 0) parts.push(t('impactUnverifiedCount', { count: unverified.length }))
  return parts.length > 0 ? t('impactPrefix', { parts: parts.join(t('impactListSep')) }) : t('impactNone')
}

export function impactDetails(snapshot: Record<string, unknown> | undefined, t: RegistryT): string[] {
  if (!snapshot) return []
  const blocking = findingsOf(snapshot.blocking)
  const warnings = findingsOf(snapshot.warnings)
  const unverified = findingsOf(snapshot.unverified)
  const fallback = t('refFallback')
  return [
    ...blocking.map((item) =>
      t('detailBlocked', { label: item.hint || item.domain || fallback }),
    ),
    ...warnings.map((item) =>
      t('detailWarning', { label: item.hint || item.domain || fallback }),
    ),
    ...unverified.map((item) =>
      t('detailUnverified', { label: item.domain || t('unknownScope') }),
    ),
  ].slice(0, 5)
}

/** 审批目标优先用中文展示名；找不到时明确说“已停用或已删除”，不甩英文 slug。 */
export function approvalDisplayName(
  item: ApprovalView,
  names: Record<string, string>,
  t: RegistryT,
): string {
  const mapped = item.definitionId ? names[item.definitionId] : ''
  if (mapped) return mapped
  if (item.definitionName && hasHan(item.definitionName)) return item.definitionName
  return t('deletedAgentFallback')
}
