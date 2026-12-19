// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 值班汇报复制（今日简报 / 单条汇报），2026-12-18 从 MasterReportInbox.tsx 拆出。
 */

import { useState } from 'react'
import { useTranslations } from 'next-intl'

import { toast } from '@/components/common/Toaster'
import { copyTextToClipboard } from '@/lib/clipboard'
import {
  buildReportBriefing,
  buildReportShareText,
  type MasterReportItem,
  type MasterReportsPayload,
} from '@ihui/shared/master'
import { describeMasterError } from './master-error-text'

export function useMasterReportClipboard() {
  const t = useTranslations('masterReport')
  const [copyingBriefing, setCopyingBriefing] = useState(false)

  const copyBriefing = async (
    items: MasterReportItem[],
    total: number,
    execution: NonNullable<MasterReportsPayload['execution']> | null,
  ) => {
    if (copyingBriefing || items.length === 0) return
    setCopyingBriefing(true)
    try {
      if (
        !(await copyTextToClipboard(buildReportBriefing(items, new Date(), { execution, total })))
      ) {
        throw new Error(t('clipboardUnsupported'))
      }
      toast.success(t('briefingCopiedTitle'), {
        description: t('briefingCopiedDesc'),
      })
    } catch (err) {
      toast.error(t('copyFailedTitle'), {
        description: describeMasterError(err, t('retryLater')),
      })
    } finally {
      setCopyingBriefing(false)
    }
  }

  const copyReport = async (item: MasterReportItem) => {
    try {
      if (!(await copyTextToClipboard(buildReportShareText(item)))) {
        throw new Error(t('clipboardUnsupported'))
      }
      toast.success(t('reportCopiedTitle'), {
        description: t('reportCopiedDesc'),
      })
    } catch (err) {
      toast.error(t('copyFailedTitle'), {
        description: describeMasterError(err, t('retryLater')),
      })
    }
  }

  return { copyingBriefing, copyBriefing, copyReport }
}
