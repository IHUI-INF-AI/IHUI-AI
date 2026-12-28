// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 值班汇报 · 批量动作（批量交给总管 / 批量支招 / 一键处理待办），
 * 2026-12-18 从 MasterReportInbox.tsx 拆出。
 */

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useQueryClient } from '@tanstack/react-query'

import {
  reportBatchFollowupSummary,
  reportBatchResultSummary,
  reportHandleAllSummary,
  type MasterReportBatchExecuteResult,
  type MasterReportBatchFollowupResult,
  type MasterReportItem,
} from '@ihui/shared/master'
import { toast } from '@/components/common/Toaster'
import { masterApi } from './master-api'
import { describeMasterError } from './master-error-text'
import type { BatchReceiptState } from './master-report-inbox-model'

export function useMasterReportBatch({
  open,
  batchTargets,
  batchFollowupTargets,
  requestingId,
  refetch,
}: {
  open: boolean
  batchTargets: MasterReportItem[]
  batchFollowupTargets: MasterReportItem[]
  requestingId: string | null
  refetch: () => Promise<unknown>
}) {
  const t = useTranslations('masterReport')
  const queryClient = useQueryClient()
  const [batchExecuting, setBatchExecuting] = useState(false)
  const [batchFollowupExecuting, setBatchFollowupExecuting] = useState(false)
  const [autoHandling, setAutoHandling] = useState(false)
  const [handleAllSummary, setHandleAllSummary] = useState<string | null>(null)
  const [batchReceipt, setBatchReceipt] = useState<BatchReceiptState | null>(null)
  const [followupReceipt, setFollowupReceipt] = useState<BatchReceiptState | null>(null)

  useEffect(() => {
    if (!open) {
      setBatchReceipt(null)
      setFollowupReceipt(null)
      setHandleAllSummary(null)
    }
  }, [open])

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
          toast.success(t('toastBatchDoneTitle'), { description: summary })
        } else {
          toast.info(t('toastBatchNoneTitle'), { description: summary })
        }
      }
      await queryClient.invalidateQueries({ queryKey: ['master-reports'] })
      await refetch()
      return result
    } catch (err) {
      if (!quiet) {
        toast.error(t('toastExecFailedTitle'), {
          description: describeMasterError(err, t('retryLater')),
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
          toast.success(t('toastBatchFollowupDoneTitle'), { description: summary })
        } else {
          toast.info(t('toastBatchFollowupNoneTitle'), { description: summary })
        }
      }
      await queryClient.invalidateQueries({ queryKey: ['master-reports'] })
      await refetch()
      return result
    } catch (err) {
      if (!quiet) {
        toast.error(t('toastSuggestFailedTitle'), {
          description: describeMasterError(err, t('retryLater')),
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
        toast.success(t('toastHandleAllDoneTitle'), { description: summary })
      } else {
        toast.info(t('toastHandleAllNoneTitle'), { description: summary })
      }
    } finally {
      setAutoHandling(false)
    }
  }

  return {
    batchExecuting,
    batchFollowupExecuting,
    autoHandling,
    handleAllSummary,
    batchReceipt,
    setBatchReceipt,
    followupReceipt,
    setFollowupReceipt,
    executeBatch,
    executeBatchFollowup,
    handleAllPending,
  }
}
