// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 智能体体检判据（跨端单源，2026-12-07 从 web 面板下沉）。
 *
 * 起因：注册表里每个智能体都能看到战绩数字，但「哪个其实已经跑不动了」要用户
 * 自己逐个对比。web 先把两条最值得管的信号收成纯判据（`master-agent-health.ts`），
 * 移动端（RN 与小程序共用 `packages/app`）要画同一枚角标时若再抄一遍，阈值必然漂移。
 * 这里只留与平台无关的部分：档位、阈值、文案与关键数字；各端自己把 level 映射成
 * 颜色与类名（web 的 Tailwind 类、RN 的 tone 都不该住进共享层）。
 *
 * 两条信号：
 *   - 需关注：近 7 天样本 ≥3 次且成功率不足一半（一次失败不判病）
 *   - 沉睡：最近一次派单距今 ≥14 天（两周没接到活）
 * 没派过单的不评价 —— 数据不足以判断，不硬塞一个「健康」标签骗人。
 */
export type AgentHealthLevel = 'watch' | 'dormant'

export interface AgentHealthVerdict {
  level: AgentHealthLevel
  /** 角标文案（已含关键数字），三端同词 */
  label: string
  /** 展开/悬停说明：写给用户看的下一步 */
  hint: string
  /** watch 档：近 7 天成功率百分比（四舍五入到整数） */
  successPct?: number
  /** watch 档：近 7 天样本数 */
  runs7d?: number
  /** dormant 档：距最近一次派单的天数 */
  dormantDays?: number
}

/** 低成功率门槛：近 7 天至少这么多次样本才判 */
export const WATCH_MIN_RUNS_7D = 3
/** 低成功率门槛：成功率低于该值判「需关注」 */
export const WATCH_MAX_SUCCESS_RATE = 0.5
/** 沉睡门槛：最近一次派单距今达到该天数 */
export const DORMANT_MIN_DAYS = 14

export interface AgentHealthInput {
  runsTotal: number
  runs7d: number
  /** 0..1；null/undefined = 没有可判定的样本 */
  successRate: number | null | undefined
  /** 最近一次派单时刻（ISO）；空 = 从未派过 */
  lastRunAt: string | null | undefined
  /** 注入「现在」便于测试；缺省 Date.now() */
  now?: number
}

export function judgeAgentHealth(input: AgentHealthInput): AgentHealthVerdict | null {
  const { runsTotal, runs7d, successRate, lastRunAt } = input
  // 没派过单：数据不足以判断，不评价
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
      hint: `近 7 天派单 ${runs7d} 次，成功率不足一半。建议点开看失败原因，或给它补一条约束再派。`,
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
        hint: '这个智能体已经两周以上没接到派单。需要它时直接跟总管说，或考虑停用。',
        dormantDays: days,
      }
    }
  }

  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
