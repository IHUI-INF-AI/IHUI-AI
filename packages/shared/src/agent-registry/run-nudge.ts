// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管主动留言（Nudge）的共享判据（2026-12-17 上收）。
 *
 * Web 的 MasterNudge / MasterGlobalNotifier 与移动端的 useMasterNudge 共用：
 * - pickFinishedRunsSince：水位之后到达终态的顶层运行，新到旧排（子运行不单独播报）；
 * - pickRecentFailedRun：24 小时内最近一条顶层失败运行，给旧账兜底提醒用。
 */
import { TERMINAL_RUN_STATUSES } from './contracts'

export const NUDGE_FAILED_WINDOW_MS = 24 * 60 * 60 * 1000

export interface NudgeRunLike {
  id?: string
  parentRunId?: string | null
  status?: string | null
  endedAt?: string | null
}

/** 水位之后到达终态的顶层运行，新到旧排；子运行不单独播报。 */
export function pickFinishedRunsSince<T extends NudgeRunLike>(
  runs: readonly T[],
  sinceMs: number,
): T[] {
  const terminal: ReadonlySet<string> = new Set(TERMINAL_RUN_STATUSES)
  return runs
    .filter((run) => !run.parentRunId && terminal.has(String(run.status)) && run.endedAt)
    .filter((run) => {
      const at = Date.parse(run.endedAt ?? '')
      return Number.isFinite(at) && at > sinceMs
    })
    .sort((a, b) => Date.parse(b.endedAt ?? '') - Date.parse(a.endedAt ?? ''))
}

/** 24 小时内最近一条顶层失败运行（endedAt 缺失时退到 createdAt）。 */
export function pickRecentFailedRun<T extends NudgeRunLike & { createdAt?: string | null }>(
  runs: readonly T[],
  nowMs: number = Date.now(),
): T | null {
  const found = runs.find((run) => {
    if (run.parentRunId || run.status !== 'failed') return false
    const at = Date.parse(run.endedAt ?? run.createdAt ?? '')
    return Number.isFinite(at) && nowMs - at <= NUDGE_FAILED_WINDOW_MS
  })
  return found ?? null
}
