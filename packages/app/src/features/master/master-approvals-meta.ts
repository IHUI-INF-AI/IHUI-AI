// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「待你确认」共享屏的类型与文案工具（2026-12-10 O76 第二十六刀），从屏内原样抽出。
 */
import type { TFunction } from '../../types'
import { resolveMasterT } from './master-i18n'

export interface MasterApprovalFinding {
  domain?: string
  count?: number
  hint?: string
}

/** 一条待确认申请。字段与 `/api/agent-registry/approvals` 的返回一一对应，不二次改名。 */
export interface MasterApprovalSummary {
  id: string
  /** delete / disable 等；当前后端只有删除，保留字段以便后续扩展不改契约 */
  action?: string
  status: string
  definitionName: string
  reason?: string | null
  expiresAt?: string | null
  requestedAt?: string | null
  impactFindings?: MasterApprovalFinding[]
}

function shortWhen(iso: string | null | undefined, _locale: string, t?: TFunction): string {
  if (!iso) return ''
  const tr = resolveMasterT(t)
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  const diff = at.getTime() - Date.now()
  const mins = Math.round(diff / 60000)
  if (mins <= 0) return tr('master.approvals.expired')
  if (mins < 60) return tr('master.approvals.minutesLeft', { count: mins })
  const hours = Math.floor(mins / 60)
  if (hours < 24) return tr('master.approvals.hoursLeft', { count: hours })
  const days = Math.floor(hours / 24)
  return tr('master.approvals.daysLeft', { count: days })
}

function impactLine(findings: MasterApprovalFinding[], t?: TFunction): string {
  const tr = resolveMasterT(t)
  const parts = findings
    .map((item) => {
      const count =
        typeof item.count === 'number' ? tr('master.approvals.itemCount', { count: item.count }) : ''
      return [item.domain, count].filter(Boolean).join(' ')
    })
    .filter(Boolean)
  return parts.join(' · ')
}

export { impactLine, shortWhen }
