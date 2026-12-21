// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import * as React from 'react'
import { AlertTriangle, Info, ShieldCheck, X } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import {
  SCAN_DISCLAIMER,
  scanBadgeClass,
  scanKindLabel,
  type LibraryScanReport,
} from './agent-library-scan-types'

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
  if (!report) return null
  const warnings = report.summary?.warnings ?? 0
  const notes = report.summary?.notes ?? 0
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="安全检测明细"
      data-testid="agent-library-scan-sheet"
    >
      <div className="flex max-h-[80vh] w-full max-w-2xl flex-col gap-3 overflow-hidden rounded-xl bg-background p-4 shadow-xl">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="flex items-center gap-1.5 text-body font-medium">
              <ShieldCheck className="h-4 w-4" aria-hidden />
              安全检测：{title ?? report.name}
            </h4>
            <p className="text-label text-muted-foreground">
              {report.off
                ? '安全检测已在设置中关闭，扫描不会读取任何文件。'
                : `警告 ${warnings} 条，提示 ${notes} 条（已扫描 ${report.summary?.files ?? 0} 个文件）`}
            </p>
          </div>
          <Button size="sm" variant="ghost" onClick={onClose} aria-label="关闭安全检测明细">
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
          {!report.off && report.findings.length === 0 && (
            <p className="flex items-center gap-1.5 rounded-md bg-muted/40 p-3 text-label text-muted-foreground">
              <Info className="h-4 w-4 shrink-0" aria-hidden />
              {report.missing ? '技能源文件缺失，无法检测。' : '没有发现需要注意的内容。'}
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
                  {f.severity === 'warning' ? '警告' : '提示'} · {scanKindLabel(f.kind)}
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
          {report.disclaimer ?? SCAN_DISCLAIMER}
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="outline" onClick={onClose}>
            关闭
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
