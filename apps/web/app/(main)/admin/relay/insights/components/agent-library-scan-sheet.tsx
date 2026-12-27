// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import { useTranslations } from 'next-intl'
import { AlertTriangle, Info, ShieldCheck, X } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { scanBadgeClass, scanKindLabel, type LibraryScanReport } from './agent-library-scan-types'

type TFn = (key: string, values?: Record<string, string | number>) => string

export function AgentLibraryScanSheet({
  report,
  title,
  onClose,
  actionLabel,
  onAction,
  actionPending = false,
}: {
  report: LibraryScanReport | null
  title?: string
  onClose: () => void
  actionLabel?: string
  onAction?: () => void
  actionPending?: boolean
}) {
  const t = useTranslations('admin.agentLibraryScan') as unknown as TFn
  if (!report) return null
  const warnings = report.summary?.warnings ?? 0
  const notes = report.summary?.notes ?? 0
  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('detailAria')}
      data-testid="agent-library-scan-sheet"
    >
      <div className="flex max-h-[80vh] w-full max-w-2xl flex-col gap-3 overflow-hidden rounded-xl bg-background p-4 shadow-elevation-xl">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="flex items-center gap-1.5 text-body font-medium">
              <ShieldCheck className="h-4 w-4" aria-hidden />
              {t('heading', { title: title ?? report.name })}
            </h4>
            <p className="text-label text-muted-foreground">
              {report.off
                ? t('offDesc')
                : t('summary', { warnings, notes, files: report.summary?.files ?? 0 })}
            </p>
          </div>
          <Button size="icon-sm" variant="ghost" onClick={onClose} aria-label={t('closeAria')}>
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
          {!report.off && report.findings.length === 0 && (
            <p className="flex items-center gap-1.5 rounded-md bg-muted/40 p-3 text-label text-muted-foreground">
              <Info className="h-4 w-4 shrink-0" aria-hidden />
              {report.missing ? t('missing') : t('clean')}
            </p>
          )}
          {report.findings.map((f, idx) => (
            <div
              key={`${f.file}-${f.line}-${f.rule}-${idx}`}
              className="rounded-lg bg-muted/40 p-2.5"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={scanBadgeClass(f.severity)}>
                  {f.severity === 'warning' ? (
                    <AlertTriangle className="mr-1 inline h-3 w-3" aria-hidden />
                  ) : (
                    <Info className="mr-1 inline h-3 w-3" aria-hidden />
                  )}
                  {f.severity === 'warning' ? t('severityWarning') : t('severityNote')} ·{' '}
                  {scanKindLabel(f.kind, t)}
                </span>
                <span className="text-label text-muted-foreground">
                  {f.file}:{f.line}
                </span>
              </div>
              <p className="mt-1 break-all text-label">{f.words}</p>
            </div>
          ))}
        </div>
        <p className="rounded-md bg-amber-500/10 p-2 text-label text-amber-700">
          {report.disclaimer ?? t('disclaimer')}
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="outline" onClick={onClose}>
            {t('close')}
          </Button>
          {actionLabel && onAction && (
            <Button size="sm" variant="outline" onClick={onAction} disabled={actionPending}>
              {actionLabel}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
