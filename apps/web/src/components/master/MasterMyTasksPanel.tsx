// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的任务（2026-11-29 用户定档拆分）：
 *
 * 这里是“任务”，不是“智能体定义”。当前账号发起过的全部运行都收在这里，
 * 不按 sessionId、不按某一次对话或某个入口裁剪。
 *
 * 旧的「任务运行」独立页并进本页：需要精确控制某条卡住的任务时，
 * 展开“按编号精确控制”，按任务编号暂停/继续/补话，不再单开一个任务入口。
 */
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  Activity,
  ArrowRight,
  Ban,
  CheckCircle2,
  ChevronDown,
  Clock3,
  GitBranch,
  Loader2,
  Network,
  RefreshCw,
  ScrollText,
  Search,
  Settings2,
  XCircle,
} from 'lucide-react'

import { MasterDispatchInspector } from './MasterDispatchInspector'
import { MasterRunControlPanel } from './MasterRunControlPanel'
import {
  isTestDefinition,
  masterStatusLabel,
  masterStatusStyle,
  stripInternalIds,
} from './master-utils'
import { useAiPanelStore } from '@/stores/ai-panel'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { rnRadius } from '@ihui/design-tokens'

const TASK_DIALOG_OVERLAY_ID = 'master-my-tasks-dialog'
const RUN_DETAIL_OVERLAY_ID = 'master-run-detail-dialog'

/** 运行形状与日志形状统一从 master-types 取，本文件不再自存一份（2026-12-05）。 */
import type {
  MasterRunLogItem as RunLogItem,
  MasterRunStep as RunStep,
  MasterRunView as AgentRunView,
} from './master-types'

interface ChildRunView {
  run: AgentRunView
  steps: RunStep[]
  /** 明细接口失败时也给用户一个真实状态，不能一直转“正在读取”。 */
  stepsError?: string
}

interface HierarchyView {
  parent: AgentRunView
  children: ChildRunView[]
}

interface ApiBody<T> {
  code: number
  message: string
  errorCode?: string
  data?: T
}

/** 可被「暂停/继续」直接控制的状态。刻意不并进 ACTIVE_RUN_STATUSES：
 *  blocked 是等人工确认，对它显示暂停按钮只会误导。 */
const RUNNING_STATUSES = new Set(['queued', 'running', 'paused'])
const BLOCKED_STATUS = 'blocked'

/** 状态中文名与色档统一走 master-utils，不在本文件再存一份（2026-12-05）。 */

/** 对外只露中文角色名；账本里的英文 agent 名不直接展示给最终用户。 */
const AGENT_LABELS: Record<string, string> = {
  master: '总管',
  researcher: '调研员',
  architect: '架构师',
  coder: '开发工程师',
  reviewer: '审核员',
  debugger: '调试员',
  'test-engineer': '测试工程师',
  tester: '测试员',
  writer: '文案',
  'conversation-task': '任务执行',
}

const MODE_LABELS: Record<string, string> = {
  single: '单任务',
  parallel: '并行',
  pipeline: '流水线',
  debate: '辩论',
  vote: '投票',
  critique: '评审',
  team: '团队',
  hierarchical: '两级编排',
  decomposed: '任务拆解',
  recursive: '递归',
}

const AVATAR_ACCENTS = ['#3b82f6', '#2f8f8a', '#8a6a2f', '#6f5cd6']

function modeLabel(mode?: string): string {
  if (!mode) return ''
  return MODE_LABELS[mode] ?? '任务'
}

function statusLabel(status?: string | null): string {
  return masterStatusLabel(status)
}

function agentLabel(name?: string | null): string {
  const raw = String(name ?? '').trim()
  if (!raw) return '执行者'
  const normalized = raw.toLowerCase()
  return AGENT_LABELS[normalized] ?? (/\p{Script=Han}/u.test(raw) ? raw : '执行者')
}

const TASK_NUMBERS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']

/** 任务是按顺序排的，给用户一个自然的序号，不再用“对话任务 01”这种内部叫法。 */
function taskIndexLabel(index: number): string {
  if (!Number.isFinite(index) || index <= 0) return '任务'
  if (index <= 10) return `任务${TASK_NUMBERS[index]}`
  return `任务 ${index}`
}

/** 账本里的“对话任务”是内部拆分名；给用户看的描述统一说“任务”。 */
function humanGoal(goal: string): string {
  return stripInternalIds(goal.replace(/对话任务/g, '任务'))
}

/** 从真实 task goal 推一个短任务名；不改写 goal 本身，卡片仍保留原始目标。 */
function taskName(goal: string): string {
  const cleanGoal = humanGoal(goal)
  const rules: Array<[RegExp, string]> = [
    [/产物接口|前端入口/, '产物接口与前端入口'],
    [/登录态|页面可达/, '登录态与页面可达'],
    [/运行账本|任务列表/, '运行账本与任务列表'],
    [/文案|内容创作/, '内容创作'],
    [/代码|实现/, '代码实现'],
    [/测试|验收/, '测试验收'],
  ]
  for (const [pattern, title] of rules) {
    if (pattern.test(cleanGoal)) return title
  }
  const firstClause = cleanGoal
    .split(/[：:；;。]/)
    .map((part) => part.trim())
    .filter(Boolean)[0]
  const candidate = (firstClause || cleanGoal).replace(/^[\s:：;；,，.\-]+|[\s:：;；,，.\-]+$/g, '')
  // goal 里没有中文时宁可用“一条任务”，也不把英文 slug/测试编号甩给用户。
  if (!/[\u3400-\u9fff]/u.test(candidate)) return '一条任务'
  return candidate.slice(0, 18)
}

function stringHash(value: string): number {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0
  }
  return hash
}

/**
 * 小方系线性头像：同一名字稳定出同一个随机脸，不同 subagent 有不同天线/眼睛/嘴型。
 * 纯 SVG，不依赖外部图片；轮廓用品牌蓝，变化色只做少量点缀。
 */
