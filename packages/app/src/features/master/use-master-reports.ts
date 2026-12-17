// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管「值班汇报」移动端取数（2026-12-17，对齐 Web 的 MasterReportInbox）。
 *
 * 接口与 Web 同源：GET /api/master/chat/reports 读取 `master-notify` 里
 * 7×24 常驻与定时任务每轮回报，POST /api/master/chat/reports/read 推进已读水位。
 * 统计/分组判据仍走 `@ihui/shared` 的 `buildReportDigest`，本 hook 只管轮询与写入。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  REPORT_MAX_LIMIT,
  REPORT_PAGE_SIZE,
  nextReportLimit,
  reportBatchFollowupSummary,
  reportBatchResultSummary,
  reportHasMore,
} from '@ihui/shared/master'
import type {
  MasterReportBatchExecuteResult,
  MasterReportBatchFollowupResult,
  MasterReportExecuting,
  MasterReportExecutionBudget,
  MasterReportItem,
  MasterReportsPayload,
  MasterReportSuggesting,
} from '@ihui/shared/master'
import type { MasterRequest } from './master-chat-types'

export interface MasterReportExecuteResult {
  ok: boolean
  message: string
}

export interface MasterReportBatchExecuteOutcome extends MasterReportExecuteResult {
  result: MasterReportBatchExecuteResult | null
}

export interface MasterReportBatchFollowupOutcome extends MasterReportExecuteResult {
  result: MasterReportBatchFollowupResult | null
}

export interface MasterReportsState {
  items: MasterReportItem[]
  total: number
  unread: number
  execution: MasterReportExecutionBudget | null
  executing: MasterReportExecuting[]
  suggesting: MasterReportSuggesting[]
  loading: boolean
  refreshing: boolean
  marking: boolean
  executingId: string | null
  followupId: string | null
  batchExecuting: boolean
  batchFollowupExecuting: boolean
  hasMore: boolean
  loadingMore: boolean
  errorText: string
  refresh: () => void
  loadMore: () => void
  markAllRead: () => Promise<boolean>
  executeReport: (reportId: string) => Promise<MasterReportExecuteResult>
  executeReports: (reportIds: string[]) => Promise<MasterReportBatchExecuteOutcome>
  requestFollowup: (reportId: string) => Promise<MasterReportExecuteResult>
  requestFollowups: (reportIds: string[]) => Promise<MasterReportBatchFollowupOutcome>
}

export interface UseMasterReportsOptions {
  request?: MasterRequest
  /** 屏失焦时传 false：停掉轮询，回到总管再重读。 */
  enabled?: boolean
  pollMs?: number
}

