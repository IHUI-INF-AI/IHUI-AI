// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** Web「我的任务」宿主的取数小件（2026-12-10 O76 第十四刀）：本地隐藏集、层级父任务、步骤与三条写接口。 */
'use client'

import { toMasterRunSteps, type MasterRunStep, type MasterRunView } from '@ihui/shared'

import { describeMasterError } from './master-error-text'
import { masterApi as api } from './master-api'
import { HIDDEN_RUNS_KEY, TERMINAL } from './shared-master-tasks-texts'

export function readHidden(): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = window.localStorage.getItem(HIDDEN_RUNS_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set()
  } catch {
    return new Set()
  }
}

export function writeHidden(value: Set<string>) {
  try {
    window.localStorage.setItem(HIDDEN_RUNS_KEY, JSON.stringify([...value]))
  } catch {
    /* 存不进去不影响本次会话 */
  }
}

/** 最新一个「总管派发」父任务：带 masterSessionId 且不在终点态，或最近创建的那个。 */
export function latestHierarchyParent(runs: MasterRunView[]): MasterRunView | null {
  const candidates = runs.filter(
    (run) => run.metadata?.hierarchy === 'master' || run.metadata?.masterSessionId,
  )
  if (candidates.length === 0) return null
  const active = candidates.filter((run) => !TERMINAL.has(run.status))
  if (active.length > 0) return active[0] ?? null
  return candidates[0] ?? null
}

export async function loadRunSteps(runId: string): Promise<{ steps: MasterRunStep[]; error?: string }> {
  try {
    const result = await api<{ items?: Array<{ type?: string; payload?: MasterRunStep }> }>(
      `/api/agent-registry/runs/${runId}/logs`,
    )
    // 日志→步骤的口径已上收到 @ihui/shared（2026-12-09）：三端共用一份过滤与字段守卫。
    return { steps: toMasterRunSteps(result.items) }
  } catch (err) {
    return { steps: [], error: describeMasterError(err, '执行明细没取回来') }
  }
}

export async function hideTaskRuns(runIds: string[]): Promise<number> {
  const body = await api<{ hidden?: number }>('/api/agent-registry/runs/hide', {
    method: 'POST',
    body: JSON.stringify({ runIds }),
  })
  return body.hidden ?? 0
}

export async function clearMasterSession(sessionId: string): Promise<void> {
  await api(`/api/agent-registry/sessions/${encodeURIComponent(sessionId)}/clear-memory`, {
    method: 'POST',
  })
}
