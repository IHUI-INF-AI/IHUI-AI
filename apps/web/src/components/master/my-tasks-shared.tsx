// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的任务」的常量、类型、格式化与接口调用（2026-12-10 O76 拆分）：
 * 从 MasterMyTasksPanel.tsx 原样抽出，口径不变，只为把巨组件降回可维护尺寸。
 * 纯函数优先；SubAgentAvatar / statusIcon 是纯展示件，不持有状态。
 */
'use client'

import { Ban, CheckCircle2, Clock3, XCircle } from 'lucide-react'
import { rnRadius } from '@ihui/design-tokens'
import { masterStatusLabel, stripInternalIds } from './master-utils'
import { toMasterRunSteps } from '@ihui/shared'

export const TASK_DIALOG_OVERLAY_ID = 'master-my-tasks-dialog'
export const RUN_DETAIL_OVERLAY_ID = 'master-run-detail-dialog'

/** 运行形状与日志形状统一从 master-types 取，本文件不再自存一份（2026-12-05）。 */
import type {
  MasterRunLogItem as RunLogItem,
  MasterRunStep as RunStep,
  MasterRunView as AgentRunView,
} from './master-types'

export interface ChildRunView {
  run: AgentRunView
  steps: RunStep[]
  /** 明细接口失败时也给用户一个真实状态，不能一直转“正在读取”。 */
  stepsError?: string
}

export interface HierarchyView {
  parent: AgentRunView
  children: ChildRunView[]
}

export interface ApiBody<T> {
  code: number
  message: string
  errorCode?: string
  data?: T
}

/** 可被「暂停/继续」直接控制的状态。刻意不并进 ACTIVE_RUN_STATUSES：
 *  blocked 是等人工确认，对它显示暂停按钮只会误导。 */
export const RUNNING_STATUSES = new Set(['queued', 'running', 'paused'])
export const BLOCKED_STATUS = 'blocked'

/** 状态中文名与色档统一走 master-utils，不在本文件再存一份（2026-12-05）。 */

/** 对外只露中文角色名；账本里的英文 agent 名不直接展示给最终用户。 */
export const AGENT_LABELS: Record<string, string> = {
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

export const MODE_LABELS: Record<string, string> = {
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

export const AVATAR_ACCENTS = ['#3b82f6', '#2f8f8a', '#8a6a2f', '#6f5cd6']

export function modeLabel(mode?: string): string {
  if (!mode) return ''
  return MODE_LABELS[mode] ?? '任务'
}

export function statusLabel(status?: string | null): string {
  return masterStatusLabel(status)
}

export function agentLabel(name?: string | null): string {
  const raw = String(name ?? '').trim()
  if (!raw) return '执行者'
  const normalized = raw.toLowerCase()
  return AGENT_LABELS[normalized] ?? (/\p{Script=Han}/u.test(raw) ? raw : '执行者')
}

export const TASK_NUMBERS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']

/** 任务是按顺序排的，给用户一个自然的序号，不再用“对话任务 01”这种内部叫法。 */
export function taskIndexLabel(index: number): string {
  if (!Number.isFinite(index) || index <= 0) return '任务'
  if (index <= 10) return `任务${TASK_NUMBERS[index]}`
  return `任务 ${index}`
}

/** 账本里的“对话任务”是内部拆分名；给用户看的描述统一说“任务”。 */
export function humanGoal(goal: string): string {
  return stripInternalIds(goal.replace(/对话任务/g, '任务'))
}

/** 从真实 task goal 推一个短任务名；不改写 goal 本身，卡片仍保留原始目标。 */
export function taskName(goal: string): string {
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

export function stringHash(value: string): number {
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
export function SubAgentAvatar({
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

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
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

export function latestHierarchyParent(runs: AgentRunView[]): AgentRunView | null {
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

export async function loadRunSteps(runId: string): Promise<{ steps: RunStep[]; error?: string }> {
  try {
    const result = await api<{ items?: RunLogItem[] }>(`/api/agent-registry/runs/${runId}/logs`)
    return { steps: toMasterRunSteps(result.items) }
  } catch {
    return { steps: [], error: '执行明细读取失败' }
  }
}

export function timeText(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}

export function durationText(ms?: number): string {
  if (!ms || ms < 0) return ''
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)}s`
}

export function runTime(run: AgentRunView): string {
  return timeText(run.createdAt)
}

export function statusIcon(status: string) {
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

export const TERMINAL_RUN_STATUSES = new Set(['succeeded', 'failed', 'canceled', 'timeout'])
export const HIDDEN_RUNS_KEY = 'ihui.master.hiddenRunIds'
export const DISMISSED_CLEAR_KEY = 'ihui.master.dismissedClearPrompts'

/** 父任务和所有子任务都离开运行态，才算真正的“全部收尾”。 */
export function hierarchyFinished(hierarchy: HierarchyView): boolean {
  return (
    hierarchy.children.length > 0 &&
    TERMINAL_RUN_STATUSES.has(hierarchy.parent.status) &&
    hierarchy.children.every((child) => TERMINAL_RUN_STATUSES.has(child.run.status))
  )
}

export function readStoredSet(key: string): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) ?? '[]')
    return new Set(Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [])
  } catch {
    return new Set()
  }
}

export function writeStoredSet(key: string, value: Set<string>) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify([...value]))
  } catch {
    // 隐私模式或存储已满时不阻断主流程；本次页面内仍然按内存里的集合生效。
  }
}

/** 总管对话记忆存在 ai-service 的会话存储里；清空它才是真的清掉对话上下文。 */
export async function clearMasterSession(sessionId: string): Promise<void> {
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
export async function hideTaskRuns(runIds: string[]): Promise<number> {
  if (runIds.length === 0) return 0
  const body = await api<{ hidden?: number }>('/api/agent-registry/runs/hide', {
    method: 'POST',
    body: JSON.stringify({ runIds }),
    signal: AbortSignal.timeout(8000),
  })
  return body.hidden ?? 0
}
