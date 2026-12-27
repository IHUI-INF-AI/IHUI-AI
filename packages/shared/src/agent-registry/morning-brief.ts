// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管「晨报」判据（2026-12-17 上收，Web 与移动端共用一份）。
 *
 * 每天第一次打开总管，把昨儿（本地自然日）顶层运行说一句：跑了几件、几件没成。
 * 只读运行账本原始条目，不做估算；昨天一件没跑或输入读不到 → 返回 null，不拿 0 冒充「很平静」。
 */
export const MORNING_BRIEF_STORAGE_KEY = 'master:morning-brief-at'
export const MORNING_BRIEF_TITLE = '早，昨天的账我看过了'

const DAY_MS = 24 * 60 * 60 * 1000

export interface MorningBriefRunLike {
  parentRunId?: string | null
  status?: string | null
  endedAt?: string | null
}

export interface MorningBriefStats {
  total: number
  failed: number
}

/** 本地自然日键（与 Web 原实现逐字一致：年-月-日，不补零）。 */
export function morningDayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

/**
 * 从运行账本里挑出「昨天结束的顶层运行」并汇总成败。
 * - 子运行（带 parentRunId）不重复计数；
 * - 没结束 / 结束时间解析不了的条目不算；
 * - 昨天一件都没有 → null（调用方据此不播报）。
 */
export function computeMorningBriefStats(
  runs: readonly MorningBriefRunLike[],
  now: Date = new Date(),
): MorningBriefStats | null {
  const yesterday = morningDayKey(new Date(now.getTime() - DAY_MS))
  const items = runs.filter((run) => {
    if (run.parentRunId) return false
    const at = Date.parse(run.endedAt ?? '')
    return Number.isFinite(at) && morningDayKey(new Date(at)) === yesterday
  })
  if (items.length === 0) return null
  return {
    total: items.length,
    failed: items.filter((run) => run.status !== 'succeeded').length,
  }
}

/** 晨报正文（与 Web 原话术逐字一致）。 */
export function morningBriefDetail(stats: MorningBriefStats): string {
  return stats.failed > 0
    ? `昨儿跑了 ${stats.total} 件，${stats.failed} 件没成。要细账就说「复盘一下最近七天的运行」。`
    : `昨儿跑了 ${stats.total} 件，全成了。想看得更远就说「复盘一下最近七天的运行」。`
}
