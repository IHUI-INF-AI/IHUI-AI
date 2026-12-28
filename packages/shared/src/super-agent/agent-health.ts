// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 智能体体检判据(2026-12-08 从 web 的 `master-agent-health.ts` 剥离纯化)。
 *
 * 原实现把「判据」和「Tailwind 色板类名」焊在一起(`borderClass` / `badgeClass`),
 * 于是只有 web 能用,RN 要复用就得连同色名一起抄,而两端的色板根本不是一个命名空间。
 * 这里只留判据本身(等级 / 文案 / 提示),类名映射留在各端承载层 —— 判据从此只有一份,
 * 阈值改动只改这里。
 *
 * 两条最值得管的信号:
 *   - 需关注:近 7 天样本 ≥3 次且成功率不足一半(一次失败不判病)
 *   - 沉睡:最近一次派单距今 ≥14 天
 * 没派过单的不评价 —— 数据不足以判断,不硬塞一个「健康」标签骗人。
 */

export type AgentHealthLevel = 'watch' | 'dormant'

export interface AgentHealthFinding {
  level: AgentHealthLevel
  /** 角标文案(已含关键数字) */
  label: string
  /** 悬停/点击说明:写给用户看的下一步 */
  hint: string
  /** watch 档:近 7 天成功率百分比(四舍五入到整数) */
  successPct?: number
  /** watch 档:近 7 天样本数 */
  runs7d?: number
  /** dormant 档:距最近一次派单的天数 */
  dormantDays?: number
}

/** 低成功率门槛:近 7 天至少这么多次样本才判 */
export const WATCH_MIN_RUNS_7D = 3
/** 低成功率门槛:成功率低于该值判「需关注」 */
export const WATCH_MAX_SUCCESS_RATE = 0.5
/** 沉睡门槛:最近一次派单距今达到该天数 */
export const DORMANT_MIN_DAYS = 14

export interface JudgeAgentHealthInput {
  runsTotal: number
  runs7d: number
  /** 0..1;null/undefined = 没有可判定的样本 */
  successRate: number | null | undefined
  /** 最近一次派单时刻(ISO);空 = 从未派过 */
  lastRunAt: string | null | undefined
  /** 注入「现在」便于测试;缺省 Date.now() */
  now?: number
}

export function judgeAgentHealth(input: JudgeAgentHealthInput): AgentHealthFinding | null {
  const { runsTotal, runs7d, successRate, lastRunAt } = input
  if (!runsTotal || runsTotal <= 0) return null
  const now = input.now ?? Date.now()

  if (
    runs7d >= WATCH_MIN_RUNS_7D &&
    typeof successRate === 'number' &&
    Number.isFinite(successRate) &&
    successRate < WATCH_MAX_SUCCESS_RATE
  ) {
    const pct = Math.round(successRate * 100)
    return {
      level: 'watch',
      label: `需关注 · 成功率 ${pct}%`,
      hint: `近 7 天派单 ${runs7d} 次,成功率不足一半。建议点开看失败原因,或给它补一条约束再派。`,
      successPct: pct,
      runs7d,
    }
  }

  const at = lastRunAt ? Date.parse(lastRunAt) : Number.NaN
  if (!Number.isNaN(at)) {
    const days = Math.floor((now - at) / 86_400_000)
    if (days >= DORMANT_MIN_DAYS) {
      return {
        level: 'dormant',
        label: `沉睡 ${days} 天`,
        hint: '这个智能体已经两周以上没接到派单。需要它时直接跟总管说,或考虑停用。',
        dormantDays: days,
      }
    }
  }

  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
