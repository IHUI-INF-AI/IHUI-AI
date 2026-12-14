// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管留言条（2026-12-05 立，同日扩成「留言中心」）。
 *
 * 总管只在被问的时候说话，事情卡住了它也沉默 —— 这里补三件它该先开口的事，按优先级：
 *  1. 刚有结果：本会话的顶层 run 从活跃走到终态（成功/失败），把结果主动说出来；
 *  2. 审批压着：待确认 > 0，审批不过它动不了手；
 *  3. 旧账兜底：24 小时内失败过、但当次没播报到的，再提醒一次。
 *
 * 「刚有结果」的判定用 localStorage 记每个会话最后播报到的 endedAt（不是内存快照）——
 * 这样用户关掉页面、过一阵回来，期间跑完的任务回来时仍会说一句，而不是静默吞掉。
 * 首次进入某会话只写下当前时刻，不翻旧账，避免一进页面就刷屏。
 */

import * as React from 'react'
import { Bot, CheckCircle2, ShieldAlert } from 'lucide-react'
import { ACTIVE_RUN_STATUSES } from '@ihui/shared'

import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import type { MasterRunView } from './master-types'
import { useSmartPoll } from './master-poll'
import { cleanRunError } from './master-run-error'
import {
  advanceReportWatermark,
  pickFinishedRunsSince,
  readReportWatermark,
  stripInternalIds,
} from './master-utils'

const FAILED_WINDOW_MS = 24 * 60 * 60 * 1000
const REPORT_KEY_PREFIX = 'master:run-report-at:'

interface ApiBody<T> {
  code: number
  message?: string
  data?: T
}

async function api<T>(path: string): Promise<T> {
  const response = await fetch(path, {
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  })
  const body = (await response.json().catch(() => ({}))) as ApiBody<T>
  if (!response.ok || body.code !== 0 || body.data === undefined) {
    throw new Error(body.message || '请求失败')
  }
  return body.data
}

function reasonOf(run: MasterRunView): string {
  // 提醒条上也要说人话：不清洗会把 `…：True` 这种历史脏文案直接弹到右下角。
  const oneLine = cleanRunError(run.errorMessage)
  if (!oneLine) return ''
  return oneLine.length > 48 ? `${oneLine.slice(0, 48)}…` : oneLine
}

function durationText(start: string | null | undefined, end: string | null | undefined): string {
  if (!start || !end) return ''
  const from = Date.parse(start)
  const to = Date.parse(end)
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return ''
  const seconds = Math.round((to - from) / 1000)
  if (seconds < 60) return `${seconds} 秒`
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return rest > 0 ? `${minutes} 分 ${rest} 秒` : `${minutes} 分`
}

function titleOf(run: MasterRunView): string {
  return stripInternalIds(run.goal || run.definitionName || '') || '刚才那件'
}
import { Nudge } from './master-nudge-card'

export interface MasterNudgeProps {
  /** 当前总管会话；为空时不查任务（待确认是全局量，照常显示）。 */
  sessionId?: string
  className?: string
}

interface RunReport {
  runId: string
  ok: boolean
  title: string
  detail: string
}

export function MasterNudge({ sessionId, className }: MasterNudgeProps) {
  const pending = useMasterPendingCount()
  const [runs, setRuns] = React.useState<MasterRunView[] | null>(null)
  const [report, setReport] = React.useState<RunReport | null>(null)

  const load = React.useCallback(async () => {
    if (!sessionId) return
    try {
      const data = await api<{ items?: MasterRunView[] }>(
        `/api/agent-registry/runs?sessionId=${encodeURIComponent(sessionId)}&limit=10&excludeHidden=1`,
      )
      setRuns(data.items ?? [])
    } catch {
      // 取不到就保持上一轮：一条已经说过的提醒，不该因为一次网络抖动突然消失。
    }
  }, [sessionId])

  React.useEffect(() => {
    setRuns(null)
    setReport(null)
  }, [sessionId])

  // 有单在跑就 3 秒一拍（留言要跟手），全静止 12 秒一拍（别让挂着的标签页空烧）。
  const hasActiveRun = Boolean(
    runs?.some(
      (run) => !run.parentRunId && (ACTIVE_RUN_STATUSES as readonly string[]).includes(run.status),
    ),
  )
  useSmartPoll(load, { active: hasActiveRun, activeMs: 3000, idleMs: 12000 })

  // 本会话刚完成的任务：用 localStorage 记播报水位，关页面再回来也能补上。
  React.useEffect(() => {
    if (!sessionId || !runs) return
    const key = `${REPORT_KEY_PREFIX}${sessionId}`
    let storage: typeof window.localStorage
    try {
      storage = window.localStorage
    } catch {
      // 无痕模式禁 localStorage：退化成「本次页面内不播报」，不影响其他功能。
      return
    }
    // 水位读/选/推进与全局轻通知同源(master-utils)，播报行为不变。
    const since = readReportWatermark(storage, key)
    if (since === null) return
    const latest = pickFinishedRunsSince(runs, since)[0]
    if (!latest) return
    advanceReportWatermark(storage, key, latest.endedAt ?? new Date().toISOString())
    const title = titleOf(latest)
    if (latest.status === 'succeeded') {
      const parts: string[] = []
      if (latest.artifactCount > 0) parts.push(`产物 ${latest.artifactCount} 个`)
      const spent = durationText(latest.startedAt ?? latest.createdAt, latest.endedAt)
      if (spent) parts.push(`耗时 ${spent}`)
      setReport({
        runId: latest.id,
        ok: true,
        title: '你让我做的事有结果了',
        detail: `「${title}」做完了${parts.length > 0 ? `，${parts.join('，')}` : ''}。`,
      })
    } else {
      const reason = reasonOf(latest)
      setReport({
        runId: latest.id,
        ok: false,
        title: '有一件没跑成',
        detail: `「${title}」没跑成${reason ? `：${reason}` : ''}。要我换个做法就说一声。`,
      })
    }
  }, [runs, sessionId])

  const pendingCount = pending ?? 0

  if (report) {
    return (
      <Nudge
        tone={report.ok ? 'green' : 'red'}
        icon={report.ok ? CheckCircle2 : Bot}
        title={report.title}
        body={report.detail}
        className={className}
        onClose={() => setReport(null)}
      />
    )
  }

  if (pendingCount > 0) {
    return (
      <Nudge
        tone="gold"
        icon={ShieldAlert}
        title="有件事卡在我这了"
        body={`压着 ${pendingCount} 件删除申请，你不点头我不能动手。去主窗口「待你确认」处理一下。`}
        className={className}
      />
    )
  }

  if (!runs) return null

  const recentFailure = runs.find((run) => {
    if (run.parentRunId || run.status !== 'failed') return false
    const at = Date.parse(run.endedAt ?? run.createdAt)
    return Number.isFinite(at) && Date.now() - at <= FAILED_WINDOW_MS
  })

  if (recentFailure) {
    const title = titleOf(recentFailure)
    const reason = reasonOf(recentFailure)
    return (
      <Nudge
        tone="red"
        icon={Bot}
        title="刚才那件没跑成"
        body={`「${title}」没跑成${reason ? `：${reason}` : ''}。细节在「我的任务」里，要我换个做法也可以直接说。`}
        className={className}
      />
    )
  }

  return null
}
