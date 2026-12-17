// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Maximize2 } from 'lucide-react'
import { Button } from '@ihui/ui-react'

interface RemoteMiniWindowProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>
  onInput: (event: unknown) => void
  onClose: () => void
}

/**
 * 小窗模式：对齐 UU 远程「小窗」；支持文档画中画时挂在系统级置顶窗口里，
 * 浏览器不支持或用户不授权时，退成右下角一枚页面内浮动小窗。
 */
export function RemoteMiniWindow({ canvasRef, onInput, onClose }: RemoteMiniWindowProps) {
  return (
    <div className="absolute bottom-20 right-3 z-50 overflow-hidden rounded-lg border border-stroke-inverse dark:border-stroke-strong bg-black shadow-elevation-xl">
      <canvas
        ref={canvasRef}
        width={960}
        height={540}
        aria-label="小窗画面"
        className="block w-[min(38vw,320px)] cursor-crosshair touch-none"
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          const p = {
            x: (e.clientX - r.left) / r.width,
            y: (e.clientY - r.top) / r.height,
          }
          onInput({ type: 'mouse_move', x: p.x, y: p.y })
          onInput({ type: 'mouse_button', button: 'left', down: true })
        }}
        onPointerUp={() => onInput({ type: 'mouse_button', button: 'left', down: false })}
        onPointerMove={(e) => {
          // 只在按住拖动时推光标，避免鼠标悬停把小窗当触控板乱动
          if (e.buttons === 0) return
          const r = e.currentTarget.getBoundingClientRect()
          onInput({
            type: 'mouse_move',
            x: (e.clientX - r.left) / r.width,
            y: (e.clientY - r.top) / r.height,
          })
        }}
        onContextMenu={(e) => {
          e.preventDefault()
          onInput({ type: 'mouse_button', button: 'right', down: true })
          onInput({ type: 'mouse_button', button: 'right', down: false })
        }}
        onWheel={(e) => {
          e.preventDefault()
          onInput({ type: 'mouse_wheel', delta: e.deltaY > 0 ? -1 : 1 })
        }}
      />
      <Button
        variant="bare"
        type="button"
        onClick={onClose}
        aria-label="还原画面"
        className="h-auto absolute right-1 top-1 inline-flex h-6 items-center gap-1 rounded-md bg-black/60 px-1.5 text-[10px] text-white/80 hover:bg-black/80 hover:text-white"
      >
        <Maximize2 className="h-3 w-3" />
        还原
      </Button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
