// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 「我的任务」共用的常量与形状（2026-12-10 O76 拆分，口径不变） */
'use client'

export const TASK_DIALOG_OVERLAY_ID = 'master-my-tasks-dialog'
export const RUN_DETAIL_OVERLAY_ID = 'master-run-detail-dialog'

/** 运行形状与日志形状统一从 master-types 取，本文件不再自存一份（2026-12-05）。 */
import type { MasterRunStep as RunStep, MasterRunView as AgentRunView } from './master-types'

export interface ChildRunView {
  run: AgentRunView
  steps: RunStep[]
  /** 明细接口失败时也给用户一个真实状态，不能一直转“正在读取”。 */
  stepsError?: string
}

export interface HierarchyView {
  parent: AgentRunView
  children: ChildRunView[]
}

export interface ApiBody<T> {
  code: number
  message: string
  errorCode?: string
  data?: T
}

/** 可被「暂停/继续」直接控制的状态。刻意不并进 ACTIVE_RUN_STATUSES：
 *  blocked 是等人工确认，对它显示暂停按钮只会误导。 */
export const RUNNING_STATUSES = new Set(['queued', 'running', 'paused'])
export const BLOCKED_STATUS = 'blocked'

/** 状态中文名与色档统一走 master-utils，不在本文件再存一份（2026-12-05）。 */

/** 对外只露中文角色名；账本里的英文 agent 名不直接展示给最终用户。 */
