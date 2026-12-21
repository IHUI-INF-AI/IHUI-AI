// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import * as React from 'react'
import { AlertTriangle, Info } from 'lucide-react'
import type { LibraryScanReport } from './agent-library-scan-types'

/** 列表里的安全检测标记：本地规则可能误报，点击打开明细。 */
export function ScanTags({
  report,
  onOpen,
}: {
  report?: LibraryScanReport
  onOpen: (report: LibraryScanReport) => void
}) {
  if (!report || report.off) return null
  const warnings = report.summary?.warnings ?? 0
  const notes = report.summary?.notes ?? 0
  if (warnings === 0 && notes === 0) return null
  return (
    <button
      type="button"
      onClick={() => onOpen(report)}
      title="本地静态规则检查，可能误报；点击查看明细"
      aria-label={`查看 ${report.name} 的安全检测明细，本地规则可能误报`}
      className="inline-flex items-center gap-0.5 rounded bg-amber-500/10 px-1.5 py-0.5 text-label text-amber-600 hover:bg-amber-500/20"
    >
      {warnings > 0 ? (
        <>
          <AlertTriangle className="h-3 w-3" aria-hidden />
          安全提醒 {warnings}
        </>
      ) : (
        <>
          <Info className="h-3 w-3" aria-hidden />
          提示 {notes}
        </>
      )}
    </button>
  )
}

export function ScanLegend({ off, hasWarnings }: { off?: boolean; hasWarnings?: boolean }) {
  if (off) {
    return (
      <p className="text-label text-muted-foreground">
        安全检测已关闭：扫描不读取文件，也不显示“未发现问题”。
      </p>
    )
  }
  if (!hasWarnings) return null
  return (
    <p className="text-label text-amber-700">
      安全检测为本地静态规则，可能误报；点击条目上的警告标记查看原文行号与片段。
    </p>
  )
}
