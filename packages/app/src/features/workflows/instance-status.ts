// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工作流实例状态:类型、文案键表、徽章配色 —— 两个屏共用的唯一出处。
 *
 * 立因(2026-12-13):`WorkflowDetailScreen` 与 `WorkflowInstanceDetailScreen` 曾各自
 * 抄一份 `INST_STATUS_KEYS`(5 条 i18n 键)、`instBadgeBg` 与 `instBadgeFg`(各 6 行)。
 * 三样都是逐字相同。状态徽章是同一套语义 —— 列表页与详情页对同一个 running 实例,
 * 颜色必须一模一样;抄两份时改一份就会出现「列表里是琥珀色、点进去变橙」这种没人报的偏差。
 *
 * 配色口径照旧,全部走既有 token,不新增色值:
 * - pending   → surface.muted / text.secondary
 * - running   → warning.amberLight / warning.amberText
 * - completed → success.light / success.deepText
 * - failed    → danger.light / danger.DEFAULT
 * - cancelled → warning.orangeLight / warning.amberText
 */
import { getTokens } from '../../theme/tokens'

type Tk = ReturnType<typeof getTokens>

export type WfInstanceStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'

/** 状态 → i18n 键。两屏都当作 `INST_STATUS_KEYS` 用,键名保持原样以免改调用点 */
export const INST_STATUS_KEYS: Record<WfInstanceStatus, string> = {
  pending: 'workflowsPage.statusPending',
  running: 'workflowsPage.statusRunning',
  completed: 'workflowsPage.statusCompleted',
  failed: 'workflowsPage.statusFailed',
  cancelled: 'workflowsPage.statusCancelled',
}

export function instBadgeBg(tk: Tk, status: WfInstanceStatus): string {
  if (status === 'pending') return tk.surface.muted
  if (status === 'running') return tk.warning.amberLight
  if (status === 'completed') return tk.success.light
  if (status === 'failed') return tk.danger.light
  return tk.warning.orangeLight
}

export function instBadgeFg(tk: Tk, status: WfInstanceStatus): string {
  if (status === 'pending') return tk.text.secondary
  if (status === 'running') return tk.warning.amberText
  if (status === 'completed') return tk.success.deepText
  if (status === 'failed') return tk.danger.DEFAULT
  return tk.warning.amberText
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
