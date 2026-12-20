// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'

/** 与 Web 端系统鼠标一致的标准箭头轮廓；遮罩与前景共用同一份几何。 */
const CURSOR_PATH = 'M5.5 3.2 L5.5 20.8 L10.1 16.2 L13.2 22.75 L15.8 21.5 L12.7 14.9 L19.3 14.9 Z'
const CURSOR_VIEW_BOX = '5.5 3.2 14 19.6'
const CURSOR_STROKE_WIDTH = 0.8
const CURSOR_TEXT = {
  x: 7.35,
  y: 15.55,
  fontSize: 6.9,
  fontWeight: 800,
  fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Arial, sans-serif",
  letterSpacing: -0.35,
} as const

export interface CanvasAiCursorProps {
  point: { left: number; top: number } | null
}

/** 无限画布里的 AI 操作光标：标准箭头内镂空 AI 字样，移动到当前 AI 操作节点。 */
export function CanvasAiCursor({ point }: CanvasAiCursorProps) {
  const uid = React.useId().replace(/:/g, '')
  if (!point) return null
  const shapeId = `canvas-ai-cursor-shape-${uid}`
  const maskId = `canvas-ai-cursor-cutout-${uid}`

  return (
    <svg
      data-testid="canvas-ai-cursor"
      aria-hidden="true"
      viewBox={CURSOR_VIEW_BOX}
      className="pointer-events-none absolute z-20 h-11 w-8 shrink-0 overflow-visible text-primary drop-shadow-sm transition-[left,top] duration-300 ease-out motion-reduce:transition-none"
      style={point}
    >
      <defs>
        <path id={shapeId} d={CURSOR_PATH} />
        <mask
          id={maskId}
          maskUnits="userSpaceOnUse"
          x="5.5"
          y="3.2"
          width="14"
          height="19.6"
        >
          <use
            href={`#${shapeId}`}
            fill="#fff"
            stroke="#fff"
            strokeWidth={CURSOR_STROKE_WIDTH}
            strokeLinejoin="round"
          />
          <text {...CURSOR_TEXT} fill="#000">
            AI
          </text>
        </mask>
      </defs>
      <use
        href={`#${shapeId}`}
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={CURSOR_STROKE_WIDTH}
        strokeLinejoin="round"
        mask={`url(#${maskId})`}
      />
    </svg>
  )
}