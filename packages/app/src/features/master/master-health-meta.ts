// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管 ·「全员体检」共享契约（2026-12-16 立，RN/小程序与 Web 同一份接口）。
 *
 * 判据只认后端给的 verdict/reason —— 端内不再按成功率重算一遍，
 * 否则同一只智能体会出现两个结论。取不到数据就报 unavailable，不画 0。
 */

export type MasterHealthVerdict = 'healthy' | 'watch' | 'critical' | 'idle'

export interface MasterHealthRow {
  definitionId: string
  displayName: string
  name: string
  scope: string
  definitionStatus: string
  total: number
  succeeded: number
  failed: number
  inFlight: number
  successRate: number
  avgDurationMs: number | null
  lastRunAt: string | null
  lastFailedAt: string | null
  lastErrorCode: string | null
  lastErrorMessage: string | null
  verdict: MasterHealthVerdict
  reason: string
}

export interface MasterHealthCounts {
  agents: number
  healthy: number
  watch: number
  critical: number
  idle: number
}

export interface MasterHealthPayload {
  windowDays: number
  since: string
  generatedAt: string
  counts: MasterHealthCounts
  rows: MasterHealthRow[]
}

/** 从接口返回体收窄成视图契约；形状不对返回 null（调用方按「读不到」显示）。 */
export function parseMasterHealthPayload(raw: unknown): MasterHealthPayload | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Partial<MasterHealthPayload>
  if (!Array.isArray(obj.rows)) return null
  const counts = obj.counts
  if (!counts || typeof counts !== 'object') return null
  return {
    windowDays: typeof obj.windowDays === 'number' ? obj.windowDays : 7,
    since: typeof obj.since === 'string' ? obj.since : '',
    generatedAt: typeof obj.generatedAt === 'string' ? obj.generatedAt : '',
    counts: {
      agents: Number(counts.agents) || 0,
      healthy: Number(counts.healthy) || 0,
      watch: Number(counts.watch) || 0,
      critical: Number(counts.critical) || 0,
      idle: Number(counts.idle) || 0,
    },
    rows: obj.rows as MasterHealthRow[],
  }
}

/** 体检顺序：需处置 → 留意 → 正常 → 未参战，同级按失败次数从多到少。 */
const VERDICT_ORDER: Record<MasterHealthVerdict, number> = {
  critical: 0,
  watch: 1,
  healthy: 2,
  idle: 3,
}

export function sortMasterHealthRows(rows: MasterHealthRow[]): MasterHealthRow[] {
  return [...rows].sort((a, b) => {
    const rank = (VERDICT_ORDER[a.verdict] ?? 9) - (VERDICT_ORDER[b.verdict] ?? 9)
    if (rank !== 0) return rank
    return (b.failed ?? 0) - (a.failed ?? 0)
  })
}

/** 成功率给人看的形态：0 次运行不给百分比，免得把「没跑过」读成 0% 失败。 */
export function formatHealthRate(row: MasterHealthRow): string {
  if (!row.total) return ''
  const rate = Number.isFinite(row.successRate) ? row.successRate : 0
  const pct = rate <= 1 ? Math.round(rate * 100) : Math.round(rate)
  return `${pct}%`
}