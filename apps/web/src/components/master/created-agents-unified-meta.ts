// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 「全部（三套）」视图的分组顺序、来源提示与动作文案（2026-12-10 O76 第九刀）。 */

import type { UnifiedAgentItem } from './master-types'

export const UNIFIED_SOURCE_ORDER: Array<UnifiedAgentItem['source']> = [
  'registry',
  'workspace',
  'subagent-role',
]

export const UNIFIED_SOURCE_HINT: Record<UnifiedAgentItem['source'], string> = {
  registry: '能派单、有版本与运行账本，可直接对话与停用',
  workspace: '上架在智能体市场；提示词与模型在这里改，资料与上下架回它自己的页面',
  'subagent-role': '自定义子智能体角色，当前只存在服务进程里',
}

export const ACTION_LABELS: Record<string, string> = {
  chat: '对话',
  edit: '编辑',
  toggle: '停用/启用',
  delete: '删除',
  restore: '恢复',
  open: '去原页面',
}

export function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action
}

export const DEGRADED_LABELS: Record<string, string> = {
  registry: '注册表',
  workspace: '工作台',
  'subagent-role': '子智能体角色',
}
