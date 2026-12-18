// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 值班汇报 · 单条动作（交给总管执行 / 请总管支招），
 * 2026-12-18 从 use-master-report-inbox.ts 再拆出，守住单文件 250 行上限。
 */

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import type { MasterReportItem } from '@ihui/shared/master'
import { toast } from '@/components/common/Toaster'
import { masterApi } from './master-api'
import { describeMasterError } from './master-error-text'

export function useMasterReportItemActions({ refetch }: { refetch: () => Promise<unknown> }) {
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
        toast.success('已交给总管执行', {
          description: `总管正在后台落地这条建议，完成后结果会出现在值班汇报里。今天还能执行 ${result.remaining ?? 0} 次。`,
        })
      } else {
        toast.info('总管正在执行这条建议', { description: '等这条跑完看新的值班汇报即可。' })
      }
      await queryClient.invalidateQueries({ queryKey: ['master-reports'] })
      await refetch()
    } catch (err) {
      toast.error('没交给总管执行', {
        description: describeMasterError(err, '稍后再试一次'),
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
        toast.success('已请总管支招', {
          description:
            '总管正在想下一步，想好后会生成一条「总管跟进」建议，到时候可以交给总管执行。',
        })
      } else {
        toast.info('总管正在为这条汇报支招', { description: '稍等片刻看新的值班汇报即可。' })
      }
      await queryClient.invalidateQueries({ queryKey: ['master-reports'] })
      await refetch()
    } catch (err) {
      toast.error('没请到总管支招', {
        description: describeMasterError(err, '稍后再试一次'),
      })
    } finally {
      setRequestingId(null)
    }
  }

  return { executingId, requestingId, executeReport, requestFollowup }
}
