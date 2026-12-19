// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { SubagentRole, OrchestrationMode } from '@ihui/shared/subagents'

/**
 * 派发表单预填值(2026-10-25 立,D06/G-229):审查卡「派发修复」直接复用本表单,
 * 不另造第二套派发实现。字段一律可选,缺省即沿用表单原有默认值。
 */
export interface DispatchPreset {
  goal?: string
  affectedFiles?: readonly string[]
  forbidden?: readonly string[]
  verifyCommands?: readonly string[]
  constraints?: string
  deliverables?: string
  agentRole?: SubagentRole
  orchestration?: OrchestrationMode
  priority?: 'low' | 'normal' | 'high' | 'urgent'
}

export interface DispatchSubagentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 可选:关联 agent 主表 id,派单运行轨迹持久化到 agent_tasks(2026-08-06 新增) */
  agentId?: string
  /** 可选:打开时预填表单(DialogContent 关闭即卸载,故每次打开都按当次预填重建) */
  preset?: DispatchPreset
}

export const ROLE_OPTIONS: Array<{ value: SubagentRole; labelKey: string }> = [
  { value: 'researcher', labelKey: 'roles.researcher' },
  { value: 'coder', labelKey: 'roles.coder' },
  { value: 'reviewer', labelKey: 'roles.reviewer' },
  { value: 'architect', labelKey: 'roles.architect' },
  { value: 'debugger', labelKey: 'roles.debugger' },
]

export const ORCHESTRATION_OPTIONS: Array<{
  value: OrchestrationMode
  labelKey: string
  descKey: string
}> = [
  { value: 'parallel', labelKey: 'orch.parallel', descKey: 'orchDesc.parallel' },
  { value: 'pipeline', labelKey: 'orch.pipeline', descKey: 'orchDesc.pipeline' },
  { value: 'decomposed', labelKey: 'orch.decomposed', descKey: 'orchDesc.decomposed' },
  { value: 'debate', labelKey: 'orch.debate', descKey: 'orchDesc.debate' },
  { value: 'vote', labelKey: 'orch.vote', descKey: 'orchDesc.vote' },
  {
    value: 'critique',
    labelKey: 'orch.critique',
    descKey: 'orchDesc.critique',
  },
  {
    value: 'with_communication',
    labelKey: 'orch.withCommunication',
    descKey: 'orchDesc.withCommunication',
  },
]

export const PRIORITY_OPTIONS: Array<{
  value: 'low' | 'normal' | 'high' | 'urgent'
  labelKey: string
  color: string
}> = [
  { value: 'low', labelKey: 'priority.low', color: 'bg-muted text-muted-foreground' },
  {
    value: 'normal',
    labelKey: 'priority.normal',
    color: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  },
  {
    value: 'high',
    labelKey: 'priority.high',
    color: 'bg-orange-500/10 text-orange-700 dark:text-orange-400',
  },
  {
    value: 'urgent',
    labelKey: 'priority.urgent',
    color: 'bg-red-500/10 text-red-700 dark:text-red-400',
  },
]

// ---------- 前端镜像类型(对齐后端 service 导出) ----------

export interface AutoPlanAgent {
  role: string
  task: string
  depends_on: string[]
}
export interface AutoPlanResult {
  orchestration: OrchestrationMode
  agents: AutoPlanAgent[]
  estimatedDuration: string
  estimatedCost: string
  reasoning: string
  topologyStats: Array<{ orchestration: string; successRate: number; sampleSize: number }>
  generatedAt: string
}

export interface CustomRole {
  id: string
  role: string
  displayName: string
  systemPrompt: string
  skills: string[]
  recommendedTasks: string[]
  createdAt: string
  updatedAt: string
}

export interface PromptPatch {
  originalText: string
  suggestedReplacement: string
  reason: string
}
export interface EvolutionVersion {
  version: string
  prompt: string
  changes: PromptPatch[]
  createdAt: string
}
export interface AgentEvolutionRecord {
  dispatchId: string
  agentRole: string
  taskDescription: string
  result: string
  retryCount: number
  userFeedback: string | undefined
  success: boolean
  durationMs: number
  tokenUsage: number
  recordedAt: string
}
export interface EvolutionHistory {
  agentRole: string
  currentPrompt: string
  versions: EvolutionVersion[]
  recentRecords: AgentEvolutionRecord[]
}
export interface EvolutionAnalysis {
  agentRole: string
  scannedRecords: number
  needsEvolution: boolean
  patches: PromptPatch[]
  summary: string
  analyzedAt: string
}

export interface DagNodeInput {
  id: string
  agentRole: SubagentRole
  task: string
}
export interface DagEdgeInput {
  /** 稳定 uid,仅用于 React key(可变列表删除中间项时避免 DOM 复用错乱) */
  uid: string
  from: string
  to: string
  condition: string
}

export function linesToArray(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
}
