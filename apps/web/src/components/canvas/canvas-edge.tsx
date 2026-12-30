// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { getBezierPath, Position, type Edge, type EdgeProps } from '@xyflow/react'
import { CANVAS_TONE_HEX, canvasEdgeArrowPath } from '@ihui/shared/canvas'

interface CanvasEdgeData extends Record<string, unknown> {
  fromToneHex?: string
  toToneHex?: string
  /** AI 刚刚新增此连线:短时保留语义高亮,让用户实时看到连线动作 */
  aiActive?: boolean
}

export type CanvasFlowEdge = Edge<CanvasEdgeData, 'canvasEdge'>

/**
 * 无限画布自定义连线(极简专业工具风):
 * - 平时是中性灰细线、无发光、小箭头,不抢节点注意力;
 * - 悬停/选中变为更深的中性灰并略微加粗;
 * - 只有 AI 正在新增/修改这条连线时才显示源→目标语义渐变与流动虚点;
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
  const highlighted = Boolean(selected) || hovered
  const active = highlighted || aiActive
  const from = tones?.fromToneHex ?? CANVAS_TONE_HEX.neutral
  const to = tones?.toToneHex ?? CANVAS_TONE_HEX.neutral
  const arrow =
    targetPosition === Position.Top || targetPosition === Position.Bottom
      ? null
      : canvasEdgeArrowPath(
          targetX,
          targetY,
          targetPosition === Position.Right ? 'right' : 'left',
          aiActive ? 0.85 : 0.7,
        )
  const neutralStroke = highlighted
    ? 'var(--color-muted-foreground)'
    : 'var(--color-line-container-strong)'
  const stroke = aiActive ? `url(#${gradientId})` : neutralStroke

  return (
    <g
      data-edge-id={id}
      data-state={active ? 'active' : 'idle'}
      data-ai-active={aiActive ? 'true' : 'false'}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {aiActive ? (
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
      ) : null}

      {aiActive ? (
        <path
          d={edgePath}
          fill="none"
          stroke={stroke}
          strokeWidth={8}
          strokeOpacity={0.12}
          strokeLinecap="round"
          pointerEvents="none"
        />
      ) : null}
      <path
        d={edgePath}
        fill="none"
        stroke={stroke}
        strokeWidth={aiActive ? 2 : highlighted ? 1.75 : 1.25}
        strokeOpacity={highlighted || aiActive ? 1 : 0.9}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      />
      {aiActive ? (
        <path
          d={edgePath}
          fill="none"
          stroke="var(--color-card)"
          strokeWidth={1.8}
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
          strokeWidth={aiActive ? 1.9 : highlighted ? 1.75 : 1.25}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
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
