// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// button-exempt-file: 本文件属「远程控制台沉浸黑底视觉域」的组成部分——按钮统一为
//   font-[weight:inherit] 继承字重、border-stroke-inverse dark:border-stroke-strong 半透明白描边、hover:bg-white/10 半透明悬停、
//   max-md: 响应式变体(hidden↔inline-flex 切换,Button 基座 inline-flex 会盖掉 hidden)、
//   画布浮层绝对定位;且多为 `'…' + (cond ? 'a' : 'b')` 的运行时拼接,静态判据读不到完整外观。
//   迁入 @ihui/ui-react 的 Button 会同时丢字重继承、响应式切换与浮层定位。
//   与 apps/web/app/(main)/remote/page.tsx、apps/web/src/components/remote/RemoteConsole.tsx
//   同一视觉域、同一出路:该域若要统一,须先定义「沉浸域按钮档」=半透明白描边 + 字重继承 + 浮层定位三件套。
//   复核期限 @2027-06-30。

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { MoreHorizontal, X } from 'lucide-react'

import {
  QUALITY_PRESETS,
  TOUCH_MODE_OPTIONS,
  type MonitorInfo,
  type QualityKey,
  type TouchMode,
} from '../remote-shared'
import type { TransferProgress } from './remote-session-panel'

export interface FabDragState {
  dragging: boolean
  sx: number
  sy: number
  ox: number
  oy: number
  moved: number
}

interface RemoteFloatingPanelProps {
  visible: boolean
  panelOpen: boolean
  onPanelOpenChange: (open: boolean) => void
  fabPos: { x: number; y: number }
  onFabPosChange: (pos: { x: number; y: number }) => void
  fabDrag: React.RefObject<FabDragState>
  touchMode: TouchMode
  onTouchModeChange: (mode: TouchMode) => void
  zoom: number
  onZoomChange: (zoom: number) => void
  onResetView: () => void
  keyboardOpen: boolean
  onToggleKeyboard: () => void
  fullscreen: boolean
  onToggleFullscreen: () => void
  onSendCombo: (code: string) => void
  onSendKey: (code: string) => void
  cssRotate: boolean
  onToggleRotate: () => void
  privacyOn: boolean
  onTogglePrivacy: () => void
  quality: QualityKey
  onApplyQuality: (key: QualityKey) => void
  clipboardOn: boolean
  onToggleClipboard: () => void
  audioOn: boolean
  onToggleAudio: () => void
  termOpen: boolean
  onToggleTerm: () => void
  fileInputRef: React.RefObject<HTMLInputElement | null>
  miniOn: boolean
  onToggleMini: () => void
  downloadPath: string
  onDownloadPathChange: (value: string) => void
  onDownloadFile: () => void
  monitors: MonitorInfo[]
  monitor: number
  onApplyMonitor: (index: number) => void
  transfer: TransferProgress | null
  latency: number | null
  onPushClipboard: () => void
  onDisconnect: () => void
}

/**
 * UU 远程同款：侧边悬浮球 + 功能面板。全屏远控时不再常驻工具栏，
 * 画面本身占满整屏，键鼠模式、缩放、键盘、系统动作全从球里进。
 * 属远程控制台沉浸黑底视觉域：半透明白描边 + 字重继承 + 浮层定位。
 */