function SubAgentAvatar({
  name,
  seed,
  className = 'h-5 w-5',
}: {
  name?: string
  seed?: string
  className?: string
}) {
  const hash = stringHash(seed ?? name ?? 'agent')
  const accent = AVATAR_ACCENTS[hash % AVATAR_ACCENTS.length]
  const variant = hash % 4

  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
      {/* 小方：圆角方头 + 细线轮廓 */}
      <rect
        x="7.5"
        y="10"
        width="17"
        height="14"
        rx={rnRadius.md}
        fill="#f8fbff"
        stroke={accent}
        strokeWidth="1.5"
      />
      <path d="M7.5 15h-2M24.5 15h2" stroke={accent} strokeWidth="1.2" opacity="0.7" />
      {variant === 0 && (
        <>
          <path d="M12 10V7" stroke={accent} strokeWidth="1.4" />
          <circle cx="12" cy="6.5" r="1.2" fill={accent} />
        </>
      )}
      {variant === 1 && (
        <>
          <path d="M20 10V7" stroke={accent} strokeWidth="1.4" />
          <circle cx="20" cy="6.5" r="1.2" fill={accent} />
        </>
      )}
      {variant === 2 && (
        <>
          <path d="M11 10V7.5M21 10V7.5" stroke={accent} strokeWidth="1.2" />
          <path d="M9.5 6.8h3M19.5 6.8h3" stroke={accent} strokeWidth="1.2" />
        </>
      )}
      {variant === 3 && <path d="M16 10V6.5" stroke={accent} strokeWidth="1.4" />}
      {variant === 1 ? (
        <>
          <path d="M11.5 16h2M18.5 16h2" stroke={accent} strokeWidth="1.5" />
          <path d="M12.5 19.5c1.5 1 5.5 1 7 0" stroke={accent} strokeWidth="1.2" />
        </>
      ) : (
        <>
          <circle cx="12.5" cy="16" r="1.5" fill={accent} opacity="0.9" />
          <circle cx="19.5" cy="16" r="1.5" fill={accent} opacity="0.9" />
          {variant === 2 ? (
            <path d="M12.2 16h7.6" stroke={accent} strokeWidth="1" opacity="0.7" />
          ) : (
            <path d="M12.5 20c1.7 1.3 5.3 1.3 7 0" stroke={accent} strokeWidth="1.2" />
          )}
        </>
      )}
    </svg>
  )
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(init?.headers ?? {}),
    },
  })
  const body = (await response.json()) as ApiBody<T>
  if (!response.ok || body.code !== 0) {
    throw new Error(body.errorCode ? `${body.errorCode}: ${body.message}` : body.message)
  }
  return body.data as T
}

function latestHierarchyParent(runs: AgentRunView[]): AgentRunView | null {
  const parents = runs
    .filter(
      (run) =>
        !run.parentRunId &&
        (run.metadata?.hierarchy === 'conversation_tasks' ||
          run.metadata?.requestedMode === 'hierarchical') &&
        runs.some((child) => child.parentRunId === run.id),
    )
    .map((run) => ({
      run,
      childCount: runs.filter((child) => child.parentRunId === run.id).length,
    }))
    .sort((a, b) => b.childCount - a.childCount || b.run.createdAt.localeCompare(a.run.createdAt))
  return parents[0]?.run ?? null
}

async function loadRunSteps(runId: string): Promise<{ steps: RunStep[]; error?: string }> {
  try {
    const result = await api<{ items?: RunLogItem[] }>(`/api/agent-registry/runs/${runId}/logs`)
    return {
      steps: (result.items ?? [])
        .filter((item) => item.type === 'step' && item.payload && typeof item.payload === 'object')
        .map((item) => item.payload as RunStep),
    }
  } catch {
    return { steps: [], error: '执行明细读取失败' }
  }
}

/**
 * 完整运行日志（2026-12-07 补）。
 *
 * `loadRunSteps` 只挑 `type='step'` 当执行明细，其余事件（状态切换、工具调用、
 * 错误、产物）在页面上一直看不到。这里按 seq 拉原始事件流，给"运行日志"折叠区用。
 */
async function loadRunLogs(runId: string): Promise<{ items: RunLogItem[]; error?: string }> {
  try {
    const result = await api<{ items?: RunLogItem[] }>(
      `/api/agent-registry/runs/${runId}/logs?limit=200`,
    )
    return { items: result.items ?? [] }
  } catch {
    return { items: [], error: '运行日志读取失败' }
  }
}

function timeText(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}

function durationText(ms?: number): string {
  if (!ms || ms < 0) return ''
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)}s`
}

function runTime(run: AgentRunView): string {
  return timeText(run.createdAt)
}

function statusIcon(status: string) {
  if (status === 'succeeded') {
    return <CheckCircle2 className="h-4 w-4 text-master-green" />
  }
  if (status === 'failed') {
    return <XCircle className="h-4 w-4 text-master-red" />
  }
  if (status === 'canceled') {
    return <Ban className="h-4 w-4 text-master-ink-faint" />
  }
  if (status === 'timeout') {
    return <Clock3 className="h-4 w-4 text-master-ink-faint" />
  }
  return <CheckCircle2 className="h-4 w-4 text-master-ink-faint" />
}

const TERMINAL_RUN_STATUSES = new Set(['succeeded', 'failed', 'canceled', 'timeout'])
const HIDDEN_RUNS_KEY = 'ihui.master.hiddenRunIds'
const DISMISSED_CLEAR_KEY = 'ihui.master.dismissedClearPrompts'

/** 父任务和所有子任务都离开运行态，才算真正的“全部收尾”。 */
function hierarchyFinished(hierarchy: HierarchyView): boolean {
  return (
    hierarchy.children.length > 0 &&
    TERMINAL_RUN_STATUSES.has(hierarchy.parent.status) &&
    hierarchy.children.every((child) => TERMINAL_RUN_STATUSES.has(child.run.status))
  )
}

function readStoredSet(key: string): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) ?? '[]')
    return new Set(Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [])
  } catch {
    return new Set()
  }
}

function writeStoredSet(key: string, value: Set<string>) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify([...value]))
  } catch {
    // 隐私模式或存储已满时不阻断主流程；本次页面内仍然按内存里的集合生效。
  }
}

/** 总管对话记忆存在 ai-service 的会话存储里；清空它才是真的清掉对话上下文。 */
async function clearMasterSession(sessionId: string): Promise<void> {
  const response = await fetch(`/api/v1/ai/agents/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) {
    throw new Error(`清空对话记录失败（HTTP ${response.status}）`)
  }
  const body = (await response.json().catch(() => null)) as {
    code?: number
    cleared?: boolean
    message?: string
  } | null
  if (body?.code && body.code !== 0) {
    throw new Error(body.message || '清空对话记录失败')
  }
  if (body?.cleared === false) {
    throw new Error('对话记录没有被清空，请稍后重试')
  }
}

