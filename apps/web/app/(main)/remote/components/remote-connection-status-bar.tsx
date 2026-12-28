// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

'use client'

import { Button } from '@ihui/ui-react'
import type { Phase, QualityKey } from '../remote-shared'

interface RemoteConnectionStatusBarProps {
  phase: Phase
  link: 'relay' | 'trying' | 'p2p'
  latency: number | null
  quality: QualityKey
  transfer: { name: string; pct: number; note: string } | null
  uploading?: boolean
  downloading?: boolean
  downloadPaused?: boolean
  uploadPaused?: boolean
  onPauseUpload?: () => void
  onResumeUpload?: () => void
  onCancelUpload?: () => void
  onPauseDownload?: () => void
  onResumeDownload?: () => void
  onCancelDownload?: () => void
  tr: (key: string, values?: Record<string, string | number>) => string
}

const QUALITY_LABEL_KEYS: Record<QualityKey, string> = {
  smooth: 'qualitySmooth',
  hd: 'qualityHd',
  uhd: 'qualityUhd',
  origin: 'qualityOrigin',
  custom: 'qualityCustom',
}

/**
 * 远程控制统一状态条：把连接阶段、直连/中继、画质、延迟和文件传输收口在一行，
 * 供 PC 与手机非沉浸视图一眼看清当前状态；不替代现有各面板里的细粒度控制。
 */
export function RemoteConnectionStatusBar({
  phase,
  link,
  latency,
  quality,
  transfer,
  uploading,
  downloading,
  downloadPaused,
  uploadPaused,
  onPauseUpload,
  onResumeUpload,
  onCancelUpload,
  onPauseDownload,
  onResumeDownload,
  onCancelDownload,
  tr,
}: RemoteConnectionStatusBarProps) {
  if (phase === 'idle') return null

  let phaseLabel = tr('connecting')
  if (phase === 'waiting') phaseLabel = tr('waiting')
  else if (phase === 'streaming') {
    phaseLabel = link === 'p2p' ? tr('streamingP2p') : tr('streamingRelay')
  } else if (phase === 'error') {
    phaseLabel = tr('connectionClosed')
  }

  const qualityLabel = tr('currentQuality', { quality: tr(QUALITY_LABEL_KEYS[quality]) })
  const showLatency = phase === 'streaming' && typeof latency === 'number' && latency >= 0

  return (
    <section
      aria-label={tr('streamingStatus')}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line-container bg-card px-3 py-2 text-label text-black/70 dark:text-white/75"
    >
      <span
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 font-medium"
      >
        <span
          aria-hidden="true"
          className={
            phase === 'streaming'
              ? 'inline-block h-2 w-2 rounded-full bg-emerald-500'
              : phase === 'error'
                ? 'inline-block h-2 w-2 rounded-full bg-red-500'
                : 'inline-block h-2 w-2 rounded-full bg-amber-500'
          }
        />
        {phaseLabel}
      </span>
      <span>{qualityLabel}</span>
      {showLatency ? <span>{tr('latencyValue', { latency })}</span> : null}
      {transfer ? (
        <span className="flex min-w-0 flex-wrap items-center gap-1.5" aria-live="polite">
          <span className="min-w-0 truncate">
            {transfer.name} {transfer.pct}% · {transfer.note}
          </span>
          {uploading ? (
            <span className="inline-flex items-center gap-1">
              {uploadPaused ? (
                <Button
                  variant="outline"
                  size="2xs"
                  onClick={onResumeUpload}
                  className="gap-0 rounded-md border-line-container-strong text-[length:inherit] shadow-none hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-white/5"
                >
                  {tr('uploadResume')}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="2xs"
                  onClick={onPauseUpload}
                  className="gap-0 rounded-md border-line-container-strong text-[length:inherit] shadow-none hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-white/5"
                >
                  {tr('uploadPause')}
                </Button>
              )}
              <Button
                variant="outline"
                size="2xs"
                onClick={onCancelUpload}
                className="gap-0 rounded-md border-line-container-strong text-[length:inherit] shadow-none hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-white/5"
              >
                {tr('uploadCancel')}
              </Button>
            </span>
          ) : null}
          {downloading ? (
            <span className="inline-flex items-center gap-1">
              {downloadPaused ? (
                <Button
                  variant="outline"
                  size="2xs"
                  onClick={onResumeDownload}
                  className="gap-0 rounded-md border-line-container-strong text-[length:inherit] shadow-none hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-white/5"
                >
                  {tr('downloadResume')}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="2xs"
                  onClick={onPauseDownload}
                  className="gap-0 rounded-md border-line-container-strong text-[length:inherit] shadow-none hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-white/5"
                >
                  {tr('downloadPause')}
                </Button>
              )}
              <Button
                variant="outline"
                size="2xs"
                onClick={onCancelDownload}
                className="gap-0 rounded-md border-line-container-strong text-[length:inherit] shadow-none hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-white/5"
              >
                {tr('downloadCancel')}
              </Button>
            </span>
          ) : null}
        </span>
      ) : null}
    </section>
  )
}
