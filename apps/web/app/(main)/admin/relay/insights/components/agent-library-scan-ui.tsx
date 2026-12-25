// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import { useTranslations } from 'next-intl'
import { AlertTriangle, Info } from 'lucide-react'
import type { LibraryScanReport } from './agent-library-scan-types'
import { Button } from '@ihui/ui-react'

type TFn = (key: string, values?: Record<string, string | number>) => string

/** 列表里的安全检测标记：本地规则可能误报，点击打开明细。 */
export function ScanTags({
  report,
  onOpen,
}: {
  report?: LibraryScanReport
  onOpen: (report: LibraryScanReport) => void
}) {
  const t = useTranslations('admin.agentLibraryScan') as unknown as TFn
  if (!report || report.off) return null
  const warnings = report.summary?.warnings ?? 0
  const notes = report.summary?.notes ?? 0
  if (warnings === 0 && notes === 0) return null
  return (
    <Button
      variant="bare"
      type="button"
      onClick={() => onOpen(report)}
      data-tooltip={t('title')}
      aria-label={t('aria', { name: report.name })}
      className="inline-flex items-center gap-0.5 rounded bg-amber-500/10 px-1.5 py-0.5 text-label text-amber-600 hover:bg-amber-500/20"
    >
      {warnings > 0 ? (
        <>
          <AlertTriangle className="h-3 w-3" aria-hidden />
          {t('warnBadge', { count: warnings })}
        </>
      ) : (
        <>
          <Info className="h-3 w-3" aria-hidden />
          {t('noteBadge', { count: notes })}
        </>
      )}
    </Button>
  )
}

export function ScanLegend({ off, hasWarnings }: { off?: boolean; hasWarnings?: boolean }) {
  const t = useTranslations('admin.agentLibraryScan') as unknown as TFn
  if (off) {
    return <p className="text-label text-muted-foreground">{t('offLegend')}</p>
  }
  if (!hasWarnings) return null
  return <p className="text-label text-amber-700">{t('warningLegend')}</p>
}
