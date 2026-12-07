// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 智能体体检判据（web 渲染层，2026-12-07 立；判据本体已下沉 shared）。
 *
 * 起因：注册表里每个智能体都能看到战绩数字，但「哪个其实已经跑不动了」要用户
 * 自己逐个对比。这里把两条最值得管的信号收成纯判据，列表页直接按结论画角标：
 *   - 需关注：近 7 天样本 ≥3 次且成功率不足一半（一次失败不判病）
 *   - 沉睡：最近一次派单距今 ≥14 天（两周没接到活）
 * 没派过单的不评价 —— 数据不足以判断，不硬塞一个「健康」标签骗人。
 *
 * 阈值与文案只在 `@ihui/shared/subagents` 的 `agent-health` 定义一次（RN/小程序
 * 消费同一份）；本文件只负责把 level 映射成 web 的 Tailwind 类，渲染层不再各写 if。
 */
import {
  judgeAgentHealth as judgeAgentHealthCore,
  type AgentHealthInput,
  type AgentHealthLevel,
} from '@ihui/shared/subagents'

export type { AgentHealthLevel, AgentHealthInput }
export { DORMANT_MIN_DAYS, WATCH_MAX_SUCCESS_RATE, WATCH_MIN_RUNS_7D } from '@ihui/shared/subagents'

export interface AgentHealth {
  level: AgentHealthLevel
  /** 角标文案（已含关键数字） */
  label: string
  /** 悬停说明：写给用户看的下一步 */
  hint: string
  /** 卡片描边类（选中态优先级更高，由调用方决定） */
  borderClass: string
  /** 角标底色/文字类 */
  badgeClass: string
}

/** level → web 类名（唯一映射点，新增档位只改这里） */
const BORDER_CLASS_BY_LEVEL: Record<AgentHealthLevel, string> = {
  watch: 'border-master-orange-soft',
  dormant: 'border-master-line-3',
}
const BADGE_CLASS_BY_LEVEL: Record<AgentHealthLevel, string> = {
  watch: 'bg-master-orange-soft text-master-orange',
  dormant: 'bg-master-soft-3 text-master-ink-faint',
}

export function judgeAgentHealth(input: AgentHealthInput): AgentHealth | null {
  const verdict = judgeAgentHealthCore(input)
  if (!verdict) return null
  return {
    level: verdict.level,
    label: verdict.label,
    hint: verdict.hint,
    borderClass: BORDER_CLASS_BY_LEVEL[verdict.level],
    badgeClass: BADGE_CLASS_BY_LEVEL[verdict.level],
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
