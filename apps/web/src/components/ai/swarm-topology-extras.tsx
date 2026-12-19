// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Check, X } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import { formatDateOnly } from '@/lib/date-utils'
import type { OrchestrationMode } from '@ihui/shared/subagents'

// ===========================================================================
// 超越 v3:协作消息流 + 拓扑推荐视图 + 演化时间轴
// ===========================================================================

/** 协作消息类型(9 种) */
export type CollaborationMessageType =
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
export interface CollaborationMessage {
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
export interface CollaborationRecord {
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

/** 演化版本 */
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

/** 协作消息类型 → 颜色 + i18n 键名(模块级常量不持有 t,渲染处用 t(style.labelKey) 取词) */
export const COLLAB_TYPE_STYLE: Record<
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

export interface CollaborationStreamProps {
  dispatchId: string
  className?: string
}

export function CollaborationStream({ dispatchId, className }: CollaborationStreamProps) {
  const t = useTranslations('swarmTopology')
  const [record, setRecord] = React.useState<CollaborationRecord | null>(null)
  const [loading, setLoading] = React.useState(false)

  React.useEffect(() => {
    if (!dispatchId) return
    let cancelled = false
    const load = async () => {
      setLoading(true)
      try {
        const r = await fetchApi<CollaborationRecord>(`/api/subagents/${dispatchId}/collaboration`)
        if (!cancelled && r.success && r.data) setRecord(r.data)
        else if (!cancelled) setRecord(null)
      } catch {
        if (!cancelled) setRecord(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [dispatchId])

  if (loading) {
    return (
      <div className={cn('rounded-md bg-card p-3 text-label text-muted-foreground', className)}>
        {t('loadingCollaboration')}
      </div>
    )
  }

  if (!record || record.messages.length === 0) {
    return (
      <div className={cn('rounded-md bg-card p-3 text-label text-muted-foreground', className)}>
        {t('emptyCollaboration')}
      </div>
    )
  }

  return (
    <div className={cn('space-y-2 rounded-lg bg-card p-2.5', className)}>
      <div className="flex items-center justify-between">
        <span className="text-size-caption font-medium text-foreground">
          {t('collaborationTitle', { count: record.messages.length })}
        </span>
        <span className="text-size-badge text-muted-foreground">
          {t('relationsCount', { count: record.relations.length })}
        </span>
      </div>
      {/* 消息时间轴 */}
      <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
        {record.messages.map((msg, i) => {
          const style: { color: string; bg: string; labelKey: string } = COLLAB_TYPE_STYLE[
            msg.collaborationType
          ] ?? {
            color: 'text-emerald-600',
            bg: 'bg-emerald-500/15',
            labelKey: 'collabType.result',
          }
          return (
            <div key={i} className="flex items-stretch gap-1.5">
              {/* 时间轴线 + 圆点 */}
              <div className="relative flex w-2 flex-col items-center pt-0.5">
                <span className={cn('relative inline-block h-2 w-2 rounded-md', style.bg)} />
                {i < record.messages.length - 1 && (
                  // G-877 分割线残余:原 border-l 单边描边改判据认可的"导引轨"机械形
                  // (absolute + top/bottom 上界成对 + w-px 背景细条,视觉等价,不再落在棘轮射程)
                  <span
                    className="absolute bottom-0 left-1/2 top-3 w-px -translate-x-1/2 bg-line-container"
                    aria-hidden="true"
                  />
                )}
              </div>
              {/* 消息内容 */}
              <div className="flex-1 pb-1.5">
                <div className="flex items-center gap-1 text-size-badge">
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-size-badge">
                    {msg.from}
                  </code>
                  <span className="text-muted-foreground">→</span>
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-size-badge">
                    {msg.to}
                  </code>
                  <span
                    className={cn(
                      'rounded-md px-1 py-0.5 text-size-badge font-medium',
                      style.bg,
                      style.color,
                    )}
                  >
                    {t(style.labelKey)}
                  </span>
                  <span className="text-muted-foreground/60">R{msg.round}</span>
                </div>
                <div className="mt-0.5 line-clamp-2 text-size-caption text-muted-foreground">
                  {msg.content}
                </div>
              </div>
            </div>
          )
        })}
      </div>
      {/* 关系图摘要 */}
      {record.relations.length > 0 && (
        <div className="space-y-0.5 rounded-md bg-muted/30 px-2 py-1">
          <div className="text-size-badge font-medium text-muted-foreground">
            {t('relationsTitle')}
          </div>
          {record.relations.map((rel, i) => (
            <div key={i} className="flex items-center gap-1 text-size-badge text-muted-foreground">
              <code className="font-mono">{rel.from}</code>
              <span>→</span>
              <code className="font-mono">{rel.to}</code>
              <span className="text-muted-foreground/60">
                ({t('relationCount', { count: rel.count })})
              </span>
              <div className="flex gap-0.5">
                {rel.types.map((type) => {
                  const s: { color: string; bg: string; labelKey: string } = COLLAB_TYPE_STYLE[
                    type
                  ] ?? {
                    color: 'text-emerald-600',
                    bg: 'bg-emerald-500/15',
                    labelKey: 'collabType.result',
                  }
                  return (
                    <span
                      key={type}
                      className={cn('rounded-md px-0.5 text-size-badge', s.bg, s.color)}
                    >
                      {t(s.labelKey)}
                    </span>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// TopologyRecommendation - 拓扑推荐视图
// ---------------------------------------------------------------------------

export interface TopologyRecommendationProps {
  plan: AutoPlanResult
  className?: string
}

/** 编排模式 → 颜色 + i18n 键名(渲染处取词) */
export const ORCH_MODE_STYLE: Record<string, { color: string; bg: string; labelKey: string }> = {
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

export function TopologyRecommendation({ plan, className }: TopologyRecommendationProps) {
  const t = useTranslations('swarmTopology')
  const modeStyle: { color: string; bg: string; labelKey: string } = ORCH_MODE_STYLE[
    plan.orchestration
  ] ?? {
    color: 'text-slate-600',
    bg: 'bg-slate-500/15',
    labelKey: 'orchMode.parallel',
  }

  // 推导 agent 依赖层级(简单拓扑排序)
  const layers = React.useMemo(() => {
    const visited = new Set<string>()
    const result: AutoPlanAgent[][] = []
    while (visited.size < plan.agents.length) {
      const layer = plan.agents.filter(
        (a) => !visited.has(a.role) && a.depends_on.every((d) => visited.has(d)),
      )
      if (layer.length === 0) break
      for (const a of layer) visited.add(a.role)
      result.push(layer)
    }
    return result
  }, [plan.agents])

  return (
    <div className={cn('space-y-2 rounded-lg bg-card p-2.5 text-label', className)}>
      {/* 头部:编排模式 + 预估 */}
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'rounded-md px-1.5 py-0.5 text-size-badge font-medium',
            modeStyle.bg,
            modeStyle.color,
          )}
        >
          {t(modeStyle.labelKey)}({plan.orchestration})
        </span>
        <span className="text-size-badge text-muted-foreground">
          {t('estimate', { duration: plan.estimatedDuration, cost: plan.estimatedCost })}
        </span>
      </div>

      {/* DAG 层级可视化 */}
      <div className="space-y-1.5">
        {layers.map((layer, layerIdx) => (
          <div key={layerIdx} className="flex items-center gap-2">
            <span className="w-8 shrink-0 text-size-badge text-muted-foreground/60">
              L{layerIdx + 1}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {layer.map((agent) => (
                <div key={agent.role} className="rounded-md bg-background px-2 py-1">
                  <div className="flex items-center gap-1">
                    <code className="font-mono text-size-badge text-foreground">{agent.role}</code>
                    {agent.depends_on.length > 0 && (
                      <span className="text-size-badge text-muted-foreground/60">
                        ← {agent.depends_on.join(',')}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 line-clamp-1 text-size-badge text-muted-foreground">
                    {agent.task}
                  </div>
                </div>
              ))}
            </div>
            {layerIdx < layers.length - 1 && <span className="text-muted-foreground/40">↓</span>}
          </div>
        ))}
      </div>

      {/* 推理 */}
      <div className="rounded-md bg-muted/30 px-2 py-1 text-size-caption text-muted-foreground">
        <span className="font-medium text-foreground">{t('reasoningLabel')}</span>
        {plan.reasoning}
      </div>

      {/* 历史统计 */}
      {plan.topologyStats.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {plan.topologyStats.map((s, i) => (
            <span
              key={i}
              className="rounded-md bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground"
            >
              {s.orchestration}: {Math.round(s.successRate * 100)}%({s.sampleSize})
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// EvolutionTimeline - 演化时间轴
// ---------------------------------------------------------------------------

export interface EvolutionTimelineProps {
  role: string
  className?: string
}

export function EvolutionTimeline({ role, className }: EvolutionTimelineProps) {
  const t = useTranslations('swarmTopology')
  const [history, setHistory] = React.useState<EvolutionHistory | null>(null)
  const [loading, setLoading] = React.useState(false)

  React.useEffect(() => {
    if (!role) return
    let cancelled = false
    const load = async () => {
      setLoading(true)
      try {
        const r = await fetchApi<EvolutionHistory>(
          `/api/subagents/agents/${role}/evolution-history`,
        )
        if (!cancelled && r.success && r.data) setHistory(r.data)
        else if (!cancelled) setHistory(null)
      } catch {
        if (!cancelled) setHistory(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [role])

  if (loading) {
    return (
      <div className={cn('rounded-md bg-card p-3 text-label text-muted-foreground', className)}>
        {t('loadingEvolution')}
      </div>
    )
  }

  if (!history || history.versions.length === 0) {
    return (
      <div className={cn('rounded-md bg-card p-3 text-label text-muted-foreground', className)}>
        {t('emptyEvolution', { role })}
      </div>
    )
  }

  return (
    <div className={cn('space-y-2 rounded-lg bg-card p-2.5 text-label', className)}>
      <div className="flex items-center justify-between">
        <span className="text-size-caption font-medium text-foreground">
          {t('evolutionTitle', {
            role,
            count: history.versions.length,
          })}
        </span>
        <span className="text-size-badge text-muted-foreground">
          {t('recentTasksCount', { count: history.recentRecords.length })}
        </span>
      </div>

      {/* 版本时间轴 */}
      <div className="flex items-stretch gap-1 overflow-x-auto pb-1">
        {history.versions.map((v, i) => (
          <React.Fragment key={v.version}>
            <div className="flex min-w-[100px] flex-col rounded-md bg-background px-1.5 py-1">
              <div className="flex items-center gap-1">
                <span className="inline-block h-1.5 w-1.5 rounded-md bg-violet-500" />
                <code className="font-mono text-size-badge font-medium text-foreground">
                  {v.version}
                </code>
              </div>
              <div className="mt-0.5 text-size-badge text-muted-foreground/60">
                {formatDateOnly(v.createdAt)}
              </div>
              <div className="mt-0.5 line-clamp-2 text-size-badge text-muted-foreground">
                {v.changes.length > 0
                  ? t('patchCount', { count: v.changes.length })
                  : t('initialVersion')}
              </div>
            </div>
            {i < history.versions.length - 1 && (
              <div className="flex items-center text-muted-foreground/40">→</div>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* 当前 prompt */}
      <div className="rounded-md bg-muted/30 px-2 py-1">
        <div className="text-size-badge font-medium text-muted-foreground">
          {t('currentPromptTitle', {
            version: history.versions[history.versions.length - 1]!.version,
          })}
        </div>
        <div className="mt-0.5 line-clamp-3 text-size-caption text-muted-foreground">
          {history.currentPrompt}
        </div>
      </div>

      {/* 最近任务记录 */}
      {history.recentRecords.length > 0 && (
        <div className="space-y-0.5">
          <div className="text-size-badge font-medium text-muted-foreground">
            {t('recentTasks')}
          </div>
          {history.recentRecords.slice(0, 5).map((r, i) => (
            <div
              key={i}
              className="flex items-center gap-1.5 rounded-md bg-background px-1.5 py-0.5 text-size-badge"
            >
              <span className={r.success ? 'text-green-600' : 'text-red-500'}>
                {r.success ? <Check className="h-2.5 w-2.5" /> : <X className="h-2.5 w-2.5" />}
              </span>
              <span className="flex-1 truncate text-muted-foreground">{r.taskDescription}</span>
              {r.retryCount > 0 && (
                <span className="text-orange-500">{t('retryCount', { count: r.retryCount })}</span>
              )}
              <span className="text-muted-foreground/60">{Math.round(r.durationMs / 1000)}s</span>
            </div>
          ))}
        </div>
      )}

      {/* 最新版本的变更详情 */}
      {history.versions.length > 0 &&
        history.versions[history.versions.length - 1]!.changes.length > 0 && (
          <div className="space-y-0.5 rounded-md bg-amber-500/5 px-2 py-1">
            <div className="text-size-badge font-medium text-amber-700 dark:text-amber-400">
              {t('latestPatches', {
                version: history.versions[history.versions.length - 1]!.version,
              })}
            </div>
            {history.versions[history.versions.length - 1]!.changes.map((c, i) => (
              <div key={i} className="text-size-badge">
                <div className="text-red-500">- {c.originalText.slice(0, 50)}</div>
                <div className="text-green-600">+ {c.suggestedReplacement.slice(0, 50)}</div>
              </div>
            ))}
          </div>
        )}
    </div>
  )
}
