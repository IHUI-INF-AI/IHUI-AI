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
import { usePaginatedList, type Fetcher } from '@ihui/shared/hooks/use-paginated-list'
import {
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
import { useMasterT } from './master-i18n'

interface MasterReportExecuteResult {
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
  const t = useMasterT()
  const [total, setTotal] = useState(0)
  const [unread, setUnread] = useState(0)
  const [execution, setExecution] = useState<MasterReportExecutionBudget | null>(null)
  const [executing, setExecuting] = useState<MasterReportExecuting[]>([])
  const [suggesting, setSuggesting] = useState<MasterReportSuggesting[]>([])
  const [marking, setMarking] = useState(false)
  const [executingId, setExecutingId] = useState<string | null>(null)
  const [followupId, setFollowupId] = useState<string | null>(null)
  const [batchExecuting, setBatchExecuting] = useState(false)
  const [batchFollowupExecuting, setBatchFollowupExecuting] = useState(false)
  const [reportLimit, setReportLimit] = useState(REPORT_PAGE_SIZE)
  const [actionError, setActionError] = useState('')
  const reportLimitRef = useRef(REPORT_PAGE_SIZE)
  const aliveRef = useRef(true)
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled
  const requestRef = useRef(request)
  requestRef.current = request
  /** 分页钩子挂载时会自动取第一页:若那一发已经带着真实 request 跑过,本组 effect 不再重复取一次。 */
  const mountFetchPendingRef = useRef(true)
  const mountAutoFetchedRef = useRef(false)

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  // 值班汇报按「limit 递增」翻更早的条数(50 → 100 → 200 → 300),翻页状态机统一交给共享
  // usePaginatedList;本 fetcher 只负责把 page 换算成 limit 并回传累计列表,append 由钩子按 id 去重。
  const fetchReports = useCallback<Fetcher<MasterReportItem>>(async ({ page }) => {
    const isMountAutoFetch = mountFetchPendingRef.current
    mountFetchPendingRef.current = false
    const req = requestRef.current
    if (!req || !enabledRef.current) return { success: true, data: [] }
    if (isMountAutoFetch) mountAutoFetchedRef.current = true
    if (page > 1) {
      const next = nextReportLimit(reportLimitRef.current)
      if (next > reportLimitRef.current) {
        reportLimitRef.current = next
        if (aliveRef.current) setReportLimit(next)
      }
    }
    try {
      const res = await req<MasterReportsPayload>(
        `/api/master/chat/reports?limit=${reportLimitRef.current}`,
      )
      if (!res.success || !res.data) {
        return { success: false, error: res.message || t('master.reports.hook.readFailed') }
      }
      const payload = res.data
      if (aliveRef.current) {
        setTotal(Number.isFinite(payload.total) ? payload.total : 0)
        setUnread(Number.isFinite(payload.unread) ? Math.max(0, payload.unread) : 0)
        setExecution(payload.execution ?? null)
        setExecuting(Array.isArray(payload.executing) ? payload.executing : [])
        setSuggesting(Array.isArray(payload.suggesting) ? payload.suggesting : [])
        setActionError('')
      }
      return { success: true, data: Array.isArray(payload.items) ? payload.items : [] }
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error && err.message ? err.message : t('master.reports.hook.readFailed'),
      }
    }
  }, [t])

  const paged = usePaginatedList<MasterReportItem>(fetchReports, REPORT_PAGE_SIZE, {
    dedupeBy: (item) => item.id,
    hasMore: ({ items }) => reportHasMore(items.length, total, reportLimit),
  })
  const { items, loading, refreshing, loadingMore, error, refresh, loadMore } = paged

  useEffect(() => {
    if (!request || !enabled) return
    if (mountAutoFetchedRef.current) mountAutoFetchedRef.current = false
    else refresh()
    const timer = setInterval(refresh, pollMs)
    return () => clearInterval(timer)
  }, [enabled, pollMs, refresh, request])

  const hasExecuting = executing.length > 0
  const hasSuggesting = suggesting.length > 0
  // 有总管正在执行或支招时加密轮询，让「执行中/支招中 → 结果」尽快出现在界面上。
  useEffect(() => {
    if (!request || !enabled || (!hasExecuting && !hasSuggesting)) return
    const timer = setInterval(refresh, Math.min(pollMs, 5_000))
    return () => clearInterval(timer)
  }, [enabled, hasExecuting, hasSuggesting, pollMs, refresh, request])

  const hasMore = reportHasMore(items.length, total, reportLimit)
  const errorText = error || actionError

  const markAllRead = useCallback(async () => {
    const req = requestRef.current
    if (!req || marking) return false
    setMarking(true)
    try {
      const res = await req<{ seen_at?: string }>('/api/master/chat/reports/read', {
        method: 'POST',
      })
      if (!res.success) {
        if (aliveRef.current) setActionError(res.message || t('master.reports.hook.markReadFailed'))
        return false
      }
      if (aliveRef.current) setUnread(0)
      refresh()
      return true
    } catch (err) {
      if (aliveRef.current) {
        setActionError(
          err instanceof Error && err.message ? err.message : t('master.reports.hook.markReadFailed'),
        )
      }
      return false
    } finally {
      if (aliveRef.current) setMarking(false)
    }
  }, [marking, refresh, t])

  const executeReport = useCallback(
    async (reportId: string): Promise<MasterReportExecuteResult> => {
      const req = requestRef.current
      if (!req || executingId) return { ok: false, message: t('master.reports.hook.executeBusy') }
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
          return { ok: false, message: res.message || t('master.reports.hook.executeFailed') }
        }
        refresh()
        const remaining = Number.isFinite(Number(res.data?.remaining))
          ? Math.max(0, Number(res.data?.remaining))
          : 0
        if (res.data?.queued === false && res.data?.reason === 'running') {
          return { ok: true, message: t('master.reports.hook.executeRunning') }
        }
        return {
          ok: true,
          message: t('master.reports.hook.executeQueued', { remaining }),
        }
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error && err.message ? err.message : t('master.reports.hook.executeFailed'),
        }
      } finally {
        if (aliveRef.current) setExecutingId(null)
      }
    },
    [executingId, refresh, t],
  )

  const executeReports = useCallback(
    async (reportIds: string[]): Promise<MasterReportBatchExecuteOutcome> => {
      const req = requestRef.current
      if (!req || batchExecuting) {
        return { ok: false, message: t('master.reports.hook.batchExecuteBusy'), result: null }
      }
      const ids = Array.from(new Set(reportIds.map((id) => id.trim()).filter(Boolean)))
      if (ids.length === 0) {
        return { ok: false, message: t('master.reports.hook.batchExecuteEmpty'), result: null }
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
            message: res.message || t('master.reports.hook.executeFailed'),
            result: null,
          }
        }
        refresh()
        return {
          ok: true,
          message: reportBatchResultSummary(res.data, t),
          result: res.data,
        }
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error && err.message ? err.message : t('master.reports.hook.executeFailed'),
          result: null,
        }
      } finally {
        if (aliveRef.current) setBatchExecuting(false)
      }
    },
    [batchExecuting, refresh, t],
  )

  const requestFollowups = useCallback(
    async (reportIds: string[]): Promise<MasterReportBatchFollowupOutcome> => {
      const req = requestRef.current
      if (!req || batchFollowupExecuting) {
        return { ok: false, message: t('master.reports.hook.batchFollowupBusy'), result: null }
      }
      const ids = Array.from(new Set(reportIds.map((id) => id.trim()).filter(Boolean)))
      if (ids.length === 0) {
        return { ok: false, message: t('master.reports.hook.batchFollowupEmpty'), result: null }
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
            message: res.message || t('master.reports.hook.followupFailed'),
            result: null,
          }
        }
        refresh()
        return {
          ok: true,
          message: reportBatchFollowupSummary(res.data, t),
          result: res.data,
        }
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error && err.message ? err.message : t('master.reports.hook.followupFailed'),
          result: null,
        }
      } finally {
        if (aliveRef.current) setBatchFollowupExecuting(false)
      }
    },
    [batchFollowupExecuting, refresh, t],
  )

  const requestFollowup = useCallback(
    async (reportId: string): Promise<MasterReportExecuteResult> => {
      const req = requestRef.current
      if (!req || followupId) return { ok: false, message: t('master.reports.hook.followupBusy') }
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
          return { ok: false, message: res.message || t('master.reports.hook.followupFailed') }
        }
        refresh()
        if (res.data?.queued === false && res.data?.reason === 'running') {
          return { ok: true, message: t('master.reports.hook.followupRunning') }
        }
        return {
          ok: true,
          message: t('master.reports.hook.followupQueued'),
        }
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error && err.message ? err.message : t('master.reports.hook.followupFailed'),
        }
      } finally {
        if (aliveRef.current) setFollowupId(null)
      }
    },
    [followupId, refresh, t],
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