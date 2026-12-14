// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 智能体体检判据 —— 兼容出口(2026-12-15 收敛)。
 *
 * 本文件原是同名判据的第二份独立实现(阈值/文案/函数体各自一份),与
 * `super-agent/agent-health.ts` 并存;改阈值要改两处,必然漂移。
 * 现改为纯转出:实现与阈值只存在 `super-agent/agent-health.ts` 一处,
 * 这里仅保留历史导出名(`AgentHealthVerdict` / `AgentHealthInput`)供既有引用不断链。
 */

export {
  judgeAgentHealth,
  WATCH_MIN_RUNS_7D,
  WATCH_MAX_SUCCESS_RATE,
  DORMANT_MIN_DAYS,
} from '../super-agent/agent-health'
export type {
  AgentHealthLevel,
  AgentHealthFinding as AgentHealthVerdict,
  JudgeAgentHealthInput as AgentHealthInput,
} from '../super-agent/agent-health'