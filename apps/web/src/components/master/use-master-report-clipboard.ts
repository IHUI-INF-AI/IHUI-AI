// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 值班汇报复制（今日简报 / 单条汇报），2026-12-18 从 MasterReportInbox.tsx 拆出。
 */

import { useState } from 'react'

import { toast } from '@/components/common/Toaster'
import {
  buildReportBriefing,
  buildReportShareText,
  type MasterReportItem,
  type MasterReportsPayload,
} from '@ihui/shared/master'
import { describeMasterError } from './master-error-text'

export function useMasterReportClipboard() {
  const [copyingBriefing, setCopyingBriefing] = useState(false)

  const copyBriefing = async (
    items: MasterReportItem[],
    total: number,
    execution: NonNullable<MasterReportsPayload['execution']> | null,
  ) => {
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

  return { copyingBriefing, copyBriefing, copyReport }
}
