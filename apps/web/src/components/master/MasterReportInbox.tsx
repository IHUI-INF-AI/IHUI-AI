// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管「值班汇报」收件箱（2026-12-17）。
 *
 * 7×24 常驻与定时任务每轮结果都落在 `master-notify` 会话里；此前只显示成
 * 一条普通会话，用户很难一眼看出今天跑了几轮、哪条常驻出过问题。本组件在
 * 会话工具条上增加固定入口：未读角标 + 今日汇总 + 按常驻班组分组 + 全部已读。
 * 取数与分组判据分别来自 `/api/master/chat/reports` 与 `@ihui/shared` 的
 * `buildReportDigest`，与 RN 端共用同一份分组口径。
 */
import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCheck, ChevronRight, Inbox, Loader2, RefreshCw } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'

import { Button, Input, TapTarget } from '@ihui/ui-react'
import {
  REPORT_BATCH_EXECUTION_LIMIT,
  REPORT_FILTERS,
  REPORT_FOLLOWUP_BATCH_LIMIT,
  REPORT_GROUP_PAGE_SIZE,
  REPORT_INBOX_TITLE,
  REPORT_PAGE_SIZE,
  buildReportBriefing,
  buildReportDigest,
  buildReportShareText,
  canRequestReportFollowup,
  executionDurationLabel,
  executionElapsedLabel,
  executionFailureReason,
  filterReportItems,
  isExecutableReport,
  latestFailedExecutionByReportIds,
  nextReportGroupLimit,
  nextReportLimit,
  pendingExecutableReports,
  pendingFollowupReports,
  reportBatchFollowupSummary,
  reportBatchResultSummary,
  reportBatchSkipReasonLabel,
  reportExecutionAttempts,
  reportFilterCounts,
  reportHandleAllSummary,
  reportHasMore,
  reportHighlightSegments,
  reportKindLabel,
  reportStatusLabel,
  resolvedOriginalReportIds,
  showsReportDetail,
  suggestedReportIds,
  suggestingReportIds,
  successfullyExecutedReportIds,
  type MasterReportBatchExecuteResult,
  type MasterReportBatchFollowupResult,
  type MasterReportExecuting,
  type MasterReportExecutionAttempt,
  type MasterReportItem,
  type MasterReportsPayload,
  type MasterReportSuggesting,
  type ReportFilter,
} from '@ihui/shared/master'

import { masterApi } from './master-api'
import { describeMasterError } from './master-error-text'
import { formatSessionTime } from './master-chat-panel-types'
import { toast } from '@/components/common/Toaster'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'

const REPORT_INBOX_OVERLAY_ID = 'master-report-inbox'

export interface MasterReportInboxProps {
  open: boolean
  onToggle: () => void
  onClose: () => void
  /** 点「打开完整记录」时切到 `master-notify` 会话。 */
  onOpenSession?: (sid: string) => void
}

function reportDotClass(ok: boolean): string {
  return ok ? 'bg-master-green' : 'bg-master-red'
}

function ReportHighlightedText({ text, query }: { text: string; query: string }) {
  const segments = reportHighlightSegments(text, query)
  if (segments.length <= 1 && !segments[0]?.match) return <>{text}</>
  return (
    <>
      {segments.map((segment, index) =>
        segment.match ? (
          <mark
            key={`${index}-${segment.text}`}
            className="rounded-xs bg-master-gold-soft px-0.5 text-master-ink"
          >
            {segment.text}
          </mark>
        ) : (
          <span key={`${index}-${segment.text}`}>{segment.text}</span>
        ),
      )}
    </>
  )
}

interface BatchReceiptState {
  summary: string
  items: { reportId: string; title: string; queued: boolean; reason?: string }[]
}

