// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  GAME_KEY_MAP,
  fitRemoteContentRect,
  normalizeRemotePoint,
  type Phase,
  type RemoteStats,
  type TouchMode,
} from '../remote-shared'
import { TapTarget } from '@ihui/ui-react'

interface RemoteStageProps {
  immersive: boolean
  isPhoneUi: boolean
  pan: { x: number; y: number }
  setPan: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>
  panMode: boolean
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
    setPan,
    panMode,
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

  const pressedButtonsRef = React.useRef<Set<string>>(new Set())
  const pressedKeysRef = React.useRef<Set<string>>(new Set())
  const panDragRef = React.useRef<{
    pointerId: number
    lastX: number
    lastY: number
  } | null>(null)
  const [panning, setPanning] = React.useState(false)

  const activeMediaSize = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    const width =
      transport === 'fmp4'
        ? video?.videoWidth || stats.width
        : canvas?.width || stats.width
    const height =
      transport === 'fmp4'
        ? video?.videoHeight || stats.height
        : canvas?.height || stats.height
    return { width, height }
  }

  const pointFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const { width, height } = activeMediaSize()
    return normalizeRemotePoint(
      e.clientX,
      e.clientY,
      e.currentTarget.getBoundingClientRect(),
      width,
      height,
    )
  }

  const buttonName = (button: number): string => {
    if (button === 2) return 'right'
    if (button === 1) return 'middle'
    if (button === 3) return 'back'
    if (button === 4) return 'forward'
    return 'left'
  }

  const releasePressed = () => {
    for (const button of pressedButtonsRef.current) {
      sendInput({ type: 'mouse_button', button, down: false })
    }
    pressedButtonsRef.current.clear()
    for (const code of pressedKeysRef.current) {
      sendInput({ type: 'key', code, down: false })
    }
    pressedKeysRef.current.clear()
  }

  // 放大后画面会以中心为原点溢出容器，把平移量限制在画面边缘内，
  // 避免鼠标拖动把远端画面整个甩出视口只剩黑底。
  const clampPan = (x: number, y: number) => {
    const el = surfaceRef.current
    const maxX = el ? Math.max(0, (el.offsetWidth * (zoom - 1)) / 2) : 0
    const maxY = el ? Math.max(0, (el.offsetHeight * (zoom - 1)) / 2) : 0
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    }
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
            {/* eslint-disable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions -- 整屏远程桌面需要直接接管鼠标与键盘输入 */}
            <TapTarget asChild><div
              ref={surfaceRef}
              role="application"
              tabIndex={0}
              className={
                (immersive
                  ? 'absolute inset-x-0 flex items-center justify-center ' +
                    (isPhoneUi ? 'inset-y-0' : 'top-[53px] bottom-[57px]')
                  : 'relative origin-center') + ' touch-none select-none outline-none'
              }
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                cursor: panning ? 'grabbing' : panMode && zoom > 1 ? 'grab' : undefined,
              }}
              onPointerEnter={(e) => {
                // 指针进入画面时只重置基准位置，避免「移出再移入」产生一次大跳
                if (e.pointerType === 'mouse') lastMouseRef.current = { x: e.clientX, y: e.clientY }
              }}
              onPointerMove={(e) => {
                if (e.pointerType !== 'mouse') return
                const drag = panDragRef.current
                if (drag && drag.pointerId === e.pointerId) {
                  const dx = e.clientX - drag.lastX
                  const dy = e.clientY - drag.lastY
                  drag.lastX = e.clientX
                  drag.lastY = e.clientY
                  lastMouseRef.current = { x: e.clientX, y: e.clientY }
                  if (dx !== 0 || dy !== 0) {
                    setPan((prev) => clampPan(prev.x + dx, prev.y + dy))
                  }
                  return
                }
                if (panMode && zoom > 1) {
                  lastMouseRef.current = { x: e.clientX, y: e.clientY }
                  return
                }
                if (touchModeRef.current === 'vpointer') {
                  const { width, height } = activeMediaSize()
                  const box = fitRemoteContentRect(
                    e.currentTarget.getBoundingClientRect(),
                    width,
                    height,
                  )
                  const last = lastMouseRef.current
                  lastMouseRef.current = { x: e.clientX, y: e.clientY }
                  if (!last) return
                  const dx = (e.clientX - last.x) / Math.max(1, box.width)
                  const dy = (e.clientY - last.y) / Math.max(1, box.height)
                  if (dx !== 0 || dy !== 0) sendInput({ type: 'mouse_rel', dx, dy })
                  return
                }
                const p = pointFromEvent(e)
                sendInput({ type: 'mouse_move', x: p.x, y: p.y })
              }}
              onPointerDown={(e) => {
                if (e.pointerType !== 'mouse') return
                const button = buttonName(e.button)
                e.currentTarget.focus({ preventScroll: true })
                if (zoom > 1 && (panMode || e.button === 1)) {
                  e.preventDefault()
                  panDragRef.current = {
                    pointerId: e.pointerId,
                    lastX: e.clientX,
                    lastY: e.clientY,
                  }
                  setPanning(true)
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId)
                  } catch {
                    // 某些旧 WebView 不支持指针捕获，仍可正常拖动
                  }
                  return
                }
                try {
                  e.currentTarget.setPointerCapture(e.pointerId)
                } catch {
                  // 某些旧 WebView 不支持指针捕获，仍可正常按下/抬起
                }
                pressedButtonsRef.current.add(button)
                if (touchModeRef.current === 'vpointer') {
                  // 虚拟鼠标：按下不改光标位置，只在当前光标处按键
                  lastMouseRef.current = { x: e.clientX, y: e.clientY }
                  sendInput({ type: 'mouse_button', button, down: true })
                  return
                }
                const p = pointFromEvent(e)
                sendInput({ type: 'mouse_move', x: p.x, y: p.y })
                sendInput({ type: 'mouse_button', button, down: true })
              }}
              onPointerUp={(e) => {
                if (e.pointerType !== 'mouse') return
                const drag = panDragRef.current
                if (drag && drag.pointerId === e.pointerId) {
                  panDragRef.current = null
                  setPanning(false)
                  try {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId)
                    }
                  } catch {
                    // 已自动释放
                  }
                  return
                }
                const button = buttonName(e.button)
                if (pressedButtonsRef.current.delete(button)) {
                  sendInput({ type: 'mouse_button', button, down: false })
                }
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId)
                  }
                } catch {
                  // 已自动释放
                }
              }}
              onPointerCancel={(e) => {
                if (e.pointerType !== 'mouse') return
                panDragRef.current = null
                setPanning(false)
                for (const button of pressedButtonsRef.current) {
                  sendInput({ type: 'mouse_button', button, down: false })
                }
                pressedButtonsRef.current.clear()
              }}
              onLostPointerCapture={() => {
                // 拖拽中切窗/失焦时指针捕获会丢，必须把按下的键补发抬起，避免远端卡键
                panDragRef.current = null
                setPanning(false)
                for (const button of pressedButtonsRef.current) {
                  sendInput({ type: 'mouse_button', button, down: false })
                }
                pressedButtonsRef.current.clear()
              }}
              onAuxClick={(e) => e.preventDefault()}
              onContextMenu={(e) => e.preventDefault()}
              onBlur={releasePressed}
              onKeyDown={(e) => {
                e.preventDefault()
                const code = gameKeys ? (GAME_KEY_MAP[e.code] ?? e.code) : e.code
                pressedKeysRef.current.add(code)
                sendInput({ type: 'key', code, down: true })
              }}
              onKeyUp={(e) => {
                e.preventDefault()
                const code = gameKeys ? (GAME_KEY_MAP[e.code] ?? e.code) : e.code
                pressedKeysRef.current.delete(code)
                sendInput({ type: 'key', code, down: false })
              }}
            >
              <canvas
                ref={canvasRef}
                className="pointer-events-none block h-auto w-full touch-none outline-none"
                style={{
                  display: transport === 'fmp4' ? 'none' : 'block',
                  aspectRatio: stats.width > 0 ? `${stats.width} / ${stats.height}` : '16 / 9',
                  ...(immersive
                    ? { width: '100%', height: '100%', objectFit: 'contain' as const }
                    : {}),
                }}
              />
              {/* 手机端没有 WebCodecs，画面由 MSE 播 fMP4；video 与 canvas 共用同一套手势层 */}
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="pointer-events-none block h-auto w-full touch-none outline-none"
                style={{
                  display: transport === 'fmp4' ? 'block' : 'none',
                  aspectRatio: stats.width > 0 ? `${stats.width} / ${stats.height}` : '16 / 9',
                  ...(immersive
                    ? { width: '100%', height: '100%', objectFit: 'contain' as const }
                    : {}),
                }}
              />
            </div></TapTarget>
            {/* eslint-enable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions */}
            {phase !== 'streaming' && (
              <div className="font-[weight:inherit] pointer-events-none absolute inset-0 flex items-center justify-center text-body text-white/50">
                {phase === 'idle' ? tr('clickStartHint') : tr('waitingPicture')}
              </div>
            )}
          </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
