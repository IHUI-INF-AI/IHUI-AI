// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管主动留言「留言条」移动端接线（2026-12-17，对齐 Web 的 MasterNudge）。
 *
 * 三件它该先开口的事，按优先级：
 *  1. 刚有结果：本会话顶层 run 从活跃走到终态，把结果主动说出来（水位落 AsyncStorage）；
 *  2. 审批压着：待确认 > 0，审批不过它动不了手；
 *  3. 旧账兜底：24 小时内最近一条顶层失败。
 * 取数/水位/文案判据与 Web 共用 `@ihui/shared`，本 hook 只管移动端的异步存储与轮询。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ACTIVE_RUN_STATUSES,
  cleanRunErrorText,
  pickFinishedRunsSince,
  pickRecentFailedRun,
  stripInternalIds,
  type NudgeRunLike,
} from '@ihui/shared'

import type { MasterChatStorage, MasterRequest } from './master-chat-types'

export interface MasterNudgeRun extends NudgeRunLike {
  goal?: string | null
  definitionName?: string | null
  errorMessage?: string | null
  artifactCount?: number
  startedAt?: string | null
  createdAt?: string | null
}

export interface MasterNudgeView {
  tone: 'green' | 'red' | 'gold'
  title: string
  detail: string
}

/** 本会话任务坞摘要（2026-12-17 对齐 Web 的 MasterSessionTasks 折叠条）。 */
export interface MasterSessionTaskDock {
  total: number
  active: number
  latestStatus: string | null
}

export interface UseMasterNudgeOptions {
  request: MasterRequest
  storage?: MasterChatStorage
  sessionId?: string | null
  pending?: number | null
  pollMs?: number
  /** 屏幕失焦时传 false：停掉轮询，回到总管再重读（省电省流量）。 */
  enabled?: boolean
}

const REPORT_KEY_PREFIX = 'master:run-report-at:'
const ACTIVE_SET: ReadonlySet<string> = new Set(ACTIVE_RUN_STATUSES)
/** 有顶层任务在跑时加快到 3 秒一拍（对齐 Web 的 useSmartPoll），空闲仍按 pollMs 慢拍省电。 */
const ACTIVE_POLL_MS = 3000

function titleOf(run: MasterNudgeRun): string {
  return stripInternalIds(run.goal || run.definitionName || '').trim() || '刚才那件'
}

function reasonOf(run: MasterNudgeRun): string {
  const oneLine = cleanRunErrorText(run.errorMessage)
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

function buildReport(run: MasterNudgeRun): MasterNudgeView {
  const title = titleOf(run)
  if (run.status === 'succeeded') {
    const parts: string[] = []
    if ((run.artifactCount ?? 0) > 0) parts.push(`产物 ${run.artifactCount} 个`)
    const spent = durationText(run.startedAt ?? run.createdAt, run.endedAt)
    if (spent) parts.push(`耗时 ${spent}`)
    return {
      tone: 'green',
      title: '你让我做的事有结果了',
      detail: `「${title}」做完了${parts.length > 0 ? `，${parts.join('，')}` : ''}。`,
    }
  }
  const reason = reasonOf(run)
  return {
    tone: 'red',
    title: '有一件没跑成',
    detail: `「${title}」没跑成${reason ? `：${reason}` : ''}。要我换个做法就说一声。`,
  }
}

async function readWatermark(storage: MasterChatStorage, key: string): Promise<number | null> {
  const nowIso = new Date().toISOString()
  let stored: string | null = null
  try {
    stored = await storage.getItem(key)
  } catch {
    return null
  }
  if (!stored) {
    try {
      await storage.setItem(key, nowIso)
    } catch {
      /* 存不进水位就退化成本轮不播 */
    }
    return null
  }
  const since = Date.parse(stored)
  if (!Number.isFinite(since)) {
    try {
      await storage.setItem(key, nowIso)
    } catch {
      /* 同上 */
    }
    return null
  }
  return since
}

export function useMasterNudge({
  request,
  storage,
  sessionId,
  pending = null,
  pollMs = 12_000,
  enabled = true,
}: UseMasterNudgeOptions) {
  const [runs, setRuns] = useState<MasterNudgeRun[] | null>(null)
  const [report, setReport] = useState<MasterNudgeView | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const hasActiveRun = Boolean(
    runs?.some((run) => !run.parentRunId && ACTIVE_SET.has(String(run.status))),
  )

  useEffect(() => {
    setRuns(null)
    setReport(null)
    setDismissed(false)
  }, [sessionId, enabled])

  useEffect(() => {
    if (!sessionId || !enabled) return
    let alive = true
    const load = async () => {
      try {
        const res = await request<{ items?: MasterNudgeRun[] }>(
          `/api/agent-registry/runs?sessionId=${encodeURIComponent(sessionId)}&limit=50&excludeHidden=1`,
        )
        if (alive && res.success && Array.isArray(res.data?.items)) setRuns(res.data.items)
      } catch {
        // 取不到保持上一轮：一条已经说过的提醒不该因一次网络抖动突然消失。
      }
    }
    void load()
    const interval = hasActiveRun ? Math.min(pollMs, ACTIVE_POLL_MS) : pollMs
    const timer = setInterval(() => void load(), interval)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [sessionId, request, pollMs, enabled, hasActiveRun])

  useEffect(() => {
    if (!sessionId || !runs || !storage) return
    let alive = true
    void (async () => {
      const key = `${REPORT_KEY_PREFIX}${sessionId}`
      const since = await readWatermark(storage, key)
      if (!alive || since === null) return
      const latest = pickFinishedRunsSince(runs, since)[0]
      if (!latest) return
      const endedAt = latest.endedAt ?? new Date().toISOString()
      try {
        await storage.setItem(key, endedAt)
      } catch {
        /* 水位落盘失败：下一轮可能重播，可接受 */
      }
      if (!alive) return
      setReport(buildReport(latest))
      setDismissed(false)
    })()
    return () => {
      alive = false
    }
  }, [sessionId, runs, storage])

  const pendingCount = pending ?? 0
  const nudge = useMemo<MasterNudgeView | null>(() => {
    if (dismissed) return null
    if (report) return report
    if (pendingCount > 0) {
      return {
        tone: 'gold',
        title: '有件事卡在我这了',
        detail: `压着 ${pendingCount} 件删除申请，你不点头我不能动手。去「更多 → 待你确认」处理一下。`,
      }
    }
    const recentFailure = runs ? pickRecentFailedRun(runs) : null
    if (recentFailure) {
      const title = titleOf(recentFailure)
      const reason = reasonOf(recentFailure)
      return {
        tone: 'red',
        title: '刚才那件没跑成',
        detail: `「${title}」没跑成${reason ? `：${reason}` : ''}。细节在「我的任务」里，要我换个做法也可以直接说。`,
      }
    }
    return null
  }, [dismissed, report, pendingCount, runs])

  const taskDock = useMemo<MasterSessionTaskDock | null>(() => {
    if (!runs) return null
    const top = runs
      .filter((run) => !run.parentRunId)
      .slice()
      .sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')))
    if (top.length === 0) return null
    return {
      total: top.length,
      active: top.filter((run) => ACTIVE_SET.has(String(run.status))).length,
      latestStatus: top[0]?.status ?? null,
    }
  }, [runs])

  const dismiss = useCallback(() => {
    setReport(null)
    setDismissed(true)
  }, [])

  return { nudge, dismiss, taskDock }
}