/** 服务端只改 metadata 的隐藏位，不删运行账本/事件/产物，换浏览器也不会再冒出来。 */
async function hideTaskRuns(runIds: string[]): Promise<number> {
  if (runIds.length === 0) return 0
  const body = await api<{ hidden?: number }>('/api/agent-registry/runs/hide', {
    method: 'POST',
    body: JSON.stringify({ runIds }),
    signal: AbortSignal.timeout(8000),
  })
  return body.hidden ?? 0
}

interface MasterMyTasksPanelProps {
  className?: string
  masterName?: string
}

export function MasterMyTasksPanel({
  className = '',
  masterName = '总管',
}: MasterMyTasksPanelProps) {
  const [runs, setRuns] = useState<AgentRunView[]>([])
  const [hierarchy, setHierarchy] = useState<HierarchyView | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [controlRunId, setControlRunId] = useState('')
  const [detailRun, setDetailRun] = useState<AgentRunView | null>(null)
  const [taskQuery, setTaskQuery] = useState('')
  const [clearPrompt, setClearPrompt] = useState<HierarchyView | null>(null)
  const [clearBusy, setClearBusy] = useState(false)
  const [notice, setNotice] = useState('')
  /** 派单实况抽屉：总管里直接看子智能体派单的 DAG / 配额 / 消息，不再跳页。 */
  const [dispatchOpen, setDispatchOpen] = useState(false)
  const hiddenRunIdsRef = useRef<Set<string>>(readStoredSet(HIDDEN_RUNS_KEY))
  const dismissedClearRef = useRef<Set<string>>(readStoredSet(DISMISSED_CLEAR_KEY))
  const controlRef = useRef<HTMLDetailsElement>(null)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const result = await api<{ items?: AgentRunView[] }>(
        '/api/agent-registry/runs?limit=100&excludeHidden=1',
      )
      const nextRuns = (result.items ?? []).filter(
        (run) =>
          !isTestDefinition(run.definitionName) &&
          !/\be2e[-_]/i.test(run.goal) &&
          !hiddenRunIdsRef.current.has(run.id),
      )
      setRuns(nextRuns)
      setError('')

      const parent = latestHierarchyParent(nextRuns)
      if (!parent) {
        setHierarchy(null)
      } else {
        const children = nextRuns
          .filter((run) => run.parentRunId === parent.id)
          .sort(
            (a, b) =>
              (a.metadata?.conversationTaskIndex ?? 99) -
                (b.metadata?.conversationTaskIndex ?? 99) || a.createdAt.localeCompare(b.createdAt),
          )
        const childViews = await Promise.all(
          children.map(async (run) => {
            const loaded = await loadRunSteps(run.id)
            return { run, steps: loaded.steps, stepsError: loaded.error }
          }),
        )
        setHierarchy({ parent, children: childViews })
      }

      setUpdatedAt(new Date())
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(false)
    const timer = window.setInterval(() => void load(true), 5000)
    return () => window.clearInterval(timer)
  }, [load])

  useEffect(() => {
    if (!hierarchy || !hierarchyFinished(hierarchy)) return
    if (dismissedClearRef.current.has(hierarchy.parent.id)) return
    setClearPrompt(hierarchy)
  }, [hierarchy])

  // 窄屏下 AI 面板会以浮窗覆盖工作区；进「我的任务」先收起它，先把任务目录完整让出来。
  // 需要聊天时仍可从左侧「AI总管」重新打开，不会丢会话。
  useEffect(() => {
    useAiPanelStore.getState().closePanel()
  }, [])

  const hierarchyIds = hierarchy
    ? new Set([hierarchy.parent.id, ...hierarchy.children.map((child) => child.run.id)])
    : new Set<string>()
  const nonHierarchyRuns = runs.filter((run) => !hierarchyIds.has(run.id))
  const running = nonHierarchyRuns.filter((run) => RUNNING_STATUSES.has(run.status))
  const blocked = nonHierarchyRuns.filter((run) => run.status === BLOCKED_STATUS)
  const succeeded = nonHierarchyRuns.filter((run) => run.status === 'succeeded')
  const failed = nonHierarchyRuns.filter((run) => run.status === 'failed')
  const endedOther = nonHierarchyRuns.filter(
    (run) => run.status === 'canceled' || run.status === 'timeout',
  )

  // 顶部统计覆盖全部 run（含任务分解），分组只列非分解任务，避免同一棵树被数两遍。
  const countStatus = (status: string) => runs.filter((run) => run.status === status).length
  const runningCount = countStatus('queued') + countStatus('running') + countStatus('paused')
  const blockedCount = countStatus(BLOCKED_STATUS)
  const succeededCount = countStatus('succeeded')
  const failedCount = countStatus('failed')
  const endedOtherCount = countStatus('canceled') + countStatus('timeout')
  const hasRuns = runs.length > 0
  const searchQuery = taskQuery.trim().toLowerCase()
  const searchRuns = searchQuery
    ? runs.filter((run) => {
        const haystack = [
          humanGoal(run.goal),
          taskName(run.goal),
          run.goal,
          run.id,
          run.definitionName,
          agentLabel(run.metadata?.leadAgent || run.definitionName),
        ]
          .join(' ')
          .toLowerCase()
        return haystack.includes(searchQuery)
      })
    : []

  function openControl(runId: string) {
    setControlRunId(runId)
    window.requestAnimationFrame(() => {
      const element = controlRef.current
      if (!element) return
      element.open = true
      element.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    })
  }

  function dismissClearPrompt() {
    if (!clearPrompt) return
    dismissedClearRef.current.add(clearPrompt.parent.id)
    writeStoredSet(DISMISSED_CLEAR_KEY, dismissedClearRef.current)
    setClearPrompt(null)
  }

  async function clearHierarchy() {
    if (!clearPrompt || clearBusy) return
    const target = clearPrompt
    const sessionId = target.parent.metadata?.masterSessionId
    const ids = [target.parent.id, ...target.children.map((child) => child.run.id)]
    setClearBusy(true)

    let memoryError = ''
    if (sessionId) {
      try {
        await clearMasterSession(sessionId)
      } catch (err) {
        memoryError = err instanceof Error ? err.message : '清空对话记录失败，请稍后重试'
      }
    }

    let hideError = ''
    try {
      const hidden = await hideTaskRuns(ids)
      if (hidden !== ids.length) {
        hideError = `服务器只收起了 ${hidden}/${ids.length} 条任务`
      }
    } catch (err) {
      hideError = err instanceof Error ? err.message : '服务器隐藏失败，请稍后重试'
    }

    for (const id of ids) hiddenRunIdsRef.current.add(id)
    writeStoredSet(HIDDEN_RUNS_KEY, hiddenRunIdsRef.current)
    setRuns((current) => current.filter((run) => !ids.includes(run.id)))
    setHierarchy(null)
    setClearPrompt(null)
    setClearBusy(false)

    const notes = ['已从「我的任务」收起这组任务记录。']
    if (hideError) {
      notes.push(`服务器同步失败，本次只在本机收起：${hideError}`)
    } else {
      notes.push('服务器也同步收起，换浏览器不会再出现。')
    }
    if (memoryError) {
      notes.push(`这次对话的上下文记忆没清掉：${memoryError}`)
    } else if (sessionId) {
      notes.push('这次对话的上下文记忆已清空。')
    }
    notes.push('已经生成的文件和审计记录都保留。')
    setNotice(notes.join(' '))
  }

  return (
    <section className={`flex h-full min-h-0 flex-col bg-transparent ${className}`}>
      <header className="shrink-0 bg-master-canvas px-5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-size-subtitle font-semibold leading-7 text-master-ink">我的任务</h2>
            {hasRuns && (
              <div className="flex flex-wrap items-center gap-1.5 text-size-badge text-master-ink-subtle">
                <span className="rounded-md bg-master-soft-3 px-2 py-0.5">
                  进行中{' '}
                  <strong className="font-medium text-master-ink-muted">{runningCount}</strong>
                </span>
                <span className="rounded-md bg-master-red-soft px-2 py-0.5">
                  等你确认 <strong className="font-medium text-master-red">{blockedCount}</strong>
                </span>
                <span className="rounded-md bg-master-green-soft px-2 py-0.5">
                  已成功 <strong className="font-medium text-master-green">{succeededCount}</strong>
                </span>
                <span className="rounded-md bg-master-red-soft px-2 py-0.5">
                  失败 <strong className="font-medium text-master-red">{failedCount}</strong>
                </span>
                {(endedOtherCount > 0 || endedOther.length > 0) && (
                  <span className="rounded-md bg-master-soft-3 px-2 py-0.5">
                    已取消/超时{' '}
                    <strong className="font-medium text-master-ink-muted">{endedOtherCount}</strong>
                  </span>
                )}
                <span className="text-master-ink-faint">共 {runs.length} 条</span>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-master-ink-faint" />
              <input
                value={taskQuery}
                onChange={(event) => setTaskQuery(event.target.value)}
                placeholder="搜索任务"
                aria-label="搜索任务"
                className="h-8 w-[170px] rounded-md border border-master-line bg-master-surface pl-7 pr-2 text-size-caption text-master-ink-muted outline-none placeholder:text-master-ink-faint focus:border-master-ink-faint"
              />
            </label>
            <button
              type="button"
              onClick={() => setDispatchOpen(true)}
              data-testid="master-open-dispatch-inspector"
              className="inline-flex items-center gap-1.5 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
            >
              <Network className="h-3.5 w-3.5" />
              派单实况
            </button>
            <button
              type="button"
              onClick={() => void load(false)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              刷新
            </button>
          </div>
        </div>
      </header>

      {error && (
        <div className="shrink-0 px-5 pt-3">
          <div className="rounded-md border border-master-red-soft bg-master-red-soft px-4 py-2 text-size-label text-master-red">
            {error}
            <button
              type="button"
              onClick={() => void load(false)}
              className="ml-2 underline underline-offset-2"
            >
              重试
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div className="shrink-0 px-5 pt-3">
          <div className="flex items-center justify-between gap-3 rounded-md border border-master-green-soft bg-master-green-soft px-4 py-2 text-size-label text-master-green">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice('')}
              className="text-size-caption text-master-green underline underline-offset-2"
            >
              知道了
            </button>
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
        {loading && !hasRuns ? (
          <p className="py-16 text-center text-size-label text-master-ink-faint">
            正在读取你的任务…
          </p>
        ) : !hasRuns && !error ? (
          <EmptyState
            title="还没有任务"
            body="在 AI 面板跟总管说一句要做什么，派单后这里会按当前账号全部列出来，不再按某一次对话裁剪。"
            action={{ label: '去跟总管说一句', href: '/' }}
          />
        ) : (
          <>
            {searchQuery ? (
              <RunGroup
                title="搜索结果"
                hint={`匹配到 ${searchRuns.length} 条任务`}
                runs={searchRuns}
                emptyText="没有匹配的任务"
                onControl={openControl}
                onInspect={setDetailRun}
              />
            ) : (
              <>
                {hierarchy && (
                  <HierarchySection
                    hierarchy={hierarchy}
                    clearable={hierarchyFinished(hierarchy)}
                    onClear={() => setClearPrompt(hierarchy)}
                  />
                )}

                <RunGroup
                  title="等你确认"
                  hint="总管停在这里，等你拍板"
                  runs={blocked}
                  emptyText="现在没有等确认的任务"
                  onControl={openControl}
                  onInspect={setDetailRun}
                />
                <RunGroup
                  title="进行中"
                  hint="圆形旋转代表它还在干活"
                  runs={running}
                  emptyText="现在没有在跑的任务"
                  onControl={openControl}
                  onInspect={setDetailRun}
                />
                <RunGroup
                  title="失败"
                  hint="没跑成；先看原因，再决定要不要重来"
                  runs={failed}
                  emptyText="没有失败的任务"
                  onControl={openControl}
                  onInspect={setDetailRun}
                />
                <RunGroup
                  title="已成功"
                  hint="真正跑完并且拿到结果"
                  runs={succeeded}
                  emptyText="还没有成功的任务"
                  onControl={openControl}
                  onInspect={setDetailRun}
                />
                {(endedOther.length > 0 || endedOtherCount > 0) && (
                  <RunGroup
                    title="已取消 / 超时"
                    hint="主动停掉，或者跑太久被收掉"
                    runs={endedOther}
                    emptyText="没有取消或超时的任务"
                    onControl={openControl}
                    onInspect={setDetailRun}
                  />
                )}
              </>
            )}

            <details
              ref={controlRef}
              className="group mt-5 rounded-xl border border-master-soft-4 bg-master-canvas"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 text-size-caption text-master-ink-muted [&::-webkit-details-marker]:hidden">
                <span className="inline-flex items-center gap-2">
                  <Activity className="h-3.5 w-3.5 text-master-gold" />
                  卡住的任务？按编号精确控制
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-master-ink-faint transition group-open:rotate-180" />
              </summary>
              <div className="mt-2 px-4 pb-4 pt-3">
                <MasterRunControlPanel
                  key={controlRunId || 'manual-control'}
                  compact
                  masterName={masterName}
                  initialRunId={controlRunId}
                />
              </div>
            </details>
          </>
        )}
        {updatedAt && hasRuns && (
          <p className="mt-5 text-center text-size-caption text-master-ink-faint">
            每 5 秒自动刷新 · 最近 {updatedAt.toLocaleTimeString('zh-CN')}
          </p>
        )}
      </div>
      {detailRun && (
        <RunDetailDialog
          run={detailRun}
          onClose={() => setDetailRun(null)}
          onControl={openControl}
        />
      )}
      {clearPrompt && (
        <ClearTaskGroupDialog
          hierarchy={clearPrompt}
          busy={clearBusy}
          onDismiss={dismissClearPrompt}
          onConfirm={() => void clearHierarchy()}
        />
      )}
      {dispatchOpen && <MasterDispatchInspector onClose={() => setDispatchOpen(false)} />}
    </section>
  )
}

function ClearTaskGroupDialog({
  hierarchy,
  busy,
  onDismiss,
  onConfirm,
}: {
  hierarchy: HierarchyView
  busy: boolean
  onDismiss: () => void
  onConfirm: () => void
}) {
  const { parent, children } = hierarchy
  const requestedSubTasks = parent.metadata?.dispatchPayload?.maxSubTasks ?? 2
  const totalSubAgents = children.reduce(
    (total, child) => total + Math.max(child.steps.length, requestedSubTasks),
    0,
  )
  const succeeded = children.filter((child) => child.run.status === 'succeeded').length
  const failed = children.filter((child) => child.run.status === 'failed').length
  const endedOther = children.length - succeeded - failed
  const canClearMemory = Boolean(parent.metadata?.masterSessionId)
  const dialogRef = useRef<HTMLDivElement>(null)
  const dismissRef = useRef(onDismiss)
  const busyRef = useRef(busy)
  dismissRef.current = onDismiss
  busyRef.current = busy

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusables = () =>
      Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [])
    const focusTimer = window.setTimeout(() => focusables()[0]?.focus(), 0)
    pushOverlay(TASK_DIALOG_OVERLAY_ID)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!isTopOverlay(TASK_DIALOG_OVERLAY_ID)) return
        if (busyRef.current) return
        event.preventDefault()
        dismissRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusables()
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (!first || !last) return
      const active = document.activeElement
      if (!dialogRef.current?.contains(active)) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
        return
      }
      if (event.shiftKey && active === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      popOverlay(TASK_DIALOG_OVERLAY_ID)
      window.clearTimeout(focusTimer)
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [])

  return (
    <div className="fixed inset-0 z-modal flex items-center justify-center bg-master-ink/45 px-4 py-8">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="clear-task-group-title"
        className="max-h-[calc(100vh-4rem)] w-full max-w-[520px] overflow-y-auto rounded-2xl border border-master-line-2 bg-master-surface p-5 shadow-elevation-xl"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-master-green-soft">
            <CheckCircle2 className="h-5 w-5 text-master-green" />
          </span>
          <div className="min-w-0">
            <h2
              id="clear-task-group-title"
              className="text-size-subtitle font-semibold text-master-ink"
            >
              这组任务已经全部收尾
            </h2>
            <p className="mt-1 text-size-label leading-5 text-master-ink-subtle">
              「{taskName(parent.goal)}」下的 {children.length} 个任务、{totalSubAgents}{' '}
              个子智能体都已结束。
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-master-line-2 bg-master-surface px-4 py-3 text-size-label leading-6 text-master-ink-muted">
          <p>
            成功 <strong className="font-medium text-master-green">{succeeded}</strong> 个
            {failed > 0 ? (
              <>
                ，失败 <strong className="font-medium text-master-red">{failed}</strong> 个
              </>
            ) : null}
            {endedOther > 0 ? (
              <>
                ，取消/超时{' '}
                <strong className="font-medium text-master-ink-muted">{endedOther}</strong> 个
              </>
            ) : null}
            。继续留在列表里只会越积越多，后面再找任务就容易乱。
          </p>
          <p className="mt-1 text-master-ink-subtle">
            清除后，这组任务会从「我的任务」收起，不再反复出现
            {canClearMemory ? '，这次对话的上下文记忆也会一起清空' : ''}
            ；已经生成的文件和审计记录不会被删除。
          </p>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onDismiss}
            disabled={busy}
            className="rounded-md border border-master-line bg-master-surface px-4 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            先保留
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-master-green px-4 py-2 text-size-label font-medium text-white transition hover:bg-master-green disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {busy ? '正在清除…' : '清除这组记录'}
          </button>
        </div>
      </div>
    </div>
  )
}

