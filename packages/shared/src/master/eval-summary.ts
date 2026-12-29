// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管评测效能汇总（2026-12-30 立）的共享读法。
 *
 * 数据源 = ai-service `GET /api/v1/ai/master/eval/summary`（读 benchmarks/tool-use/reports
 * 下文件名同时含 master 与 summary 的 JSON，按修改时间倒序）。Web 体检面板效能卡、RN 共享屏
 * 共用这一份解析与换算，各端只画界面；形状不对返回 null（界面写「读不到」），不编造 0。
 */

export interface MasterEvalSummaryItem {
  runId: string | null
  file: string
  endedAt: string
  total: number
  passed: number
  passRate: number | null
  infraErrors: number | null
  avgDurationMs: number | null
  hallucinatedCompletions: number | null
  machineFallbackRuns: number | null
  model: string | null
}

export interface MasterEvalSummaryPayload {
  sourceDir: string
  candidateCount: number
  latest: MasterEvalSummaryItem | null
  history: MasterEvalSummaryItem[]
}

function toNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function toText(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

export function parseMasterEvalSummaryItem(raw: unknown): MasterEvalSummaryItem | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const total = toNumber(row.total)
  const passed = toNumber(row.passed)
  if (total === null || passed === null) return null
  const rawRate = toNumber(row.passRate)
  const passRate = rawRate === null ? (total > 0 ? passed / total : null) : rawRate
  return {
    runId: toText(row.runId),
    file: toText(row.file) ?? '',
    endedAt: toText(row.endedAt) ?? '',
    total,
    passed,
    passRate,
    infraErrors: toNumber(row.infraErrors),
    avgDurationMs: toNumber(row.avgDurationMs),
    hallucinatedCompletions: toNumber(row.hallucinatedCompletions),
    machineFallbackRuns: toNumber(row.machineFallbackRuns),
    model: toText(row.model),
  }
}

export function parseMasterEvalSummaryPayload(raw: unknown): MasterEvalSummaryPayload | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const candidateCount = toNumber(row.candidateCount)
  if (candidateCount === null) return null
  const history = (Array.isArray(row.history) ? row.history : [])
    .map(parseMasterEvalSummaryItem)
    .filter((item): item is MasterEvalSummaryItem => item !== null)
  const latest = parseMasterEvalSummaryItem(row.latest) ?? history[0] ?? null
  return {
    sourceDir: toText(row.sourceDir) ?? '',
    candidateCount,
    latest,
    history,
  }
}

/** 通过率归一成百分数文本：后端是 0~1 小数，旧报告若直接写百分数（>1）也照认；最多一位小数。 */
export function formatMasterEvalPercent(rate: number | null): string {
  if (rate === null || !Number.isFinite(rate)) return ''
  const pct = rate <= 1 ? rate * 100 : rate
  const rounded = Math.round(pct * 10) / 10
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)}%`
}

/** 平均耗时：毫秒 → 秒文本（一位小数）。取不到返回空串。 */
export function formatMasterEvalSeconds(avgDurationMs: number | null): string {
  if (avgDurationMs === null || !Number.isFinite(avgDurationMs) || avgDurationMs < 0) return ''
  return (avgDurationMs / 1000).toFixed(1)
}
