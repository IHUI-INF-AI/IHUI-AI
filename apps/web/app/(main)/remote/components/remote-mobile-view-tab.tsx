// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import {
  Check,
  Minus,
  MonitorPlay,
  Plus,
  RotateCcw,
  RotateCw,
  Shield,
  ShieldOff,
} from 'lucide-react'
import { Maximize2, Minimize2 } from '@/components/icons/lucide-safe'

import { QUALITY_PRESETS, type QualityKey } from '../remote-shared'
import type { MobileTabProps } from './remote-mobile-types'
import { RowTile, SectionTitle, StackTile } from './remote-mobile-ui'
import { Button } from '@ihui/ui-react'

const QUALITY_KEYS = ['smooth', 'hd', 'uhd', 'origin'] as const

/** 画面页：画质、缩放、全屏、旋转、隐私屏与多显示器切换。 */
export function ViewTab({
  quality,
  onApplyQuality,
  zoom,
  onZoomChange,
  onResetView,
  fullscreen,
  onToggleFullscreen,
  cssRotate,
  onToggleRotate,
  privacyOn,
  onTogglePrivacy,
  monitors,
  monitor,
  onApplyMonitor,
  flashHint,
}: MobileTabProps) {
  const t = useTranslations('remoteUi')
  const pct = Math.round(zoom * 100)
  const privacyNext = !privacyOn

  return (
    <div className="flex flex-col gap-2">
      <div>
        <SectionTitle>{t('quality')}</SectionTitle>
        <div className="grid grid-cols-2 gap-1.5">
          {QUALITY_KEYS.map((key) => {
            const preset = QUALITY_PRESETS[key as Exclude<QualityKey, 'custom'>]
            const active = quality === key
            return (
              <Button
                size="auto"
                variant="bare"
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onApplyQuality(key)
                  flashHint(t(preset.labelKey))
                }}
                className={
                  'flex min-h-14 flex-col items-start justify-center gap-0.5 px-2.5 text-left transition-[background-color,color,transform] duration-150 active:scale-[0.98] ' +
                  (active
                    ? 'bg-white text-black shadow-elevation-sm'
                    : 'bg-neutral-800 text-white/80 hover:bg-neutral-700 active:bg-neutral-600')
                }
              >
                <span className="flex w-full items-center justify-between text-label font-semibold leading-tight">
                  <span>{t(preset.labelKey)}</span>
                  {active && <Check className="h-3.5 w-3.5" />}
                </span>
                <span
                  className={
                    'text-size-badge leading-tight ' + (active ? 'text-black/55' : 'text-white/40')
                  }
                >
                  {t(preset.hintKey)}
                </span>
              </Button>
            )
          })}
        </div>
      </div>

      <div>
        <SectionTitle>{t('screenSection')}</SectionTitle>
        <div className="grid grid-cols-3 gap-1.5">
          <StackTile
            icon={<Minus />}
            label={t('zoomOut')}
            disabled={zoom <= 1.001}
            onClick={() => onZoomChange(Math.max(1, Math.round((zoom - 0.25) * 100) / 100))}
          />
          <Button
            size="sm"
            variant="bare"
            type="button"
            aria-label={t('reset')}
            onClick={() => {
              onResetView()
              flashHint(t('reset'))
            }}
            className="flex flex-col items-center justify-center gap-0.5 bg-neutral-800 px-1 text-white/85 hover:bg-neutral-700 active:scale-[0.97] active:bg-neutral-600"
          >
            <span className="text-label font-semibold leading-tight">{pct}%</span>
            <RotateCcw className="h-3 w-3 text-white/45" />
          </Button>
          <StackTile
            icon={<Plus />}
            label={t('zoomIn')}
            disabled={zoom >= 2.999}
            onClick={() => onZoomChange(Math.min(3, Math.round((zoom + 0.25) * 100) / 100))}
          />
        </div>

        <div className="mt-1 grid grid-cols-3 gap-1.5">
          <StackTile
            icon={fullscreen ? <Minimize2 /> : <Maximize2 />}
            label={fullscreen ? t('exitFullscreen') : t('fullscreen')}
            active={fullscreen}
            onClick={onToggleFullscreen}
          />
          <StackTile
            icon={<RotateCw />}
            label={cssRotate ? t('restorePortrait') : t('rotateLandscape')}
            active={cssRotate}
            onClick={onToggleRotate}
          />
          <StackTile
            icon={privacyOn ? <Shield /> : <ShieldOff />}
            label={t('privacyScreen')}
            active={privacyOn}
            onClick={() => {
              onTogglePrivacy()
              flashHint(`${t('privacyScreen')} · ${t(privacyNext ? 'on' : 'off')}`)
            }}
          />
        </div>
      </div>

      {monitors.length > 1 && (
        <div>
          <SectionTitle>{t('monitorsTitle', { count: monitors.length })}</SectionTitle>
          <div className="flex flex-col gap-1.5">
            {monitors.map((m) => {
              const label = t('monitorNumber', {
                index: m.index + 1,
                width: m.width,
                height: m.height,
              })
              return (
                <RowTile
                  key={m.index}
                  icon={<MonitorPlay />}
                  label={label}
                  active={monitor === m.index}
                  showCheck
                  onClick={() => {
                    onApplyMonitor(m.index)
                    flashHint(label)
                  }}
                />
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