function HierarchySection({
  hierarchy,
  clearable = false,
  onClear,
}: {
  hierarchy: HierarchyView
  clearable?: boolean
  onClear?: () => void
}) {
  const { parent, children } = hierarchy
  const requestedTasks = parent.metadata?.dispatchPayload?.maxConversationTasks ?? children.length
  const requestedSubTasks = parent.metadata?.dispatchPayload?.maxSubTasks ?? 2
  const totalSubAgents = children.reduce(
    (total, child) => total + Math.max(child.steps.length, requestedSubTasks),
    0,
  )

  return (
    <section className="mt-3 overflow-hidden rounded-xl border border-master-line-2 bg-master-surface">
      <div className="flex flex-wrap items-center gap-1.5 bg-master-gold-soft px-3 py-1.5">
        <span className="flex h-5 w-5 items-center justify-center rounded bg-master-gold-soft">
          <GitBranch className="h-3 w-3 text-master-gold" />
        </span>
        <h3 className="text-size-label font-semibold text-master-ink">总管派发 · 任务分解</h3>
        <span className="rounded bg-master-green-soft px-1.5 py-0.5 text-size-badge text-master-green">
          真实落库
        </span>
        <span className="text-size-badge text-master-ink-subtle">
          总管拆成 {requestedTasks} 个任务 · 共 {totalSubAgents} 个子智能体
        </span>
        {clearable && onClear && (
          <button
            type="button"
            onClick={onClear}
            className="ml-auto rounded-md border border-master-line-3 bg-master-surface px-2 py-0.5 text-size-badge text-master-gold transition hover:bg-master-gold-soft"
          >
            清除记录
          </button>
        )}
      </div>

      <div className="p-3">
        <div className="rounded-lg border border-master-line-2 bg-master-surface px-2.5 py-2">
          <div className="flex items-start gap-2">
            <SubAgentAvatar seed={parent.id} name="总管" className="mt-0.5 h-7 w-7" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded bg-master-ink px-1.5 py-0.5 text-size-badge font-medium text-white">
                  总管任务
                </span>
                <h4 className="text-size-label font-semibold text-master-ink">总管</h4>
                <span
                  className={`rounded px-1.5 py-0.5 text-size-badge ${masterStatusStyle(parent.status)}`}
                >
                  {statusLabel(parent.status)}
                </span>
                <span className="rounded bg-master-soft-3 px-1.5 py-0.5 text-size-badge text-master-ink-subtle">
                  两级编排
                </span>
                <span className="ml-auto text-size-badge text-master-ink-faint">
                  {runTime(parent)} 派出
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-size-badge leading-4 text-master-ink-muted">
                {humanGoal(parent.goal)}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1 text-size-badge text-master-ink-faint">
                <span>{requestedTasks} 个任务</span>
                <span>·</span>
                <span>每个任务 {requestedSubTasks} 个子智能体并行</span>
                <span>·</span>
                <span title={parent.id}>任务编号 {parent.id.slice(0, 8)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="relative ml-2.5 mt-2 space-y-1.5 border-l-2 border-master-line-2 pl-2.5">
          {children.length === 0 ? (
            <p className="rounded-md border border-dashed border-master-line-3 bg-master-canvas px-3 py-3 text-center text-size-badge text-master-ink-faint">
              总管任务已建立，等待拆出任务…
            </p>
          ) : (
            children.map((child, index) => (
              <ChildTaskCard
                key={child.run.id}
                child={child}
                index={child.run.metadata?.conversationTaskIndex ?? index + 1}
                expectedSubTasks={requestedSubTasks}
              />
            ))
          )}
        </div>
      </div>
    </section>
  )
}

function ChildTaskCard({
  child,
  index,
  expectedSubTasks,
}: {
  child: ChildRunView
  index: number
  expectedSubTasks: number
}) {
  const { run, steps, stepsError } = child
  const expected = Math.max(steps.length, expectedSubTasks)
  const lead = run.metadata?.leadAgent || run.definitionName
  const title = taskName(run.goal)
  const showFullGoal = run.goal.trim() !== title

  return (
    <article className="relative rounded-lg border border-master-soft-4 bg-master-canvas px-2 py-1.5">
      <span className="absolute -left-[15px] top-3.5 h-1.5 w-1.5 rounded-full border-2 border-master-surface bg-master-gold" />
      <div className="flex items-start gap-1.5">
        <SubAgentAvatar seed={`${run.id}-${lead}`} name={lead} className="mt-0.5 h-6 w-6" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-master-gold-soft px-1.5 py-0.5 text-size-badge font-medium text-master-gold">
              {taskIndexLabel(index)}
            </span>
            <h4 className="min-w-0 truncate text-size-caption font-semibold text-master-ink">
              {title}
            </h4>
            <span
              className={`rounded px-1.5 py-0.5 text-size-badge ${masterStatusStyle(run.status)}`}
            >
              {statusLabel(run.status)}
            </span>
            <span className="ml-auto text-size-badge text-master-ink-faint">
              {runTime(run)} 派出
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-size-badge text-master-ink-faint">
            <span>执行：{agentLabel(lead)}</span>
            <span>·</span>
            <span>{expected} 个子智能体并行</span>
            {steps.length > 0 && (
              <span className="text-master-green">· 已回报 {steps.length} 步</span>
            )}
          </div>
          {showFullGoal && (
            <p className="mt-0.5 line-clamp-2 text-size-badge leading-4 text-master-ink-muted">
              {humanGoal(run.goal)}
            </p>
          )}

          <div className="mt-1 rounded border border-master-soft-4 bg-master-surface px-1.5 py-1">
            <div className="flex flex-wrap gap-1">
              {steps.length === 0 ? (
                <span className="text-size-badge text-master-ink-faint">
                  {stepsError ?? '暂无执行明细'}
                </span>
              ) : (
                steps.map((step, stepIndex) => (
                  <span
                    key={`${run.id}-${stepIndex}-${step.agent ?? ''}`}
                    className="inline-flex items-center gap-1 rounded border border-master-line-3 bg-master-canvas px-1 py-0.5 text-size-badge text-master-ink-muted"
                  >
                    <SubAgentAvatar
                      seed={`${run.id}-${stepIndex}-${step.agent ?? ''}`}
                      name={step.agent}
                      className="h-4 w-4"
                    />
                    <span className="font-medium">{agentLabel(step.agent)}</span>
                    <span className="text-master-ink-faint">子任务 {stepIndex + 1}</span>
                    <span
                      className={
                        step.status === 'succeeded' ? 'text-master-green' : 'text-master-gold'
                      }
                    >
                      {step.status === 'succeeded'
                        ? '已完成'
                        : step.status === 'failed'
                          ? '没跑成'
                          : '执行中'}
                    </span>
                    {step.durationMs ? (
                      <span className="text-master-ink-faint">{durationText(step.durationMs)}</span>
                    ) : null}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}
function RunGroup({
  title,
  hint,
  runs,
  emptyText,
  onControl,
  onInspect,
}: {
  title: string
  hint: string
  runs: AgentRunView[]
  emptyText: string
  onControl: (runId: string) => void
  onInspect: (run: AgentRunView) => void
}) {
  return (
    <section className="pt-5 first:pt-4">
      <div className="mb-2 flex flex-wrap items-baseline gap-1.5">
        <h3 className="text-size-body-sm font-semibold text-master-ink">{title}</h3>
        <span className="rounded bg-master-soft-3 px-1.5 py-0.5 text-size-badge text-master-ink-subtle">
          {runs.length}
        </span>
        <span className="text-size-badge text-master-ink-faint">{hint}</span>
      </div>
      {runs.length === 0 ? (
        <p className="rounded-md border border-dashed border-master-line-3 bg-master-canvas px-3 py-4 text-center text-size-badge text-master-ink-faint">
          {emptyText}
        </p>
      ) : (
        <ul className="space-y-1.5">
          {runs.map((run) => (
            <AgentRunRow key={run.id} run={run} onControl={onControl} onInspect={onInspect} />
          ))}
        </ul>
      )}
    </section>
  )
}

function fullTime(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** 任务详情不跳走、不要复制粘贴；完整目标和执行明细都在这里。 */
function RunDetailDialog({
  run,
  onClose,
  onControl,
}: {
  run: AgentRunView
  onClose: () => void
  onControl: (runId: string) => void
}) {
  const [steps, setSteps] = useState<RunStep[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    setSteps([])
    void loadRunSteps(run.id).then((result) => {
      if (!alive) return
      setSteps(result.steps)
      setError(result.error ?? '')
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [run.id])

  useEffect(() => {
    pushOverlay(RUN_DETAIL_OVERLAY_ID)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (!isTopOverlay(RUN_DETAIL_OVERLAY_ID)) return
      onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      popOverlay(RUN_DETAIL_OVERLAY_ID)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="run-detail-title"
    >
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-lg border border-master-soft-4 bg-master-surface p-5 shadow-elevation-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-size-caption text-master-ink-faint">任务详情</p>
            <h2
              id="run-detail-title"
              className="mt-1 break-words text-size-subtitle font-semibold leading-7 text-master-ink"
            >
              {taskName(run.goal)}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-size-caption text-master-ink-subtle">
              <span
                className={`rounded px-1.5 py-0.5 text-size-badge ${masterStatusStyle(run.status)}`}
              >
                {statusLabel(run.status)}
              </span>
              <span>{agentLabel(run.metadata?.leadAgent || run.definitionName)}</span>
              <span>· {modeLabel(run.mode)}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-md border border-master-line bg-master-surface px-2.5 py-1 text-size-caption text-master-ink-muted hover:bg-master-soft-2"
          >
            关闭
          </button>
        </div>

        <div className="mt-4 rounded-md border border-master-soft-4 bg-master-canvas px-3 py-2.5">
          <p className="text-size-caption text-master-ink-faint">完整目标</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-size-label leading-5 text-master-ink-muted">
            {humanGoal(run.goal)}
          </p>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-master-soft-4 px-3 py-2.5 text-size-caption">
          <span className="text-master-ink-faint">创建时间</span>
          <span className="text-right text-master-ink-muted">{fullTime(run.createdAt)}</span>
          <span className="text-master-ink-faint">结束时间</span>
          <span className="text-right text-master-ink-muted">{fullTime(run.endedAt)}</span>
          <span className="text-master-ink-faint">产物</span>
          <span className="text-right text-master-ink-muted">{run.artifactCount} 个</span>
          <span className="text-master-ink-faint">任务编号</span>
          <span
            className="truncate text-right font-mono text-size-badge text-master-ink-subtle"
            title={run.id}
          >
            {run.id}
          </span>
        </div>

        {run.errorMessage && (
          <div className="mt-3 rounded-md border border-master-red-soft bg-master-red-soft px-3 py-2 text-size-label leading-5 text-master-red">
            {stripInternalIds(run.errorMessage)}
          </div>
        )}

        <div className="mt-4">
          <p className="text-size-label font-medium text-master-ink-muted">执行明细</p>
          {loading ? (
            <p className="mt-2 flex items-center gap-1.5 text-size-caption text-master-ink-faint">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              正在读取…
            </p>
          ) : error ? (
            <p className="mt-2 text-size-caption text-master-red">{error}</p>
          ) : steps.length === 0 ? (
            <p className="mt-2 text-size-caption text-master-ink-faint">
              这条任务没有留下分步明细。
            </p>
          ) : (
            <ul className="mt-2 space-y-1">
              {steps.map((step, index) => (
                <li
                  key={`${step.agent ?? 'step'}-${index}`}
                  className="flex items-center gap-2 rounded border border-master-soft-4 bg-master-surface px-2 py-1 text-size-caption"
                >
                  <span className="min-w-0 flex-1 truncate text-master-ink-muted">
                    {step.agent ? agentLabel(step.agent) : `步骤 ${index + 1}`}
                  </span>
                  <span className="text-master-ink-subtle">
                    {step.status === 'succeeded'
                      ? '已完成'
                      : step.status === 'failed'
                        ? '没跑成'
                        : '执行中'}
                  </span>
                  {step.durationMs ? (
                    <span className="text-master-ink-faint">{durationText(step.durationMs)}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        <RunLogsSection runId={run.id} />

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-7 rounded-md border border-master-line bg-master-surface px-3 text-size-caption text-master-ink-muted hover:bg-master-soft-2"
          >
            先不处理
          </button>
          <button
            type="button"
            onClick={() => {
              onControl(run.id)
              onClose()
            }}
            className="inline-flex h-7 items-center gap-1.5 rounded-md bg-master-gold px-3 text-size-caption font-medium text-white hover:bg-master-gold"
          >
            <Settings2 className="h-3.5 w-3.5" />
            控制这条任务
          </button>
        </div>
      </div>
    </div>
  )
}

/** 事件类型的短中文标签，与 agent_run_events 的 check 约束九种对齐；未知类型原样显示。 */
const RUN_LOG_TYPE_LABELS: Record<string, string> = {
  status: '状态',
  step: '步骤',
  tool: '工具',
  error: '错误',
  artifact: '产物',
  steer: '插话',
  checkpoint: '检查点',
  approval: '审批',
  note: '备注',
}

/** 从任意 payload 里挑最像"人话"的一句；挑不到就截断 JSON，绝不显示 [object Object]。 */
function logPayloadSummary(payload: Record<string, unknown> | undefined): string {
  if (!payload) return ''
  for (const key of ['message', 'summary', 'detail', 'text', 'error', 'goal', 'name']) {
    const value = payload[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  if (typeof payload.agent === 'string') {
    const parts = [payload.agent]
    if (typeof payload.status === 'string') parts.push(payload.status)
    if (typeof payload.durationMs === 'number') parts.push(`${payload.durationMs}ms`)
    return parts.join(' · ')
  }
  try {
    const text = JSON.stringify(payload)
    return text.length > 160 ? `${text.slice(0, 160)}…` : text
  } catch {
    return ''
  }
}

/**
 * 运行日志折叠区（2026-12-07 补）。
 *
 * 默认收起、展开时才拉，避免每开一次详情都多打一发请求；
 * 事件按 seq 升序展示，类型走短中文标签，payload 只留一句摘要。
 */
function RunLogsSection({ runId }: { runId: string }) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<RunLogItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const loadedRef = useRef(false)

  const toggle = useCallback(() => {
    const next = !open
    setOpen(next)
    if (next && !loadedRef.current) {
      loadedRef.current = true
      setLoading(true)
      void loadRunLogs(runId).then((result) => {
        setItems(result.items)
        setError(result.error ?? '')
        setLoading(false)
      })
    }
  }, [open, runId])

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        data-testid="run-logs-toggle"
        className="flex w-full items-center justify-between rounded-md border border-master-soft-4 bg-master-canvas px-3 py-2 text-size-label font-medium text-master-ink-muted transition hover:bg-master-soft-2"
      >
        <span className="flex items-center gap-1.5">
          <ScrollText className="h-3.5 w-3.5 text-master-gold" />
          运行日志
        </span>
        <ChevronDown className={`h-3.5 w-3.5 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          data-testid="run-logs-body"
          className="mt-2 max-h-[260px] space-y-1 overflow-y-auto rounded-md border border-master-soft-4 bg-master-canvas px-3 py-2"
        >
          {loading ? (
            <p className="flex items-center gap-1.5 py-2 text-size-caption text-master-ink-faint">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              正在读取…
            </p>
          ) : error ? (
            <p className="py-2 text-size-caption text-master-red">{error}</p>
          ) : items.length === 0 ? (
            <p className="py-2 text-size-caption text-master-ink-faint">
              这条任务没有留下运行日志。
            </p>
          ) : (
            <ul className="space-y-1">
              {items.map((item, index) => {
                const summary = logPayloadSummary(item.payload)
                return (
                  <li
                    key={`${item.seq ?? index}-${item.type}`}
                    className="flex items-start gap-2 text-size-caption"
                  >
                    <span className="shrink-0 font-mono text-size-badge text-master-ink-faint">
                      #{item.seq ?? index + 1}
                    </span>
                    <span className="shrink-0 rounded bg-master-soft-3 px-1.5 py-0.5 text-size-badge text-master-ink-subtle">
                      {RUN_LOG_TYPE_LABELS[item.type] ?? item.type}
                    </span>
                    <span className="min-w-0 flex-1 break-words text-master-ink-muted">
                      {summary || '—'}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

function AgentRunRow({
  run,
  onControl,
  onInspect,
}: {
  run: AgentRunView
  onControl: (runId: string) => void
  onInspect: (run: AgentRunView) => void
}) {
  const isActive = RUNNING_STATUSES.has(run.status)
  const title = taskName(run.goal)
  const showFullGoal = run.goal.trim() !== title
  return (
    <li className="rounded-lg border border-master-soft-4 bg-master-canvas px-2.5 py-2 transition hover:border-master-line-2 hover:bg-master-surface">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded bg-master-soft-3">
          {isActive ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-master-gold" aria-label="进行中" />
          ) : (
            statusIcon(run.status)
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h4 className="min-w-0 truncate text-size-label font-semibold text-master-ink">
              {title}
            </h4>
            <span
              className={`rounded px-1.5 py-0.5 text-size-badge ${masterStatusStyle(run.status)}`}
            >
              {statusLabel(run.status)}
            </span>
          </div>
          {showFullGoal && (
            <p className="mt-0.5 line-clamp-2 text-size-badge leading-4 text-master-ink-muted">
              {humanGoal(run.goal)}
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-1 text-size-badge text-master-ink-faint">
            <span>{agentLabel(run.definitionName)}</span>
            <span>·</span>
            <span>{timeText(run.createdAt)} 派出</span>
            {run.parentRunId ? (
              <span className="rounded bg-master-gold-soft px-1 py-0.5 text-master-gold">
                子任务
              </span>
            ) : (
              run.mode && <span>· {modeLabel(run.mode)}</span>
            )}
            {run.artifactCount > 0 && <span>· {run.artifactCount} 个产物</span>}
            {run.errorMessage && (
              <span className="text-master-red">· {stripInternalIds(run.errorMessage)}</span>
            )}
            <span className="truncate text-master-ink-faint" title={run.id}>
              · 编号 {run.id.slice(0, 8)}
            </span>
            <span className="ml-auto inline-flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => onInspect(run)}
                className="inline-flex items-center rounded-md border border-master-line bg-master-surface px-1.5 py-0.5 text-size-badge text-master-ink-muted transition hover:bg-master-soft-2"
              >
                详情
              </button>
              <button
                type="button"
                onClick={() => onControl(run.id)}
                className="inline-flex items-center gap-0.5 rounded border border-master-line bg-master-surface px-1.5 py-0.5 text-size-badge text-master-ink-muted transition hover:bg-master-soft-2"
              >
                <Settings2 className="h-3 w-3" />
                控制
              </button>
            </span>
          </div>
        </div>
      </div>
    </li>
  )
}
function EmptyState({
  title,
  body,
  action,
}: {
  title: string
  body: string
  /** 空态不能是死胡同：给一条能立刻动起来的出路（AGENTS.md §0b）。 */
  action?: { label: string; href: string }
}) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-master-soft-2">
        <Activity className="h-5 w-5 text-master-gold" />
      </span>
      <h3 className="mt-4 text-size-strong font-semibold text-master-ink">{title}</h3>
      <p className="mt-1.5 max-w-[420px] text-size-label leading-5 text-master-ink-subtle">
        {body}
      </p>
      {action && (
        <Link
          href={action.href}
          className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-master-line-3 bg-master-canvas px-3 py-1.5 text-size-label text-master-ink-muted transition hover:bg-master-surface hover:text-master-ink"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          {action.label}
        </Link>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
