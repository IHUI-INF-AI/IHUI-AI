// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 总管操作记录的纯展示模型（2026-12-20）。
 *
 * 接口只回后端审计链的脱敏字段；动作怎样说成人话、属于哪一档语气、
 * 版本变化怎样拼成一句话，都只在这里实现一份，弹层与测试共用。
 */

export type MasterAuditFilterKey = 'all' | 'create' | 'update' | 'toggle' | 'delete' | 'rollback'

export const MASTER_AUDIT_FILTERS: ReadonlyArray<{ key: MasterAuditFilterKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'create', label: '新增' },
  { key: 'update', label: '修改' },
  { key: 'toggle', label: '启停' },
  { key: 'delete', label: '删除' },
  { key: 'rollback', label: '恢复与回滚' },
]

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

const ACTION_LABELS: Record<string, string> = {
  'agent.definition.created': '新增了智能体',
  'agent.definition.updated': '修改了智能体',
  'agent.definition.enabled': '启用了智能体',
  'agent.definition.disabled': '停用了智能体',
  'agent.definition.delete_requested': '发起了删除申请',
  'agent.definition.delete_rejected': '驳回了删除申请',
  'agent.definition.deleted': '删除了智能体',
  'agent.definition.purge_requested': '发起了彻底清除申请',
  'agent.definition.purged': '彻底清除了智能体',
  'agent.definition.restored': '恢复了智能体',
  'agent.definition.rollback_requested': '发起了回滚申请',
  'agent.definition.rolled_back': '回滚了智能体',
}

export function auditActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? '操作了智能体'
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
export function summarizeMasterAudit(entry: MasterServerAuditEntry): string {
  const parts: string[] = []
  if (entry.changeSummary) parts.push(entry.changeSummary)
  if (entry.fromVersion !== null && entry.toVersion !== null) {
    parts.push(`第 ${entry.fromVersion} 版 → 第 ${entry.toVersion} 版`)
  } else if (entry.toVersion !== null) {
    parts.push(`第 ${entry.toVersion} 版`)
  } else if (entry.version !== null) {
    parts.push(`第 ${entry.version} 版`)
  }
  if (entry.result === 'failure') parts.push('这次没有执行成功')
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
