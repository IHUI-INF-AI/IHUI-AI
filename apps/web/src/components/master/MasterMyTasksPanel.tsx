// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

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

import { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  Ban,
  CheckCircle2,
  ChevronDown,
  Clock3,
  GitBranch,
  Loader2,
  RefreshCw,
  XCircle,
} from 'lucide-react'

import { MasterRunControlPanel } from './MasterRunControlPanel'
import { useAiPanelStore } from '@/stores/ai-panel'

interface AgentRunView {
  id: string
  definitionName: string
  goal: string
  status: string
  mode: string
  /** 两级编排里这一条是某个对话任务的独立子 run；父 run 也有自己的记录。 */
  parentRunId?: string | null
  createdAt: string
  startedAt: string | null
  endedAt: string | null
  artifactCount: number
  errorMessage: string | null
  metadata?: {
    source?: string
    hierarchy?: string
    requestedMode?: string
    conversationTaskIndex?: number
    conversationTaskId?: string
    leadAgent?: string
    dispatchPayload?: {
      goal?: string
      maxConversationTasks?: number
      maxSubTasks?: number
    }
  } | null
}

interface RunStep {
  agent?: string
  status?: string
  durationMs?: number
  runId?: string
}

interface RunLogItem {
  seq?: number
  type: string
  payload?: RunStep
}

interface ChildRunView {
  run: AgentRunView
  steps: RunStep[]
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

const ACTIVE_STATUSES = new Set(['queued', 'running', 'paused', 'blocked'])
const COMPLETED_STATUSES = new Set(['succeeded', 'failed', 'canceled', 'timeout'])

const STATUS_LABELS: Record<string, string> = {
  queued: '排队中',
  running: '进行中',
  paused: '已暂停',
  blocked: '等确认',
  succeeded: '已完成',
  failed: '没跑成',
  canceled: '已取消',
  timeout: '超时',
}

const STATUS_STYLES: Record<string, string> = {
  queued: 'bg-[#f2eee7] text-[#7c7468]',
  running: 'bg-[#fbf1d9] text-[#8a6114]',
  paused: 'bg-[#f2eee7] text-[#7c7468]',
  blocked: 'bg-[#fbefed] text-[#a2483b]',
  succeeded: 'bg-[#eef5ec] text-[#3f7144]',
  failed: 'bg-[#fbefed] text-[#a2483b]',
  canceled: 'bg-[#f2eee7] text-[#7c7468]',
  timeout: 'bg-[#f2eee7] text-[#7c7468]',
}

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
  return goal.replace(/对话任务/g, '任务')
}

/** 从真实 task goal 推一个短任务名；不改写 goal 本身，卡片仍保留原始目标。 */
function taskName(goal: string): string {
  const rules: Array<[RegExp, string]> = [
    [/产物接口|前端入口/, '产物接口与前端入口'],
    [/登录态|页面可达/, '登录态与页面可达'],
    [/运行账本|任务列表/, '运行账本与任务列表'],
    [/文案|内容创作/, '内容创作'],
    [/代码|实现/, '代码实现'],
    [/测试|验收/, '测试验收'],
  ]
  for (const [pattern, title] of rules) {
    if (pattern.test(goal)) return title
  }
  const firstClause = goal
    .split(/[：:；;。]/)
    .map((part) => part.trim())
    .filter(Boolean)[0]
  return humanGoal((firstClause || goal).slice(0, 18))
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
        rx="4.5"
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
      {variant === 3 && (
        <path d="M16 10V6.5" stroke={accent} strokeWidth="1.4" />
      )}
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
    .sort(
      (a, b) =>
        b.childCount - a.childCount || b.run.createdAt.localeCompare(a.run.createdAt),
    )
  return parents[0]?.run ?? null
}

