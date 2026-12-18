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
  // 「内置定义不可删」原来每张卡都挂一行，11 张卡重复 11 遍；这类整组成立的规则
  // 讲一次就够（2026-12-14 提密度），卡内只留能点的动作。
  registry: '有版本、有运行账本，能直接对话与停用；内置定义不可删',
  workspace:
    '上架在智能体市场；资料与上下架回它自己的页面，没接调度的先「接进总管调度」才有提示词可改',
  'subagent-role': '自定义角色，长期保存；可就地编辑或删除，删掉不能恢复',
}

/**
 * 分组标题说人话（2026-12-13）：后端给的 sourceLabel 是「注册表 / 工作台 / 子智能体角色」，
 * 那是实现分层，不是用户的心智模型。对用户只有一件事要判断——能不能直接派活。
 * 三组标题仍保留，但改成从「我要用它」出发的说法，来源退回卡片角标。
 */
export const UNIFIED_SOURCE_TITLE: Record<UnifiedAgentItem['source'], string> = {
  registry: '能直接派活的',
  workspace: '工作台上的',
  'subagent-role': '备用角色',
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
