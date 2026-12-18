// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管运行汇总（2026-12-09 立）——把「这段时间干得怎么样」变成一份纯函数结果。
 *
 * 背景：账本只提供单次 `run_stats`（这一次跑了几步、花了多少 token），
 * 用户问「最近一周成功率多少 / 平均一次要多久 / 哪种模式最常用」时，
 * 总管没有可引用的数。这里把窗口内的 run 行一次性折成汇总：
 * 成功率、平均耗时、第 90 百分位耗时、token/积分总量、按模式分布。
 *
 * 口径只在这里定义一份：API 查询只负责把行捞出来，统计全部交给本模块，
 * 测试与将来的三端展示同取这一份，禁止端内各自再算一套。
 */

/** 已经收尾的状态：这些才算进成功率分母；运行中/排队中不参与。 */
export const RUN_SUMMARY_TERMINAL_STATUSES = [
  'succeeded',
  'failed',
  'canceled',
  'timeout',
] as const

/** 一条 run 的最小字段集合（账本查询按这组列裁剪，避免整行搬运）。 */
export interface RunSummaryRow {
  mode: string
  status: string
  startedAt: string | null
  endedAt: string | null
  inputTokens: number
  outputTokens: number
  /** 库里是 numeric，驱动给字符串；这里两种都收。 */
  costPoints: string | number
}

export interface RunSummaryModeBucket {
  mode: string
  total: number
  succeeded: number
  failed: number
  /** 该模式内部成功率（成功 / 该模式已收尾数）。 */
  successRate: number
  /** 该模式内已收尾且两端时间齐备的 run 的平均耗时；没有可算的为 null。 */
  avgDurationMs: number | null
}

export interface RunSummary {
  total: number
  succeeded: number
  failed: number
  canceled: number
  /** 排队/运行中/暂停/阻塞等尚未收尾的数量。 */
  inFlight: number
  /** 成功 /（成功+失败+取消+超时）。没有任何收尾的 run 时为 0。 */
  successRate: number
  /** 已收尾且两端时间齐备的 run 的平均耗时。 */
  avgDurationMs: number | null
  /** 同上样本的第 90 百分位耗时（最近秩法，向上取整）。 */
  p90DurationMs: number | null
  totalTokens: number
  totalCostPoints: number
  byMode: RunSummaryModeBucket[]
}

function durationOf(row: RunSummaryRow): number | null {
  if (!row.startedAt || !row.endedAt) return null
  const start = Date.parse(row.startedAt)
  const end = Date.parse(row.endedAt)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null
  return end - start
}

function average(values: number[]): number | null {
  if (values.length === 0) return null
  const sum = values.reduce((acc, cur) => acc + cur, 0)
  return Math.round(sum / values.length)
}

/** 最近秩法第 90 百分位：把样本升序排，取 ceil(0.9*n)-1 位。 */
function percentile90(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.max(0, Math.ceil(sorted.length * 0.9) - 1)
  return sorted[index] ?? null
}

/** 金额按 12,4 精度入库；求和后同样收敛到 4 位，避免浮点尾巴。 */
function roundCost(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round(value * 10000) / 10000
}

function toCost(row: RunSummaryRow): number {
  const parsed = typeof row.costPoints === 'number' ? row.costPoints : Number(row.costPoints)
  return Number.isFinite(parsed) ? parsed : 0
}

function isTerminal(status: string): boolean {
  return (RUN_SUMMARY_TERMINAL_STATUSES as readonly string[]).includes(status)
}

export function summarizeRuns(rows: readonly RunSummaryRow[]): RunSummary {
  const total = rows.length
  let succeeded = 0
  let failed = 0
  let canceled = 0
  let inFlight = 0
  let totalTokens = 0
  let totalCost = 0
  const durations: number[] = []
  const modes = new Map<string, RunSummaryRow[]>()
  const modeDurations = new Map<string, number[]>()

  for (const row of rows) {
    if (row.status === 'succeeded') succeeded += 1
    else if (row.status === 'failed') failed += 1
    else if (row.status === 'canceled') canceled += 1
    if (!isTerminal(row.status)) inFlight += 1

    totalTokens += row.inputTokens + row.outputTokens
    totalCost += toCost(row)

    const duration = durationOf(row)
    if (duration !== null) durations.push(duration)

    const mode = row.mode || 'unknown'
    const bucket = modes.get(mode)
    if (bucket) bucket.push(row)
    else modes.set(mode, [row])
    if (duration !== null) {
      const list = modeDurations.get(mode)
      if (list) list.push(duration)
      else modeDurations.set(mode, [duration])
    }
  }

  const terminalCount = succeeded + failed + canceled + rows.filter((r) => r.status === 'timeout').length

  const byMode: RunSummaryModeBucket[] = [...modes.entries()].map(([mode, modeRows]) => {
    const modeSucceeded = modeRows.filter((r) => r.status === 'succeeded').length
    const modeFailed = modeRows.filter((r) => r.status === 'failed').length
    const modeTerminal = modeRows.filter((r) => isTerminal(r.status)).length
    return {
      mode,
      total: modeRows.length,
      succeeded: modeSucceeded,
      failed: modeFailed,
      successRate: modeTerminal === 0 ? 0 : modeSucceeded / modeTerminal,
      avgDurationMs: average(modeDurations.get(mode) ?? []),
    }
  })
  byMode.sort((a, b) => (b.total === a.total ? a.mode.localeCompare(b.mode) : b.total - a.total))

  return {
    total,
    succeeded,
    failed,
    canceled,
    inFlight,
    successRate: terminalCount === 0 ? 0 : succeeded / terminalCount,
    avgDurationMs: average(durations),
    p90DurationMs: percentile90(durations),
    totalTokens,
    totalCostPoints: roundCost(totalCost),
    byMode,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