async function loadRunSteps(runId: string): Promise<RunStep[]> {
  try {
    const result = await api<{ items?: RunLogItem[] }>(
      `/api/agent-registry/runs/${runId}/logs`,
    )
    return (result.items ?? [])
      .filter((item) => item.type === 'step' && item.payload && typeof item.payload === 'object')
      .map((item) => item.payload as RunStep)
  } catch {
    return []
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
    return <CheckCircle2 className="h-4 w-4 text-[#5f9b6a]" />
  }
  if (status === 'failed') {
    return <XCircle className="h-4 w-4 text-[#a2483b]" />
  }
  if (status === 'canceled') {
    return <Ban className="h-4 w-4 text-[#a29a8e]" />
  }
  if (status === 'timeout') {
    return <Clock3 className="h-4 w-4 text-[#a29a8e]" />
  }
  return <CheckCircle2 className="h-4 w-4 text-[#a29a8e]" />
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

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const result = await api<{ items?: AgentRunView[] }>('/api/agent-registry/runs?limit=100')
      const nextRuns = result.items ?? []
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
                (b.metadata?.conversationTaskIndex ?? 99) ||
              a.createdAt.localeCompare(b.createdAt),
          )
        const childViews = await Promise.all(
          children.map(async (run) => ({ run, steps: await loadRunSteps(run.id) })),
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

  // 窄屏下 AI 面板会以浮窗覆盖工作区；进「我的任务」先收起它，先把任务目录完整让出来。
  // 需要聊天时仍可从左侧「AI总管」重新打开，不会丢会话。
  useEffect(() => {
    useAiPanelStore.getState().closePanel()
  }, [])

  const hierarchyIds = hierarchy
    ? new Set([hierarchy.parent.id, ...hierarchy.children.map((child) => child.run.id)])
    : new Set<string>()
  const active = runs.filter(
    (run) => ACTIVE_STATUSES.has(run.status) && !hierarchyIds.has(run.id),
  )
  const completed = runs.filter(
    (run) => COMPLETED_STATUSES.has(run.status) && !hierarchyIds.has(run.id),
  )
  const hasRuns = runs.length > 0

  return (
    <section className={`flex h-full min-h-0 flex-col bg-transparent ${className}`}>
      <header className="shrink-0 border-b border-[#f0ebe3] px-5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[18px] font-semibold leading-7 text-[#23211c]">我的任务</h2>
            {hasRuns && (
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[#8d8579]">
                <span className="rounded-md bg-[#f1ede6] px-2 py-0.5">
                  进行中 <strong className="font-medium text-[#5d564b]">{active.length}</strong>
                </span>
                <span className="rounded-md bg-[#f1ede6] px-2 py-0.5">
                  已完成 <strong className="font-medium text-[#5d564b]">{completed.length}</strong>
                </span>
                <span className="text-[#aaa298]">共 {runs.length} 条</span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => void load(false)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#ded8ce] bg-white px-2.5 py-1.5 text-[11px] text-[#6d665b] transition hover:bg-[#f7f4ef] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </button>
        </div>
      </header>

      {error && (
        <div className="shrink-0 px-5 pt-3">
          <div className="rounded-md border border-[#f0d9d4] bg-[#fbf4f2] px-4 py-2 text-[12px] text-[#a2483b]">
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

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
        {loading && !hasRuns ? (
          <p className="py-16 text-center text-[12px] text-[#a29a8e]">正在读取你的任务…</p>
        ) : !hasRuns && !error ? (
          <EmptyState
            title="还没有任务"
            body="在 AI 面板跟总管说一句要做什么，派单后这里会按当前账号全部列出来，不再按某一次对话裁剪。"
          />
        ) : (
          <>
            {hierarchy && <HierarchySection hierarchy={hierarchy} />}

            <RunGroup
              title="进行中"
              hint="圆形旋转代表它还在干活"
              runs={active}
              emptyText="现在没有在跑的任务"
            />
            <RunGroup
              title="已完成"
              hint="跑完、没跑成、取消或超时的都归这里"
              runs={completed}
              emptyText="还没有完成的任务"
            />

            <details className="group mt-5 rounded-xl border border-[#eee9e1] bg-[#fbfaf7]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 text-[11px] text-[#6d665b] [&::-webkit-details-marker]:hidden">
                <span className="inline-flex items-center gap-2">
                  <Activity className="h-3.5 w-3.5 text-[#8a6a2f]" />
                  卡住的任务？按编号精确控制
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#a29a8e] transition group-open:rotate-180" />
              </summary>
              <div className="border-t border-[#f0ebe3] px-4 pb-4 pt-3">
                <MasterRunControlPanel compact masterName={masterName} />
              </div>
            </details>
          </>
        )}
        {updatedAt && hasRuns && (
          <p className="mt-5 text-center text-[11px] text-[#b3aa9d]">
            每 5 秒自动刷新 · 最近 {updatedAt.toLocaleTimeString('zh-CN')}
          </p>
        )}
      </div>
    </section>
  )
}

function HierarchySection({ hierarchy }: { hierarchy: HierarchyView }) {
  const { parent, children } = hierarchy
  const requestedTasks =
    parent.metadata?.dispatchPayload?.maxConversationTasks ?? children.length
  const requestedSubTasks = parent.metadata?.dispatchPayload?.maxSubTasks ?? 2
  const totalSubAgents = children.reduce(
    (total, child) => total + Math.max(child.steps.length, requestedSubTasks),
    0,
  )

  return (
    <section className="mt-3 overflow-hidden rounded-xl border border-[#e5d8c1] bg-[#fffdf8]">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#efe5d5] bg-[#f8f1e4] px-3 py-1.5">
        <span className="flex h-5 w-5 items-center justify-center rounded bg-[#eadfca]">
          <GitBranch className="h-3 w-3 text-[#7d6233]" />
        </span>
        <h3 className="text-[12px] font-semibold text-[#332c21]">总管派发 · 任务分解</h3>
        <span className="rounded bg-[#e8f1e6] px-1.5 py-0.5 text-[9px] text-[#4d7447]">
          真实落库
        </span>
        <span className="text-[9px] text-[#8d8271]">
          总管拆成 {requestedTasks} 个任务 · 共 {totalSubAgents} 个子智能体
        </span>
      </div>

      <div className="p-3">
        <div className="rounded-lg border border-[#e9dfce] bg-white px-2.5 py-2">
          <div className="flex items-start gap-2">
            <SubAgentAvatar seed={parent.id} name="总管" className="mt-0.5 h-7 w-7" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded bg-[#332c21] px-1.5 py-0.5 text-[9px] font-medium text-white">
                  总管任务
                </span>
                <h4 className="text-[12px] font-semibold text-[#2c2823]">总管</h4>
                <span
                  className={`rounded px-1.5 py-0.5 text-[9px] ${
                    STATUS_STYLES[parent.status] ?? 'bg-[#f2eee7] text-[#7c7468]'
                  }`}
                >
                  {STATUS_LABELS[parent.status] ?? parent.status}
                </span>
                <span className="rounded bg-[#f1ede6] px-1.5 py-0.5 text-[9px] text-[#8d8271]">
                  两级编排
                </span>
                <span className="ml-auto text-[9px] text-[#aaa298]">
                  {runTime(parent)} 派出
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-[#756d61]">
                {humanGoal(parent.goal)}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1 text-[9px] text-[#9c9386]">
                <span>{requestedTasks} 个任务</span>
                <span>·</span>
                <span>每个任务 {requestedSubTasks} 个子智能体并行</span>
                <span>·</span>
                <span title={parent.id}>任务编号 {parent.id.slice(0, 8)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="relative ml-2.5 mt-2 space-y-1.5 border-l-2 border-[#e8dcc9] pl-2.5">
          {children.length === 0 ? (
            <p className="rounded-md border border-dashed border-[#e7e1d7] bg-[#fbfaf7] px-3 py-3 text-center text-[10px] text-[#a29a8e]">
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
  const { run, steps } = child
  const expected = Math.max(steps.length, expectedSubTasks)
  const lead = run.metadata?.leadAgent || run.definitionName
  const title = taskName(run.goal)
  const showFullGoal = run.goal.trim() !== title

  return (
    <article className="relative rounded-lg border border-[#eee9e1] bg-[#fbfaf7] px-2 py-1.5">
      <span className="absolute -left-[15px] top-3.5 h-1.5 w-1.5 rounded-full border-2 border-[#fffdf8] bg-[#b99a63]" />
      <div className="flex items-start gap-1.5">
        <SubAgentAvatar
          seed={`${run.id}-${lead}`}
          name={lead}
          className="mt-0.5 h-6 w-6"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-[#fbf1d9] px-1.5 py-0.5 text-[8px] font-medium text-[#8a6114]">
              {taskIndexLabel(index)}
            </span>
            <h4 className="min-w-0 truncate text-[11px] font-semibold text-[#2c2823]">
              {title}
            </h4>
            <span
              className={`rounded px-1.5 py-0.5 text-[8px] ${
                STATUS_STYLES[run.status] ?? 'bg-[#f2eee7] text-[#7c7468]'
              }`}
            >
              {STATUS_LABELS[run.status] ?? run.status}
            </span>
            <span className="ml-auto text-[8px] text-[#aaa298]">{runTime(run)} 派出</span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[9px] text-[#9c9386]">
            <span>执行：{agentLabel(lead)}</span>
            <span>·</span>
            <span>{expected} 个子智能体并行</span>
            {steps.length > 0 && <span className="text-[#4d7447]">· 已回报 {steps.length} 步</span>}
          </div>
          {showFullGoal && (
            <p className="mt-0.5 line-clamp-2 text-[9px] leading-4 text-[#756d61]">
              {humanGoal(run.goal)}
            </p>
          )}

          <div className="mt-1 rounded border border-[#efe9de] bg-white px-1.5 py-1">
            <div className="flex flex-wrap gap-1">
              {steps.length === 0 ? (
                <span className="text-[9px] text-[#a29a8e]">正在读取子智能体执行明细…</span>
              ) : (
                steps.map((step, stepIndex) => (
                  <span
                    key={`${run.id}-${stepIndex}-${step.agent ?? ''}`}
                    className="inline-flex items-center gap-1 rounded border border-[#e7e1d7] bg-[#fbfaf7] px-1 py-0.5 text-[9px] text-[#5f584c]"
                  >
                    <SubAgentAvatar
                      seed={`${run.id}-${stepIndex}-${step.agent ?? ''}`}
                      name={step.agent}
                      className="h-4 w-4"
                    />
                    <span className="font-medium">{agentLabel(step.agent)}</span>
                    <span className="text-[#b0a696]">子任务 {stepIndex + 1}</span>
                    <span
                      className={
                        step.status === 'succeeded' ? 'text-[#4d7447]' : 'text-[#8a6114]'
                      }
                    >
                      {STATUS_LABELS[step.status ?? ''] ?? step.status ?? '执行中'}
                    </span>
                    {step.durationMs ? (
                      <span className="text-[#b0a696]">{durationText(step.durationMs)}</span>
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
}: {
  title: string
  hint: string
  runs: AgentRunView[]
  emptyText: string
}) {
  return (
    <section className="pt-5 first:pt-4">
      <div className="mb-2 flex flex-wrap items-baseline gap-1.5">
        <h3 className="text-[13px] font-semibold text-[#2c2823]">{title}</h3>
        <span className="rounded bg-[#f1ede6] px-1.5 py-0.5 text-[9px] text-[#8d8579]">
          {runs.length}
        </span>
        <span className="text-[9px] text-[#aea69a]">{hint}</span>
      </div>
      {runs.length === 0 ? (
        <p className="rounded-md border border-dashed border-[#e7e1d7] bg-[#fbfaf7] px-3 py-4 text-center text-[10px] text-[#a29a8e]">
          {emptyText}
        </p>
      ) : (
        <ul className="space-y-1.5">
          {runs.map((run) => (
            <AgentRunRow key={run.id} run={run} />
          ))}
        </ul>
      )}
    </section>
  )
}

function AgentRunRow({ run }: { run: AgentRunView }) {
  const isActive = ACTIVE_STATUSES.has(run.status)
  const title = taskName(run.goal)
  const showFullGoal = run.goal.trim() !== title
  return (
    <li className="rounded-lg border border-[#eee9e1] bg-[#fbfaf7] px-2.5 py-2 transition hover:border-[#ddd5c8] hover:bg-white">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#f1ede6]">
          {isActive ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#8a6a2f]" aria-label="进行中" />
          ) : (
            statusIcon(run.status)
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h4 className="min-w-0 truncate text-[12px] font-semibold text-[#2c2823]">{title}</h4>
            <span
              className={`rounded px-1.5 py-0.5 text-[9px] ${
                STATUS_STYLES[run.status] ?? 'bg-[#f2eee7] text-[#7c7468]'
              }`}
            >
              {STATUS_LABELS[run.status] ?? run.status}
            </span>
          </div>
          {showFullGoal && (
            <p className="mt-0.5 line-clamp-2 text-[10px] leading-4 text-[#756d61]">
              {humanGoal(run.goal)}
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-1 text-[9px] text-[#aaa298]">
            <span>{agentLabel(run.definitionName)}</span>
            <span>·</span>
            <span>{timeText(run.createdAt)} 派出</span>
            {run.parentRunId ? (
              <span className="rounded bg-[#fbf1d9] px-1 py-0.5 text-[#8a6114]">子任务</span>
            ) : (
              run.mode && <span>· {modeLabel(run.mode)}</span>
            )}
            {run.artifactCount > 0 && <span>· {run.artifactCount} 个产物</span>}
            {run.errorMessage && <span className="text-[#a2483b]">· {run.errorMessage}</span>}
            <span className="truncate text-[#b3aa9d]" title={run.id}>
              · 编号 {run.id.slice(0, 8)}
            </span>
          </div>
        </div>
      </div>
    </li>
  )
}
function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#f4f0e8]">
        <Activity className="h-5 w-5 text-[#b09a72]" />
      </span>
      <h3 className="mt-4 text-[15px] font-semibold text-[#2c2823]">{title}</h3>
      <p className="mt-1.5 max-w-[420px] text-[12px] leading-5 text-[#8d8579]">{body}</p>
    </div>
  )
}



