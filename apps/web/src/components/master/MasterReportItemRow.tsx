// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 值班汇报 · 单条汇报行（执行 / 支招 / 复制 / 历次尝试），2026-12-18 从 MasterReportInbox.tsx 拆出。
 */

import { Loader2 } from 'lucide-react'

import {
  canRequestReportFollowup,
  executionDurationLabel,
  executionElapsedLabel,
  executionFailureReason,
  isExecutableReport,
  reportStatusLabel,
  showsReportDetail,
  type MasterReportExecuting,
  type MasterReportExecutionAttempt,
  type MasterReportItem,
  type MasterReportSuggesting,
} from '@ihui/shared/master'
import { Button } from '@ihui/ui-react'
import { formatSessionTime } from './master-chat-panel-types'
import { reportDotClass } from './master-report-inbox-model'
import { ReportHighlightedText } from './MasterReportHighlightedText'

export function ReportItemRow({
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
