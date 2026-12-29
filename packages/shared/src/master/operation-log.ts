// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 总管操作记录的共享纯展示模型（2026-12-20 下沉）。
 *
 * Web 弹层、手机网页版与 RN 抽屉共用同一份动作中文、语气与摘要拼法；
 * 各端只负责画界面，不再各抄一套口径。
 */

import { resolveMasterText, type MasterTextFn } from './i18n'

export type MasterAuditFilterKey = 'all' | 'create' | 'update' | 'toggle' | 'delete' | 'rollback'

export const MASTER_AUDIT_FILTERS: ReadonlyArray<{ key: MasterAuditFilterKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'create', label: '新增' },
  { key: 'update', label: '修改' },
  { key: 'toggle', label: '启停' },
  { key: 'delete', label: '删除' },
  { key: 'rollback', label: '恢复与回滚' },
]

/** 操作记录筛选类别的当前语言名称；缺词条/未传翻译器回落规范中文。 */
export function auditFilterLabel(key: MasterAuditFilterKey, t?: MasterTextFn | null): string {
  const fallback = MASTER_AUDIT_FILTERS.find((item) => item.key === key)?.label ?? key
  if (!t) return fallback
  const fullKey = `master.opsLog.filter.${key}`
  const out = t(fullKey)
  return typeof out === 'string' && out.length > 0 && out !== fullKey ? out : fallback
}

export interface MasterServerAuditEntry {
  id: string
  action: string
  result: string
  timestamp: string
  agentName: string | null
  version: number | null
  changeSummary: string | null
  fromVersion: number | null
  toVersion: number | null
}

export interface MasterServerAuditPayload {
  list: MasterServerAuditEntry[]
  total: number
  page: number
  pageSize: number
}

export type MasterAuditTone = 'success' | 'warning' | 'danger' | 'neutral'

const ACTION_KEYS: Record<string, string> = {
  'agent.definition.created': 'master.shared.opsActionCreated',
  'agent.definition.updated': 'master.shared.opsActionUpdated',
  'agent.definition.enabled': 'master.shared.opsActionEnabled',
  'agent.definition.disabled': 'master.shared.opsActionDisabled',
  'agent.definition.delete_requested': 'master.shared.opsActionDeleteRequested',
  'agent.definition.delete_rejected': 'master.shared.opsActionDeleteRejected',
  'agent.definition.deleted': 'master.shared.opsActionDeleted',
  'agent.definition.purge_requested': 'master.shared.opsActionPurgeRequested',
  'agent.definition.purged': 'master.shared.opsActionPurged',
  'agent.definition.restored': 'master.shared.opsActionRestored',
  'agent.definition.rollback_requested': 'master.shared.opsActionRollbackRequested',
  'agent.definition.rolled_back': 'master.shared.opsActionRolledBack',
}

export function auditActionLabel(action: string, t?: MasterTextFn): string {
  const tr = resolveMasterText(t)
  return tr(ACTION_KEYS[action] ?? 'master.shared.opsActionUnknown')
}

export function auditActionTone(action: string): MasterAuditTone {
  if (
    action === 'agent.definition.deleted' ||
    action === 'agent.definition.purged' ||
    action === 'agent.definition.delete_rejected'
  ) {
    return 'danger'
  }
  if (
    action === 'agent.definition.created' ||
    action === 'agent.definition.enabled' ||
    action === 'agent.definition.restored' ||
    action === 'agent.definition.rolled_back'
  ) {
    return 'success'
  }
  if (
    action === 'agent.definition.disabled' ||
    action === 'agent.definition.delete_requested' ||
    action === 'agent.definition.purge_requested' ||
    action === 'agent.definition.rollback_requested'
  ) {
    return 'warning'
  }
  return 'neutral'
}

/** 条目第二行：改动说明、版本变化、结果异常，按有值才出现的顺序拼。 */
export function summarizeMasterAudit(entry: MasterServerAuditEntry, t?: MasterTextFn): string {
  const tr = resolveMasterText(t)
  const parts: string[] = []
  if (entry.changeSummary) parts.push(entry.changeSummary)
  if (entry.fromVersion !== null && entry.toVersion !== null) {
    parts.push(
      tr('master.shared.opsVersionRange', { from: entry.fromVersion, to: entry.toVersion }),
    )
  } else if (entry.toVersion !== null) {
    parts.push(tr('master.shared.opsVersion', { version: entry.toVersion }))
  } else if (entry.version !== null) {
    parts.push(tr('master.shared.opsVersion', { version: entry.version }))
  }
  if (entry.result === 'failure') parts.push(tr('master.shared.opsExecFailed'))
  return parts.join(' · ')
}

const AUDIT_TIME_FMT = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatMasterAuditTime(timestamp: string): string {
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return timestamp
  return AUDIT_TIME_FMT.format(date)
}
