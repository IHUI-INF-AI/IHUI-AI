// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Power } from 'lucide-react'

import { QUALITY_PRESETS, type QualityKey } from '../remote-shared'
import type { RemoteFloatingPanelProps } from './remote-mobile-types'
import { Button } from '@ihui/ui-react'

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl bg-white/[0.06] px-1 py-2.5">
      <span className="text-size-badge leading-none text-white/45">{label}</span>
      <span className="max-w-full truncate text-size-body-sm font-semibold leading-none">
        {value}
      </span>
    </div>
  )
}

/** 连接页：实时延迟/帧率/线路、当前画质与两步确认的断开按钮。 */
export function LinkTab({
  phase,
  link,
  stats,
  latency,
  quality,
  onDisconnect,
  onPanelOpenChange,
}: RemoteFloatingPanelProps) {
  const t = useTranslations('remoteUi')
  const [confirmOff, setConfirmOff] = React.useState(false)

  React.useEffect(() => {
    if (!confirmOff) return
    const timer = setTimeout(() => setConfirmOff(false), 3000)
    return () => clearTimeout(timer)
  }, [confirmOff])

  const preset =
    quality !== 'custom' ? QUALITY_PRESETS[quality as Exclude<QualityKey, 'custom'>] : null
  const qualityLabel = preset ? t(preset.labelKey) : t('qualityCustom')
  const linkLabel = link === 'p2p' ? t('p2p') : link === 'trying' ? t('connecting') : t('relay')
  const streaming = phase === 'streaming'

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="grid grid-cols-3 gap-1.5">
        <Metric label={t('latencyShort')} value={latency !== null ? `${latency} ms` : '—'} />
        <Metric label={t('fpsShort')} value={streaming ? `${Math.round(stats.fps)} fps` : '—'} />
        <Metric label={t('linkShort')} value={linkLabel} />
      </div>

      <div className="rounded-xl bg-white/[0.06] px-3 py-2.5 text-size-caption leading-relaxed text-white/55">
        <div>{t('currentQuality', { quality: qualityLabel })}</div>
        {stats.width > 0 && (
          <div className="mt-0.5">
            {t('statsLine', {
              width: stats.width,
              height: stats.height,
              fps: Math.round(stats.fps),
              kbps: Math.round(stats.kbps),
            })}
          </div>
        )}
      </div>

      <Button
        size="2xl"
        variant="bare"
        type="button"
        onClick={() => {
          if (!confirmOff) {
            setConfirmOff(true)
            return
          }
          onDisconnect()
          onPanelOpenChange(false)
        }}
        className={
          'mt-auto flex w-full shrink-0 items-center justify-center gap-2 rounded-md px-3 text-size-body-sm font-semibold transition-[background-color,transform] duration-150 active:scale-[0.98] ' +
          (confirmOff
            ? 'bg-red-500 text-white hover:bg-red-500/90'
            : 'bg-red-500/15 text-red-300 hover:bg-red-500/25')
        }
      >
        <Power className="h-4 w-4 shrink-0" />
        <span className="truncate">{confirmOff ? t('confirmDisconnect') : t('disconnectNow')}</span>
      </Button>
    </div>
  )
}
