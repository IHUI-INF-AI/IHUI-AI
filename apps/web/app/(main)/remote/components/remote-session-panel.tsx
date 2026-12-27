// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// button-exempt-file: 本文件属「远程控制台沉浸黑底视觉域」的组成部分——按钮统一为
//   font-[weight:inherit] 继承字重、border-line-inverse dark:border-line-container-strong 半透明白描边、hover:bg-white/10 半透明悬停、
//   max-md: 响应式变体(hidden↔inline-flex 切换,Button 基座 inline-flex 会盖掉 hidden)、
//   画布浮层绝对定位;且多为 `'…' + (cond ? 'a' : 'b')` 的运行时拼接,静态判据读不到完整外观。
//   迁入 @ihui/ui-react 的 Button 会同时丢字重继承、响应式切换与浮层定位。
//   与 apps/web/app/(main)/remote/page.tsx、apps/web/src/components/remote/RemoteConsole.tsx
//   同一视觉域、同一出路:该域若要统一,须先定义「沉浸域按钮档」=半透明白描边 + 字重继承 + 浮层定位三件套。
//   复核期限 @2027-06-30。

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Button, Input } from '@ihui/ui-react'
import { Clipboard, FolderUp, MonitorSmartphone, Shield, ShieldOff } from 'lucide-react'

import { QUALITY_PRESETS, type MonitorInfo, type QualityKey } from '../remote-shared'

export type SessionMenu = '' | 'quality' | 'files' | 'more'

export interface TransferProgress {
  name: string
  pct: number
  note: string
}

export interface RemoteSessionPanelProps {
  menu: SessionMenu
  quality: QualityKey
  latency: number | null
  monitors: MonitorInfo[]
  monitor: number
  /** 被控端自报能力（ready.caps）。空数组 = 旧版被控端没报，按"全都试"处理。 */
  caps: string[]
  privacyOn: boolean
  transfer: TransferProgress | null
  downloadPath: string
  fileInputRef: React.RefObject<HTMLInputElement | null>
  onApplyQuality: (key: QualityKey) => void
  onApplyMonitor: (index: number) => void
  onTogglePrivacy: () => void
  onPushClipboard: () => void
  onDownloadPathChange: (value: string) => void
  onDownloadFile: () => void
}

/**
 * 会话面板：画质档位 / 文件传输 / 更多设置，挂在顶栏下方。
 * 视觉属远程控制台沉浸黑底域：半透明白描边 + 字重继承，不迁 @ihui/ui-react 常规按钮档。
 */
