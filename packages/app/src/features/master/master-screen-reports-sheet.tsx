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
import { formatUnreadBadgeText } from '@ihui/shared/ui/unread-badge-spec'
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
import { EmptyState, ErrorState } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { useMasterT } from './master-i18n'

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
  titleLabel,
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
  const t = useMasterT()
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
      const summary = reportHandleAllSummary(
        {
          execute: execOutcome.result,
          followup: followupOutcome.result,
        },
        t,
      )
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
    activeBorder: tk.line.selected,
    activeText: tk.brand.ctaForeground,
    activeWeight: FONT_WEIGHTS.semibold,
    inactiveBg: 'transparent',
    inactiveBorder: tk.line.container,
    inactiveText: tk.text.secondary,
    inactiveWeight: FONT_WEIGHTS.regular,
  }
  const handleCopyBriefing = async () => {
    if (!onCopyBriefing || items.length === 0) return
    const text = buildReportBriefing(items, new Date(), { execution, total: totalCount, t })
    try {
      const ok = await onCopyBriefing(text)
      setExecuteNotice(
        ok
          ? { ok: true, text: t('master.reports.copiedBriefing') }
          : { ok: false, text: t('master.reports.copyFailed') },
      )
    } catch {
      setExecuteNotice({ ok: false, text: t('master.reports.copyFailed') })
    }
  }

  const handleCopyReport = async (item: MasterReportItem) => {
    if (!onCopyReport) return
    const text = buildReportShareText(item, t)
    try {
      const ok = await onCopyReport(text)
      setExecuteNotice(
        ok
          ? { ok: true, text: t('master.reports.copiedReport') }
          : { ok: false, text: t('master.reports.copyFailed') },
      )
    } catch {
      setExecuteNotice({ ok: false, text: t('master.reports.copyFailed') })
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
        accessibilityLabel={t('master.reports.closeSheetA11y')}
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
            <Text style={styles.sheetTitle}>{titleLabel ?? t('master.reports.title')}</Text>
            {unread > 0 ? (
              <View style={styles.moreRowBadge}>
                <Text style={styles.moreRowBadgeText}>{formatUnreadBadgeText(unread)}</Text>
              </View>
            ) : null}
          </View>
          {onCopyBriefing && hasItems ? (
            <Button
              variant="outline"
              size="mini"
              style={styles.headerAction}
              onPress={() => void handleCopyBriefing()}
              accessibilityLabel={t('master.reports.copyBriefingA11y')}
            >
              <Copy size={ICON_SIZES.sm} color={tk.text.secondary} />
              <Text style={styles.headerActionText}>{t('master.reports.copy')}</Text>
            </Button>
          ) : null}
          {onRefresh ? (
            <Button
              variant="icon-muted"
              size="icon-sm"
              onPress={onRefresh}
              disabled={loading || refreshing}
              accessibilityLabel={t('master.reports.refreshA11y')}
            >
              <RefreshCw size={ICON_SIZES.md} color={tk.text.secondary} />
            </Button>
          ) : null}
          <CloseButton onPress={onClose} accessibilityLabel={t('common.close')} />
        </View>

        {errorText ? (
          hasItems ? (
            <ErrorToast message={t('master.reports.loadFailed', { error: errorText })} />
          ) : (
            <ErrorState
              message={t('master.reports.loadFailed', { error: errorText })}
              onRetry={onRefresh}
              retryLabel={t('common.retry')}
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
          <Text style={styles.reportBodyHint}>{t('master.reports.loading')}</Text>
        ) : null}
        {!errorText && !loading && !hasItems ? (
          <EmptyState dense title={t('master.reports.empty')} colorScheme={colorScheme} />
        ) : null}

        {hasItems ? (
          <>
            <View style={styles.reportSummary}>
              <Text style={styles.reportSummaryStrong}>
                {partial
                  ? t('master.reports.summaryPartialRecent', {
                      shown: fullDigest.total,
                      today: fullDigest.todayTotal,
                    })
                  : t('master.reports.summaryToday', { today: fullDigest.todayTotal })}
              </Text>
              <Text style={styles.reportSummaryText}>
                {t('master.reports.summarySuccess', { ok: fullDigest.todayOk })}
              </Text>
              {/* error-presentation-exempt: 报告摘要中的今日未跑成轮数统计，属于统计数值而非请求提示 */}
              <Text
                style={
                  fullDigest.todayFailed > 0 ? styles.reportSummaryDanger : styles.reportSummaryText
                }
              >
                {t('master.reports.summaryFailed', { failed: fullDigest.todayFailed })}
              </Text>
              <Text style={styles.reportSummaryText}>
                {t('master.reports.summaryCumulative', { total: totalCount })}
              </Text>
              {execution ? (
                <Text style={styles.reportSummaryText}>
                  {t('master.reports.summaryRemaining', {
                    remaining: execution.remaining,
                    limit: execution.dailyLimit,
                  })}
                </Text>
              ) : null}
            </View>

            <View style={{ paddingHorizontal: rnSpacing.md, paddingBottom: rnSpacing.xs }}>
              <SearchInput
                value={search}
                onChangeText={setSearch}
                placeholder={t('master.reports.searchPlaceholder')}
                accessibilityLabel={t('master.reports.searchA11y')}
                voiceEnabled={false}
                colorScheme={colorScheme}
              />
            </View>

            <View style={styles.reportFilterRow}>
              {REPORT_FILTERS.map((option) => {
                const count = filterCounts[option.value]
                const optionLabel = t(`master.reports.filter.${option.value}`)
                return (
                  <OptionChip
                    key={option.value}
                    selected={filter === option.value}
                    role="radio"
                    onPress={() => {
                      setFilter(option.value)
                      setExpandedKey(null)
                    }}
                    accessibilityLabel={t('master.reports.filterChipA11y', {
                      label: optionLabel,
                      count,
                    })}
                    label={`${optionLabel} ${count}`}
                    variant="outline"
                    palette={chipPalette}
                  />
                )
              })}
              {batchTargets.length > 0 && batchFollowupTargets.length > 0 ? (
                <Button
                  variant="outline"
                  size="mini"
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
                  accessibilityLabel={t('master.reports.handleAllA11y', {
                    count: batchTargets.length + batchFollowupTargets.length,
                  })}
                >
                  {autoHandling
                    ? t('master.reports.handleAllBusy')
                    : t('master.reports.handleAll', {
                        count: batchTargets.length + batchFollowupTargets.length,
                      })}
                </Button>
              ) : null}
              {batchTargets.length > 0 ? (
                <Button
                  variant="outline"
                  size="mini"
                  onPress={() => void handleExecuteBatch()}
                  disabled={batchExecuting || autoHandling || !onExecuteBatch}
                  accessibilityRole="button"
                  accessibilityLabel={t('master.reports.executeBatchA11y', {
                    count: batchTargets.length,
                  })}
                >
                  {batchExecuting
                    ? t('master.reports.executeBatchBusy')
                    : t('master.reports.executeBatch', { count: batchTargets.length })}
                </Button>
              ) : null}
              {batchFollowupTargets.length > 0 ? (
                <Button
                  variant="outline"
                  size="mini"
                  onPress={() => void handleFollowupBatch()}
                  disabled={
                    batchFollowupExecuting ||
                    followupId !== null ||
                    autoHandling ||
                    !onRequestFollowups
                  }
                  accessibilityRole="button"
                  accessibilityLabel={t('master.reports.followupBatchA11y', {
                    count: batchFollowupTargets.length,
                  })}
                >
                  {batchFollowupExecuting
                    ? t('master.reports.followupBatchBusy')
                    : t('master.reports.followupBatch', { count: batchFollowupTargets.length })}
                </Button>
              ) : null}
            </View>

            {suggestingByReport.size > 0 ? (
              <View style={styles.reportSuggestingNotice}>
                <Text style={styles.reportSuggestingText} accessibilityRole="text">
                  {t('master.reports.suggestingNotice', { count: suggestingByReport.size })}
                </Text>
              </View>
            ) : null}

            {batchReceipt ? (
              <View style={styles.reportBatchNotice}>
                <View style={styles.reportBatchNoticeHead}>
                  <Text style={styles.reportBatchNoticeTitle}>
                    {t('master.reports.batchReceiptTitle', { summary: batchReceipt.summary })}
                  </Text>
                  <Button
                    variant="ghost"
                    size="mini"
                    onPress={() => setBatchReceipt(null)}
                    accessibilityLabel={t('master.reports.collapseBatchA11y')}
                  >
                    <Text style={styles.reportBatchNoticeCloseText}>
                      {t('master.reports.collapse')}
                    </Text>
                  </Button>
                </View>
                <ScrollView style={styles.reportBatchReceiptScroll}>
                  {batchReceipt.items.map((line, index) => (
                    <Text key={`${line.reportId}-${index}`} style={styles.reportBatchNoticeLine}>
                      <Text
                        style={
                          line.queued ? styles.reportItemStatusOk : styles.reportItemStatusDanger
                        }
                      >
                        {line.queued ? t('master.reports.queued') : t('master.reports.skipped')}
                      </Text>
                      {line.queued
                        ? ` ${line.title}`
                        : ` ${t('master.reports.skipLineReason', { title: line.title, reason: reportBatchSkipReasonLabel(line.reason, t) })}`}
                    </Text>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {followupReceipt ? (
              <View style={styles.reportBatchNotice}>
                <View style={styles.reportBatchNoticeHead}>
                  <Text style={styles.reportBatchNoticeTitle}>
                    {t('master.reports.followupReceiptTitle', { summary: followupReceipt.summary })}
                  </Text>
                  <Button
                    variant="ghost"
                    size="mini"
                    onPress={() => setFollowupReceipt(null)}
                    accessibilityLabel={t('master.reports.collapseFollowupA11y')}
                  >
                    <Text style={styles.reportBatchNoticeCloseText}>
                      {t('master.reports.collapse')}
                    </Text>
                  </Button>
                </View>
                <ScrollView style={styles.reportBatchReceiptScroll}>
                  {followupReceipt.items.map((line, index) => (
                    <Text key={`${line.reportId}-${index}`} style={styles.reportBatchNoticeLine}>
                      <Text
                        style={
                          line.queued ? styles.reportItemStatusOk : styles.reportItemStatusDanger
                        }
                      >
                        {line.queued ? t('master.reports.queued') : t('master.reports.skipped')}
                      </Text>
                      {line.queued
                        ? ` ${line.title}`
                        : ` ${t('master.reports.skipLineReason', { title: line.title, reason: reportBatchSkipReasonLabel(line.reason, t) })}`}
                    </Text>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {digest.total === 0 ? (
              <View style={styles.reportFilterEmptyBox}>
                <Text style={styles.reportFilterEmpty}>
                  {trimmedSearch
                    ? t('master.reports.emptySearch', { query: trimmedSearch })
                    : t('master.reports.emptyFilter')}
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
                    accessibilityLabel={t('master.reports.clearSearch')}
                  >
                    {t('master.reports.clearSearch')}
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
                    accessibilityLabel={t('master.reports.backToAllA11y')}
                  >
                    {t('master.reports.backToAll')}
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
                          <Text style={styles.reportGroupKind}>
                            {reportKindLabel(group.kind, t)}
                          </Text>
                        </View>
                        {/* error-presentation-exempt: 报告分组中的今日未跑成轮数统计，属于统计数值而非请求提示 */}
                        <Text style={styles.reportGroupMeta}>
                          {group.todayFailed > 0
                            ? t('master.reports.groupMetaWithFailed', {
                                today: group.todayTotal,
                                failed: group.todayFailed,
                                total: group.total,
                              })
                            : t('master.reports.groupMeta', {
                                today: group.todayTotal,
                                total: group.total,
                              })}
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
                              ? executionElapsedLabel(liveSuggesting?.startedAt, new Date(), t)
                              : ''
                            const failedExecution = failedExecutions.get(item.id) ?? null
                            const failedReason =
                              !running && !executed && failedExecution
                                ? executionFailureReason(failedExecution, t)
                                : ''
                            const elapsed = liveRunning
                              ? executionElapsedLabel(liveExecution?.startedAt, new Date(), t)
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
                                    {reportStatusLabel(item.ok, t)}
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
                                    {t('master.reports.resolved')}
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
                                    onPress={() => void handleExecute(item)}
                                    disabled={running || executed}
                                    accessibilityRole="button"
                                    accessibilityLabel={
                                      running
                                        ? t('master.reports.execRunningA11y', { title: item.title })
                                        : executed
                                          ? t('master.reports.execDoneA11y', { title: item.title })
                                          : failedReason
                                            ? t('master.reports.execRetryA11y', {
                                                title: item.title,
                                              })
                                            : t('master.reports.execA11y', { title: item.title })
                                    }
                                  >
                                    {executingId === item.id
                                      ? t('master.reports.execSending')
                                      : liveRunning
                                        ? t('master.reports.execRunning')
                                        : executed
                                          ? t('master.reports.execDone')
                                          : failedReason
                                            ? t('master.reports.execRetry')
                                            : t('master.reports.exec')}
                                  </Button>
                                ) : null}
                                {isExecutableReport(item) && liveRunning ? (
                                  <Text style={styles.reportItemSummary}>
                                    {t('master.reports.runningNotice', {
                                      elapsed: elapsed
                                        ? t('master.reports.elapsedParen', { elapsed })
                                        : '',
                                    })}
                                  </Text>
                                ) : null}
                                {isExecutableReport(item) && failedReason ? (
                                  /* error-presentation-exempt: 总管报告单条执行记录里的历史失败原因，属于运行记录详情数据 */
                                  <Text style={styles.reportItemIssueText}>
                                    {t('master.reports.lastFailed', { reason: failedReason })}
                                  </Text>
                                ) : null}
                                {isExecutableReport(item) && attempts.length > 0 ? (
                                  <View style={styles.reportTimeline}>
                                    {attempts.map((attempt, index) => {
                                      const duration = executionDurationLabel(attempt.durationMs, t)
                                      return (
                                        <Text key={attempt.id} style={styles.reportItemSummary}>
                                          <Text
                                            style={
                                              attempt.ok
                                                ? styles.reportItemStatusOk
                                                : styles.reportItemStatusDanger
                                            }
                                          >
                                            {t('master.reports.attemptIndex', {
                                              index: index + 1,
                                              status: reportStatusLabel(attempt.ok, t),
                                            })}
                                          </Text>
                                          {`${duration ? t('master.reports.attemptDuration', { duration }) : ''}${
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
                                    onPress={() => void handleRequestFollowup(item)}
                                    disabled={followupBusy}
                                    accessibilityRole="button"
                                    accessibilityLabel={
                                      followupId === item.id || liveSuggestingRunning
                                        ? t('master.reports.followupRunningA11y', {
                                            title: item.title,
                                          })
                                        : suggested
                                          ? t('master.reports.followupDoneA11y', {
                                              title: item.title,
                                            })
                                          : t('master.reports.followupAskA11y', {
                                              title: item.title,
                                            })
                                    }
                                  >
                                    {followupId === item.id || liveSuggestingRunning
                                      ? t('master.reports.followupRunning')
                                      : suggested
                                        ? t('master.reports.followupDone')
                                        : t('master.reports.followupAsk')}
                                  </Button>
                                ) : null}
                                {canRequestReportFollowup(item) && liveSuggestingRunning ? (
                                  <Text style={styles.reportItemSummary}>
                                    {t('master.reports.suggestingItemNotice', {
                                      elapsed: suggestionElapsed
                                        ? t('master.reports.elapsedParen', {
                                            elapsed: suggestionElapsed,
                                          })
                                        : '',
                                    })}
                                  </Text>
                                ) : null}
                                {onCopyReport ? (
                                  <Button
                                    variant="outline"
                                    size="mini"
                                    onPress={() => void handleCopyReport(item)}
                                    accessibilityRole="button"
                                    accessibilityLabel={t('master.reports.copyReportA11y', {
                                      title: item.title,
                                    })}
                                  >
                                    {t('master.reports.copyThis')}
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
                            accessibilityLabel={t('master.reports.moreA11y', {
                              count: group.items.length - recent.length,
                            })}
                          >
                            {t('master.reports.more', {
                              count: group.items.length - recent.length,
                            })}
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
                  ? t('master.reports.footerHasMore', { shown: items.length, total })
                  : filter === 'all'
                    ? t('master.reports.footerOnlyRecent', { shown: items.length })
                    : t('master.reports.footerFiltered', {
                        shown: filteredItems.length,
                        total: items.length,
                      })}
              </Text>
              <View style={styles.reportActionRow}>
                {hasMore && onLoadMore ? (
                  <Button
                    variant="outline"
                    size="mini"
                    onPress={onLoadMore}
                    disabled={loadingMore}
                    accessibilityRole="button"
                    accessibilityLabel={
                      loadingMore
                        ? t('master.reports.loadingEarlierA11y')
                        : t('master.reports.loadEarlierA11y', {
                            count: Math.max(0, total - items.length),
                          })
                    }
                  >
                    <Text style={styles.reportActionText}>
                      {loadingMore
                        ? t('master.reports.loadingEarlier')
                        : t('master.reports.loadEarlier', {
                            count: Math.max(0, total - items.length),
                          })}
                    </Text>
                  </Button>
                ) : null}
                <Button
                  variant="outline"
                  size="mini"
                  onPress={() => void onMarkAllRead?.()}
                  disabled={marking || unread <= 0 || !onMarkAllRead}
                  accessibilityRole="button"
                  accessibilityLabel={t('master.reports.markAllRead')}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs }}>
                    <CheckCheck size={ICON_SIZES.sm} color={tk.text.secondary} />
                    <Text style={styles.reportActionText}>{t('master.reports.markAllRead')}</Text>
                  </View>
                </Button>
                <Button
                  variant="outline"
                  size="mini"
                  onPress={openHistory}
                  accessibilityRole="button"
                  accessibilityLabel={t('master.reports.openHistory')}
                >
                  <Text style={styles.reportActionText}>{t('master.reports.openHistory')}</Text>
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
