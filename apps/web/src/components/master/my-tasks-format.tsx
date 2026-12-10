// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 「我的任务」的时间与状态展示（2026-12-10 O76 拆分） */
'use client'

import { Ban, CheckCircle2, Clock3, XCircle } from 'lucide-react'
import type { MasterRunView as AgentRunView } from './master-types'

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
