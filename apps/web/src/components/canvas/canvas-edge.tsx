// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { getBezierPath, Position, type Edge, type EdgeProps } from '@xyflow/react'
import { CANVAS_TONE_HEX, canvasEdgeArrowPath } from '@ihui/shared/canvas'

export interface CanvasEdgeData extends Record<string, unknown> {
  fromToneHex?: string
  toToneHex?: string
  /** AI 刚刚新增此连线:短时高亮,让用户实时看到连线动作 */
  aiActive?: boolean
}

export type CanvasFlowEdge = Edge<CanvasEdgeData, 'canvasEdge'>

/**
 * 无限画布自定义连线:
 * - 源节点色调 → 目标节点色调的水平渐变,和节点顶部色条同源;
 * - 外层柔光 + 内层实线 + 末端箭头,选中/悬停加宽并显示流动虚点;
 * - 透明交互热区 18px,细线也容易点选。
 */
export const CanvasEdge = React.memo(function CanvasEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  data,
}: EdgeProps) {
  const [hovered, setHovered] = React.useState(false)
  const gradientId = `canvas-edge-gradient-${React.useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.32,
  })
  const tones = data as CanvasEdgeData | undefined
  const aiActive = Boolean(tones?.aiActive)
  const active = Boolean(selected) || hovered || aiActive
  const from = tones?.fromToneHex ?? CANVAS_TONE_HEX.neutral
  const to = tones?.toToneHex ?? CANVAS_TONE_HEX.neutral
  const arrow =
    targetPosition === Position.Top || targetPosition === Position.Bottom
      ? null
      : canvasEdgeArrowPath(targetX, targetY, targetPosition === Position.Right ? 'right' : 'left')
  const stroke = `url(#${gradientId})`

  return (
    <g
      data-edge-id={id}
      data-state={active ? 'active' : 'idle'}
      data-ai-active={aiActive ? 'true' : 'false'}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <defs>
        <linearGradient
          id={gradientId}
          gradientUnits="userSpaceOnUse"
          x1={sourceX}
          y1={sourceY}
          x2={targetX}
          y2={targetY}
        >
          <stop offset="0%" stopColor={from} />
          <stop offset="100%" stopColor={to} />
        </linearGradient>
      </defs>

      {/* 外层柔光:选中/悬停更宽更亮,平时只留一层很淡的氛围 */}
      <path
        d={edgePath}
        fill="none"
        stroke={stroke}
        strokeWidth={active ? 12 : 8}
        strokeOpacity={active ? 0.2 : 0.08}
        strokeLinecap="round"
        pointerEvents="none"
      />
      {/* 主连线 */}
      <path
        d={edgePath}
        fill="none"
        stroke={stroke}
        strokeWidth={active ? 2.4 : 1.6}
        strokeOpacity={active ? 1 : 0.86}
        strokeLinecap="round"
        pointerEvents="none"
      />
      {/* 选中/悬停:流动虚点,让方向一眼可见 */}
      {active ? (
        <path
          d={edgePath}
          fill="none"
          stroke="var(--color-card)"
          strokeWidth={2.2}
          strokeOpacity={0.9}
          strokeLinecap="round"
          strokeDasharray="1 11"
          className="canvas-edge-flow"
          pointerEvents="none"
        />
      ) : null}
      {arrow ? (
        <path
          d={arrow}
          fill="none"
          stroke={stroke}
          strokeWidth={active ? 2.4 : 1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />
      ) : null}
      {/* 透明交互热区:React Flow 依据它触发边点击/选中 */}
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={18}
        className="react-flow__edge-interaction"
        pointerEvents="stroke"
      />
    </g>
  )
})
