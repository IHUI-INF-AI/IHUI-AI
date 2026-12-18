// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 运行日志 → 执行步骤 的单一映射（2026-12-09 上收）。
 *
 * 背景：总管任务屏三端都要「展开某条任务看它干了哪几步」。Web 的两处面板各自写过
 * 一份 `logs.filter(type==='step').map(payload)`；RN 与小程序宿主此前根本没注入取数，
 * 展开永远是空的。映射口径上收到这里，三端只负责取、不再各自判。
 *
 * 边界：只认 `type==='step'` 且 payload 为非数组对象；字段做类型守卫，
 * 坏字段丢弃而不是冒充（`durationMs` 负数/NaN、空串 `agent` 均不入）。
 * 顺序保持日志原始先后（seq 已由服务端排序）。
 */

import type { MasterRunStep } from './view'

/** 日志行的最小形状：只关心 `type` 与 `payload`，多余字段一律不看。 */
export interface RunLogItemLike {
  type?: string
  payload?: unknown
}

/** 把运行日志行收敛成步骤数组；非 step 行与坏载荷静默跳过（不抛错，屏内详略自定）。 */
export function toMasterRunSteps(
  items: readonly RunLogItemLike[] | null | undefined,
): MasterRunStep[] {
  if (!items || items.length === 0) return []
  const steps: MasterRunStep[] = []
  for (const item of items) {
    if (!item || item.type !== 'step') continue
    const payload = item.payload
    if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) continue
    const record = payload as Record<string, unknown>
    const step: MasterRunStep = {}
    if (typeof record.agent === 'string' && record.agent.trim() !== '') {
      step.agent = record.agent
    }
    if (typeof record.status === 'string' && record.status.trim() !== '') {
      step.status = record.status
    }
    if (
      typeof record.durationMs === 'number' &&
      Number.isFinite(record.durationMs) &&
      record.durationMs >= 0
    ) {
      step.durationMs = record.durationMs
    }
    if (typeof record.runId === 'string' && record.runId.trim() !== '') {
      step.runId = record.runId
    }
    steps.push(step)
  }
  return steps
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
