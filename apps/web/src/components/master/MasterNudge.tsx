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
import { Bot, CheckCircle2, ShieldAlert, X } from 'lucide-react'
import { TERMINAL_RUN_STATUSES } from '@ihui/shared'

import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { cn } from '@/lib/utils'
import type { MasterRunView } from './master-types'
import { stripInternalIds } from './master-utils'

const POLL_MS = 8_000
const FAILED_WINDOW_MS = 24 * 60 * 60 * 1000
const REPORT_KEY_PREFIX = 'master:run-report-at:'
const TERMINAL: ReadonlySet<string> = new Set(TERMINAL_RUN_STATUSES)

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
  const raw = (run.errorMessage ?? '').trim()
  if (!raw) return ''
  const oneLine = raw.replace(/\s+/g, ' ')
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

interface NudgeProps {
  tone: 'gold' | 'red' | 'green'
  icon: typeof Bot
  title: string
  body: string
  className?: string
  onClose?: () => void
}

/** 一条「留言」而不是一条「状态」：第一人称、说清后果、指明去处。 */
function Nudge({ tone, icon: Icon, title, body, className, onClose }: NudgeProps) {
  return (
    <div
      className={cn(
        'mx-4 mb-1.5 flex gap-2 rounded-lg border border-master-soft-4 px-2.5 py-2',
        tone === 'gold' && 'bg-master-gold-soft',
        tone === 'red' && 'bg-master-red-soft',
        tone === 'green' && 'bg-master-green-soft',
        className,
      )}
    >
      <Icon
        className={cn(
          'mt-[1px] h-3.5 w-3.5 shrink-0',
          tone === 'gold' && 'text-master-gold',
          tone === 'red' && 'text-master-red',
          tone === 'green' && 'text-master-green',
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'text-size-caption font-medium leading-4',
            tone === 'gold' && 'text-master-gold',
            tone === 'red' && 'text-master-red',
            tone === 'green' && 'text-master-green',
          )}
        >
          {title}
        </p>
        <p className="mt-0.5 break-words text-size-caption leading-4 text-master-ink-muted">
          {body}
        </p>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="关掉这条留言"
          className="mt-0.5 h-4 w-4 shrink-0 rounded text-master-ink-faint transition-colors hover:bg-master-soft-2 hover:text-master-ink"
        >
          <X className="mx-auto h-3 w-3" aria-hidden />
        </button>
      )}
    </div>
  )
}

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

  React.useEffect(() => {
    setRuns(null)
    setReport(null)
    if (!sessionId) return
    let cancelled = false
    let timer: number | undefined

    const load = async () => {
      try {
        const data = await api<{ items?: MasterRunView[] }>(
          `/api/agent-registry/runs?sessionId=${encodeURIComponent(sessionId)}&limit=10&excludeHidden=1`,
        )
        if (cancelled) return
        setRuns(data.items ?? [])
      } catch {
        // 取不到就保持上一轮：一条已经说过的提醒，不该因为一次网络抖动突然消失。
      }
    }

    const start = () => {
      if (timer !== undefined) return
      void load()
      timer = window.setInterval(() => void load(), POLL_MS)
    }
    const stop = () => {
      if (timer === undefined) return
      window.clearInterval(timer)
      timer = undefined
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        start()
        void load()
      } else {
        stop()
      }
    }

    start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelled = true
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [sessionId])

  // 本会话刚完成的任务：用 localStorage 记播报水位，关页面再回来也能补上。
  React.useEffect(() => {
    if (!sessionId || !runs) return
    const key = `${REPORT_KEY_PREFIX}${sessionId}`
    let stored: string | null = null
    try {
      stored = window.localStorage.getItem(key)
    } catch {
      // 无痕模式禁 localStorage：退化成「本次页面内不播报」，不影响其他功能。
      return
    }
    const nowIso = new Date().toISOString()
    if (!stored) {
      try {
        window.localStorage.setItem(key, nowIso)
      } catch {
        /* 同上 */
      }
      return
    }
    const since = Date.parse(stored)
    if (!Number.isFinite(since)) {
      try {
        window.localStorage.setItem(key, nowIso)
      } catch {
        /* 同上 */
      }
      return
    }
    const finished = runs
      .filter((run) => !run.parentRunId && TERMINAL.has(run.status) && run.endedAt)
      .filter((run) => {
        const at = Date.parse(run.endedAt ?? '')
        return Number.isFinite(at) && at > since
      })
      .sort((a, b) => Date.parse(b.endedAt ?? '') - Date.parse(a.endedAt ?? ''))
    if (finished.length === 0) return
    const latest = finished[0]
    if (!latest) return
    try {
      window.localStorage.setItem(key, latest.endedAt ?? nowIso)
    } catch {
      /* 同上 */
    }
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
