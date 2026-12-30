// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Textarea, Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { Send, X } from 'lucide-react'
import { TOUCH_MODE_OPTIONS, type Phase, type TouchMode } from '../remote-shared'

interface RemoteStageControlsProps {
  phase: Phase
  immersive: boolean
  isPhoneUi: boolean
  touchMode: TouchMode
  setTouchMode: (mode: TouchMode) => void
  zoom: number
  setZoom: React.Dispatch<React.SetStateAction<number>>
  panMode: boolean
  setPanMode: React.Dispatch<React.SetStateAction<boolean>>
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
  panMode,
  setPanMode,
  setPan,
  keyboardOpen,
  setKeyboardOpen,
  compose,
  setCompose,
  sendCompose,
  sendInput,
  tr,
}: RemoteStageControlsProps) {
  const pressKey = (code: string) => {
    sendInput({ type: 'key', code, down: true })
    sendInput({ type: 'key', code, down: false })
  }
  const pressCombo = (mods: string[], code: string) => {
    for (const mod of mods) sendInput({ type: 'key', code: mod, down: true })
    pressKey(code)
    for (const mod of [...mods].reverse()) sendInput({ type: 'key', code: mod, down: false })
  }
  const pressCtrl = (code: string) => pressCombo(['ControlLeft'], code)
  const navKeys: Array<{ label: string; run: () => void }> = [
    { label: tr('keyEnter'), run: () => pressKey('Enter') },
    { label: tr('keyBackspace'), run: () => pressKey('Backspace') },
    { label: 'Tab', run: () => pressKey('Tab') },
    { label: 'Esc', run: () => pressKey('Escape') },
    { label: '↑', run: () => pressKey('ArrowUp') },
    { label: '↓', run: () => pressKey('ArrowDown') },
    { label: '←', run: () => pressKey('ArrowLeft') },
    { label: '→', run: () => pressKey('ArrowRight') },
  ]
  const modKeys: Array<{ label: string; run: () => void }> = [
    { label: 'Ctrl+C', run: () => pressCtrl('KeyC') },
    { label: 'Ctrl+V', run: () => pressCtrl('KeyV') },
    { label: 'Ctrl+Z', run: () => pressCtrl('KeyZ') },
    { label: 'Alt+Tab', run: () => pressCombo(['AltLeft'], 'Tab') },
    { label: 'Alt+F4', run: () => pressCombo(['AltLeft'], 'F4') },
    { label: 'Ctrl+Alt+Del', run: () => pressCombo(['ControlLeft', 'AltLeft'], 'Delete') },
    { label: 'Win', run: () => pressKey('MetaLeft') },
  ]
  const specialKeys = [...navKeys, ...modKeys]
  const phoneDeck = isPhoneUi && immersive
  const renderSpecialKey = (key: { label: string; run: () => void }) => (
    <Button
      size="sm"
      variant="bare"
      key={key.label}
      type="button"
      onClick={key.run}
      className="flex min-w-10 shrink-0 items-center justify-center rounded-md bg-white/[0.07] px-2.5 text-label font-medium text-white/85 transition-colors hover:bg-white/[0.14] active:scale-95 active:bg-white/25"
    >
      {key.label}
    </Button>
  )
  const composeRef = React.useRef<HTMLTextAreaElement>(null)
  React.useEffect(() => {
    if (!keyboardOpen || isPhoneUi) return
    const raf = window.requestAnimationFrame(() => composeRef.current?.focus())
    return () => window.cancelAnimationFrame(raf)
  }, [keyboardOpen, isPhoneUi])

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
                : /* 豁免类别:方向性边缘影 —— 沉浸黑底操作条贴屏幕底边上浮，需要向上的边缘投影；投影档位表只有向下投影，无方向性档 */
                  'font-[weight:inherit] fixed inset-x-0 bottom-0 z-30 flex flex-wrap items-center justify-end gap-1.5 border-t border-white/10 bg-[#0b0e14] px-3 py-2 text-label text-white shadow-[0_-4px_16px_rgba(0,0,0,0.35)] xl:absolute xl:z-20'
              : 'font-[weight:inherit] flex flex-wrap items-center justify-end gap-2 text-label'
          }
        >
          {isPhoneUi && (
            <div className="flex gap-1 rounded-md p-0.5">
              {TOUCH_MODE_OPTIONS.map(({ value: mode, labelKey }) => (
                <Tooltip key={mode} content={tr(labelKey)}>
                  <Button
                    variant="bare"
                    type="button"
                    onClick={() => setTouchMode(mode)}
                    className={
                      'rounded-md px-2.5 py-1 transition-colors ' +
                      (touchMode === mode
                        ? 'bg-cta text-cta-foreground'
                        : 'bg-white/[0.06] text-white/80 hover:bg-white/[0.14]')
                    }
                  >
                    {tr(labelKey)}
                  </Button>
                </Tooltip>
              ))}
            </div>
          )}
          <div className="flex items-center gap-1">
            <Button
              variant="bare"
              type="button"
              disabled={zoom <= 1}
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))}
              className="rounded-md border border-white/10 bg-white/[0.06] px-2.5 py-1 text-white/85 transition-colors hover:bg-white/[0.14] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {tr('zoomOut')}
            </Button>
            <span
              className={
                immersive
                  ? 'w-12 text-center tabular-nums text-white/70'
                  : 'w-12 text-center tabular-nums text-black/50 dark:text-white/60'
              }
            >
              {Math.round(zoom * 100)}%
            </span>
            <Button
              variant="bare"
              type="button"
              disabled={zoom >= 3}
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))))}
              className="rounded-md border border-white/10 bg-white/[0.06] px-2.5 py-1 text-white/85 transition-colors hover:bg-white/[0.14] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {tr('zoomIn')}
            </Button>
            <Button
              variant="bare"
              type="button"
              onClick={() => {
                setZoom(1)
                setPan({ x: 0, y: 0 })
                setPanMode(false)
              }}
              className="rounded-md border border-white/10 bg-white/[0.06] px-2.5 py-1 text-white/85 transition-colors hover:bg-white/[0.14]"
            >
              {tr('reset')}
            </Button>
            {!isPhoneUi && zoom > 1 && (
              <Tooltip content={tr('panHint')}>
                <Button
                  variant="bare"
                  type="button"
                  aria-pressed={panMode}
                  onClick={() => setPanMode((v) => !v)}
                  className={
                    'rounded-md border px-2.5 py-1 transition-colors ' +
                    (panMode
                      ? 'border-transparent bg-cta text-cta-foreground'
                      : 'border-white/10 bg-white/[0.06] text-white/85 hover:bg-white/[0.14]')
                  }
                >
                  {tr('pan')}
                </Button>
              </Tooltip>
            )}
            <Button
              variant="bare"
              type="button"
              onClick={() => setKeyboardOpen((v) => !v)}
              className={
                'rounded-md border px-2.5 py-1 transition-colors ' +
                (keyboardOpen
                  ? 'border-transparent bg-cta text-cta-foreground'
                  : 'border-white/10 bg-white/[0.06] text-white/85 hover:bg-white/[0.14]')
              }
            >
              {tr('keyboard')}
            </Button>
          </div>
        </div>
      )}

      {(phase === 'streaming' || phase === 'waiting') && keyboardOpen && (
        <div
          data-testid="remote-keyboard-deck"
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className={
            'flex flex-col gap-1.5 rounded-2xl bg-[#171b24] p-2 text-white shadow-elevation-xl ring-1 ring-line-inverse dark:ring-line-container-strong ' +
            (phoneDeck
              ? 'absolute bottom-2 left-2 right-2 z-30'
              : immersive
                ? 'absolute inset-x-0 bottom-14 z-30 mx-auto w-[calc(100%-1.5rem)] max-w-5xl'
                : 'relative z-20 w-full')
          }
        >
          <div className="flex items-center gap-1.5">
            <Textarea
              ref={composeRef}
              value={compose}
              onChange={(e) => setCompose(e.target.value)}
              rows={1}
              placeholder={tr('composePlaceholder')}
              className="font-[weight:inherit] min-h-8 flex-1 resize-none rounded-md bg-white/[0.06] px-3 py-1.5 text-size-body-sm leading-tight text-white outline-none ring-1 ring-transparent transition-colors placeholder:text-white/30 focus:bg-white/[0.09] focus:ring-line-inverse dark:focus:ring-line-container-strong"
            />
            <Button
              size="sm"
              variant="bare"
              type="button"
              onClick={sendCompose}
              disabled={!compose.trim()}
              className="flex shrink-0 items-center gap-1.5 rounded-md bg-white px-3 text-label font-semibold text-black transition-[opacity,transform] active:scale-95 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              {tr('send')}
            </Button>
            <Button
              size="icon"
              variant="bare"
              type="button"
              aria-label={tr('closeKeyboard')}
              onClick={() => setKeyboardOpen(false)}
              className="flex shrink-0 items-center justify-center rounded-md bg-white/[0.06] text-white/65 transition-colors hover:bg-white/[0.12] hover:text-white active:scale-95"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          {phoneDeck ? (
            <div className="flex flex-col gap-1.5" data-testid="remote-keyboard-deck-rows">
              <div className="flex flex-wrap gap-1.5">{navKeys.map(renderSpecialKey)}</div>
              <div className="flex flex-wrap gap-1.5">{modKeys.map(renderSpecialKey)}</div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">{specialKeys.map(renderSpecialKey)}</div>
          )}
        </div>
      )}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
