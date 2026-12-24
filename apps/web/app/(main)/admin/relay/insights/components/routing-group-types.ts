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

export const ROUTING_STRATEGY_OPTIONS: Array<{ value: RoutingStrategy; labelKey: string }> = [
  { value: 'order', labelKey: 'strategyOrder' },
  { value: 'rotate', labelKey: 'strategyRotate' },
  { value: 'weight', labelKey: 'strategyWeight' },
  { value: 'cheap', labelKey: 'strategyCheap' },
  { value: 'fast', labelKey: 'strategyFast' },
  { value: 'usage', labelKey: 'strategyUsage' },
  { value: 'smart', labelKey: 'strategySmart' },
  { value: 'pace', labelKey: 'strategyPace' },
  { value: 'manual', labelKey: 'strategyManual' },
  { value: 'intent', labelKey: 'strategyIntent' },
]

export type RoutingStays = 'auto' | 'session' | 'turn' | 'off' | 'strict'

export const ROUTING_STAYS_OPTIONS: Array<{ value: RoutingStays; labelKey: string }> = [
  { value: 'auto', labelKey: 'staysAuto' },
  { value: 'session', labelKey: 'staysSession' },
  { value: 'turn', labelKey: 'staysTurn' },
  { value: 'off', labelKey: 'staysOff' },
  { value: 'strict', labelKey: 'staysStrict' },
]

interface RoutingGroupMemberRow {
  id?: string
  model: string
  weight?: number
  priority?: number
  enabled?: boolean
}

interface RoutingGroupRuleRow {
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

type EditorMode = 'create' | 'edit' | 'copy'

export type EditorState = {
  open: boolean
  mode: EditorMode
  group: RoutingGroupAdminRow | null
}

export const ROUTING_GROUPS_ADMIN_KEY = ['admin', 'relay', 'routing-groups-admin'] as const
export const ROUTING_GROUPS_VIEW_KEY = ['admin', 'relay', 'routing-groups-view'] as const

export const ROUTES_RULE_EXAMPLE =
  '[{"tokens": 100000, "use": "claude-opus-5-5"}, {"agents": ["codex"], "pause": "gpt-5.1"}]'