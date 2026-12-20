export interface RawMasterApproval {
  id: string
  action?: string
  status: string
  definitionName?: string | null
  reason?: string | null
  expiresAt?: string | null
  requestedAt?: string | null
  impactSnapshot?: {
    findings?: Array<{ domain?: string; count?: number; hint?: string }>
  }
}

export interface MasterApprovalSummaryLike {
  id: string
  action?: string
  status: string
  definitionName: string
  reason: string | null
  expiresAt: string | null
  requestedAt: string | null
  impactFindings: Array<{ domain?: string; count?: number; hint?: string }>
}

/** 将待确认申请接口行转换为共享摘要结构（补齐缺省字段与影响项默认空数组）。 */
export function toMasterApprovalSummary(row: RawMasterApproval): MasterApprovalSummaryLike {
  return {
    id: row.id,
    action: row.action,
    status: row.status,
    definitionName: row.definitionName ?? '',
    reason: row.reason ?? null,
    expiresAt: row.expiresAt ?? null,
    requestedAt: row.requestedAt ?? null,
    impactFindings: row.impactSnapshot?.findings ?? [],
  }
}
