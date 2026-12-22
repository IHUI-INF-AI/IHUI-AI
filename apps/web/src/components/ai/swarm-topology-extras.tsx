// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { OrchestrationMode } from '@ihui/shared/subagents'

// ===========================================================================
// 超越 v3:协作消息流 + 拓扑推荐视图 + 演化时间轴
// ===========================================================================

/** 协作消息类型(9 种) */
type CollaborationMessageType =
  | 'question'
  | 'answer'
  | 'result'
  | 'request_help'
  | 'propose_plan'
  | 'object'
  | 'accept'
  | 'delegate'
  | 'share_context'

/** 协作消息 */
interface CollaborationMessage {
  from: string
  to: string
  collaborationType: CollaborationMessageType
  content: string
  timestamp: string
  round: number
  planId?: string
  delegatedTo?: string
}

/** 协作记录 */
interface CollaborationRecord {
  dispatchId: string
  messages: CollaborationMessage[]
  relations: Array<{
    from: string
    to: string
    count: number
    types: CollaborationMessageType[]
  }>
}

/** 智能规划结果 */
interface AutoPlanAgent {
  role: string
  task: string
  depends_on: string[]
}
interface AutoPlanResult {
  orchestration: OrchestrationMode
  agents: AutoPlanAgent[]
  estimatedDuration: string
  estimatedCost: string
  reasoning: string
  topologyStats: Array<{ orchestration: string; successRate: number; sampleSize: number }>
  generatedAt: string
}

/** 演化版本 */
interface PromptPatch {
  originalText: string
  suggestedReplacement: string
  reason: string
}
interface EvolutionVersion {
  version: string
  prompt: string
  changes: PromptPatch[]
  createdAt: string
}
interface AgentEvolutionRecord {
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
interface EvolutionHistory {
  agentRole: string
  currentPrompt: string
  versions: EvolutionVersion[]
  recentRecords: AgentEvolutionRecord[]
}

/** 协作消息类型 → 颜色 + i18n 键名(模块级常量不持有 t,渲染处用 t(style.labelKey) 取词) */
const COLLAB_TYPE_STYLE: Record<
  CollaborationMessageType,
  { color: string; bg: string; labelKey: string }
> = {
  question: { color: 'text-blue-600', bg: 'bg-blue-500/15', labelKey: 'collabType.question' },
  answer: { color: 'text-green-600', bg: 'bg-green-500/15', labelKey: 'collabType.answer' },
  result: { color: 'text-emerald-600', bg: 'bg-emerald-500/15', labelKey: 'collabType.result' },
  request_help: {
    color: 'text-orange-600',
    bg: 'bg-orange-500/15',
    labelKey: 'collabType.request_help',
  },
  propose_plan: {
    color: 'text-violet-600',
    bg: 'bg-violet-500/15',
    labelKey: 'collabType.propose_plan',
  },
  object: { color: 'text-red-600', bg: 'bg-red-500/15', labelKey: 'collabType.object' },
  accept: { color: 'text-teal-600', bg: 'bg-teal-500/15', labelKey: 'collabType.accept' },
  delegate: { color: 'text-amber-600', bg: 'bg-amber-500/15', labelKey: 'collabType.delegate' },
  share_context: {
    color: 'text-cyan-600',
    bg: 'bg-cyan-500/15',
    labelKey: 'collabType.share_context',
  },
}

// ---------------------------------------------------------------------------
// CollaborationStream - 协作消息流(SVG 时间轴)
// ---------------------------------------------------------------------------

interface CollaborationStreamProps {
  dispatchId: string
  className?: string
}

// ---------------------------------------------------------------------------
// TopologyRecommendation - 拓扑推荐视图
// ---------------------------------------------------------------------------

interface TopologyRecommendationProps {
  plan: AutoPlanResult
  className?: string
}

/** 编排模式 → 颜色 + i18n 键名(渲染处取词) */
const ORCH_MODE_STYLE: Record<string, { color: string; bg: string; labelKey: string }> = {
  pipeline: { color: 'text-slate-600', bg: 'bg-slate-500/15', labelKey: 'orchMode.pipeline' },
  parallel: { color: 'text-slate-600', bg: 'bg-slate-500/15', labelKey: 'orchMode.parallel' },
  debate: { color: 'text-red-600', bg: 'bg-red-500/15', labelKey: 'orchMode.debate' },
  vote: { color: 'text-green-600', bg: 'bg-green-500/15', labelKey: 'orchMode.vote' },
  critique: { color: 'text-orange-600', bg: 'bg-orange-500/15', labelKey: 'orchMode.critique' },
  decomposed: { color: 'text-violet-600', bg: 'bg-violet-500/15', labelKey: 'orchMode.decomposed' },
  with_communication: {
    color: 'text-blue-600',
    bg: 'bg-blue-500/15',
    labelKey: 'orchMode.with_communication',
  },
}

// ---------------------------------------------------------------------------
// EvolutionTimeline - 演化时间轴
// ---------------------------------------------------------------------------

interface EvolutionTimelineProps {
  role: string
  className?: string
}
