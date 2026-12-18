// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」值班汇报抽屉（2026-12-17，对齐 Web 的 MasterReportInbox）。
 *
 * 7×24 常驻和定时任务每轮结果都落在 `master-notify` 会话里；本抽屉把同样一批
 * 回报按「今日汇总 + 任务分组」摊开，支持全部已读与一键跳去完整记录。
 * 分组统计走 `@ihui/shared` 的 `buildReportDigest`，不在这里另写一套口径。
 */
import { useEffect, useMemo, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { CheckCheck, ChevronDown, ChevronRight, Copy, Inbox, RefreshCw } from 'lucide-react-native'
import {
  REPORT_BATCH_EXECUTION_LIMIT,
  REPORT_FILTERS,
  REPORT_FOLLOWUP_BATCH_LIMIT,
  REPORT_GROUP_PAGE_SIZE,
  REPORT_INBOX_TITLE,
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
  pendingExecutableReports,
  pendingFollowupReports,
  reportBatchSkipReasonLabel,
  reportExecutionAttempts,
  reportFilterCounts,
  reportHandleAllSummary,
  reportHighlightSegments,
  reportKindLabel,
  reportStatusLabel,
  resolvedOriginalReportIds,
  showsReportDetail,
  suggestedReportIds,
  suggestingReportIds,
  successfullyExecutedReportIds,
  type MasterReportExecuting,
  type MasterReportExecutionAttempt,
  type MasterReportExecutionBudget,
  type MasterReportItem,
  type MasterReportSuggesting,
  type ReportFilter,
} from '@ihui/shared/master'
import { FONT_WEIGHTS, ICON_SIZES, rnSpacing } from '@ihui/design-tokens'
import { CloseButton, Button, OptionChip, Tappable } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { SearchInput } from '../../components/SearchInput'
import type { createMasterStyles } from './master-styles'
import type {
  MasterReportBatchExecuteOutcome,
  MasterReportBatchFollowupOutcome,
} from './use-master-reports'
import { formatRunTime } from './master-org-meta'
import { ErrorState } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'

interface BatchReceiptState {
  summary: string
  items: { reportId: string; title: string; queued: boolean; reason?: string }[]
}

function ReportHighlightedText({
  text,
  query,
  highlightStyle,
}: {
  text: string
  query: string
  highlightStyle: ReturnType<typeof createMasterStyles>['reportHighlight']
}) {
  const segments = reportHighlightSegments(text, query)
  if (segments.length <= 1 && !segments[0]?.match) return <>{text}</>
  return (
    <>
      {segments.map((segment, index) =>
        segment.match ? (
          <Text key={`${index}-${segment.text}`} style={highlightStyle}>
            {segment.text}
          </Text>
        ) : (
          <Text key={`${index}-${segment.text}`}>{segment.text}</Text>
        ),
      )}
    </>
  )
}

export function MasterReportsSheet({
  open,
  onClose,
  styles,
  tk,
  items,
  total = 0,
  hasMore = false,
  loadingMore = false,
  unread,
  execution = null,
  executing = [],
  suggesting = [],
  loading = false,
  refreshing = false,
  marking = false,
  executingId = null,
  followupId = null,
  batchExecuting = false,
  batchFollowupExecuting = false,
  errorText = '',
  onRefresh,
  onMarkAllRead,
  onExecute,
  onExecuteBatch,
  onRequestFollowup,
  onRequestFollowups,
  onCopyBriefing,
  onCopyReport,
  colorScheme = 'light',
  onLoadMore,
  onOpenHistory,
  titleLabel = REPORT_INBOX_TITLE,
}: {
  open: boolean
  onClose: () => void
  styles: ReturnType<typeof createMasterStyles>
  tk: AppThemeTokens
  colorScheme?: 'light' | 'dark'
  items: MasterReportItem[]
  total?: number
  hasMore?: boolean
  loadingMore?: boolean
  unread: number
  execution?: MasterReportExecutionBudget | null
  executing?: MasterReportExecuting[]
  suggesting?: MasterReportSuggesting[]
  loading?: boolean
  refreshing?: boolean
  marking?: boolean
  executingId?: string | null
  followupId?: string | null
  batchExecuting?: boolean
  batchFollowupExecuting?: boolean
  errorText?: string
  onRefresh?: () => void
  onMarkAllRead?: () => Promise<boolean>
  onExecute?: (reportId: string) => Promise<{ ok: boolean; message: string }>
  onExecuteBatch?: (reportIds: string[]) => Promise<MasterReportBatchExecuteOutcome>
  onRequestFollowup?: (reportId: string) => Promise<{ ok: boolean; message: string }>
  onRequestFollowups?: (reportIds: string[]) => Promise<MasterReportBatchFollowupOutcome>
  onCopyBriefing?: (text: string) => boolean | Promise<boolean>
  onCopyReport?: (text: string) => boolean | Promise<boolean>
  onLoadMore?: () => void
  onOpenHistory?: () => void
  titleLabel?: string
}) {
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [expandedLimit, setExpandedLimit] = useState(REPORT_GROUP_PAGE_SIZE)
  const [filter, setFilter] = useState<ReportFilter>('all')
  const [search, setSearch] = useState('')
  const [executeNotice, setExecuteNotice] = useState<{ ok: boolean; text: string } | null>(null)
  const [autoHandling, setAutoHandling] = useState(false)
  const [batchReceipt, setBatchReceipt] = useState<BatchReceiptState | null>(null)
  const [followupReceipt, setFollowupReceipt] = useState<BatchReceiptState | null>(null)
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
  const executedIds = useMemo(() => successfullyExecutedReportIds(items), [items])
  const resolvedIds = useMemo(() => resolvedOriginalReportIds(items), [items])
  const failedExecutions = useMemo(() => latestFailedExecutionByReportIds(items), [items])
  const executingByReport = useMemo(
    () => new Map(executing.map((entry) => [entry.reportId, entry])),
    [executing],
  )
  const suggestingByReport = useMemo(
    () => new Map(suggesting.map((entry) => [entry.reportId, entry])),
    [suggesting],
  )
  const suggestingIds = useMemo(() => suggestingReportIds(suggesting), [suggesting])
  const batchLimit = Math.max(
    0,
    Math.min(REPORT_BATCH_EXECUTION_LIMIT, execution?.remaining ?? REPORT_BATCH_EXECUTION_LIMIT),
  )
  const batchTargets = useMemo(
    () => pendingExecutableReports(items, new Set(executingByReport.keys())).slice(0, batchLimit),
    [items, executingByReport, batchLimit],
  )
  const suggestedIds = useMemo(() => suggestedReportIds(items), [items])
  const batchFollowupTargets = useMemo(
    () => pendingFollowupReports(items, suggestingIds).slice(0, REPORT_FOLLOWUP_BATCH_LIMIT),
    [items, suggestingIds],
  )
  // 搜索时自动展开第一组命中的班组，搜到就能直接看命中明细，不用再点一次。
  useEffect(() => {
    if (!open || !trimmedSearch) return
    setExpandedKey(digest.groups[0]?.key ?? null)
    setExpandedLimit(REPORT_GROUP_PAGE_SIZE)
  }, [open, trimmedSearch, digest.groups])
  useEffect(() => {
    if (!open) {
      setBatchReceipt(null)
      setFollowupReceipt(null)
      setSearch('')
    }
  }, [open])
  if (!open) return null

  const handleExecute = async (item: MasterReportItem) => {
    if (!onExecute || executingId || executedIds.has(item.id)) return
    setExecuteNotice(null)
    const result = await onExecute(item.id)
    setExecuteNotice({ ok: result.ok, text: result.message })
  }

  const handleExecuteBatch = async () => {
    if (!onExecuteBatch || autoHandling || batchExecuting || batchTargets.length === 0) return
    setExecuteNotice(null)
    setBatchReceipt(null)
    const titles = new Map(batchTargets.map((item) => [item.id, item.title]))
    const outcome = await onExecuteBatch(batchTargets.map((item) => item.id))
    setExecuteNotice({ ok: outcome.ok, text: outcome.message })
    if (outcome.result) {
      setBatchReceipt({
        summary: outcome.message,
        items: (outcome.result.results ?? []).map((entry) => ({
          reportId: entry.reportId,
          title: titles.get(entry.reportId) ?? entry.reportId,
          queued: entry.queued,
          reason: entry.reason,
        })),
      })
    }
  }

  const handleFollowupBatch = async () => {
    if (
      !onRequestFollowups ||
      autoHandling ||
      batchFollowupExecuting ||
      followupId !== null ||
      batchFollowupTargets.length === 0
    ) {
      return
    }
    setExecuteNotice(null)
    setFollowupReceipt(null)
    const titles = new Map(batchFollowupTargets.map((item) => [item.id, item.title]))
    const outcome = await onRequestFollowups(batchFollowupTargets.map((item) => item.id))
    setExecuteNotice({ ok: outcome.ok, text: outcome.message })
    if (outcome.result) {
      setFollowupReceipt({
        summary: outcome.message,
        items: (outcome.result.results ?? []).map((entry) => ({
          reportId: entry.reportId,
          title: titles.get(entry.reportId) ?? entry.reportId,
          queued: entry.queued,
          reason: entry.reason,
        })),
      })
    }
  }

  const handleAllPending = async () => {
    if (
      !onExecuteBatch ||
      !onRequestFollowups ||
      autoHandling ||
      batchExecuting ||
      batchFollowupExecuting ||
      followupId !== null ||
      batchTargets.length === 0 ||
      batchFollowupTargets.length === 0
    ) {
      return
    }
    const execTargets = batchTargets
    const followupTargets = batchFollowupTargets
    setAutoHandling(true)
    setExecuteNotice(null)
    setBatchReceipt(null)
    setFollowupReceipt(null)
    try {
      const execTitles = new Map(execTargets.map((item) => [item.id, item.title]))
      const execOutcome = await onExecuteBatch(execTargets.map((item) => item.id))
      if (execOutcome.result) {
        setBatchReceipt({
          summary: execOutcome.message,
          items: (execOutcome.result.results ?? []).map((entry) => ({
            reportId: entry.reportId,
            title: execTitles.get(entry.reportId) ?? entry.reportId,
            queued: entry.queued,
            reason: entry.reason,
          })),
        })
      }
      const followupTitles = new Map(followupTargets.map((item) => [item.id, item.title]))
      const followupOutcome = await onRequestFollowups(followupTargets.map((item) => item.id))
      if (followupOutcome.result) {
        setFollowupReceipt({
          summary: followupOutcome.message,
          items: (followupOutcome.result.results ?? []).map((entry) => ({
            reportId: entry.reportId,
            title: followupTitles.get(entry.reportId) ?? entry.reportId,
            queued: entry.queued,
            reason: entry.reason,
          })),
        })
      }
      const summary = reportHandleAllSummary({
        execute: execOutcome.result,
        followup: followupOutcome.result,
      })
      setExecuteNotice({ ok: execOutcome.ok && followupOutcome.ok, text: summary })
    } finally {
      setAutoHandling(false)
    }
  }

  const handleRequestFollowup = async (item: MasterReportItem) => {
    if (
      !onRequestFollowup ||
      followupId ||
      suggestedIds.has(item.id) ||
      suggestingIds.has(item.id) ||
      !canRequestReportFollowup(item)
    ) {
      return
    }
    setExecuteNotice(null)
    const result = await onRequestFollowup(item.id)
    setExecuteNotice({ ok: result.ok, text: result.message })
  }

  const hasItems = fullDigest.total > 0
  const totalCount = Math.max(total, fullDigest.total)
  const partial = totalCount > fullDigest.total
  const chipPalette = {
    activeBg: tk.brand.cta,
    activeBorder: tk.stroke.selected,
    activeText: tk.brand.ctaForeground,
    activeWeight: FONT_WEIGHTS.semibold,
    inactiveBg: 'transparent',
    inactiveBorder: tk.stroke.default,
    inactiveText: tk.text.secondary,
    inactiveWeight: FONT_WEIGHTS.regular,
  }
  const handleCopyBriefing = async () => {
    if (!onCopyBriefing || items.length === 0) return
    const text = buildReportBriefing(items, new Date(), { execution, total: totalCount })
    try {
      const ok = await onCopyBriefing(text)
      setExecuteNotice(
        ok
          ? { ok: true, text: '今日简报已复制，可以直接粘贴到微信、飞书或日报里。' }
          : { ok: false, text: '没复制成，请稍后再试或打开完整记录手动复制。' },
      )
    } catch {
      setExecuteNotice({ ok: false, text: '没复制成，请稍后再试或打开完整记录手动复制。' })
    }
  }

  const handleCopyReport = async (item: MasterReportItem) => {
    if (!onCopyReport) return
    const text = buildReportShareText(item)
    try {
      const ok = await onCopyReport(text)
      setExecuteNotice(
        ok
          ? { ok: true, text: '这条汇报已复制，可以直接粘贴发给同事或贴进工单里。' }
          : { ok: false, text: '没复制成，请稍后再试或打开完整记录手动复制。' },
      )
    } catch {
      setExecuteNotice({ ok: false, text: '没复制成，请稍后再试或打开完整记录手动复制。' })
    }
  }

  const openHistory = () => {
    if (unread > 0) void onMarkAllRead?.()
    onClose()
    onOpenHistory?.()
  }

  return (
    <>
      <Tappable
        style={styles.sheetBackdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="关闭值班汇报"
      />
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: rnSpacing['xs-loose'],
              flex: 1,
            }}
          >
            <Inbox size={ICON_SIZES.md} color={tk.text.secondary} />
            <Text style={styles.sheetTitle}>{titleLabel}</Text>
            {unread > 0 ? (
              <View style={styles.moreRowBadge}>
                <Text style={styles.moreRowBadgeText}>{unread > 99 ? '99+' : String(unread)}</Text>
              </View>
            ) : null}
          </View>
          {onCopyBriefing && hasItems ? (
            <Tappable
              style={styles.headerAction}
              onPress={() => void handleCopyBriefing()}
              accessibilityRole="button"
              accessibilityLabel="复制简报"
            >
              <Copy size={ICON_SIZES.md} color={tk.text.secondary} />
              <Text style={styles.headerActionText}>复制</Text>
            </Tappable>
          ) : null}
          {onRefresh ? (
            <Button
              variant="icon-muted"
              size="icon-sm"
              onPress={onRefresh}
              disabled={loading || refreshing}
              accessibilityLabel="刷新值班汇报"
            >
              <RefreshCw size={ICON_SIZES.md} color={tk.text.secondary} />
            </Button>
          ) : null}
          <CloseButton onPress={onClose} accessibilityLabel="关闭" />
        </View>

        {errorText ? (
          hasItems ? (
            <ErrorToast message={`读取失败：${errorText}`} />
          ) : (
            <ErrorState
              message={`读取失败：${errorText}`}
              onRetry={onRefresh}
              retryLabel="重试"
              colorScheme={colorScheme}
              dense
            />
          )
        ) : null}
        {executeNotice && executeNotice.ok ? (
          <Text style={[styles.reportExecuteNotice, styles.reportExecuteNoticeOk]}>
            {executeNotice.text}
          </Text>
        ) : null}
        {executeNotice && !executeNotice.ok ? <ErrorToast message={executeNotice.text} /> : null}
        {!errorText && loading && !hasItems ? (
          <Text style={styles.reportBodyHint}>正在读取…</Text>
        ) : null}
        {!errorText && !loading && !hasItems ? (
          <Text style={styles.reportBodyHint}>
            还没有值班回报。开启 7×24 常驻或定时任务后，每一轮结果都会记在这里。
          </Text>
        ) : null}

        {hasItems ? (
          <>
            <View style={styles.reportSummary}>
              <Text style={styles.reportSummaryStrong}>
                {partial
                  ? `最近 ${fullDigest.total} 条里今日 ${fullDigest.todayTotal} 轮`
                  : `今日 ${fullDigest.todayTotal} 轮`}
              </Text>
              <Text style={styles.reportSummaryText}>{`成功 ${fullDigest.todayOk}`}</Text>
              {/* error-presentation-exempt: 报告摘要中的今日未跑成轮数统计，属于统计数值而非请求提示 */}
              <Text
                style={
                  fullDigest.todayFailed > 0 ? styles.reportSummaryDanger : styles.reportSummaryText
                }
              >
                {`没跑成 ${fullDigest.todayFailed}`}
              </Text>
              <Text style={styles.reportSummaryText}>{`累计 ${totalCount} 条`}</Text>
              {execution ? (
                <Text style={styles.reportSummaryText}>
                  {`今日执行剩余 ${execution.remaining}/${execution.dailyLimit}`}
                </Text>
              ) : null}
            </View>

            <View style={{ paddingHorizontal: rnSpacing.md, paddingBottom: rnSpacing.xs }}>
              <SearchInput
                value={search}
                onChangeText={setSearch}
                placeholder="搜索汇报，多个关键词用空格分隔"
                accessibilityLabel="搜索值班汇报"
                voiceEnabled={false}
                colorScheme={colorScheme}
              />
            </View>

            <View style={styles.reportFilterRow}>
              {REPORT_FILTERS.map((option) => {
                const count = filterCounts[option.value]
                return (
                  <OptionChip
                    key={option.value}
                    selected={filter === option.value}
                    role="radio"
                    onPress={() => {
                      setFilter(option.value)
                      setExpandedKey(null)
                    }}
                    accessibilityLabel={`${option.label}，${count} 条`}
                    label={`${option.label} ${count}`}
                    variant="outline"
                    palette={chipPalette}
                  />
                )
              })}
              {batchTargets.length > 0 && batchFollowupTargets.length > 0 ? (
                <Button
                  variant="outline"
                  size="mini"
                  style={
                    autoHandling || batchExecuting || batchFollowupExecuting || followupId !== null
                      ? styles.reportActionDisabled
                      : undefined
                  }
                  onPress={() => void handleAllPending()}
                  disabled={
                    autoHandling ||
                    batchExecuting ||
                    batchFollowupExecuting ||
                    followupId !== null ||
                    !onExecuteBatch ||
                    !onRequestFollowups
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`一键处理待办 ${batchTargets.length + batchFollowupTargets.length} 条`}
                >
                  {autoHandling
                    ? '正在一键处理…'
                    : `一键处理待办 ${batchTargets.length + batchFollowupTargets.length}`}
                </Button>
              ) : null}
              {batchTargets.length > 0 ? (
                <Button
                  variant="outline"
                  size="mini"
                  style={batchExecuting || autoHandling ? styles.reportActionDisabled : undefined}
                  onPress={() => void handleExecuteBatch()}
                  disabled={batchExecuting || autoHandling || !onExecuteBatch}
                  accessibilityRole="button"
                  accessibilityLabel={`批量交给总管 ${batchTargets.length} 条`}
                >
                  {batchExecuting ? '正在批量交给总管…' : `批量交给总管 ${batchTargets.length}`}
                </Button>
              ) : null}
              {batchFollowupTargets.length > 0 ? (
                <Button
                  variant="outline"
                  size="mini"
                  style={
                    batchFollowupExecuting || followupId !== null || autoHandling
                      ? styles.reportActionDisabled
                      : undefined
                  }
                  onPress={() => void handleFollowupBatch()}
                  disabled={
                    batchFollowupExecuting ||
                    followupId !== null ||
                    autoHandling ||
                    !onRequestFollowups
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`批量支招 ${batchFollowupTargets.length} 条`}
                >
                  {batchFollowupExecuting
                    ? '正在批量支招…'
                    : `批量支招 ${batchFollowupTargets.length}`}
                </Button>
              ) : null}
            </View>

            {suggestingByReport.size > 0 ? (
              <View style={styles.reportSuggestingNotice}>
                <Text style={styles.reportSuggestingText} accessibilityRole="text">
                  {`总管正在为 ${suggestingByReport.size} 条汇报支招，想好后会自动刷新并生成「总管跟进」建议。`}
                </Text>
              </View>
            ) : null}

            {batchReceipt ? (
              <View style={styles.reportBatchNotice}>
                <View style={styles.reportBatchNoticeHead}>
                  <Text style={styles.reportBatchNoticeTitle}>
                    {`批量回执 · ${batchReceipt.summary}`}
                  </Text>
                  <Tappable
                    style={styles.reportBatchNoticeClose}
                    onPress={() => setBatchReceipt(null)}
                    accessibilityRole="button"
                    accessibilityLabel="收起批量回执"
                  >
                    <Text style={styles.reportBatchNoticeCloseText}>收起</Text>
                  </Tappable>
                </View>
                <ScrollView style={styles.reportBatchReceiptScroll}>
                  {batchReceipt.items.map((line, index) => (
                    <Text key={`${line.reportId}-${index}`} style={styles.reportBatchNoticeLine}>
                      <Text
                        style={
                          line.queued ? styles.reportItemStatusOk : styles.reportItemStatusDanger
                        }
                      >
                        {line.queued ? '已排队' : '跳过'}
                      </Text>
                      {line.queued
                        ? ` ${line.title}`
                        : ` ${line.title}：${reportBatchSkipReasonLabel(line.reason)}`}
                    </Text>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {followupReceipt ? (
              <View style={styles.reportBatchNotice}>
                <View style={styles.reportBatchNoticeHead}>
                  <Text style={styles.reportBatchNoticeTitle}>
                    {`支招回执 · ${followupReceipt.summary}`}
                  </Text>
                  <Tappable
                    style={styles.reportBatchNoticeClose}
                    onPress={() => setFollowupReceipt(null)}
                    accessibilityRole="button"
                    accessibilityLabel="收起支招回执"
                  >
                    <Text style={styles.reportBatchNoticeCloseText}>收起</Text>
                  </Tappable>
                </View>
                <ScrollView style={styles.reportBatchReceiptScroll}>
                  {followupReceipt.items.map((line, index) => (
                    <Text key={`${line.reportId}-${index}`} style={styles.reportBatchNoticeLine}>
                      <Text
                        style={
                          line.queued ? styles.reportItemStatusOk : styles.reportItemStatusDanger
                        }
                      >
                        {line.queued ? '已排队' : '跳过'}
                      </Text>
                      {line.queued
                        ? ` ${line.title}`
                        : ` ${line.title}：${reportBatchSkipReasonLabel(line.reason)}`}
                    </Text>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {digest.total === 0 ? (
              <View style={styles.reportFilterEmptyBox}>
                <Text style={styles.reportFilterEmpty}>
                  {trimmedSearch
                    ? `没有找到匹配「${trimmedSearch}」的值班汇报，换个关键词，或加载更早的历史再找找。`
                    : '这个筛选下没有值班汇报，切回「全部」看看。'}
                </Text>
                {trimmedSearch ? (
                  <Button
                    variant="outline"
                    size="mini"
                    onPress={() => {
                      setSearch('')
                      setExpandedKey(null)
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="清空搜索"
                  >
                    清空搜索
                  </Button>
                ) : filter !== 'all' ? (
                  <Button
                    variant="outline"
                    size="mini"
                    onPress={() => {
                      setFilter('all')
                      setExpandedKey(null)
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="切回全部"
                  >
                    切回「全部」
                  </Button>
                ) : null}
              </View>
            ) : (
              <ScrollView
                style={styles.reportList}
                contentContainerStyle={styles.reportListContent}
              >
                {digest.groups.map((group) => {
                  const expanded = expandedKey === group.key
                  const recent = group.items.slice(0, expanded ? expandedLimit : 0)
                  return (
                    <View key={group.key} style={styles.reportGroup}>
                      <Tappable
                        style={styles.reportGroupHead}
                        onPress={() => {
                          if (expanded) {
                            setExpandedKey(null)
                          } else {
                            setExpandedKey(group.key)
                            setExpandedLimit(REPORT_GROUP_PAGE_SIZE)
                          }
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={group.title}
                        accessibilityState={{ expanded }}
                      >
                        <View style={styles.reportGroupTitleRow}>
                          {expanded ? (
                            <ChevronDown size={ICON_SIZES.sm} color={tk.text.secondary} />
                          ) : (
                            <ChevronRight size={ICON_SIZES.sm} color={tk.text.secondary} />
                          )}
                          <Text style={styles.reportGroupTitle} numberOfLines={1}>
                            <ReportHighlightedText
                              text={group.title}
                              query={trimmedSearch}
                              highlightStyle={styles.reportHighlight}
                            />
                          </Text>
                          <Text style={styles.reportGroupKind}>{reportKindLabel(group.kind)}</Text>
                        </View>
                        {/* error-presentation-exempt: 报告分组中的今日未跑成轮数统计，属于统计数值而非请求提示 */}
                        <Text style={styles.reportGroupMeta}>
                          {`今日 ${group.todayTotal} 轮${
                            group.todayFailed > 0 ? ` · 没跑成 ${group.todayFailed}` : ''
                          } · 累计 ${group.total} 轮`}
                        </Text>
                        <View style={styles.reportLatestRow}>
                          <View
                            style={[
                              styles.reportDot,
                              group.latestOk ? styles.reportDotOk : styles.reportDotDanger,
                            ]}
                          />
                          <Text style={styles.reportLatestText}>
                            <ReportHighlightedText
                              text={group.latestSummary}
                              query={trimmedSearch}
                              highlightStyle={styles.reportHighlight}
                            />
                          </Text>
                        </View>
                      </Tappable>
                      {expanded && recent.length > 0 ? (
                        <View style={styles.reportItems}>
                          {recent.map((item) => {
                            const executed = executedIds.has(item.id)
                            const liveExecution = executingByReport.get(item.id) ?? null
                            const liveRunning = Boolean(liveExecution) && !executed
                            const running = executingId === item.id || liveRunning
                            const liveSuggesting = suggestingByReport.get(item.id) ?? null
                            const suggested = suggestedIds.has(item.id)
                            const liveSuggestingRunning = Boolean(liveSuggesting) && !suggested
                            const followupBusy =
                              followupId !== null ||
                              liveSuggestingRunning ||
                              suggestedIds.has(item.id) ||
                              suggestingIds.has(item.id)
                            const suggestionElapsed = liveSuggestingRunning
                              ? executionElapsedLabel(liveSuggesting?.startedAt)
                              : ''
                            const failedExecution = failedExecutions.get(item.id) ?? null
                            const failedReason =
                              !running && !executed && failedExecution
                                ? executionFailureReason(failedExecution)
                                : ''
                            const elapsed = liveRunning
                              ? executionElapsedLabel(liveExecution?.startedAt)
                              : ''
                            const attempts: MasterReportExecutionAttempt[] = isExecutableReport(
                              item,
                            )
                              ? reportExecutionAttempts(item.id, items)
                              : []
                            return (
                              <View key={item.id} style={styles.reportItem}>
                                <View style={styles.reportItemHead}>
                                  <Text
                                    style={
                                      item.ok
                                        ? styles.reportItemStatusOk
                                        : styles.reportItemStatusDanger
                                    }
                                  >
                                    {reportStatusLabel(item.ok)}
                                  </Text>
                                  <Text style={styles.reportItemTime}>
                                    {formatRunTime(item.created_at)}
                                  </Text>
                                </View>
                                <Text style={styles.reportItemSummary}>
                                  <ReportHighlightedText
                                    text={item.summary}
                                    query={trimmedSearch}
                                    highlightStyle={styles.reportHighlight}
                                  />
                                </Text>
                                {resolvedIds.has(item.id) ? (
                                  <Text style={styles.reportItemSummary}>
                                    总管跟进建议已执行成功，这条已跟进解决。
                                  </Text>
                                ) : null}
                                {showsReportDetail(item) && item.detail ? (
                                  <Text style={styles.reportItemSummary}>
                                    <ReportHighlightedText
                                      text={item.detail}
                                      query={trimmedSearch}
                                      highlightStyle={styles.reportHighlight}
                                    />
                                  </Text>
                                ) : null}
                                {isExecutableReport(item) && onExecute ? (
                                  <Button
                                    variant="outline"
                                    size="mini"
                                    style={
                                      running || executed ? styles.reportActionDisabled : undefined
                                    }
                                    onPress={() => void handleExecute(item)}
                                    disabled={running || executed}
                                    accessibilityRole="button"
                                    accessibilityLabel={
                                      running
                                        ? `总管执行中：${item.title}`
                                        : executed
                                          ? `总管已执行：${item.title}`
                                          : failedReason
                                            ? `再让总管试一次：${item.title}`
                                            : `交给总管执行：${item.title}`
                                    }
                                  >
                                    {executingId === item.id
                                      ? '正在交给总管…'
                                      : liveRunning
                                        ? '总管执行中…'
                                        : executed
                                          ? '总管已执行'
                                          : failedReason
                                            ? '再让总管试一次'
                                            : '交给总管执行'}
                                  </Button>
                                ) : null}
                                {isExecutableReport(item) && liveRunning ? (
                                  <Text style={styles.reportItemSummary}>
                                    {`总管正在后台执行这条建议${elapsed ? `（${elapsed}）` : ''}，完成后结果会自动出现在这里。`}
                                  </Text>
                                ) : null}
                                {isExecutableReport(item) && failedReason ? (
                                  /* error-presentation-exempt: 总管报告单条执行记录里的历史失败原因，属于运行记录详情数据 */
                                  <Text style={styles.reportItemIssueText}>
                                    {`上次执行没跑成：${failedReason}`}
                                  </Text>
                                ) : null}
                                {isExecutableReport(item) && attempts.length > 0 ? (
                                  <View style={styles.reportTimeline}>
                                    {attempts.map((attempt, index) => {
                                      const duration = executionDurationLabel(attempt.durationMs)
                                      return (
                                        <Text key={attempt.id} style={styles.reportItemSummary}>
                                          <Text
                                            style={
                                              attempt.ok
                                                ? styles.reportItemStatusOk
                                                : styles.reportItemStatusDanger
                                            }
                                          >{`第 ${index + 1} 次 ${reportStatusLabel(attempt.ok)}`}</Text>
                                          {`${duration ? ` · 用时 ${duration}` : ''}${
                                            attempt.createdAt
                                              ? ` · ${formatRunTime(attempt.createdAt)}`
                                              : ''
                                          } — ${attempt.summary}`}
                                        </Text>
                                      )
                                    })}
                                  </View>
                                ) : null}
                                {canRequestReportFollowup(item) && onRequestFollowup ? (
                                  <Button
                                    variant="outline"
                                    size="mini"
                                    style={followupBusy ? styles.reportActionDisabled : undefined}
                                    onPress={() => void handleRequestFollowup(item)}
                                    disabled={followupBusy}
                                    accessibilityRole="button"
                                    accessibilityLabel={
                                      followupId === item.id || liveSuggestingRunning
                                        ? `总管支招中：${item.title}`
                                        : suggested
                                          ? `总管已支招：${item.title}`
                                          : `请总管支招：${item.title}`
                                    }
                                  >
                                    {followupId === item.id || liveSuggestingRunning
                                      ? '总管支招中…'
                                      : suggested
                                        ? '总管已支招'
                                        : '请总管支招'}
                                  </Button>
                                ) : null}
                                {canRequestReportFollowup(item) && liveSuggestingRunning ? (
                                  <Text style={styles.reportItemSummary}>
                                    {`总管正在为这条汇报支招${suggestionElapsed ? `（${suggestionElapsed}）` : ''}，想好后会生成新的「总管跟进」建议。`}
                                  </Text>
                                ) : null}
                                {onCopyReport ? (
                                  <Button
                                    variant="outline"
                                    size="mini"
                                    onPress={() => void handleCopyReport(item)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`复制这条汇报：${item.title}`}
                                  >
                                    复制这条
                                  </Button>
                                ) : null}
                              </View>
                            )
                          })}
                        </View>
                      ) : null}
                      {expanded && recent.length < group.items.length ? (
                        <View style={styles.reportGroupMore}>
                          <Button
                            variant="outline"
                            size="mini"
                            onPress={() =>
                              setExpandedLimit(
                                nextReportGroupLimit(expandedLimit, group.items.length),
                              )
                            }
                            accessibilityRole="button"
                            accessibilityLabel={`再显示更多，还有 ${group.items.length - recent.length} 条`}
                          >
                            {`再显示更多（还有 ${group.items.length - recent.length} 条）`}
                          </Button>
                        </View>
                      ) : null}
                    </View>
                  )
                })}
              </ScrollView>
            )}

            <View style={styles.reportFooter}>
              <Text style={styles.reportFooterHint}>
                {hasMore
                  ? `已展示最近 ${items.length} 条 / 共 ${total} 条`
                  : filter === 'all'
                    ? `只展示最近 ${items.length} 条`
                    : `当前筛选 ${filteredItems.length} 条 · 共最近 ${items.length} 条`}
              </Text>
              <View style={styles.reportActionRow}>
                {hasMore && onLoadMore ? (
                  <Button
                    variant="outline"
                    size="mini"
                    style={loadingMore ? styles.reportActionDisabled : undefined}
                    onPress={onLoadMore}
                    disabled={loadingMore}
                    accessibilityRole="button"
                    accessibilityLabel={
                      loadingMore
                        ? '正在加载更早的汇报'
                        : `加载更早的汇报，还有 ${Math.max(0, total - items.length)} 条`
                    }
                  >
                    <Text style={styles.reportActionText}>
                      {loadingMore
                        ? '正在加载更早…'
                        : `加载更早（还有 ${Math.max(0, total - items.length)} 条）`}
                    </Text>
                  </Button>
                ) : null}
                <Button
                  variant="outline"
                  size="mini"
                  style={marking || unread <= 0 ? styles.reportActionDisabled : undefined}
                  onPress={() => void onMarkAllRead?.()}
                  disabled={marking || unread <= 0 || !onMarkAllRead}
                  accessibilityRole="button"
                  accessibilityLabel="全部已读"
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs }}>
                    <CheckCheck size={ICON_SIZES.sm} color={tk.text.secondary} />
                    <Text style={styles.reportActionText}>全部已读</Text>
                  </View>
                </Button>
                <Button
                  variant="outline"
                  size="mini"
                  onPress={openHistory}
                  accessibilityRole="button"
                  accessibilityLabel="打开完整记录"
                >
                  <Text style={styles.reportActionText}>打开完整记录</Text>
                </Button>
              </View>
            </View>
          </>
        ) : null}
      </View>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
