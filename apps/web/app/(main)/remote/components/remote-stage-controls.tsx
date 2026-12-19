// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import * as React from 'react'
import { Button, Textarea } from '@ihui/ui-react'
import { TOUCH_MODE_OPTIONS, type Phase, type TouchMode } from '../remote-shared'

export interface RemoteStageControlsProps {
  phase: Phase
  immersive: boolean
  isPhoneUi: boolean
  touchMode: TouchMode
  setTouchMode: (mode: TouchMode) => void
  zoom: number
  setZoom: React.Dispatch<React.SetStateAction<number>>
  setPan: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>
  keyboardOpen: boolean
  setKeyboardOpen: React.Dispatch<React.SetStateAction<boolean>>
  compose: string
  setCompose: React.Dispatch<React.SetStateAction<string>>
  sendCompose: () => void
  sendInput: (event: unknown) => void
  tr: (key: string, values?: Record<string, string | number>) => string
}

export function RemoteStageControls({
  phase,
  immersive,
  isPhoneUi,
  touchMode,
  setTouchMode,
  zoom,
  setZoom,
  setPan,
  keyboardOpen,
  setKeyboardOpen,
  compose,
  setCompose,
  sendCompose,
  sendInput,
  tr,
}: RemoteStageControlsProps) {
  return (
    <>
        {/* 手机上没有鼠标，操作方式必须显式告诉人；手感与 UU 远程一致。
            没画面时（idle/error）这条操作条是纯噪音，还会让人误以为"控制页跟以前一样"，
            所以只在已连上（streaming）或正在等画面（waiting）时才出现。 */}
        {(phase === 'streaming' || phase === 'waiting') && (
          <div
            className={
              immersive
                ? isPhoneUi
                  ? 'hidden'
                  : 'font-[weight:inherit] flex flex-wrap items-center justify-between gap-2 text-label absolute inset-x-0 bottom-0 z-20 gap-1.5 bg-black/60 px-2 py-2 [&_button]:border-line-inverse dark:border-line-container [&_button]:text-white/85'
                : 'font-[weight:inherit] flex flex-wrap items-center justify-between gap-2 text-label'
            }
          >
            <div className="flex gap-0.5 rounded-md p-0.5">
              {TOUCH_MODE_OPTIONS.map(({ value: mode, labelKey }) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTouchMode(mode)}
                  className={
                    'rounded-md px-2 py-1 transition-colors ' +
                    (touchMode === mode
                      ? 'bg-cta text-cta-foreground'
                      : 'text-black/60 hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10')
                  }
                >
                  {tr(labelKey)}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))}
                className="rounded-md border border-line-container px-2 py-1 text-black/60 transition-colors hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
              >
                {tr('zoomOut')}
              </button>
              <span className="w-12 text-center tabular-nums text-black/50 dark:text-white/50 max-md:text-white/60">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))))}
                className="rounded-md border border-line-container px-2 py-1 text-black/60 transition-colors hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
              >
                {tr('zoomIn')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1)
                  setPan({ x: 0, y: 0 })
                }}
                className="rounded-md border border-line-container px-2 py-1 text-black/60 transition-colors hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
              >
                {tr('reset')}
              </button>
              <button
                type="button"
                onClick={() => setKeyboardOpen((v) => !v)}
                className={
                  'rounded-md border border-line-container px-2 py-1 transition-colors ' +
                  (keyboardOpen
                    ? 'border-transparent bg-cta text-cta-foreground'
                    : 'border-line-container text-black/60 hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10')
                }
              >
                {tr('keyboard')}
              </button>
            </div>
          </div>
        )}

        {(phase === 'streaming' || phase === 'waiting') && keyboardOpen && (
          <div
            className={
              'flex flex-col gap-2 rounded-md border border-line-container p-2 ' +
              (immersive
                ? isPhoneUi
                  ? 'absolute inset-x-0 bottom-24 z-30 border-line-inverse dark:border-line-container bg-black/85 [&_button]:border-line-inverse dark:border-line-container [&_button]:text-white/85'
                  : ''
                : '')
            }
          >
            <Textarea
              value={compose}
              onChange={(e) => setCompose(e.target.value)}
              rows={2}
              placeholder={tr('composePlaceholder')}
              className={
                'font-[weight:inherit] w-full resize-none rounded-md border border-line-container bg-transparent px-2 py-1 text-body outline-none focus:border-line-focus ' +
                (isPhoneUi
                  ? 'border-line-inverse dark:border-line-container text-white placeholder:text-white/40'
                  : '')
              }
            />
            <div className="font-[weight:inherit] flex flex-wrap gap-1 text-label">
              <Button
                type="button"
                onClick={sendCompose}
                className="rounded-md bg-cta px-3 py-1 text-cta-foreground"
              >
                {tr('send')}
              </Button>
              {(
                [
                  ['Enter', tr('keyEnter')],
                  ['Backspace', tr('keyBackspace')],
                  ['Tab', 'Tab'],
                  ['Escape', 'Esc'],
                  ['ArrowUp', '↑'],
                  ['ArrowDown', '↓'],
                  ['ArrowLeft', '←'],
                  ['ArrowRight', '→'],
                ] as const
              ).map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    sendInput({ type: 'key', code, down: true })
                    sendInput({ type: 'key', code, down: false })
                  }}
                  className="rounded-md border border-line-container px-2 py-1 text-black/60 transition-colors hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
    </>
  )
}