function ReportItemRow({
  item,
  executing = false,
  executed = false,
  requesting = false,
  suggested = false,
  resolved = false,
  liveExecuting = null,
  liveSuggesting = null,
  failedExecution = null,
  attempts = [],
  query = '',
  onExecute,
  onRequestFollowup,
  onCopyReport,
}: {
  item: MasterReportItem
  executing?: boolean
  executed?: boolean
  requesting?: boolean
  suggested?: boolean
  resolved?: boolean
  liveExecuting?: MasterReportExecuting | null
  liveSuggesting?: MasterReportSuggesting | null
  failedExecution?: MasterReportItem | null
  attempts?: MasterReportExecutionAttempt[]
  query?: string
  onExecute?: (item: MasterReportItem) => void
  onRequestFollowup?: (item: MasterReportItem) => void
  onCopyReport?: (item: MasterReportItem) => void
}) {
  const liveRunning = Boolean(liveExecuting) && !executed
  const running = executing || liveRunning
  const elapsed = liveRunning ? executionElapsedLabel(liveExecuting?.startedAt) : ''
  const liveSuggestingRunning = Boolean(liveSuggesting) && !suggested
  const followupRunning = requesting || liveSuggestingRunning
  const suggestionElapsed = liveSuggestingRunning
    ? executionElapsedLabel(liveSuggesting?.startedAt)
    : ''
  const failedReason =
    !running && !executed && failedExecution ? executionFailureReason(failedExecution) : ''
  return (
    <li className="flex items-start gap-1.5 py-1.5">
      <span
        className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-md ${reportDotClass(item.ok)}`}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2 text-size-caption">
          <span className={`font-medium ${item.ok ? 'text-master-ink-muted' : 'text-master-red'}`}>
            {reportStatusLabel(item.ok)}
          </span>
          <span className="shrink-0 tabular-nums text-master-ink-faint">
            {formatSessionTime(item.created_at ?? undefined)}
          </span>
        </div>
        <p className="mt-0.5 break-words text-size-caption leading-5 text-master-ink-subtle">
          <ReportHighlightedText text={item.summary} query={query} />
        </p>
        {resolved ? (
          <p className="mt-0.5 text-size-caption leading-5 text-master-green">
            总管跟进建议已执行成功，这条已跟进解决。
          </p>
        ) : null}
        {showsReportDetail(item) && item.detail ? (
          <p className="mt-1 whitespace-pre-wrap break-words text-size-caption leading-5 text-master-ink-faint">
            <ReportHighlightedText text={item.detail} query={query} />
          </p>
        ) : null}
        {isExecutableReport(item) && onExecute ? (
          <Button
            variant="bare"
            type="button"
            size="2xs"
            disabled={running || executed}
            onClick={() => onExecute(item)}
            className="mt-1.5 gap-1 border border-stroke-default px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink disabled:opacity-45"
          >
            {running ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : null}
            {executing
              ? '正在交给总管…'
              : liveRunning
                ? '总管执行中…'
                : executed
                  ? '总管已执行'
                  : failedExecution
                    ? '再让总管试一次'
                    : '交给总管执行'}
          </Button>
        ) : null}
        {isExecutableReport(item) && liveRunning ? (
          <p className="mt-1 text-size-caption leading-5 text-master-ink-muted">
            {`总管正在后台执行这条建议${elapsed ? `（${elapsed}）` : ''}，完成后结果会自动出现在这里。`}
          </p>
        ) : null}
        {isExecutableReport(item) && failedReason ? (
          <p className="mt-1 break-words text-size-caption leading-5 text-master-red">
            {`上次执行没跑成：${failedReason}`}
          </p>
        ) : null}
        {isExecutableReport(item) && attempts.length > 0 ? (
          <div className="mt-1 space-y-0.5 border-l border-stroke-subtle pl-2">
            {attempts.map((attempt, index) => {
              const duration = executionDurationLabel(attempt.durationMs)
              return (
                <p
                  key={attempt.id}
                  className="break-words text-size-caption leading-5 text-master-ink-faint"
                >
                  <span
                    className={attempt.ok ? 'text-master-ink-muted' : 'text-master-red'}
                  >{`第 ${index + 1} 次 ${reportStatusLabel(attempt.ok)}`}</span>
                  {duration ? ` · 用时 ${duration}` : ''}
                  {attempt.createdAt
                    ? ` · ${formatSessionTime(attempt.createdAt ?? undefined)}`
                    : ''}
                  {` — ${attempt.summary}`}
                </p>
              )
            })}
          </div>
        ) : null}
        {canRequestReportFollowup(item) && onRequestFollowup ? (
          <Button
            variant="bare"
            type="button"
            size="2xs"
            disabled={followupRunning || suggested}
            onClick={() => {
              if (!suggested && !liveSuggestingRunning) onRequestFollowup(item)
            }}
            className="mt-1.5 gap-1 border border-stroke-default px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink disabled:opacity-45"
          >
            {followupRunning ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : null}
            {followupRunning ? '总管支招中…' : suggested ? '总管已支招' : '请总管支招'}
          </Button>
        ) : null}
        {canRequestReportFollowup(item) && liveSuggestingRunning ? (
          <p className="mt-1 text-size-caption leading-5 text-master-ink-muted">
            {`总管正在为这条汇报支招${suggestionElapsed ? `（${suggestionElapsed}）` : ''}，想好后会生成新的「总管跟进」建议。`}
          </p>
        ) : null}
        {onCopyReport ? (
          <Button
            variant="bare"
            type="button"
            size="2xs"
            onClick={() => onCopyReport(item)}
            className="mt-1.5 gap-1 border border-stroke-default px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
          >
            复制这条
          </Button>
        ) : null}
      </div>
    </li>
  )
}

export function MasterReportInbox({
  open,
  onToggle,
  onClose,
  onOpenSession,
}: MasterReportInboxProps) {
  const queryClient = useQueryClient()
  const [marking, setMarking] = useState(false)
  const [copyingBriefing, setCopyingBriefing] = useState(false)
  const [executingId, setExecutingId] = useState<string | null>(null)
  const [requestingId, setRequestingId] = useState<string | null>(null)
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [expandedLimit, setExpandedLimit] = useState(REPORT_GROUP_PAGE_SIZE)
  const [filter, setFilter] = useState<ReportFilter>('all')
  const [search, setSearch] = useState('')
  const [reportLimit, setReportLimit] = useState(REPORT_PAGE_SIZE)
  const [batchExecuting, setBatchExecuting] = useState(false)
  const [batchFollowupExecuting, setBatchFollowupExecuting] = useState(false)
  const [autoHandling, setAutoHandling] = useState(false)
  const [handleAllSummary, setHandleAllSummary] = useState<string | null>(null)
  const [batchReceipt, setBatchReceipt] = useState<BatchReceiptState | null>(null)
  const [followupReceipt, setFollowupReceipt] = useState<BatchReceiptState | null>(null)

  const reportsQuery = useQuery({
    queryKey: ['master-reports', reportLimit],
    queryFn: () => masterApi<MasterReportsPayload>(`/api/master/chat/reports?limit=${reportLimit}`),
    staleTime: 10_000,
    refetchInterval: (query) => {
      const payload = query.state.data as MasterReportsPayload | undefined
      return payload?.executing?.length || payload?.suggesting?.length ? 4_000 : 60_000
    },
  })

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
      setBatchReceipt(null)
      setFollowupReceipt(null)
      setHandleAllSummary(null)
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
      toast.error('没标成已读', { description: describeMasterError(err, '稍后再试一次') })
    } finally {
      setMarking(false)
    }
  }

  const copyBriefing = async () => {
    if (copyingBriefing || items.length === 0) return
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      toast.error('没复制成', { description: '当前环境不支持剪贴板，请打开完整记录手动复制。' })
      return
    }
    setCopyingBriefing(true)
    try {
      await navigator.clipboard.writeText(
        buildReportBriefing(items, new Date(), { execution, total }),
      )
      toast.success('今日简报已复制', {
        description: '可以直接粘贴发给同事，或记到今天的日报里。',
      })
    } catch (err) {
      toast.error('没复制成', { description: describeMasterError(err, '稍后再试一次') })
    } finally {
      setCopyingBriefing(false)
    }
  }

  const copyReport = async (item: MasterReportItem) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      toast.error('没复制成', { description: '当前环境不支持剪贴板，请打开完整记录手动复制。' })
      return
    }
    try {
      await navigator.clipboard.writeText(buildReportShareText(item))
      toast.success('这条汇报已复制', {
        description: '可以直接粘贴发给同事，或贴进工单里。',
      })
    } catch (err) {
      toast.error('没复制成', { description: describeMasterError(err, '稍后再试一次') })
    }
  }

  const openFullHistory = () => {
    if (unread > 0) void markAllRead()
    onClose()
    onOpenSession?.('master-notify')
  }

  const executeReport = async (item: MasterReportItem) => {
    if (executingId) return
    setExecutingId(item.id)
    try {
      const result = await masterApi<{ queued?: boolean; reason?: string; remaining?: number }>(
        '/api/master/chat/reports/execute',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ report_id: item.id }),
        },
      )
      if (result.queued) {
        toast.success('已交给总管执行', {
          description: `总管正在后台落地这条建议，完成后结果会出现在值班汇报里。今天还能执行 ${result.remaining ?? 0} 次。`,
        })
      } else {
        toast.info('总管正在执行这条建议', { description: '等这条跑完看新的值班汇报即可。' })
      }
      await queryClient.invalidateQueries({ queryKey: ['master-reports'] })
      await reportsQuery.refetch()
    } catch (err) {
      toast.error('没交给总管执行', {
        description: describeMasterError(err, '稍后再试一次'),
      })
    } finally {
      setExecutingId(null)
    }
  }

  const executeBatch = async (
    targets: MasterReportItem[] = batchTargets,
    quiet = false,
  ): Promise<MasterReportBatchExecuteResult | null> => {
    if (batchExecuting || targets.length === 0) return null
    setBatchExecuting(true)
    setBatchReceipt(null)
    const titles = new Map(targets.map((item) => [item.id, item.title]))
    try {
      const result = await masterApi<MasterReportBatchExecuteResult>(
        '/api/master/chat/reports/execute-batch',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ report_ids: targets.map((item) => item.id) }),
        },
      )
      const summary = reportBatchResultSummary(result)
      setBatchReceipt({
        summary,
        items: (result.results ?? []).map((entry) => ({
          reportId: entry.reportId,
          title: titles.get(entry.reportId) ?? entry.reportId,
          queued: entry.queued,
          reason: entry.reason,
        })),
      })
      if (!quiet) {
        if (result.queued > 0) {
          toast.success('已批量交给总管', { description: summary })
        } else {
          toast.info('这次没有新交给总管', { description: summary })
        }
      }
      await queryClient.invalidateQueries({ queryKey: ['master-reports'] })
      await reportsQuery.refetch()
      return result
    } catch (err) {
      if (!quiet) {
        toast.error('没交给总管执行', {
          description: describeMasterError(err, '稍后再试一次'),
        })
      }
      return null
    } finally {
      setBatchExecuting(false)
    }
  }

  const executeBatchFollowup = async (
    targets: MasterReportItem[] = batchFollowupTargets,
    quiet = false,
  ): Promise<MasterReportBatchFollowupResult | null> => {
    if (batchFollowupExecuting || requestingId || targets.length === 0) return null
    setBatchFollowupExecuting(true)
    setFollowupReceipt(null)
    const titles = new Map(targets.map((item) => [item.id, item.title]))
    try {
      const result = await masterApi<MasterReportBatchFollowupResult>(
        '/api/master/chat/reports/followup-batch',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ report_ids: targets.map((item) => item.id) }),
        },
      )
      const summary = reportBatchFollowupSummary(result)
      setFollowupReceipt({
        summary,
        items: (result.results ?? []).map((entry) => ({
          reportId: entry.reportId,
          title: titles.get(entry.reportId) ?? entry.reportId,
          queued: entry.queued,
          reason: entry.reason,
        })),
      })
      if (!quiet) {
        if (result.queued > 0) {
          toast.success('已请总管批量支招', { description: summary })
        } else {
          toast.info('这次没有新请总管支招', { description: summary })
        }
      }
      await queryClient.invalidateQueries({ queryKey: ['master-reports'] })
      await reportsQuery.refetch()
      return result
    } catch (err) {
      if (!quiet) {
        toast.error('没请到总管支招', {
          description: describeMasterError(err, '稍后再试一次'),
        })
      }
      return null
    } finally {
      setBatchFollowupExecuting(false)
    }
  }

  const handleAllPending = async () => {
    if (
      autoHandling ||
      batchExecuting ||
      batchFollowupExecuting ||
      requestingId ||
      batchTargets.length === 0 ||
      batchFollowupTargets.length === 0
    ) {
      return
    }
    const execTargets = batchTargets
    const followTargets = batchFollowupTargets
    setAutoHandling(true)
    setHandleAllSummary(null)
    try {
      const execResult = await executeBatch(execTargets, true)
      const followResult = await executeBatchFollowup(followTargets, true)
      const summary = reportHandleAllSummary({ execute: execResult, followup: followResult })
      setHandleAllSummary(summary)
      const queued = (execResult?.queued ?? 0) + (followResult?.queued ?? 0)
      if (queued > 0) {
        toast.success('已一键处理待办', { description: summary })
      } else {
        toast.info('这次没有新排队的待办', { description: summary })
      }
    } finally {
      setAutoHandling(false)
    }
  }

  const requestFollowup = async (item: MasterReportItem) => {
    if (requestingId) return
    setRequestingId(item.id)
    try {
      const result = await masterApi<{ queued?: boolean; reason?: string }>(
        '/api/master/chat/reports/followup',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ report_id: item.id }),
        },
      )
      if (result.queued) {
        toast.success('已请总管支招', {
          description:
            '总管正在想下一步，想好后会生成一条「总管跟进」建议，到时候可以交给总管执行。',
        })
      } else {
        toast.info('总管正在为这条汇报支招', { description: '稍等片刻看新的值班汇报即可。' })
      }
      await queryClient.invalidateQueries({ queryKey: ['master-reports'] })
      await reportsQuery.refetch()
    } catch (err) {
      toast.error('没请到总管支招', {
        description: describeMasterError(err, '稍后再试一次'),
      })
    } finally {
      setRequestingId(null)
    }
  }

  return (
    <div className="relative">
      {open ? <div className="fixed inset-0 z-40" aria-hidden onClick={onClose} /> : null}
      <TapTarget
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={`${REPORT_INBOX_TITLE}${unread > 0 ? `，${unread} 条未读` : ''}${pendingCount > 0 ? `，${pendingCount} 条待处理` : ''}`}
        className="relative z-50 inline-flex items-center gap-1 rounded-md px-2 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
      >
        <Inbox className="h-3.5 w-3.5" aria-hidden />
        <span>{REPORT_INBOX_TITLE}</span>
        {unread > 0 ? (
          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-master-red px-1 pt-px text-size-badge leading-none tabular-nums text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        ) : pendingCount > 0 ? (
          <span
            title={`${pendingCount} 条待处理`}
            className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-master-red-soft px-1 pt-px text-size-badge leading-none tabular-nums text-master-red"
          >
            {pendingCount > 99 ? '99+' : pendingCount}
          </span>
        ) : null}
      </TapTarget>

      {open ? (
        <div
          role="dialog"
          aria-label={REPORT_INBOX_TITLE}
          className="absolute left-0 top-full z-50 mt-1 max-h-[28rem] w-[22rem] max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-lg border border-stroke-default bg-master-surface p-2 shadow-elevation-lg"
        >
          <div className="flex items-center justify-between gap-2 px-1 pb-1.5">
            <span className="inline-flex items-center gap-1.5 text-label font-medium text-master-ink">
              <Inbox className="h-3.5 w-3.5 text-master-ink-muted" aria-hidden />
              {REPORT_INBOX_TITLE}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="bare"
                type="button"
                size="2xs"
                disabled={copyingBriefing || fullDigest.total === 0}
                onClick={() => void copyBriefing()}
                className="gap-1 px-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink disabled:opacity-45"
              >
                {copyingBriefing ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : null}
                复制简报
              </Button>
              <Button
                variant="bare"
                type="button"
                size="2xs"
                disabled={marking || unread <= 0}
                onClick={() => void markAllRead()}
                className="gap-1 px-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink disabled:opacity-45"
              >
                {marking ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                ) : (
                  <CheckCheck className="h-3 w-3" aria-hidden />
                )}
                全部已读
              </Button>
              <TapTarget
                type="button"
                onClick={() => void reportsQuery.refetch()}
                aria-label="刷新值班汇报"
                className="flex h-6 w-6 items-center justify-center rounded-md text-master-ink-faint transition-colors hover:bg-master-soft hover:text-master-ink"
              >
                <RefreshCw
                  className={`h-3 w-3 ${reportsQuery.isFetching ? 'animate-spin' : ''}`}
                  aria-hidden
                />
              </TapTarget>
            </div>
          </div>

          {reportsQuery.isPending ? (
            <p className="px-3 py-6 text-center text-label text-master-ink-muted">正在读取…</p>
          ) : reportsQuery.isError ? (
            <div className="px-3 py-5 text-center">
              <p className="text-label text-master-ink-muted">值班汇报读取失败，稍后再试一次。</p>
              <Button
                variant="bare"
                type="button"
                onClick={() => void reportsQuery.refetch()}
                className="mt-1.5 h-auto rounded-md border border-stroke-default px-2.5 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
              >
                重新读取
              </Button>
            </div>
          ) : fullDigest.total === 0 ? (
            <p className="px-3 py-6 text-center text-label leading-5 text-master-ink-muted">
              还没有值班回报。开启 7×24 常驻或定时任务后，每一轮结果都会记在这里。
            </p>
          ) : (
            <>
              <div className="mx-1 mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-master-soft px-2.5 py-1.5 text-size-caption tabular-nums text-master-ink-subtle">
                <span className="font-medium text-master-ink">
                  {hasMoreReports
                    ? `最近 ${items.length} 条里今日 ${fullDigest.todayTotal} 轮`
                    : `今日 ${fullDigest.todayTotal} 轮`}
                </span>
                <span>成功 {fullDigest.todayOk}</span>
                <span className={fullDigest.todayFailed > 0 ? 'text-master-red' : undefined}>
                  没跑成 {fullDigest.todayFailed}
                </span>
                <span className="text-master-ink-faint">累计 {total} 条</span>
                {execution ? (
                  <span className="text-master-ink-faint">
                    今日执行剩余 {execution.remaining}/{execution.dailyLimit}
                  </span>
                ) : null}
              </div>

              <div className="mx-1 mb-1.5 flex items-center gap-1">
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="搜索汇报，多个关键词用空格分隔"
                  aria-label="搜索值班汇报"
                  className="h-7 flex-1 text-size-caption"
                />
                {trimmedSearch ? (
                  <Button
                    variant="bare"
                    type="button"
                    size="2xs"
                    onClick={() => setSearch('')}
                    className="shrink-0 border border-stroke-default px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
                  >
                    清空
                  </Button>
                ) : null}
              </div>

              <div className="mx-1 mb-1.5 flex flex-wrap items-center gap-1">
                {REPORT_FILTERS.map((option) => {
                  const active = filter === option.value
                  return (
                    <TapTarget
                      key={option.value}
                      type="button"
                      onClick={() => {
                        setFilter(option.value)
                        setExpandedKey(null)
                      }}
                      aria-pressed={active}
                      className={`rounded-md border border-stroke-default px-2 py-0.5 text-size-caption transition ${
                        active
                          ? 'border-stroke-default bg-master-soft-3 text-master-ink'
                          : 'border-stroke-default bg-master-surface text-master-ink-muted hover:text-master-ink'
                      }`}
                    >
                      {option.label}
                      <span className="ml-1 text-master-ink-faint tabular-nums">
                        {filterCounts[option.value]}
                      </span>
                    </TapTarget>
                  )
                })}
                {batchTargets.length > 0 || batchFollowupTargets.length > 0 ? (
                  <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
                    {batchTargets.length > 0 && batchFollowupTargets.length > 0 ? (
                      <Button
                        variant="bare"
                        type="button"
                        size="2xs"
                        disabled={
                          autoHandling ||
                          batchExecuting ||
                          batchFollowupExecuting ||
                          requestingId !== null
                        }
                        onClick={() => void handleAllPending()}
                        className="gap-1 border border-stroke-default bg-master-soft-3 px-2 text-size-caption text-master-ink hover:bg-master-soft disabled:opacity-45"
                      >
                        {autoHandling ? (
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                        ) : null}
                        {autoHandling
                          ? '正在一键处理…'
                          : `一键处理待办 ${batchTargets.length + batchFollowupTargets.length}`}
                      </Button>
                    ) : null}
                    {batchTargets.length > 0 ? (
                      <Button
                        variant="bare"
                        type="button"
                        size="2xs"
                        disabled={batchExecuting || autoHandling}
                        onClick={() => void executeBatch()}
                        className="gap-1 border border-stroke-default px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink disabled:opacity-45"
                      >
                        {batchExecuting ? (
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                        ) : null}
                        {batchExecuting
                          ? '正在批量交给总管…'
                          : `批量交给总管 ${batchTargets.length}`}
                      </Button>
                    ) : null}
                    {batchFollowupTargets.length > 0 ? (
                      <Button
                        variant="bare"
                        type="button"
                        size="2xs"
                        disabled={batchFollowupExecuting || requestingId !== null || autoHandling}
                        onClick={() => void executeBatchFollowup()}
                        className="gap-1 border border-stroke-default px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink disabled:opacity-45"
                      >
                        {batchFollowupExecuting ? (
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                        ) : null}
                        {batchFollowupExecuting
                          ? '正在批量支招…'
                          : `批量支招 ${batchFollowupTargets.length}`}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {handleAllSummary ? (
                <div
                  role="status"
                  className="mx-1 mb-1.5 rounded-md border border-stroke-default bg-master-soft px-2 py-1.5 text-size-caption leading-5 text-master-ink-subtle"
                >
                  {handleAllSummary}
                </div>
              ) : null}

              {suggestingByReport.size > 0 ? (
                <div
                  role="status"
                  className="mx-1 mb-1.5 flex items-start gap-1.5 rounded-md border border-stroke-default bg-master-soft px-2 py-1.5 text-size-caption leading-5 text-master-ink-subtle"
                >
                  <Loader2
                    className="mt-0.5 h-3 w-3 shrink-0 animate-spin text-master-ink-muted"
                    aria-hidden
                  />
                  <span>
                    {`总管正在为 ${suggestingByReport.size} 条汇报支招，想好后会自动刷新并生成「总管跟进」建议。`}
                  </span>
                </div>
              ) : null}

              {batchReceipt ? (
                <div className="mx-1 mb-1.5 rounded-md border border-stroke-default bg-master-soft px-2 py-1.5 text-size-caption">
                  <div className="flex items-start justify-between gap-2">
                    <span className="min-w-0 flex-1 break-words font-medium leading-5 text-master-ink">
                      {`批量回执 · ${batchReceipt.summary}`}
                    </span>
                    <TapTarget
                      type="button"
                      onClick={() => setBatchReceipt(null)}
                      aria-label="收起批量回执"
                      className="shrink-0 rounded-md px-1 text-master-ink-faint transition-colors hover:text-master-ink"
                    >
                      收起
                    </TapTarget>
                  </div>
                  <ul className="mt-1 max-h-28 space-y-0.5 overflow-y-auto">
                    {batchReceipt.items.map((line, index) => (
                      <li
                        key={`${line.reportId}-${index}`}
                        className="flex items-start gap-1 leading-5"
                      >
                        <span
                          className={`shrink-0 ${
                            line.queued ? 'text-master-green' : 'text-master-red'
                          }`}
                        >
                          {line.queued ? '已排队' : '跳过'}
                        </span>
                        <span className="min-w-0 flex-1 break-words text-master-ink-subtle">
                          {line.queued
                            ? line.title
                            : `${line.title}：${reportBatchSkipReasonLabel(line.reason)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {followupReceipt ? (
                <div className="mx-1 mb-1.5 rounded-md border border-stroke-default bg-master-soft px-2 py-1.5 text-size-caption">
                  <div className="flex items-start justify-between gap-2">
                    <span className="min-w-0 flex-1 break-words font-medium leading-5 text-master-ink">
                      {`支招回执 · ${followupReceipt.summary}`}
                    </span>
                    <TapTarget
                      type="button"
                      onClick={() => setFollowupReceipt(null)}
                      aria-label="收起支招回执"
                      className="shrink-0 rounded-md px-1 text-master-ink-faint transition-colors hover:text-master-ink"
                    >
                      收起
                    </TapTarget>
                  </div>
                  <ul className="mt-1 max-h-28 space-y-0.5 overflow-y-auto">
                    {followupReceipt.items.map((line, index) => (
                      <li
                        key={`${line.reportId}-${index}`}
                        className="flex items-start gap-1 leading-5"
                      >
                        <span
                          className={`shrink-0 ${
                            line.queued ? 'text-master-green' : 'text-master-red'
                          }`}
                        >
                          {line.queued ? '已排队' : '跳过'}
                        </span>
                        <span className="min-w-0 flex-1 break-words text-master-ink-subtle">
                          {line.queued
                            ? line.title
                            : `${line.title}：${reportBatchSkipReasonLabel(line.reason)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {digest.total === 0 ? (
                <div className="px-3 py-5 text-center">
                  <p className="text-label leading-5 text-master-ink-muted">
                    {trimmedSearch
                      ? `没有找到匹配「${trimmedSearch}」的值班汇报，换个关键词，或加载更早的历史再找找。`
                      : '这个筛选下没有值班汇报，切回「全部」看看。'}
                  </p>
                  {trimmedSearch ? (
                    <Button
                      variant="bare"
                      type="button"
                      size="2xs"
                      onClick={() => {
                        setSearch('')
                        setExpandedKey(null)
                      }}
                      className="mt-1.5 border border-stroke-default px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
                    >
                      清空搜索
                    </Button>
                  ) : filter !== 'all' ? (
                    <Button
                      variant="bare"
                      type="button"
                      size="2xs"
                      onClick={() => {
                        setFilter('all')
                        setExpandedKey(null)
                      }}
                      className="mt-1.5 border border-stroke-default px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
                    >
                      切回「全部」
                    </Button>
                  ) : null}
                </div>
              ) : (
                <ul className="space-y-1">
                  {digest.groups.map((group) => {
                    const expanded = expandedKey === group.key
                    const recent = group.items.slice(0, expanded ? expandedLimit : 0)
                    return (
                      <li key={group.key} className="rounded-md border border-stroke-subtle">
                        <TapTarget
                          type="button"
                          onClick={() => {
                            if (expanded) {
                              setExpandedKey(null)
                            } else {
                              setExpandedKey(group.key)
                              setExpandedLimit(REPORT_GROUP_PAGE_SIZE)
                            }
                          }}
                          aria-expanded={expanded}
                          className="w-full rounded-md px-2 py-1.5 text-left transition-colors hover:bg-master-soft"
                        >
                          <div className="flex items-center gap-1.5">
                            {expanded ? (
                              <ChevronDown
                                className="h-3 w-3 shrink-0 text-master-ink-faint"
                                aria-hidden
                              />
                            ) : (
                              <ChevronRight
                                className="h-3 w-3 shrink-0 text-master-ink-faint"
                                aria-hidden
                              />
                            )}
                            <span className="min-w-0 flex-1 truncate text-label font-medium text-master-ink">
                              <ReportHighlightedText text={group.title} query={trimmedSearch} />
                            </span>
                            <span className="shrink-0 rounded-md bg-master-soft-3 px-1.5 py-0.5 text-size-badge text-master-ink-subtle">
                              {reportKindLabel(group.kind)}
                            </span>
                          </div>
                          <p className="mt-1 pl-5 text-size-caption tabular-nums text-master-ink-subtle">
                            今日 {group.todayTotal} 轮
                            {group.todayFailed > 0 ? ` · 没跑成 ${group.todayFailed}` : ''} · 累计{' '}
                            {group.total} 轮
                          </p>
                          <div className="mt-1 flex items-start gap-1.5 pl-5 text-size-caption">
                            <span
                              className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-md ${reportDotClass(group.latestOk)}`}
                              aria-hidden
                            />
                            <p className="min-w-0 flex-1 break-words leading-5 text-master-ink-subtle">
                              <ReportHighlightedText
                                text={group.latestSummary}
                                query={trimmedSearch}
                              />
                            </p>
                          </div>
                        </TapTarget>
                        {expanded && recent.length > 0 ? (
                          <ul className="mx-2 border-t border-stroke-subtle px-1 pt-0.5">
                            {recent.map((item) => (
                              <ReportItemRow
                                key={item.id}
                                item={item}
                                executing={executingId === item.id}
                                executed={executedIds.has(item.id)}
                                liveExecuting={executingByReport.get(item.id) ?? null}
                                liveSuggesting={suggestingByReport.get(item.id) ?? null}
                                failedExecution={failedExecutions.get(item.id) ?? null}
                                attempts={reportExecutionAttempts(item.id, items)}
                                requesting={requestingId === item.id}
                                query={trimmedSearch}
                                suggested={suggestedIds.has(item.id)}
                                resolved={resolvedIds.has(item.id)}
                                onExecute={executeReport}
                                onRequestFollowup={requestFollowup}
                                onCopyReport={(target) => void copyReport(target)}
                              />
                            ))}
                          </ul>
                        ) : null}
                        {expanded && recent.length < group.items.length ? (
                          <div className="mx-2 border-t border-stroke-subtle px-1 py-1">
                            <Button
                              variant="bare"
                              type="button"
                              size="2xs"
                              onClick={() =>
                                setExpandedLimit(
                                  nextReportGroupLimit(expandedLimit, group.items.length),
                                )
                              }
                              className="px-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
                            >
                              {`再显示更多（还有 ${group.items.length - recent.length} 条）`}
                            </Button>
                          </div>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              )}

              <div className="mt-2 flex items-center justify-between gap-2 border-t border-stroke-subtle px-1 pt-2">
                <span className="text-size-caption text-master-ink-faint">
                  {hasMoreReports
                    ? filter === 'all'
                      ? `已展示最近 ${items.length} 条 / 共 ${total} 条`
                      : `当前筛选 ${filteredItems.length} 条 · 已展示最近 ${items.length} 条 / 共 ${total} 条`
                    : filter === 'all'
                      ? `共 ${items.length} 条`
                      : `当前筛选 ${filteredItems.length} 条 · 共最近 ${items.length} 条`}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  {hasMoreReports ? (
                    <Button
                      variant="bare"
                      type="button"
                      size="2xs"
                      disabled={reportsQuery.isFetching}
                      onClick={() => setReportLimit(nextReportLimit(reportLimit))}
                      className="gap-1 px-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink disabled:opacity-45"
                    >
                      {reportsQuery.isFetching ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                      ) : null}
                      {reportsQuery.isFetching
                        ? '正在加载更早…'
                        : `加载更早（还有 ${Math.max(0, total - items.length)} 条）`}
                    </Button>
                  ) : null}
                  <Button
                    variant="bare"
                    type="button"
                    size="2xs"
                    onClick={openFullHistory}
                    className="px-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
                  >
                    打开完整记录
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}
