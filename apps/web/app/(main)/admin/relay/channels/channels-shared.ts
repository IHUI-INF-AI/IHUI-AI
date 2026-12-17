// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


export type Strategy = 'weight' | 'round-robin' | 'least-latency'
export type CircuitState = 'closed' | 'open' | 'half-open'

export interface ChannelGroup {
  id: string
  name: string
  description: string | null
  loadBalanceStrategy: Strategy
  enabled: boolean
  priority: number
  memberCount: number
}
export interface MemberRow {
  memberId: string
  keyPoolId: string
  weight: number
  keyPoolName: string | null
  keyPoolProviderCode: string | null
  circuitState: CircuitState
  avgLatencyMs: number | null
}
export interface GroupStats {
  memberCount: number
  circuitSummary: { closed: number; open: number; halfOpen: number }
  members: MemberRow[]
}

// 2026-07-31 新增:连通性测试结果(对齐后端 :id/test 响应)
export interface ChannelTestResult {
  success: boolean
  latencyMs: number
  response: string | null
  tokensUsed: number
  error: string | null
}
export interface BatchToggleResp {
  updated: number
  failed: number
}

export const STRATEGY_LABEL: Record<Strategy, string> = {
  weight: '权重',
  'round-robin': '轮询',
  'least-latency': '最少延迟',
}
export const CIRCUIT_CLASS: Record<CircuitState, string> = {
  closed: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  open: 'bg-red-500/10 text-red-600 dark:text-red-400',
  'half-open': 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
}
export const CIRCUIT_LABEL: Record<CircuitState, string> = {
  closed: '正常',
  open: '熔断',
  'half-open': '半开',
}
export const maskId = (id: string) => `${id.slice(0, 4)}…${id.slice(-4)}`
export const EMPTY_FORM = { name: '', description: '', strategy: 'weight' as Strategy, priority: '0' }
