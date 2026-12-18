// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { isRecord } from '@ihui/shared/utils/record-guard'

import * as React from 'react'
import { ChevronRight, Loader2, AlertCircle, FileText, RotateCcw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { cn } from '@/lib/utils'
import { useOptionalPaneId } from '@/stores/chat-pane-context'
import {
  stepDecisionLabel,
  isAgentAction,
  isAgentActionPhase,
  type StepDecisionState,
} from '@ihui/shared/chat'
import { rollbackCheckpoint } from '@ihui/api-client'
import { MultiAgentActionCard, type MultiAgentActionEntry } from './multi-agent-action-card'
import {
  CloudChatActivityCard,
  isCloudChatAction,
  isCloudChatPhase,
  type CloudChatEntry,
} from './cloud-chat-activity-card'
import {
  useTimelineStore,
  type TimelineEvent,
  type TimelineEventStatus,
  type TimelineEventType,
} from '@/stores/timeline-store'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import { Button, TapTarget } from '@ihui/ui-react'

// 语义档直接从全端真相源(shared/icons/semantic-icons.ts → 生成物)取,
// 不再本地手工同步 STREAM_KIND_ICONS(历史上这里手工对齐,极易漂移)。
// reference 是 timeline 特有档,真相源无对应 key,保留 FileText。
/** 图标位还要接收 data-* 标记(测试按 `data-testid="timeline-type-icon"` 定位,不靠 DOM 序) */
type TypeIconComponent = React.ComponentType<{ className?: string } & Record<string, unknown>>
const TYPE_ICON: Record<TimelineEventType, TypeIconComponent> = {
  plan: semanticIconComponent('plan'),
  subagent: semanticIconComponent('subagent'),
  question: semanticIconComponent('question'),
  tool: semanticIconComponent('tool'),
  thinking: semanticIconComponent('thinking'),
  reference: FileText,
}

const TYPE_CLS: Record<TimelineEventType, { icon: string; bar: string }> = {
  plan: { icon: 'text-primary/70', bar: 'bg-primary/50' },
  subagent: { icon: 'text-cyan-500', bar: 'bg-cyan-500/50' },
  question: { icon: 'text-amber-500', bar: 'bg-amber-500/50' },
  tool: { icon: 'text-violet-500', bar: 'bg-violet-500/50' },
  thinking: { icon: 'text-amber-400', bar: 'bg-amber-400/50' },
  reference: { icon: 'text-blue-500', bar: 'bg-blue-500/50' },
}

const STATUS_CLS: Record<TimelineEventStatus, string> = {
  pending: 'text-muted-foreground/50',
  running: 'text-primary',
  done: 'text-emerald-500',
  failed: 'text-destructive',
  stub: 'text-muted-foreground',
}

// 通用状态语义(pending/running/done/failed)从真相源取,与全端一致;
// stub 是 timeline 域专属态(真相源无 1:1 key),保留 AlertCircle。
const STATUS_ICON: Record<TimelineEventStatus, React.ComponentType<{ className?: string }>> = {
  pending: semanticIconComponent('pending'),
  running: semanticIconComponent('loading'),
  done: semanticIconComponent('success'),
  failed: semanticIconComponent('error'),
  stub: AlertCircle,
}

// ─── i18n 渲染(Phase 22,2026-07-29 立) ──────────────────────────

/** 决策归并态着色(与 §4 状态色一致:通过绿 / 拒绝红 / 待确认黄) */
const DECISION_STATE_CLS: Record<StepDecisionState, string> = {
  approved: 'text-emerald-600 dark:text-emerald-400',
  rejected: 'text-destructive',
  needsUser: 'text-amber-600 dark:text-amber-400',
  unknown: 'text-muted-foreground',
}

/** i18n key 命名空间前缀(strip 后传给 useTranslations('ai.pane')) */
const I18N_NS_PREFIX = 'ai.pane.'

/** next-intl 字面量联合类型绕过:动态 key 调用需要 loose 签名 */
type LooseTranslator = (key: string, params?: Record<string, string | number>) => string

/** 从 event.meta 中安全提取 i18nKey + i18nParams(类型守卫,避免 as 断言) */
function extractI18nMeta(meta: unknown): {
  i18nKey: string
  i18nParams?: Record<string, string | number>
} | null {
  if (typeof meta !== 'object' || meta === null) return null
  const m = meta as Record<string, unknown>
  const rawKey = m['i18nKey']
  if (typeof rawKey !== 'string') return null
  const rawParams = m['i18nParams']
  if (rawParams === undefined) return { i18nKey: rawKey }
  if (typeof rawParams !== 'object' || rawParams === null) return null
  return {
    i18nKey: rawKey,
    i18nParams: rawParams as Record<string, string | number>,
  }
}

/**
 * 用 next-intl t() 翻译 i18n key,失败时返回 fallback。
 *
 * - meta.i18nKey 不存在 → 返回 fallback
 * - t() 抛错 / 返回 key 本身(key 未定义)→ 返回 fallback
 * - 否则返回翻译后的文本
 */
function translateWithFallback(
  t: ReturnType<typeof useTranslations<'ai.pane'>>,
  meta: unknown,
  fallback: string | undefined,
): string | undefined {
  const i18nMeta = extractI18nMeta(meta)
  if (!i18nMeta) return fallback
  try {
    const key = i18nMeta.i18nKey.startsWith(I18N_NS_PREFIX)
      ? i18nMeta.i18nKey.slice(I18N_NS_PREFIX.length)
      : i18nMeta.i18nKey
    const looseT = t as unknown as LooseTranslator
    const translated = i18nMeta.i18nParams ? looseT(key, i18nMeta.i18nParams) : looseT(key)
    if (!translated || translated === key) return fallback
    return translated
  } catch {
    return fallback
  }
}

// ─── D103 多智能体批量动作 meta 提取(G-141,2026-09-24 立) ─────────────

/**
 * 从 event.meta 安全提取 multiAgentAction 载荷(类型守卫,逐条校验动作/相位;
 * 非法条目整条丢弃,不猜不补)。载荷形状与 MultiAgentActionEntry 对齐,
 * 供展开区渲染 MultiAgentActionCard(动作 × 三态矩阵)。
 */
function extractMultiAgentActionEntries(meta: unknown): MultiAgentActionEntry[] {
  if (!isRecord(meta)) return []
  const raw = meta['multiAgentAction']
  if (!Array.isArray(raw)) return []
  const out: MultiAgentActionEntry[] = []
  for (const item of raw) {
    if (!isRecord(item)) continue
    const action = item['action']
    const phase = item['phase']
    const agent = item['agent']
    if (typeof action !== 'string' || !isAgentAction(action)) continue
    if (typeof phase !== 'string' || !isAgentActionPhase(phase)) continue
    if (typeof agent !== 'string' || agent.length === 0) continue
    out.push({ action, phase, agent })
  }
  return out
}

// ─── D97 云端聊天互操作 meta 提取(G-133,2026-09-24 立) ────────────────

/**
 * 从 event.meta 安全提取 cloudChatActivity 载荷(类型守卫,逐条校验动作/相位;
 * 非法条目整条丢弃,不猜不补)。载荷形状与 CloudChatEntry 对齐,供展开区渲染
 * CloudChatActivityCard(动作 × 三态矩阵)。数据面(D28 多端 + /api/task-messages)
 * 已有,本守卫只做呈现侧提取。
 */
function extractCloudChatEntries(meta: unknown): CloudChatEntry[] {
  if (!isRecord(meta)) return []
  const raw = meta['cloudChatActivity']
  if (!Array.isArray(raw)) return []
  const out: CloudChatEntry[] = []
  for (const item of raw) {
    if (!isRecord(item)) continue
    const action = item['action']
    const phase = item['phase']
    if (typeof action !== 'string' || !isCloudChatAction(action)) continue
    if (typeof phase !== 'string' || !isCloudChatPhase(phase)) continue
    const entry: CloudChatEntry = { action, phase }
    const session = item['session']
    if (typeof session === 'string' && session.length > 0) entry.session = session
    const turns = item['turns']
    if (typeof turns === 'number' && Number.isFinite(turns) && turns >= 0) entry.turns = turns
    out.push(entry)
  }
  return out
}

// ─── H4 证据链 meta 提取(2026-09-09 立,对齐 1-1 agent_step_recorder 契约) ──

/** edit_file/write_file 前后内容证据 */
interface EvidenceDiff {
  path: string
  before: string
  after: string
}

/** run_command 测试结果证据 */
interface EvidenceTest {
  command: string
  exit_code: number | null
  passed: number | null
  failed: number | null
}

/** checkpoint 回滚证据 */
interface EvidenceRollback {
  checkpoint_id: string
  available: boolean
}

/** 补丁基线冲突(1-2 merge3 CONFLICT)证据 */
interface EvidenceConflict {
  code: string
  path: string
  current_preview: string
  expected_preview: string
  rejected: boolean
}

interface EvidenceMeta {
  decision?: string
  reason?: string
  diff?: EvidenceDiff
  test?: EvidenceTest
  rollback?: EvidenceRollback
  conflict?: EvidenceConflict
}

function pickStr(m: Record<string, unknown>, key: string): string | undefined {
  const v = m[key]
  return typeof v === 'string' ? v : undefined
}

function pickNum(m: Record<string, unknown>, key: string): number | null | undefined {
  const v = m[key]
  if (typeof v === 'number') return v
  if (v === null) return null
  return undefined
}

/**
 * 从 event.meta 安全提取证据链字段(类型守卫,字段宽松:
 * 与后端 agent_step_recorder 的 step meta 提升契约一致,缺失字段不渲染)。
 */
function extractEvidenceMeta(meta: unknown): EvidenceMeta | null {
  if (!isRecord(meta)) return null
  const out: EvidenceMeta = {}
  const decision = pickStr(meta, 'decision')
  const reason = pickStr(meta, 'reason')
  if (decision !== undefined) out.decision = decision
  if (reason !== undefined) out.reason = reason

  const d = meta['diff']
  if (isRecord(d)) {
    const path = pickStr(d, 'path')
    const before = pickStr(d, 'before')
    const after = pickStr(d, 'after')
    if (path !== undefined && before !== undefined && after !== undefined) {
      out.diff = { path, before, after }
    }
  }

  const t = meta['test']
  if (isRecord(t)) {
    const command = pickStr(t, 'command')
    if (command !== undefined) {
      const exitCode = pickNum(t, 'exit_code')
      const passed = pickNum(t, 'passed')
      const failed = pickNum(t, 'failed')
      out.test = {
        command,
        exit_code: exitCode ?? null,
        passed: passed ?? null,
        failed: failed ?? null,
      }
    }
  }

  const r = meta['rollback']
  if (isRecord(r)) {
    const checkpointId = pickStr(r, 'checkpoint_id')
    if (checkpointId !== undefined) {
      out.rollback = { checkpoint_id: checkpointId, available: r['available'] !== false }
    }
  }

  const c = meta['conflict']
  if (isRecord(c)) {
    const code = pickStr(c, 'code')
    if (code !== undefined) {
      out.conflict = {
        code,
        path: pickStr(c, 'path') ?? '',
        current_preview: pickStr(c, 'current_preview') ?? '',
        expected_preview: pickStr(c, 'expected_preview') ?? '',
        rejected: c['rejected'] === true,
      }
    }
  }

  return out
}

function hasAnyEvidence(e: EvidenceMeta | null): boolean {
  return !!(
    e &&
    (e.decision !== undefined ||
      e.reason !== undefined ||
      e.diff !== undefined ||
      e.test !== undefined ||
      e.rollback !== undefined ||
      e.conflict !== undefined)
  )
}

type ProgressTranslator = ReturnType<typeof useTranslations<'aiProgress'>>

function formatRelativeTime(
  timestamp: string,
  now: number | null,
  translate: ProgressTranslator,
): string {
  const ms = Date.parse(timestamp)
  if (Number.isNaN(ms)) return ''
  // Phase 24(2026-07-29):SSR 安全 — 传入 now=null(SSR)时返回空字符串,
  // 避免 Date.now() 在 SSR/CSR 之间时间不同导致 React Hydration 错误。
  // 调用方在 useEffect 内 setNow(Date.now()) 后,会触发重渲染并填入相对时间。
  if (now === null) return ''
  const diff = now - ms
  if (diff < 0) return translate('justNow')
  if (diff < 10_000) return translate('justNow')
  if (diff < 60_000) return translate('secondsAgo', { count: Math.floor(diff / 1000) })
  if (diff < 3_600_000) return translate('minutesAgo', { count: Math.floor(diff / 60_000) })
  if (diff < 86_400_000) return translate('hoursAgo', { count: Math.floor(diff / 3_600_000) })
  return translate('daysAgo', { count: Math.floor(diff / 86_400_000) })
}

/**
 * Phase 24(2026-07-29 立,SSR 修复):在客户端 mount 后才把 Date.now() 注入 state,
 * 首次 render(now=null)渲染空字符串 → useEffect 触发 setNow → 二次 render 显示相对时间。
 * 这样 SSR/CSR 首次 render 的 HTML 完全一致,避免 hydration mismatch。
 */
function useNowMs(): number | null {
  const [now, setNow] = React.useState<number | null>(null)
  React.useEffect(() => {
    setNow(Date.now())
    // 每 60s 重新计算一次,让 "Ns 前" 数字保持新鲜
    const id = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  return now
}

interface TimelineEventRowProps {
  event: TimelineEvent
  depth?: number
  'data-testid'?: string
}

export const TimelineEventRow = React.memo(function TimelineEventRow({
  event,
  depth = 0,
  'data-testid': testId,
}: TimelineEventRowProps) {
  const isExpanded = useTimelineStore((s) => s.expandedEventIds.includes(event.id))
  const toggleExpanded = useTimelineStore((s) => s.toggleExpanded)
  const TypeIcon = TYPE_ICON[event.type]
  const StatusIcon = STATUS_ICON[event.status]
  const typeCls = TYPE_CLS[event.type]
  const hasChildren = !!event.children && event.children.length > 0

  // Phase 22 i18n(2026-07-29):meta.i18nKey 存在时用 t() 翻译,失败 fallback 到 description
  const t = useTranslations('ai.pane')
  const progressT = useTranslations('aiProgress')
  const description = React.useMemo(
    () => translateWithFallback(t, event.meta, event.description),
    [t, event.meta, event.description],
  )
  // 暴露 i18n key 到 DOM(便于单测验证渲染来源)
  const renderedI18nKey = React.useMemo(() => {
    const meta = extractI18nMeta(event.meta)
    return meta?.i18nKey
  }, [event.meta])

  // Phase 24(2026-07-29):SSR 安全 — 相对时间用 useNowMs() 派生,SSR 时返回空字符串
  const nowMs = useNowMs()

  // H4 证据链(2026-09-09):meta 携带 decision/reason/diff/test/rollback/conflict 时,
  // 行可点击展开证据详情(与 children 展开共用 expandedEventIds 状态)
  const evidence = React.useMemo(() => extractEvidenceMeta(event.meta), [event.meta])
  // D55(G-66):决策码曾以英文枚举原样喷给用户(security_blocked / auto_skip_approval …)。
  // 取词走共享词汇表;认不出的取值原样显示并归 unknown,绝不编造文案。
  const tDecision = useTranslations('stepDecision')
  const decisionView = React.useMemo(
    () =>
      evidence?.decision === undefined ? null : stepDecisionLabel(evidence.decision, tDecision),
    [evidence?.decision, tDecision],
  )
  const evidenceAvailable = hasAnyEvidence(evidence)
  // D103(G-141):meta.multiAgentAction 载荷存在 ⇒ 行可展开,展开区渲染批量动作卡
  const actionEntries = React.useMemo(
    () => extractMultiAgentActionEntries(event.meta),
    [event.meta],
  )
  // D97(G-133):meta.cloudChatActivity 载荷存在 ⇒ 行可展开,展开区渲染云端聊天活动卡
  const cloudChatEntries = React.useMemo(() => extractCloudChatEntries(event.meta), [event.meta])
  const workspacePath = useIDEWorkspace((s) => s.workspacePath)
  // 票60:跳转事件带发起方窗格身份,消费侧按 matchesPaneEvent 门控(缺省 null = 根,零回归)
  const paneId = useOptionalPaneId()
  const [rollbackState, setRollbackState] = React.useState<'idle' | 'rolling' | 'done' | 'failed'>(
    'idle',
  )

  const handleRollback = React.useCallback(async () => {
    const rb = evidence?.rollback
    if (!rb || rollbackState === 'rolling' || rollbackState === 'done') return
    setRollbackState('rolling')
    try {
      const res = await rollbackCheckpoint({ workspacePath, checkpointId: rb.checkpoint_id })
      setRollbackState(res.success ? 'done' : 'failed')
    } catch {
      setRollbackState('failed')
    }
  }, [evidence?.rollback, rollbackState, workspacePath])

  const onClick = () => {
    if (hasChildren || evidenceAvailable) {
      toggleExpanded(event.id)
      return
    }
    // AI 工作台 对齐(2026-07-28):timeline 事件可点击跳转到对话流对应位置
    // 优先级:messageId > planStepId > toolCallId(都通过 custom event 派发,MessageList 监听处理)
    if (event.messageId) {
      window.dispatchEvent(
        new CustomEvent('ihui:scroll-to-message', {
          detail: { messageId: event.messageId, paneId },
        }),
      )
      return
    }
    if (event.planStepId) {
      window.dispatchEvent(
        new CustomEvent('ihui:scroll-to-plan-step', {
          detail: { planStepId: event.planStepId, paneId },
        }),
      )
      return
    }
    if (event.toolCallId) {
      window.dispatchEvent(
        new CustomEvent('ihui:scroll-to-tool-call', {
          detail: { toolCallId: event.toolCallId, paneId },
        }),
      )
    }
  }

  // 至少有一种交互目标(children / evidence / messageId / planStepId / toolCallId)才可点
  const hasJumpTarget = !!(event.messageId || event.planStepId || event.toolCallId)
  const isClickable =
    hasChildren ||
    evidenceAvailable ||
    hasJumpTarget ||
    actionEntries.length > 0 ||
    cloudChatEntries.length > 0
  const isExpandable =
    hasChildren || evidenceAvailable || actionEntries.length > 0 || cloudChatEntries.length > 0

  return (
    <div
      className={cn('relative', depth > 0 && 'ml-3 pl-3')}
      data-testid={testId ?? 'timeline-event-row'}
      data-event-id={event.id}
      data-event-type={event.type}
      data-event-status={event.status}
      data-i18n-key={renderedI18nKey}
    >
      {depth > 0 && (
        <div className="absolute left-0 top-1 bottom-1 w-px bg-stroke-default/40" aria-hidden />
      )}
      {depth === 0 && (
        <div
          className={cn('absolute left-0 top-0 h-full w-0.5 rounded-l-md', typeCls.bar)}
          aria-hidden
        />
      )}
      <TapTarget
        type="button"
        onClick={onClick}
        disabled={!isClickable}
        aria-expanded={isExpandable ? isExpanded : undefined}
        data-testid="timeline-event-toggle"
        data-jump-target={hasJumpTarget ? 'true' : undefined}
        className={cn(
          'flex w-full items-center gap-1.5 px-2 py-1 text-left transition-colors',
          isClickable ? 'hover:bg-accent/30 cursor-pointer' : 'cursor-default',
        )}
      >
        {isExpandable ? (
          <ChevronRight
            className={cn(
              'h-2.5 w-2.5 shrink-0 text-muted-foreground/60 transition-transform duration-150',
              isExpanded && 'rotate-90',
            )}
            aria-hidden
          />
        ) : (
          <span className="w-2.5" />
        )}
        <TypeIcon
          className={cn('h-3 w-3 shrink-0', typeCls.icon)}
          data-testid="timeline-type-icon"
          data-timeline-type={event.type}
          aria-hidden
        />
        <span className="min-w-0 flex-1 truncate text-size-caption font-medium text-foreground/90">
          {event.title}
        </span>
        {description && !isExpanded && (
          <span className="hidden truncate text-size-badge text-muted-foreground/60 min-[1024px]:inline">
            {description.slice(0, 60)}
            {description.length > 60 ? '…' : ''}
          </span>
        )}
        <StatusIcon
          className={cn(
            'h-2.5 w-2.5 shrink-0',
            STATUS_CLS[event.status],
            event.status === 'running' && 'animate-spin',
          )}
          aria-hidden
        />
        <span className="shrink-0 text-size-badge tabular-nums text-muted-foreground/50">
          {formatRelativeTime(event.timestamp, nowMs, progressT)}
        </span>
      </TapTarget>
      {isExpandable && isExpanded && (
        <div className="px-2 py-1">
          {description && (
            <div className="mb-1.5 text-size-badge text-muted-foreground/70">{description}</div>
          )}
          {actionEntries.length > 0 && (
            <div className="mb-1.5">
              <MultiAgentActionCard
                entries={actionEntries}
                data-testid="timeline-multi-agent-action-card"
              />
            </div>
          )}
          {cloudChatEntries.length > 0 && (
            <div className="mb-1.5">
              <CloudChatActivityCard
                entries={cloudChatEntries}
                data-testid="timeline-cloud-chat-activity-card"
              />
            </div>
          )}
          {hasChildren && (
            <div className="space-y-0.5">
              {event.children!.map((child) => (
                <TimelineEventRow key={child.id} event={child} depth={(depth ?? 0) + 1} />
              ))}
            </div>
          )}
          {evidenceAvailable && (
            <div
              className={cn('space-y-1 pt-1', hasChildren && 'mt-1 pt-1.5')}
              data-testid="timeline-evidence-details"
            >
              {(evidence!.decision !== undefined || evidence!.reason !== undefined) && (
                <div
                  className="text-size-badge text-muted-foreground/70"
                  data-testid="timeline-evidence-decision"
                >
                  {decisionView && (
                    <span
                      className={cn(
                        'font-medium text-foreground/80',
                        DECISION_STATE_CLS[decisionView.state],
                      )}
                      data-decision-state={decisionView.state}
                    >
                      {decisionView.text}
                    </span>
                  )}
                  {evidence!.decision && evidence!.reason && <span className="mx-1">·</span>}
                  {evidence!.reason && <span>{evidence!.reason}</span>}
                </div>
              )}
              {evidence!.diff && (
                <div
                  className="overflow-hidden rounded-md"
                  data-testid="timeline-evidence-diff"
                >
                  <div className="truncate bg-muted/30 px-1.5 py-0.5 text-size-badge text-muted-foreground/60">
                    {evidence!.diff.path}
                  </div>
                  <div className="grid grid-cols-2 font-mono text-size-badge leading-snug">
                    <pre className="m-0 break-all whitespace-pre-wrap bg-destructive/5 p-1 text-destructive/90">
                      {evidence!.diff.before}
                    </pre>
                    <pre className="m-0 break-all whitespace-pre-wrap bg-emerald-500/5 p-1 text-emerald-600 dark:text-emerald-400">
                      {evidence!.diff.after}
                    </pre>
                  </div>
                </div>
              )}
              {evidence!.test && (
                <div
                  className="flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground/70"
                  data-testid="timeline-evidence-test"
                >
                  <span className="truncate font-mono">{evidence!.test.command}</span>
                  {evidence!.test.exit_code !== null && (
                    <span
                      className={cn(
                        'rounded-md px-1',
                        evidence!.test.exit_code === 0
                          ? 'bg-emerald-500/10 text-emerald-600'
                          : 'bg-destructive/10 text-destructive',
                      )}
                    >
                      exit {evidence!.test.exit_code}
                    </span>
                  )}
                  {evidence!.test.passed !== null && (
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {evidence!.test.passed} passed
                    </span>
                  )}
                  {evidence!.test.failed !== null && (
                    <span className="text-destructive">{evidence!.test.failed} failed</span>
                  )}
                </div>
              )}
              {evidence!.rollback && (
                <div className="flex items-center gap-1.5 text-size-badge">
                  {rollbackState === 'done' ? (
                    <span
                      className="text-size-badge text-emerald-600 dark:text-emerald-400"
                      data-testid="timeline-evidence-rollback"
                    >
                      {progressT('rollbackDone')}
                    </span>
                  ) : (
                    <Button
                      variant="outline"
                      type="button"
                      onClick={handleRollback}
                      disabled={!evidence!.rollback.available || rollbackState === 'rolling'}
                      data-testid="timeline-evidence-rollback"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-stroke-subtle px-1.5 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-accent/30 disabled:cursor-default disabled:opacity-50"
                    >
                      {rollbackState === 'rolling' ? (
                        <Loader2 className="h-2.5 w-2.5 animate-spin" aria-hidden />
                      ) : (
                        <RotateCcw className="h-2.5 w-2.5" aria-hidden />
                      )}
                      {progressT('rollbackAction')}
                    </Button>
                  )}
                  {rollbackState === 'failed' && (
                    <span className="text-size-badge text-destructive">{progressT('rollbackFailed')}</span>
                  )}
                </div>
              )}
              {evidence!.conflict && (
                <div
                  className="rounded-md bg-destructive/5 px-1.5 py-1 text-size-badge"
                  data-testid="timeline-evidence-conflict"
                >
                  <div className="font-medium text-destructive">
                    {evidence!.conflict.code}
                    {evidence!.conflict.rejected && <span> · {progressT('conflictRejected')}</span>}
                  </div>
                  {evidence!.conflict.path && (
                    <div className="truncate text-muted-foreground/60">
                      {evidence!.conflict.path}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-1 font-mono leading-snug">
                    <pre className="m-0 break-all whitespace-pre-wrap text-muted-foreground/80">
                      {evidence!.conflict.current_preview}
                    </pre>
                    <pre className="m-0 break-all whitespace-pre-wrap text-amber-600 dark:text-amber-400">
                      {evidence!.conflict.expected_preview}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