export function RemoteSessionPanel({
  menu,
  quality,
  latency,
  monitors,
  monitor,
  caps,
  privacyOn,
  transfer,
  downloadPath,
  fileInputRef,
  onApplyQuality,
  onApplyMonitor,
  onTogglePrivacy,
  onPushClipboard,
  onDownloadPathChange,
  onDownloadFile,
}: RemoteSessionPanelProps) {
  const t = useTranslations('remoteUi')
  if (!menu) return null
  // 老被控端不报 caps，一律放行（保持原来的"点了才知道"），新版按自报能力收窄
  const can = (key: string) => caps.length === 0 || caps.includes(key)

  return (
    <div className="absolute right-3 top-full z-30 mt-2 w-[min(92vw,440px)] rounded-xl border border-line-inverse dark:border-line-container bg-black p-3 text-white shadow-elevation-lg">
      {menu === 'quality' && (
        <div className="flex flex-col gap-2">
          <span className="text-label text-white/70">
            {t('qualityTitle')}
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(QUALITY_PRESETS) as Exclude<QualityKey, 'custom'>[]).map((key) => {
              const preset = QUALITY_PRESETS[key]
              const active = quality === key
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onApplyQuality(key)}
                  aria-pressed={active}
                  className={
                    'flex flex-col items-start gap-0.5 rounded-md border border-line-container px-2.5 py-2 text-left text-body hover:bg-white/10 ' +
                    (active
                      ? 'border-line-inverse dark:border-line-container bg-white/20'
                      : 'border-line-inverse dark:border-line-container')
                  }
                >
                  <span className="font-medium">{t(preset.labelKey)}</span>
                  <span className="text-label text-white/65">
                    {t('fpsBitrate', { fps: preset.fps, bitrate: preset.bitrateMbps })}
                  </span>
                  <span className="text-label text-white/50">{t(preset.hintKey)}</span>
                </button>
              )
            })}
          </div>
          <span className="text-label text-white/55">
            {t('currentQuality', { quality: QUALITY_PRESETS[quality as Exclude<QualityKey, 'custom'>] ? t(QUALITY_PRESETS[quality as Exclude<QualityKey, 'custom'>].labelKey) : t('qualityCustom') })}
            {latency !== null ? ` · ${t('latencyValue', { latency })}` : ''}
          </span>
        </div>
      )}

      {menu === 'files' && (
        <div className="flex flex-col gap-2">
          <span className="text-label text-white/70">{t('phonePcFiles')}</span>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-white px-3 text-body font-medium text-black hover:bg-white/90"
          >
            <FolderUp className="h-4 w-4" />
            {t('chooseFileToPc')}
          </button>
          <span className="text-label text-white/50">
            {t('uploadHint')}
          </span>
          <div className="flex flex-col gap-1.5">
            <span className="text-label text-white/70">{t('retrieveFromPc')}</span>
            <div className="flex gap-2">
              <Input
                value={downloadPath}
                onChange={(e) => onDownloadPathChange(e.target.value)}
                placeholder="C:/Users/Administrator/Desktop/a.zip"
                className="h-9 min-w-0 flex-1 rounded-md border border-line-inverse dark:border-line-container bg-white/10 px-2.5 text-body text-white placeholder:text-white/40 focus:border-line-inverse dark:border-line-container focus:outline-none"
              />
              <Button
                variant="outline"
                type="button"
                onClick={onDownloadFile}
                className="inline-flex shrink-0 items-center rounded-md border border-line-inverse dark:border-line-container-strong px-2.5 text-body hover:bg-white/10"
              >
                {t('retrieve')}
              </Button>
            </div>
          </div>
          {transfer && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-label">
                <span className="truncate text-white/80">{transfer.name}</span>
                <span className="tabular-nums text-white/60">{transfer.pct}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-xs bg-white/15">
                <div
                  className="h-full bg-white transition-all"
                  style={{ width: `${transfer.pct}%` }}
                />
              </div>
              <span className="text-label text-white/55">{transfer.note}</span>
            </div>
          )}
        </div>
      )}

      {menu === 'more' && (
        <div className="flex flex-col gap-2">
          <span className="text-label text-white/70">{t('sessionSettings')}</span>
          <button
            type="button"
            onClick={onTogglePrivacy}
            disabled={!can('privacy')}
            aria-pressed={privacyOn}
            className={
              'inline-flex h-9 items-center justify-between gap-2 rounded-md border border-line-container px-2.5 text-body hover:bg-white/10 disabled:opacity-40 ' +
              (privacyOn
                ? 'border-line-inverse dark:border-line-container bg-white/20'
                : 'border-line-inverse dark:border-line-container')
            }
          >
            <span className="inline-flex items-center gap-2">
              {privacyOn ? <ShieldOff className="h-4 w-4" /> : <Shield className="h-4 w-4" />}
              {t('privacyScreen')}
            </span>
            <span className="text-label text-white/60">
              {!can('privacy') ? t('phoneUnsupported') : privacyOn ? t('enabled') : t('disabled')}
            </span>
          </button>
          <div className="flex flex-col gap-1.5">
            <span className="text-label text-white/70">{t('monitorsTitle', { count: monitors.length || 1 })}</span>
            <div className="flex flex-wrap gap-1.5">
              {!can('monitors') ? (
                <span className="text-label text-white/50">{t('monitorSwitchUnsupported')}</span>
              ) : monitors.length > 0 ? (
                monitors.map((m) => (
                  <button
                    key={m.index}
                    type="button"
                    onClick={() => onApplyMonitor(m.index)}
                    aria-pressed={monitor === m.index}
                    className={
                      'inline-flex h-8 items-center gap-1.5 rounded-md border border-line-container px-2 text-label hover:bg-white/10 ' +
                      (monitor === m.index
                        ? 'border-line-inverse dark:border-line-container bg-white/20'
                        : 'border-line-inverse dark:border-line-container')
                    }
                  >
                    <MonitorSmartphone className="h-3.5 w-3.5" />
                    {t('monitorNumber', { index: m.index + 1, width: m.width, height: m.height })}
                  </button>
                ))
              ) : (
                <span className="text-label text-white/50">
                  {t('monitorListUnavailable')}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onPushClipboard}
            disabled={!can('clipboard')}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-line-inverse dark:border-line-container text-body hover:bg-white/10 disabled:opacity-40"
          >
            <Clipboard className="h-4 w-4" />
            {can('clipboard') ? t('pushClipboardShort') : t('clipboardUnsupported')}
          </button>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
