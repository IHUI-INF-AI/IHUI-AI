// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'
import { STATUS_META } from '../constants'
/* ─── 状态徽章 ─── */

export function StatusBadge({ status }: { status: string }) {
  const t = useTranslations('eduProcurement')
  const meta = STATUS_META[status]
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2 py-0.5 text-label font-semibold whitespace-nowrap',
        meta?.className ?? 'bg-muted text-muted-foreground',
      )}
    >
      {meta?.labelKey ? t(meta?.labelKey) : status}
    </span>
  )
}