export function RemoteFloatingPanel({
  visible,
  panelOpen,
  onPanelOpenChange,
  fabPos,
  onFabPosChange,
  fabDrag,
  touchMode,
  onTouchModeChange,
  zoom,
  onZoomChange,
  onResetView,
  keyboardOpen,
  onToggleKeyboard,
  fullscreen,
  onToggleFullscreen,
  onSendCombo,
  onSendKey,
  cssRotate,
  onToggleRotate,
  privacyOn,
  onTogglePrivacy,
  quality,
  onApplyQuality,
  clipboardOn,
  onToggleClipboard,
  audioOn,
  onToggleAudio,
  termOpen,
  onToggleTerm,
  fileInputRef,
  miniOn,
  onToggleMini,
  downloadPath,
  onDownloadPathChange,
  onDownloadFile,
  monitors,
  monitor,
  onApplyMonitor,
  transfer,
  latency,
  onPushClipboard,
  onDisconnect,
}: RemoteFloatingPanelProps) {
  const t = useTranslations('remoteUi')
  if (!visible) return null

  return (
    <>
      <button
        type="button"
        aria-label={panelOpen ? t('collapsePanel') : t('openPanel')}
        onPointerDown={(e) => {
          // 悬浮球与画面是两个兄弟层：这里必须断掉冒泡，
          // 否则 Android WebView 会把同一次触摸再递给画面手势层，
          // 表现为「点球开面板的同时被控端鼠标也跳一下」（2026-12-07 模拟器实测）。
          e.stopPropagation()
          const d = fabDrag.current
          d.dragging = true
          d.moved = 0
          d.sx = e.clientX
          d.sy = e.clientY
          d.ox = fabPos.x
          d.oy = fabPos.y
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          e.stopPropagation()
          const d = fabDrag.current
          if (!d.dragging) return
          const dx = e.clientX - d.sx
          const dy = e.clientY - d.sy
          d.moved = Math.max(d.moved, Math.abs(dx) + Math.abs(dy))
          onFabPosChange({ x: d.ox + dx, y: d.oy + dy })
        }}
        onPointerUp={(e) => {
          e.stopPropagation()
          fabDrag.current.dragging = false
        }}
        onClick={(e) => {
          e.stopPropagation()
          if (fabDrag.current.moved > 8) return
          onPanelOpenChange(!panelOpen)
        }}
        className="absolute z-[80] flex h-12 w-12 cursor-grab touch-none select-none items-center justify-center rounded-md border border-stroke-inverse dark:border-stroke-default bg-black text-white shadow-elevation-xl active:cursor-grabbing"
        style={{ right: 14 - fabPos.x, bottom: 88 - fabPos.y }}
      >
        {panelOpen ? <X className="h-5 w-5" /> : <MoreHorizontal className="h-5 w-5" />}
      </button>

      {panelOpen && (
        <div
          className={
            'absolute z-[79] flex max-h-[calc(100dvh-170px)] w-[min(19rem,calc(100vw-1.5rem))] flex-col gap-2 overflow-y-auto overscroll-contain rounded-2xl border border-stroke-inverse dark:border-stroke-default bg-black p-2.5 text-label text-white shadow-elevation-xl'
          }
          style={{ right: 12 - fabPos.x, bottom: 150 - fabPos.y }}
        >
          <div className="flex items-center justify-between px-0.5">
            <span className="font-[weight:inherit] text-white/60">{t('mouseOperation')}</span>
            <button
              type="button"
              onClick={() => onPanelOpenChange(false)}
              aria-label={t('collapsePanelShort')}
              className="rounded-md p-1 text-white/60 hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {TOUCH_MODE_OPTIONS.map(({ value, labelKey }) => (
              <button
                key={value}
                type="button"
                onClick={() => onTouchModeChange(value)}
                className={
                  'rounded-md border border-stroke-default px-2 py-1.5 transition-colors ' +
                  (touchMode === value
                    ? 'border-transparent bg-cta text-cta-foreground'
                    : 'border-stroke-inverse dark:border-stroke-default text-white/85 hover:bg-white/10')
                }
              >
                {t(labelKey)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={() => onZoomChange(Math.max(1, Number((zoom - 0.5).toFixed(2))))}
              className="rounded-md border border-stroke-inverse dark:border-stroke-default px-1 py-1.5 hover:bg-white/10"
            >
              {t('zoomOut')}
            </button>
            <button
              type="button"
              onClick={onResetView}
              className="rounded-md border border-stroke-inverse dark:border-stroke-default px-1 py-1.5 tabular-nums hover:bg-white/10"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => onZoomChange(Math.min(3, Number((zoom + 0.5).toFixed(2))))}
              className="rounded-md border border-stroke-inverse dark:border-stroke-default px-1 py-1.5 hover:bg-white/10"
            >
              {t('zoomIn')}
            </button>
            <button
              type="button"
              onClick={onToggleKeyboard}
              className={
                'rounded-md border border-stroke-default px-1 py-1.5 ' +
                (keyboardOpen
                  ? 'border-transparent bg-cta text-cta-foreground'
                  : 'border-stroke-inverse dark:border-stroke-default hover:bg-white/10')
              }
            >
              {t('keyboard')}
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1">
            <Button
              variant="outline"
              type="button"
              onClick={onToggleFullscreen}
              className="rounded-md border border-stroke-inverse dark:border-stroke-default px-1 py-1.5 hover:bg-white/10"
            >
              {fullscreen ? t('exitFullscreen') : t('fullscreen')}
            </Button>
            <button
              type="button"
              onClick={() => onSendCombo('KeyD')}
              className="rounded-md border border-stroke-inverse dark:border-stroke-default px-1 py-1.5 hover:bg-white/10"
            >
              {t('desktop')}
            </button>
            <button
              type="button"
              onClick={() => onSendCombo('Tab')}
              className="rounded-md border border-stroke-inverse dark:border-stroke-default px-1 py-1.5 hover:bg-white/10"
            >
              {t('window')}
            </button>
            <button
              type="button"
              onClick={onToggleRotate}
              className="rounded-md border border-stroke-inverse dark:border-stroke-default px-1 py-1.5 hover:bg-white/10"
            >
              {cssRotate ? t('portrait') : t('landscape')}
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={() => onSendKey('AudioVolumeDown')}
              aria-label={t('volumeDown')}
              className="rounded-md border border-stroke-inverse dark:border-stroke-default px-1 py-1.5 hover:bg-white/10"
            >
              {t('volumeMinus')}
            </button>
            <button
              type="button"
              onClick={() => onSendKey('AudioVolumeMute')}
              aria-label={t('mute')}
              className="rounded-md border border-stroke-inverse dark:border-stroke-default px-1 py-1.5 hover:bg-white/10"
            >
              {t('mute')}
            </button>
            <button
              type="button"
              onClick={() => onSendKey('AudioVolumeUp')}
              aria-label={t('volumeUp')}
              className="rounded-md border border-stroke-inverse dark:border-stroke-default px-1 py-1.5 hover:bg-white/10"
            >
              {t('volumePlus')}
            </button>
            <button
              type="button"
              onClick={onTogglePrivacy}
              aria-pressed={privacyOn}
              className={
                'rounded-md border border-stroke-default px-1 py-1.5 ' +
                (privacyOn
                  ? 'border-transparent bg-cta text-cta-foreground'
                  : 'border-stroke-inverse dark:border-stroke-default hover:bg-white/10')
              }
            >
              {t('privacyScreen')}
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {(Object.keys(QUALITY_PRESETS) as Exclude<QualityKey, 'custom'>[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => onApplyQuality(key)}
                aria-pressed={quality === key}
                className={
                  'rounded-md border border-stroke-default px-1 py-1.5 ' +
                  (quality === key
                    ? 'border-transparent bg-cta text-cta-foreground'
                    : 'border-stroke-inverse dark:border-stroke-default hover:bg-white/10')
                }
              >
                {t(QUALITY_PRESETS[key].labelKey)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-5 gap-1">
            <Button
              type="button"
              onClick={onToggleClipboard}
              aria-pressed={clipboardOn}
              className={
                'rounded-md border border-stroke-default px-1 py-1.5 ' +
                (clipboardOn
                  ? 'border-transparent bg-cta text-cta-foreground'
                  : 'border-stroke-inverse dark:border-stroke-default hover:bg-white/10')
              }
            >
              {t('clipboardState', { state: clipboardOn ? t('on') : t('off') })}
            </Button>
            <Button
              type="button"
              onClick={onToggleAudio}
              aria-pressed={audioOn}
              className={
                'rounded-md border border-stroke-default px-1 py-1.5 ' +
                (audioOn
                  ? 'border-transparent bg-cta text-cta-foreground'
                  : 'border-stroke-inverse dark:border-stroke-default hover:bg-white/10')
              }
            >
              {t('soundState', { state: audioOn ? t('on') : t('off') })}
            </Button>
            <button
              type="button"
              onClick={onToggleTerm}
              aria-pressed={termOpen}
              className={
                'rounded-md border border-stroke-default px-1 py-1.5 ' +
                (termOpen
                  ? 'border-transparent bg-cta text-cta-foreground'
                  : 'border-stroke-inverse dark:border-stroke-default hover:bg-white/10')
              }
            >
              {t('terminal')}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-md border border-stroke-inverse dark:border-stroke-default px-1 py-1.5 hover:bg-white/10"
            >
              {t('sendFile')}
            </button>
            <button
              type="button"
              onClick={onToggleMini}
              aria-pressed={miniOn}
              className={
                'rounded-md border border-stroke-default px-1 py-1.5 ' +
                (miniOn
                  ? 'border-transparent bg-cta text-cta-foreground'
                  : 'border-stroke-inverse dark:border-stroke-default hover:bg-white/10')
              }
            >
              {t('mini')}
            </button>
          </div>
          <div className="flex gap-1">
            <input
              value={downloadPath}
              onChange={(e) => onDownloadPathChange(e.target.value)}
              placeholder={t('pcPathPlaceholder')}
              className="h-8 min-w-0 flex-1 rounded-md border border-stroke-inverse dark:border-stroke-default bg-white/10 px-2 text-label text-white placeholder:text-white/40 focus:border-stroke-inverse dark:border-stroke-default focus:outline-none"
            />
            <Button
              variant="outline"
              type="button"
              onClick={onDownloadFile}
              className="rounded-md border border-stroke-inverse dark:border-stroke-default px-2 text-label hover:bg-white/10"
            >
              {t('retrieve')}
            </Button>
          </div>
          {monitors.length > 1 && (
            <div className="flex flex-wrap gap-1">
              {monitors.map((m) => (
                <button
                  key={m.index}
                  type="button"
                  onClick={() => onApplyMonitor(m.index)}
                  aria-pressed={monitor === m.index}
                  className={
                    'rounded-md border border-stroke-default px-1.5 py-1 text-label ' +
                    (monitor === m.index
                      ? 'border-transparent bg-cta text-cta-foreground'
                      : 'border-stroke-inverse dark:border-stroke-default hover:bg-white/10')
                  }
                >
                  {t('screenNumber', { index: m.index + 1 })}
                </button>
              ))}
            </div>
          )}
          {transfer && (
            <div className="flex flex-col gap-0.5 px-1">
              <div className="flex items-center justify-between text-label text-white/70">
                <span className="truncate">{transfer.name}</span>
                <span className="tabular-nums">{transfer.pct}%</span>
              </div>
              <div className="h-1 overflow-hidden rounded-xs bg-white/15">
                <div
                  className="h-full bg-white transition-all"
                  style={{ width: `${transfer.pct}%` }}
                />
              </div>
              <span className="text-label text-white/45">{transfer.note}</span>
            </div>
          )}
          <div className="flex items-center justify-between px-1 text-label text-white/55">
            <span>{latency !== null ? t('latencyValue', { latency }) : t('latencyMeasuring')}</span>
            <button type="button" onClick={onPushClipboard} className="hover:text-white">
              {t('pushClipboard')}
            </button>
          </div>
          <button
            type="button"
            onClick={onDisconnect}
            className="mt-0.5 rounded-md bg-red-500/15 px-2 py-2 text-red-300 hover:bg-red-500/25"
          >
            {t('disconnectNow')}
          </button>
        </div>
      )}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
