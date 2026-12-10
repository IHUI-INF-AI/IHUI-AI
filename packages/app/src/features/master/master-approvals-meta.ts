// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「待你确认」共享屏的类型与文案工具（2026-12-10 O76 第二十六刀），从屏内原样抽出。
 */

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

function shortWhen(iso: string | null | undefined, locale: string): string {
  if (!iso) return ''
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  const diff = at.getTime() - Date.now()
  const mins = Math.round(diff / 60000)
  if (mins <= 0) return locale === 'zh' ? '已到期' : 'expired'
  if (mins < 60) return locale === 'zh' ? `还剩 ${mins} 分钟` : `${mins}m left`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return locale === 'zh' ? `还剩 ${hours} 小时` : `${hours}h left`
  const days = Math.floor(hours / 24)
  return locale === 'zh' ? `还剩 ${days} 天` : `${days}d left`
}

function impactLine(findings: MasterApprovalFinding[]): string {
  const parts = findings
    .map((item) => {
      const count = typeof item.count === 'number' ? `${item.count} 项` : ''
      return [item.domain, count].filter(Boolean).join(' ')
    })
    .filter(Boolean)
  return parts.join(' · ')
}

export { impactLine, shortWhen }
