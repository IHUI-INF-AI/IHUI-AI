// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 派单状态语义单源(2026-12-07 立)。
 *
 * 背景:同一个状态此前在四处各写一份——web 的 MasterDispatchInspector、
 * SubagentDetailClient、RN 的 SubagentsScreen、以及小程序;文案与色调必然漂移
 * (「失败」在一处红、另一处灰)。这里收成一张表:
 *  - 中文文案与语义 tone 只在这里定义;
 *  - 端内只做「tone → 本端类名/StyleSheet」这一层平台翻译(web 用 Tailwind、RN 用
 *    StyleSheet),不再各写第二张状态表。
 *
 * tone 取 element-pack 的 ElementPackTone(neutral/info/success/warning/danger),
 * 与背景任务卡同一套语义:用户看到同一种颜色只代表同一类事。
 */

import type { ElementPackTone } from '../chat/element-pack'
import type { ExtendedDispatchStatus } from './index'

/** 十态中文文案(与后端 ExtendedDispatchStatus 一一对应;新增状态必须同改 index.ts 与这里) */
export const DISPATCH_STATUS_LABELS: Record<ExtendedDispatchStatus, string> = {
  pending: '等待',
  queued: '排队中',
  running: '运行中',
  paused: '已暂停',
  completed: '已完成',
  failed: '失败',
  cancelled: '已取消',
  interrupted: '已中断',
  preempted: '被抢占',
  quota_exceeded: '配额超限',
}

/** 十态语义色调;端内把 tone 翻成本端颜色,不再维护第二张状态表 */
export const DISPATCH_STATUS_TONES: Record<ExtendedDispatchStatus, ElementPackTone> = {
  completed: 'success',
  failed: 'danger',
  cancelled: 'neutral',
  preempted: 'warning',
  quota_exceeded: 'danger',
  pending: 'neutral',
  queued: 'neutral',
  running: 'info',
  paused: 'warning',
  interrupted: 'warning',
}

/**
 * 终态判据:只有这些状态会释放并发槽位、触发排队出队。
 * 与后端 `apps/api/src/services/subagent-dispatch-service.ts` 的 `isTerminalDispatchStatus`
 * 逐态对齐(completed/failed/cancelled/preempted/quota_exceeded);改一处必须同改两处。
 */
export const DISPATCH_TERMINAL_STATUSES: ReadonlySet<string> = new Set<string>([
  'completed',
  'failed',
  'cancelled',
  'preempted',
  'quota_exceeded',
])

/**
 * 活跃判据:仍在占并发槽位的状态(pending|running)。
 * queued/interrupted 未终态但也不占槽(后端同语义),因此不在此列。
 */
export const DISPATCH_ACTIVE_STATUSES: ReadonlySet<string> = new Set<string>(['pending', 'running'])

export function isDispatchTerminalStatus(status: string): boolean {
  return DISPATCH_TERMINAL_STATUSES.has(status)
}

export function isDispatchActiveStatus(status: string): boolean {
  return DISPATCH_ACTIVE_STATUSES.has(status)
}

/** 文案查表:未知态回退原值,不抛(向后兼容新状态先到端侧的场景) */
export function dispatchStatusLabel(status: string): string {
  return DISPATCH_STATUS_LABELS[status as ExtendedDispatchStatus] ?? status
}

/** 色调查表:未知态回退 neutral,不猜语义 */
export function dispatchStatusTone(status: string): ElementPackTone {
  return DISPATCH_STATUS_TONES[status as ExtendedDispatchStatus] ?? 'neutral'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
