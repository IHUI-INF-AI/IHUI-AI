// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 路由组管理面板共用类型与选项（2026-12-21，Web 管理面）。 */

export type RoutingStrategy =
  | 'order'
  | 'rotate'
  | 'weight'
  | 'cheap'
  | 'fast'
  | 'usage'
  | 'smart'
  | 'pace'
  | 'manual'
  | 'intent'

export const ROUTING_STRATEGY_OPTIONS: Array<{ value: RoutingStrategy; label: string }> = [
  { value: 'order', label: 'order · 按优先级顺序失败切换' },
  { value: 'rotate', label: 'rotate · 轮转' },
  { value: 'weight', label: 'weight · 按权重抽样' },
  { value: 'cheap', label: 'cheap · 单价低优先' },
  { value: 'fast', label: 'fast · 延迟低优先' },
  { value: 'usage', label: 'usage · 用量少优先' },
  { value: 'smart', label: 'smart · 综合打分' },
  { value: 'pace', label: 'pace · 按节奏/额度消耗' },
  { value: 'manual', label: 'manual · 手动指定' },
  { value: 'intent', label: 'intent · 意图判断选路' },
]

export type RoutingStays = 'auto' | 'session' | 'turn' | 'off' | 'strict'

export const ROUTING_STAYS_OPTIONS: Array<{ value: RoutingStays; label: string }> = [
  { value: 'auto', label: 'auto · 一轮内保持 + 30 分钟空闲保持' },
  { value: 'session', label: 'session · 整个会话保持' },
  { value: 'turn', label: 'turn · 只在同一轮内保持' },
  { value: 'off', label: 'off · 每次重新选路' },
  { value: 'strict', label: 'strict · 锁定成员，不做故障转移' },
]

export interface RoutingGroupMemberRow {
  id?: string
  model: string
  weight?: number
  priority?: number
  enabled?: boolean
}

export interface RoutingGroupRuleRow {
  [key: string]: unknown
}

export interface RoutingGroupAdminRow {
  id: string
  slug: string
  displayName?: string | null
  strategy: string
  enabled?: boolean
  stays?: string | null
  classifier?: string | null
  classifyPrompt?: string | null
  classifyImage?: boolean
  classifyTimeout?: number
  rules?: RoutingGroupRuleRow[]
  remark?: string | null
  members?: RoutingGroupMemberRow[]
}

export type EditorMode = 'create' | 'edit' | 'copy'

export type EditorState = {
  open: boolean
  mode: EditorMode
  group: RoutingGroupAdminRow | null
}

export const ROUTING_GROUPS_ADMIN_KEY = ['admin', 'relay', 'routing-groups-admin'] as const
export const ROUTING_GROUPS_VIEW_KEY = ['admin', 'relay', 'routing-groups-view'] as const

export const ROUTES_RULE_EXAMPLE =
  '[{"tokens": 100000, "use": "claude-opus-5-5"}, {"agents": ["codex"], "pause": "gpt-5.1"}]'
