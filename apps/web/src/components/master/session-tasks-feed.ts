// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 对话内任务坞的取数层（2026-12-10 O76 第二十刀）。
 *
 * 运行账本轮询、可见性暂停、暂停/继续控制与日志懒加载从组件原样搬出，
 * 组件只剩展开/收起的呈现。
 */
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ACTIVE_RUN_STATUSES } from '@ihui/shared'

import type { MasterRunLogItem, MasterRunView } from './master-types'
import { describeMasterError } from './master-error-text'
import { stripInternalIds } from './master-utils'
import { createDateFormatter } from '@/lib/date-format'

const POLL_MS = 8_000
export const ACTIVE_STATUSES: ReadonlySet<string> = new Set(ACTIVE_RUN_STATUSES)

interface ApiBody<T> {
  code: number
  message?: string
  data?: T
}

type SessionTasksT = (key: string, values?: Record<string, string | number>) => string

async function api<T>(path: string, init: RequestInit | undefined, t: SessionTasksT): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(init?.headers ?? {}),
    },
  })
  const body = (await response.json().catch(() => ({}))) as ApiBody<T>
  if (!response.ok || body.code !== 0 || body.data === undefined) {
    throw new Error(body.message || t('requestFailed'))
  }
  return body.data
}

export function clockOf(value: string, locale = 'zh-CN'): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return createDateFormatter(locale, 'hourMinute').format(date)
}

export function titleOf(run: MasterRunView, t: SessionTasksT): string {
  const text = stripInternalIds(run.goal || run.definitionName || '')
  return text || t('unnamedTask')
}

export function useSessionTasks(sessionId?: string) {
  const t = useTranslations('masterSessionTasks')
  // 翻译函数走 ref：任务轮询依赖不再随每次渲染变化，避免 8 秒轮询被反复重挂、重复拉取。
  const tRef = React.useRef(t)
  tRef.current = t
  const [runs, setRuns] = React.useState<MasterRunView[] | null>(null)
  /** 2026-12-23 性能：8 秒轮询内容没变就不换数组引用，免任务条空转重渲染。 */
  const runsKeyRef = React.useRef('')
  const [expanded, setExpanded] = React.useState(false)
  const [openLogsFor, setOpenLogsFor] = React.useState<string | null>(null)
  const [logs, setLogs] = React.useState<
    Record<string, { items: MasterRunLogItem[]; error?: string }>
  >({})
  const [busy, setBusy] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState('')

  const load = React.useCallback(async () => {
    if (!sessionId) return
    try {
      const data = await api<{ items?: MasterRunView[] }>(
        `/api/agent-registry/runs?sessionId=${encodeURIComponent(sessionId)}&limit=50&excludeHidden=1`,
        undefined,
        tRef.current,
      )
      const items = (data.items ?? [])
        .filter((run) => !run.parentRunId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      const key = JSON.stringify(items)
      if (key !== runsKeyRef.current) {
        runsKeyRef.current = key
        setRuns(items)
      }
    } catch {
      // 首轮取不到就保持 null（整条不渲染）；已有数据时保持上一轮，不闪空。
      // 成功返回空 items 才代表「确实没有任务」。
    }
  }, [sessionId])

  React.useEffect(() => {
    runsKeyRef.current = ''
    setRuns(null)
    setOpenLogsFor(null)
    setLogs({})
    setNotice('')
    if (!sessionId) return
    let timer: number | undefined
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
      if (document.visibilityState === 'visible') start()
      else stop()
    }
    start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [sessionId, load])

  React.useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 3200)
    return () => window.clearTimeout(timer)
  }, [notice])

  async function control(runId: string, action: 'pause' | 'resume' | 'stop') {
    setBusy(`${runId}:${action}`)
    try {
      await api(`/api/master/runs/${encodeURIComponent(runId)}/${action}`, { method: 'POST' }, t)
      const notice =
        action === 'pause'
          ? t('noticePause')
          : action === 'resume'
            ? t('noticeResume')
            : t('noticeStop')
      setNotice(notice)
      await load()
    } catch (error) {
      setNotice(describeMasterError(error, t('actionFailed')))
    } finally {
      setBusy(null)
    }
  }

  /** 2026-12-19：给在跑的任务补一句话（与动态栏/我的任务同一条 `/talk` 控制面）。 */
  async function talk(runId: string, message: string): Promise<boolean> {
    setBusy(`${runId}:talk`)
    try {
      await api(
        `/api/master/runs/${encodeURIComponent(runId)}/talk`,
        {
          method: 'POST',
          body: JSON.stringify({ message }),
        },
        t,
      )
      setNotice(t('noticeTalk'))
      await load()
      return true
    } catch (error) {
      setNotice(describeMasterError(error, t('actionFailed')))
      return false
    } finally {
      setBusy(null)
    }
  }

  async function toggleLogs(runId: string) {
    if (openLogsFor === runId) {
      setOpenLogsFor(null)
      return
    }
    setOpenLogsFor(runId)
    if (logs[runId]) return
    try {
      const data = await api<{ items?: MasterRunLogItem[] }>(
        `/api/agent-registry/runs/${encodeURIComponent(runId)}/logs`,
        undefined,
        t,
      )
      setLogs((prev) => ({ ...prev, [runId]: { items: data.items ?? [] } }))
    } catch {
      setLogs((prev) => ({ ...prev, [runId]: { items: [], error: t('logFailed') } }))
    }
  }

  return {
    busy,
    control,
    expanded,
    logs,
    notice,
    openLogsFor,
    refresh: load,
    runs,
    setExpanded,
    talk,
    toggleLogs,
  }
}
