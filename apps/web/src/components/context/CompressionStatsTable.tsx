// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { useLocale, useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { formatDateTimeFields } from '@/lib/format'
import type { CompressionStats } from '@ihui/shared/context/index'

interface CompressionStatsTableProps {
  stats: CompressionStats
  className?: string
}

function fmtTime(ts: string, locale: string): string {
  try {
    return formatDateTimeFields(
      ts,
      { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' },
      { locale, empty: ts },
    )
  } catch {
    return ts
  }
}

function ratioBadgeClass(ratio: number): string {
  if (ratio >= 0.6)
    return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
  if (ratio >= 0.4) return 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
  return 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
}

function qualityClass(score: number): string {
  if (score >= 0.8) return 'text-emerald-600 dark:text-emerald-400'
  if (score >= 0.6) return 'text-amber-600 dark:text-amber-400'
  return 'text-rose-600 dark:text-rose-400'
}

export function CompressionStatsTable({ stats, className }: CompressionStatsTableProps) {
  const t = useTranslations('contextHub')
  const locale = useLocale()
  const rows = stats.recent ?? []
  return (
    <div className={cn('rounded-lg bg-card', className)}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[120px]">{t('colSession')}</TableHead>
            <TableHead className="w-[110px]">{t('colTime')}</TableHead>
            <TableHead className="text-right">{t('colBefore')}</TableHead>
            <TableHead className="text-right">{t('colAfter')}</TableHead>
            <TableHead className="text-center">{t('colRatio')}</TableHead>
            <TableHead className="text-right">{t('colQuality')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="py-8 text-center text-body text-muted-foreground">
                {t('noCompressRecords')}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((r, i) => {
              const cid = r.conversationId
              const short = cid.length > 12 ? `${cid.slice(0, 6)}…${cid.slice(-4)}` : cid
              return (
                <TableRow key={`${r.conversationId}-${i}`}>
                  <Tooltip content={cid}>
                    <TableCell className="font-mono text-label">{short}</TableCell>
                  </Tooltip>
                  <TableCell className="text-label text-muted-foreground">
                    {fmtTime(r.timestamp, locale)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.beforeTokens.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.afterTokens.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-center">
                    <span
                      className={cn(
                        'inline-block rounded-md px-1.5 py-0.5 text-label font-medium tabular-nums',
                        ratioBadgeClass(r.compressionRatio),
                      )}
                    >
                      {(r.compressionRatio * 100).toFixed(1)}%
                    </span>
                  </TableCell>
                  <TableCell
                    className={cn(
                      'text-right text-label font-medium tabular-nums',
                      qualityClass(r.qualityScore),
                    )}
                  >
                    {(r.qualityScore * 100).toFixed(0)}%
                  </TableCell>
                </TableRow>
              )
            })
          )}
        </TableBody>
      </Table>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