/** 反复取数期间保留上一轮结果，一次抖动不把用户正在看的列表清空。 */
export function useMasterReports({
  request,
  enabled = true,
  pollMs = 60_000,
}: UseMasterReportsOptions): MasterReportsState {
  const [items, setItems] = useState<MasterReportItem[]>([])
  const [total, setTotal] = useState(0)
  const [unread, setUnread] = useState(0)
  const [execution, setExecution] = useState<MasterReportExecutionBudget | null>(null)
  const [executing, setExecuting] = useState<MasterReportExecuting[]>([])
  const [suggesting, setSuggesting] = useState<MasterReportSuggesting[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [marking, setMarking] = useState(false)
  const [executingId, setExecutingId] = useState<string | null>(null)
  const [followupId, setFollowupId] = useState<string | null>(null)
  const [batchExecuting, setBatchExecuting] = useState(false)
  const [batchFollowupExecuting, setBatchFollowupExecuting] = useState(false)
  const [reportLimit, setReportLimit] = useState(REPORT_PAGE_SIZE)
  const [loadingMore, setLoadingMore] = useState(false)
  const [errorText, setErrorText] = useState('')
  const reportLimitRef = useRef(REPORT_PAGE_SIZE)
  const aliveRef = useRef(true)
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled
  const requestRef = useRef(request)
  requestRef.current = request

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  const load = useCallback(async (showRefreshing = false) => {
    const req = requestRef.current
    if (!req) {
      if (aliveRef.current) setLoading(false)
      return
    }
    if (showRefreshing && aliveRef.current) setRefreshing(true)
    try {
      const res = await req<MasterReportsPayload>(
        `/api/master/chat/reports?limit=${reportLimitRef.current}`,
      )
      if (!aliveRef.current) return
      if (!res.success || !res.data) {
        setErrorText(res.message || '值班汇报暂时读不出来')
        return
      }
      const payload = res.data
      setItems(Array.isArray(payload.items) ? payload.items : [])
      setTotal(Number.isFinite(payload.total) ? payload.total : 0)
      setUnread(Number.isFinite(payload.unread) ? Math.max(0, payload.unread) : 0)
      setExecution(payload.execution ?? null)
      setExecuting(Array.isArray(payload.executing) ? payload.executing : [])
      setSuggesting(Array.isArray(payload.suggesting) ? payload.suggesting : [])
      setErrorText('')
    } catch (err) {
      if (aliveRef.current) {
        setErrorText(err instanceof Error && err.message ? err.message : '值班汇报暂时读不出来')
      }
    } finally {
      if (aliveRef.current) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [])

  useEffect(() => {
    if (!request || !enabled) return
    setLoading(true)
    void load()
    const timer = setInterval(() => void load(), pollMs)
    return () => clearInterval(timer)
  }, [enabled, load, pollMs, request])

  const hasExecuting = executing.length > 0
  const hasSuggesting = suggesting.length > 0
  // 有总管正在执行或支招时加密轮询，让「执行中/支招中 → 结果」尽快出现在界面上。
  useEffect(() => {
    if (!request || !enabled || (!hasExecuting && !hasSuggesting)) return
    const timer = setInterval(() => void load(), Math.min(pollMs, 5_000))
    return () => clearInterval(timer)
  }, [enabled, hasExecuting, hasSuggesting, load, pollMs, request])

  const refresh = useCallback(() => {
    void load(true)
  }, [load])

  const loadMore = useCallback(() => {
    if (loadingMore || reportLimitRef.current >= REPORT_MAX_LIMIT) return
    const next = nextReportLimit(reportLimitRef.current)
    if (next <= reportLimitRef.current) return
    reportLimitRef.current = next
    if (aliveRef.current) {
      setReportLimit(next)
      setLoadingMore(true)
    }
    void load(false).finally(() => {
      if (aliveRef.current) setLoadingMore(false)
    })
  }, [load, loadingMore])

  const hasMore = reportHasMore(items.length, total, reportLimit)

  const markAllRead = useCallback(async () => {
    const req = requestRef.current
    if (!req || marking) return false
    setMarking(true)
    try {
      const res = await req<{ seen_at?: string }>('/api/master/chat/reports/read', {
        method: 'POST',
      })
      if (!res.success) {
        if (aliveRef.current) setErrorText(res.message || '没标成已读，稍后再试一次')
        return false
      }
      if (aliveRef.current) setUnread(0)
      await load()
      return true
    } catch (err) {
      if (aliveRef.current) {
        setErrorText(err instanceof Error && err.message ? err.message : '没标成已读，稍后再试一次')
      }
      return false
    } finally {
      if (aliveRef.current) setMarking(false)
    }
  }, [load, marking])

  const executeReport = useCallback(
    async (reportId: string): Promise<MasterReportExecuteResult> => {
      const req = requestRef.current
      if (!req || executingId) return { ok: false, message: '总管手头还有一条在排队，稍等一下' }
      setExecutingId(reportId)
      try {
        const res = await req<{ queued?: boolean; reason?: string; remaining?: number }>(
          '/api/master/chat/reports/execute',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ report_id: reportId }),
          },
        )
        if (!res.success) {
          return { ok: false, message: res.message || '没交给总管执行，稍后再试一次' }
        }
        await load()
        const remaining = Number.isFinite(Number(res.data?.remaining))
          ? Math.max(0, Number(res.data?.remaining))
          : 0
        if (res.data?.queued === false && res.data?.reason === 'running') {
          return { ok: true, message: '总管正在执行这条建议，完成后结果会出现在值班汇报里' }
        }
        return {
          ok: true,
          message: `已交给总管执行，完成后结果会出现在值班汇报里（今天还能执行 ${remaining} 次）`,
        }
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error && err.message ? err.message : '没交给总管执行，稍后再试一次',
        }
      } finally {
        if (aliveRef.current) setExecutingId(null)
      }
    },
    [executingId, load],
  )

  const executeReports = useCallback(
    async (reportIds: string[]): Promise<MasterReportBatchExecuteOutcome> => {
      const req = requestRef.current
      if (!req || batchExecuting) {
        return { ok: false, message: '总管手头还有一批在排队，稍等一下', result: null }
      }
      const ids = Array.from(new Set(reportIds.map((id) => id.trim()).filter(Boolean)))
      if (ids.length === 0) {
        return { ok: false, message: '没有待执行的总管跟进建议', result: null }
      }
      setBatchExecuting(true)
      try {
        const res = await req<MasterReportBatchExecuteResult>(
          '/api/master/chat/reports/execute-batch',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ report_ids: ids }),
          },
        )
        if (!res.success || !res.data) {
          return {
            ok: false,
            message: res.message || '没交给总管执行，稍后再试一次',
            result: null,
          }
        }
        await load()
        return {
          ok: true,
          message: reportBatchResultSummary(res.data),
          result: res.data,
        }
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error && err.message ? err.message : '没交给总管执行，稍后再试一次',
          result: null,
        }
      } finally {
        if (aliveRef.current) setBatchExecuting(false)
      }
    },
    [batchExecuting, load],
  )

  const requestFollowups = useCallback(
    async (reportIds: string[]): Promise<MasterReportBatchFollowupOutcome> => {
      const req = requestRef.current
      if (!req || batchFollowupExecuting) {
        return { ok: false, message: '总管手头还有一批在支招，稍等一下', result: null }
      }
      const ids = Array.from(new Set(reportIds.map((id) => id.trim()).filter(Boolean)))
      if (ids.length === 0) {
        return { ok: false, message: '没有需要请总管支招的值班汇报', result: null }
      }
      setBatchFollowupExecuting(true)
      try {
        const res = await req<MasterReportBatchFollowupResult>(
          '/api/master/chat/reports/followup-batch',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ report_ids: ids }),
          },
        )
        if (!res.success || !res.data) {
          return {
            ok: false,
            message: res.message || '没请到总管支招，稍后再试一次',
            result: null,
          }
        }
        await load()
        return {
          ok: true,
          message: reportBatchFollowupSummary(res.data),
          result: res.data,
        }
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error && err.message ? err.message : '没请到总管支招，稍后再试一次',
          result: null,
        }
      } finally {
        if (aliveRef.current) setBatchFollowupExecuting(false)
      }
    },
    [batchFollowupExecuting, load],
  )

  const requestFollowup = useCallback(
    async (reportId: string): Promise<MasterReportExecuteResult> => {
      const req = requestRef.current
      if (!req || followupId) return { ok: false, message: '总管正在给上一条支招，稍等一下' }
      setFollowupId(reportId)
      try {
        const res = await req<{ queued?: boolean; reason?: string }>(
          '/api/master/chat/reports/followup',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ report_id: reportId }),
          },
        )
        if (!res.success) {
          return { ok: false, message: res.message || '没请到总管支招，稍后再试一次' }
        }
        await load()
        if (res.data?.queued === false && res.data?.reason === 'running') {
          return { ok: true, message: '总管正在为这条汇报支招，稍等片刻看新的值班汇报' }
        }
        return {
          ok: true,
          message: '已请总管支招，想好后会生成一条「总管跟进」建议，到时候可以交给总管执行',
        }
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error && err.message ? err.message : '没请到总管支招，稍后再试一次',
        }
      } finally {
        if (aliveRef.current) setFollowupId(null)
      }
    },
    [followupId, load],
  )

  return {
    items,
    total,
    unread,
    execution,
    executing,
    suggesting,
    loading,
    refreshing,
    marking,
    executingId,
    followupId,
    batchExecuting,
    batchFollowupExecuting,
    hasMore,
    loadingMore,
    errorText,
    refresh,
    loadMore,
    markAllRead,
    executeReport,
    executeReports,
    requestFollowup,
    requestFollowups,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
