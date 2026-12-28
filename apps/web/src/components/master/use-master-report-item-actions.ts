// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 值班汇报 · 单条动作（交给总管执行 / 请总管支招），
 * 2026-12-18 从 use-master-report-inbox.ts 再拆出，守住单文件 250 行上限。
 */

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { useQueryClient } from '@tanstack/react-query'

import type { MasterReportItem } from '@ihui/shared/master'
import { toast } from '@/components/common/Toaster'
import { masterApi } from './master-api'
import { describeMasterError } from './master-error-text'

export function useMasterReportItemActions({ refetch }: { refetch: () => Promise<unknown> }) {
  const t = useTranslations('masterReport')
  const queryClient = useQueryClient()
  const [executingId, setExecutingId] = useState<string | null>(null)
  const [requestingId, setRequestingId] = useState<string | null>(null)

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
        toast.success(t('toastExecutedTitle'), {
          description: t('toastExecutedDesc', { count: result.remaining ?? 0 }),
        })
      } else {
        toast.info(t('toastExecutingTitle'), { description: t('toastExecutingDesc') })
      }
      await queryClient.invalidateQueries({ queryKey: ['master-reports'] })
      await refetch()
    } catch (err) {
      toast.error(t('toastExecFailedTitle'), {
        description: describeMasterError(err, t('retryLater')),
      })
    } finally {
      setExecutingId(null)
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
        toast.success(t('toastSuggestDoneTitle'), {
          description: t('toastSuggestDoneDesc'),
        })
      } else {
        toast.info(t('toastSuggestingTitle'), { description: t('toastSuggestingDesc') })
      }
      await queryClient.invalidateQueries({ queryKey: ['master-reports'] })
      await refetch()
    } catch (err) {
      toast.error(t('toastSuggestFailedTitle'), {
        description: describeMasterError(err, t('retryLater')),
      })
    } finally {
      setRequestingId(null)
    }
  }

  return { executingId, requestingId, executeReport, requestFollowup }
}
