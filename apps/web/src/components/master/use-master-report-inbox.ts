// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 值班汇报收件箱的数据、派生与单条动作（2026-12-18 从 MasterReportInbox.tsx 拆出）。
 *
 * 取数与分组判据分别来自 `/api/master/chat/reports` 与 `@ihui/shared` 的
 * `buildReportDigest`，与 RN 端共用同一份分组口径。
 */

import { useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import {
  REPORT_BATCH_EXECUTION_LIMIT,
  REPORT_FOLLOWUP_BATCH_LIMIT,
  REPORT_GROUP_PAGE_SIZE,
  REPORT_PAGE_SIZE,
  buildReportDigest,
  filterReportItems,
  latestFailedExecutionByReportIds,
  pendingExecutableReports,
  pendingFollowupReports,
  reportFilterCounts,
  reportHasMore,
  resolvedOriginalReportIds,
  suggestedReportIds,
  suggestingReportIds,
  successfullyExecutedReportIds,
  type MasterReportsPayload,
  type ReportFilter,
} from '@ihui/shared/master'
import { toast } from '@/components/common/Toaster'
import { masterApi } from './master-api'
import { describeMasterError } from './master-error-text'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { useMasterReportItemActions } from './use-master-report-item-actions'

const REPORT_INBOX_OVERLAY_ID = 'master-report-inbox'

export function useMasterReportInbox({
  open,
  onClose,
  onOpenSession,
}: {
  open: boolean
  onClose: () => void
  onOpenSession?: (sid: string) => void
}) {
  const queryClient = useQueryClient()
  const t = useTranslations('masterReport')
  const [marking, setMarking] = useState(false)
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [expandedLimit, setExpandedLimit] = useState(REPORT_GROUP_PAGE_SIZE)
  const [filter, setFilter] = useState<ReportFilter>('all')
  const [search, setSearch] = useState('')
  const [reportLimit, setReportLimit] = useState(REPORT_PAGE_SIZE)

  const reportsQuery = useQuery({
    queryKey: ['master-reports', reportLimit],
    queryFn: () => masterApi<MasterReportsPayload>(`/api/master/chat/reports?limit=${reportLimit}`),
    staleTime: 10_000,
    refetchInterval: (query) => {
      const payload = query.state.data as MasterReportsPayload | undefined
      return payload?.executing?.length || payload?.suggesting?.length ? 4_000 : 60_000
    },
  })
  const { executingId, requestingId, executeReport, requestFollowup } =
    useMasterReportItemActions({ refetch: reportsQuery.refetch })

  // 打开时补一拍新鲜数据：角标轮询可能刚好错过刚收口的一轮。
  useEffect(() => {
    if (!open) return
    void reportsQuery.refetch()
    // 只在打开瞬间补拍，不把 refetch 挂进依赖导致每次渲染循环。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (!open) return
    pushOverlay(REPORT_INBOX_OVERLAY_ID)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (!isTopOverlay(REPORT_INBOX_OVERLAY_ID)) return
      event.stopPropagation()
      onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      popOverlay(REPORT_INBOX_OVERLAY_ID)
    }
  }, [open, onClose])

  const data = reportsQuery.data
  const items = useMemo(() => data?.items ?? [], [data?.items])
  const total = data?.total ?? items.length
  const unread = data?.unread ?? 0
  const hasMoreReports = reportHasMore(items.length, total, reportLimit)
  const execution = data?.execution ?? null
  const trimmedSearch = search.trim()
  const fullDigest = useMemo(() => buildReportDigest(items, new Date()), [items])
  const filteredItems = useMemo(
    () => filterReportItems(items, filter, trimmedSearch),
    [items, filter, trimmedSearch],
  )
  const digest = useMemo(() => buildReportDigest(filteredItems, new Date()), [filteredItems])
  const filterCounts = useMemo(
    () => reportFilterCounts(items, trimmedSearch),
    [items, trimmedSearch],
  )
  const pendingCount = filterCounts.pending
  const executedIds = useMemo(() => successfullyExecutedReportIds(items), [items])
  const resolvedIds = useMemo(() => resolvedOriginalReportIds(items), [items])
  const failedExecutions = useMemo(() => latestFailedExecutionByReportIds(items), [items])
  const executingByReport = useMemo(
    () => new Map((data?.executing ?? []).map((entry) => [entry.reportId, entry])),
    [data?.executing],
  )
  const suggestingByReport = useMemo(
    () => new Map((data?.suggesting ?? []).map((entry) => [entry.reportId, entry])),
    [data?.suggesting],
  )
  const suggestingIds = useMemo(() => suggestingReportIds(data?.suggesting), [data?.suggesting])
  const batchTargets = useMemo(() => {
    const limit = Math.max(
      0,
      Math.min(REPORT_BATCH_EXECUTION_LIMIT, execution?.remaining ?? REPORT_BATCH_EXECUTION_LIMIT),
    )
    return pendingExecutableReports(items, new Set(executingByReport.keys())).slice(0, limit)
  }, [items, executingByReport, execution?.remaining])
  const suggestedIds = useMemo(() => suggestedReportIds(items), [items])
  const batchFollowupTargets = useMemo(
    () => pendingFollowupReports(items, suggestingIds).slice(0, REPORT_FOLLOWUP_BATCH_LIMIT),
    [items, suggestingIds],
  )

  // 搜索时自动展开第一组命中的班组，省去「搜到了却还要再点一下才能看明细」。
  useEffect(() => {
    if (!trimmedSearch) return
    setExpandedKey(digest.groups[0]?.key ?? null)
    setExpandedLimit(REPORT_GROUP_PAGE_SIZE)
  }, [trimmedSearch, digest.groups])

  useEffect(() => {
    if (!open) {
      setSearch('')
    }
  }, [open])

  const markAllRead = async () => {
    if (marking || unread <= 0) return
    setMarking(true)
    try {
      await masterApi<{ seen_at?: string }>('/api/master/chat/reports/read', { method: 'POST' })
      await queryClient.invalidateQueries({ queryKey: ['master-reports'] })
      await reportsQuery.refetch()
    } catch (err) {
      toast.error(t('markReadFailed'), {
        description: describeMasterError(err, t('retryLater')),
      })
    } finally {
      setMarking(false)
    }
  }

  const openFullHistory = () => {
    if (unread > 0) void markAllRead()
    onClose()
    onOpenSession?.('master-notify')
  }

  return {
    reportsQuery,
    items,
    total,
    unread,
    hasMoreReports,
    execution,
    trimmedSearch,
    fullDigest,
    filteredItems,
    digest,
    filterCounts,
    pendingCount,
    executedIds,
    resolvedIds,
    failedExecutions,
    executingByReport,
    suggestingByReport,
    batchTargets,
    suggestedIds,
    batchFollowupTargets,
    expandedKey,
    setExpandedKey,
    expandedLimit,
    setExpandedLimit,
    filter,
    setFilter,
    search,
    setSearch,
    reportLimit,
    setReportLimit,
    executingId,
    requestingId,
    marking,
    markAllRead,
    openFullHistory,
    executeReport,
    requestFollowup,
  }
}
