// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 「我的任务」的接口调用与本地存储（2026-12-10 O76 拆分） */
'use client'

import { toMasterRunSteps } from '@ihui/shared'
import type { MasterRunLogItem as RunLogItem, MasterRunStep as RunStep } from './master-types'
import type { ApiBody, HierarchyView } from './my-tasks-types'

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

export async function loadRunSteps(runId: string): Promise<{ steps: RunStep[]; error?: string }> {
  try {
    const result = await api<{ items?: RunLogItem[] }>(`/api/agent-registry/runs/${runId}/logs`)
    return { steps: toMasterRunSteps(result.items) }
  } catch {
    return { steps: [], error: '执行明细读取失败' }
  }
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
