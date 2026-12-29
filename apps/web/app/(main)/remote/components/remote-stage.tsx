// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import * as React from 'react'
import { GAME_KEY_MAP, type Phase, type RemoteStats, type TouchMode } from '../remote-shared'

interface RemoteStageProps {
  immersive: boolean
  isPhoneUi: boolean
  pan: { x: number; y: number }
  zoom: number
  transport: 'avcc' | 'fmp4'
  stats: RemoteStats
  phase: Phase
  gameKeys: boolean
  surfaceRef: { current: HTMLDivElement | null }
  canvasRef: { current: HTMLCanvasElement | null }
  videoRef: { current: HTMLVideoElement | null }
  touchModeRef: { current: TouchMode }
  lastMouseRef: { current: { x: number; y: number } | null }
  sendInput: (event: unknown) => void
  tr: (key: string, values?: Record<string, string | number>) => string
}

export function RemoteStage(props: RemoteStageProps) {
  const {
    immersive,
    isPhoneUi,
    pan,
    zoom,
    transport,
    stats,
    phase,
    gameKeys,
    surfaceRef,
    canvasRef,
    videoRef,
    touchModeRef,
    lastMouseRef,
    sendInput,
    tr,
  } = props

  const normalized = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: (e.clientX - rect.left) / Math.max(1, rect.width),
      y: (e.clientY - rect.top) / Math.max(1, rect.height),
    }
  }

  const buttonName = (button: number): string => {
    if (button === 2) return 'right'
    if (button === 1) return 'middle'
    if (button === 3) return 'back'
    if (button === 4) return 'forward'
    return 'left'
  }

  return (
          <div
            className={
              immersive
                ? 'relative flex-1 overflow-hidden bg-black max-lg:min-h-0 max-lg:rounded-none max-lg:border-0'
                : 'relative overflow-hidden rounded-xl bg-black'
            }
          >
            {/* 缩放/平移只作用于本地画面，被控端分辨率不变；canvas 的 getBoundingClientRect
                会反映变换后的尺寸，所以触摸坐标归一化在放大后依然是准的 */}
            <div
              ref={surfaceRef}
              className={
                immersive
                  ? 'absolute inset-x-0 flex items-center justify-center ' +
                    (isPhoneUi ? 'inset-y-0' : 'top-[53px] bottom-[57px]')
                  : 'relative origin-center'
              }
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
            >
              <canvas
                ref={canvasRef}
                tabIndex={0}
                className="block h-auto w-full touch-none outline-none"
                style={{
                  display: transport === 'fmp4' ? 'none' : 'block',
                  aspectRatio: stats.width > 0 ? `${stats.width} / ${stats.height}` : '16 / 9',
                  ...(immersive
                    ? { width: '100%', height: '100%', objectFit: 'contain' as const }
                    : {}),
                }}
                onMouseEnter={(e) => {
                  // 指针进入画面时只重置基准位置，避免「移出再移入」产生一次大跳
                  lastMouseRef.current = { x: e.clientX, y: e.clientY }
                }}
                onMouseMove={(e) => {
                  if (touchModeRef.current === 'vpointer') {
                    const rect = e.currentTarget.getBoundingClientRect()
                    const last = lastMouseRef.current
                    lastMouseRef.current = { x: e.clientX, y: e.clientY }
                    if (!last) return
                    const dx = (e.clientX - last.x) / (rect.width || 1)
                    const dy = (e.clientY - last.y) / (rect.height || 1)
                    if (dx !== 0 || dy !== 0) sendInput({ type: 'mouse_rel', dx, dy })
                    return
                  }
                  const p = normalized(e)
                  sendInput({ type: 'mouse_move', x: p.x, y: p.y })
                }}
                onMouseDown={(e) => {
                  if (touchModeRef.current === 'vpointer') {
                    // 虚拟鼠标：按下不改光标位置，只在当前光标处按键
                    lastMouseRef.current = { x: e.clientX, y: e.clientY }
                    sendInput({ type: 'mouse_button', button: buttonName(e.button), down: true })
                    e.currentTarget.focus()
                    return
                  }
                  const p = normalized(e)
                  sendInput({ type: 'mouse_move', x: p.x, y: p.y })
                  sendInput({ type: 'mouse_button', button: buttonName(e.button), down: true })
                  e.currentTarget.focus()
                }}
                onMouseUp={(e) => {
                  sendInput({ type: 'mouse_button', button: buttonName(e.button), down: false })
                }}
                onContextMenu={(e) => e.preventDefault()}
                onKeyDown={(e) => {
                  e.preventDefault()
                  sendInput({
                    type: 'key',
                    code: gameKeys ? (GAME_KEY_MAP[e.code] ?? e.code) : e.code,
                    down: true,
                  })
                }}
                onKeyUp={(e) => {
                  e.preventDefault()
                  sendInput({
                    type: 'key',
                    code: gameKeys ? (GAME_KEY_MAP[e.code] ?? e.code) : e.code,
                    down: false,
                  })
                }}
              />
              {/* 手机端没有 WebCodecs，画面由 MSE 播 fMP4；video 与 canvas 共用同一套手势层 */}
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="block h-auto w-full touch-none outline-none"
                style={{
                  display: transport === 'fmp4' ? 'block' : 'none',
                  aspectRatio: stats.width > 0 ? `${stats.width} / ${stats.height}` : '16 / 9',
                  ...(immersive
                    ? { width: '100%', height: '100%', objectFit: 'contain' as const }
                    : {}),
                }}
              />
            </div>
            {phase !== 'streaming' && (
              <div className="font-[weight:inherit] pointer-events-none absolute inset-0 flex items-center justify-center text-body text-white/50">
                {phase === 'idle' ? tr('clickStartHint') : tr('waitingPicture')}
              </div>
            )}
          </div>
  )
}
