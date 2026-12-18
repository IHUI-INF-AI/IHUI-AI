// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 值班汇报 · 批量回执 / 支招回执 / 一键处理结果 / 支招中提示，
 * 2026-12-18 从 MasterReportInbox.tsx 拆出。
 */

import { Loader2 } from 'lucide-react'

import { reportBatchSkipReasonLabel } from '@ihui/shared/master'
import { TapTarget } from '@ihui/ui-react'
import type { BatchReceiptState } from './master-report-inbox-model'
import type { useMasterReportBatch } from './use-master-report-batch'
import type { useMasterReportInbox } from './use-master-report-inbox'

function MasterReportReceiptCard({
  title,
  receipt,
  dismissLabel,
  onDismiss,
}: {
  title: string
  receipt: BatchReceiptState
  dismissLabel: string
  onDismiss: () => void
}) {
  return (
    <div className="mx-1 mb-1.5 rounded-md bg-master-soft px-2 py-1.5 text-size-caption">
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 flex-1 break-words font-medium leading-5 text-master-ink">
          {`${title} · ${receipt.summary}`}
        </span>
        <TapTarget
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="shrink-0 rounded-md px-1 text-master-ink-faint transition-colors hover:text-master-ink"
        >
          收起
        </TapTarget>
      </div>
      <ul className="mt-1 max-h-28 space-y-0.5 overflow-y-auto">
        {receipt.items.map((line, index) => (
          <li key={`${line.reportId}-${index}`} className="flex items-start gap-1 leading-5">
            <span className={`shrink-0 ${line.queued ? 'text-master-green' : 'text-master-red'}`}>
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
  )
}

export function MasterReportNotices({
  v,
  b,
}: {
  v: ReturnType<typeof useMasterReportInbox>
  b: ReturnType<typeof useMasterReportBatch>
}) {
  return (
    <>
      {b.handleAllSummary ? (
        <div
          role="status"
          className="mx-1 mb-1.5 rounded-md bg-master-soft px-2 py-1.5 text-size-caption leading-5 text-master-ink-subtle"
        >
          {b.handleAllSummary}
        </div>
      ) : null}

      {v.suggestingByReport.size > 0 ? (
        <div
          role="status"
          className="mx-1 mb-1.5 flex items-start gap-1.5 rounded-md bg-master-soft px-2 py-1.5 text-size-caption leading-5 text-master-ink-subtle"
        >
          <Loader2
            className="mt-0.5 h-3 w-3 shrink-0 animate-spin text-master-ink-muted"
            aria-hidden
          />
          <span>
            {`总管正在为 ${v.suggestingByReport.size} 条汇报支招，想好后会自动刷新并生成「总管跟进」建议。`}
          </span>
        </div>
      ) : null}

      {b.batchReceipt ? (
        <MasterReportReceiptCard
          title="批量回执"
          receipt={b.batchReceipt}
          dismissLabel="收起批量回执"
          onDismiss={() => b.setBatchReceipt(null)}
        />
      ) : null}

      {b.followupReceipt ? (
        <MasterReportReceiptCard
          title="支招回执"
          receipt={b.followupReceipt}
          dismissLabel="收起支招回执"
          onDismiss={() => b.setFollowupReceipt(null)}
        />
      ) : null}
    </>
  )
}
