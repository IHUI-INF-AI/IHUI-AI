// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import {
  agentDisplayName,
  isMasterRunActive,
  readableAgentName,
  stripInternalIds,
  type MasterRunView,
  type MasterStatusTone,
} from '@ihui/shared'

export type WebMasterTaskStatusGroup =
  'active' | 'running' | 'blocked' | 'failed' | 'succeeded' | 'endedOther'

export const RUNNING = new Set(['queued', 'running', 'paused'])
export const BLOCKED = 'blocked'
export const ENDED_OTHER = new Set(['canceled', 'timeout'])

export const GROUP_MATCH: Record<WebMasterTaskStatusGroup, (status: string) => boolean> = {
  active: (status) => isMasterRunActive(status),
  running: (status) => RUNNING.has(status),
  blocked: (status) => status === BLOCKED,
  failed: (status) => status === 'failed',
  succeeded: (status) => status === 'succeeded',
  endedOther: (status) => ENDED_OTHER.has(status),
}

export const TONE_TEXT: Record<MasterStatusTone, string> = {
  active: 'text-primary',
  success: 'text-emerald-600',
  warn: 'text-amber-600',
  danger: 'text-red-600',
  muted: 'text-muted-foreground',
  neutral: 'text-muted-foreground',
}

export type TasksTranslator = (key: string, values?: Record<string, unknown>) => string

export function shortTime(iso: string | null | undefined, t: TasksTranslator): string {
  if (!iso) return ''
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  const min = Math.floor((Date.now() - at.getTime()) / 60000)
  if (min < 1) return t('masterTasks.justNow')
  if (min < 60) return t('masterTasks.minutesAgo', { count: min })
  const hour = Math.floor(min / 60)
  if (hour < 24) return t('masterTasks.hoursAgo', { count: hour })
  const day = Math.floor(hour / 24)
  if (day < 30) return t('masterTasks.daysAgo', { count: day })
  return at.toLocaleDateString()
}

export function taskTitle(
  goal: string | null | undefined,
  fallback: string | null | undefined,
): string {
  const raw = (goal || fallback || '').trim().split('\n')[0] ?? ''
  return raw.length > 42 ? `${raw.slice(0, 42)}…` : raw
}

export function runAgentName(run: MasterRunView, fallback: string): string {
  return (
    agentDisplayName(run.metadata?.leadAgent, '') ||
    agentDisplayName(run.definitionName, '') ||
    fallback
  )
}

/** 在跑优先，其次按创建时间从新到旧。 */
export function sortTaskRuns(runs: MasterRunView[]): MasterRunView[] {
  return [...runs].sort((a, b) => {
    const activeDiff = Number(isMasterRunActive(b.status)) - Number(isMasterRunActive(a.status))
    if (activeDiff !== 0) return activeDiff
    return (new Date(b.createdAt ?? 0).getTime() || 0) - (new Date(a.createdAt ?? 0).getTime() || 0)
  })
}

export interface WebMasterTaskStats {
  running: number
  blocked: number
  succeeded: number
  failed: number
  endedOther: number
  total: number
}

export function countTaskStats(runs: MasterRunView[]): WebMasterTaskStats {
  const count = (fn: (status: string) => boolean) => runs.filter((run) => fn(run.status)).length
  return {
    running: count((status) => RUNNING.has(status)),
    blocked: count((status) => status === BLOCKED),
    succeeded: count((status) => status === 'succeeded'),
    failed: count((status) => status === 'failed'),
    endedOther: count((status) => ENDED_OTHER.has(status)),
    total: runs.length,
  }
}

export function collectHierarchyIds(
  hierarchy: { parent: { id: string }; children: { run: { id: string } }[] } | null | undefined,
): Set<string> {
  const ids = new Set<string>()
  if (!hierarchy) return ids
  ids.add(hierarchy.parent.id)
  for (const child of hierarchy.children) ids.add(child.run.id)
  return ids
}

export function filterTaskRuns({
  sorted,
  hierarchyIds,
  statusGroup,
  trimmedQuery,
}: {
  sorted: MasterRunView[]
  hierarchyIds: Set<string>
  statusGroup: WebMasterTaskStatusGroup | null
  trimmedQuery: string
}): MasterRunView[] {
  const match = statusGroup ? GROUP_MATCH[statusGroup] : null
  return sorted.filter((run) => {
    if (hierarchyIds.has(run.id)) return false
    if (match && !match(run.status)) return false
    if (!trimmedQuery) return true
    const haystack = [
      stripInternalIds(run.goal || ''),
      run.definitionName,
      readableAgentName(run.metadata?.leadAgent),
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(trimmedQuery)
  })
}

export interface WebMasterTaskGroup {
  key: WebMasterTaskStatusGroup
  title: string
  runs: MasterRunView[]
}

export function groupTaskRuns(visible: MasterRunView[], t: TasksTranslator): WebMasterTaskGroup[] {
  return [
    {
      key: 'blocked',
      title: t('masterTasks.groupBlocked'),
      runs: visible.filter((r) => r.status === BLOCKED),
    },
    {
      key: 'running',
      title: t('masterTasks.groupRunning'),
      runs: visible.filter((r) => RUNNING.has(r.status)),
    },
    {
      key: 'failed',
      title: t('masterTasks.groupFailed'),
      runs: visible.filter((r) => r.status === 'failed'),
    },
    {
      key: 'succeeded',
      title: t('masterTasks.groupSucceeded'),
      runs: visible.filter((r) => r.status === 'succeeded'),
    },
    {
      key: 'endedOther',
      title: t('masterTasks.groupEndedOther'),
      runs: visible.filter((r) => ENDED_OTHER.has(r.status)),
    },
  ]
}
