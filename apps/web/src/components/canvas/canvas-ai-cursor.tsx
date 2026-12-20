// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'

/**
 * 圆角飞镖箭头轮廓参考 MIT 开源项目 jryang2026-code/morandi-codex-cursors
 * （Codex Computer Use 风格 dart_path）；在此基础上叠加智汇 AI 的冷光渐变、白色描边、
 * 外发光呼吸与流光扫过动画。遮罩与前景共用同一份箭头几何。
 */
const CURSOR_PATH =
  'M 2.53 1.20 Q 0.00 0.00 0.89 2.66 L 16.54 49.62 Q 18.50 55.50 22.04 50.41 L 26.89 43.41 Q 31.00 37.50 37.38 34.17 L 48.50 28.37 Q 54.00 25.50 48.39 22.85 Z'
const CURSOR_VIEW_BOX = '0 0 64 64'
const CURSOR_RIM_WIDTH = 3
const CURSOR_TEXT = {
  x: 39.5,
  y: 55.9,
  fontSize: 10.6,
  fontWeight: 900,
  fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Arial, sans-serif",
  letterSpacing: 0.1,
} as const

export interface CanvasAiCursorProps {
  point: { left: number; top: number } | null
}

/** 无限画布里的 AI 操作光标：冷光飞镖轮廓 + 尾部 AI 能量标签，带呼吸光晕和流光扫过动效。 */
export function CanvasAiCursor({ point }: CanvasAiCursorProps) {
  const uid = React.useId().replace(/:/g, '')
  if (!point) return null
  const shapeId = `canvas-ai-cursor-shape-${uid}`
  const bodyId = `canvas-ai-cursor-body-${uid}`
  const sheenId = `canvas-ai-cursor-sheen-${uid}`
  const shineId = `canvas-ai-cursor-shine-${uid}`
  const glowId = `canvas-ai-cursor-glow-${uid}`
  const pillGlowId = `canvas-ai-cursor-pill-glow-${uid}`
  const clipId = `canvas-ai-cursor-clip-${uid}`
  const pulseClass = `cac-pulse-${uid}`
  const sheenClass = `cac-sheen-${uid}`

  return (
    <svg
      data-testid="canvas-ai-cursor"
      aria-hidden="true"
      viewBox={CURSOR_VIEW_BOX}
      className="pointer-events-none absolute z-20 h-[52px] w-[52px] shrink-0 overflow-visible drop-shadow-[0_2px_5px_rgba(15,23,42,0.28)] transition-[left,top] duration-300 ease-out motion-reduce:transition-none"
      style={point}
    >
      <style>{`
        @keyframes ${pulseClass} { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
        .${pulseClass} { animation: ${pulseClass} 1.9s ease-in-out infinite; }
        @keyframes ${sheenClass} { 0% { transform: translateX(-26px) skewX(-18deg); } 55%, 100% { transform: translateX(88px) skewX(-18deg); } }
        .${sheenClass} { animation: ${sheenClass} 2.6s cubic-bezier(0.4, 0, 0.2, 1) infinite; }
        @media (prefers-reduced-motion: reduce) {
          .${pulseClass}, .${sheenClass} { animation: none; }
          .${sheenClass} { opacity: 0; }
        }
      `}</style>
      <defs>
        <path id={shapeId} d={CURSOR_PATH} />
        <linearGradient id={bodyId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#22d3ee" />
          <stop offset="0.5" stopColor="#4f7cff" />
          <stop offset="1" stopColor="#a855f7" />
        </linearGradient>
        <radialGradient id={sheenId} cx="0.25" cy="0.2" r="0.9">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.7" />
          <stop offset="0.55" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={shineId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <filter id={glowId} x="-80%" y="-80%" width="260%" height="260%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="3.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={pillGlowId} x="-80%" y="-80%" width="260%" height="260%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <clipPath id={clipId}>
          <use href={`#${shapeId}`} />
        </clipPath>
      </defs>
      <g className={pulseClass}>
        <use href={`#${shapeId}`} fill={`url(#${bodyId})`} filter={`url(#${glowId})`} />
      </g>
      <use
        href={`#${shapeId}`}
        fill={`url(#${bodyId})`}
        stroke="#ffffff"
        strokeWidth={CURSOR_RIM_WIDTH}
        strokeLinejoin="round"
      />
      <use href={`#${shapeId}`} fill={`url(#${sheenId})`} />
      <g clipPath={`url(#${clipId})`}>
        <rect className={sheenClass} x="-6" y="-10" width="10" height="86" fill={`url(#${shineId})`} />
      </g>
      <g filter={`url(#${pillGlowId})`}>
        <rect
          x="24.5"
          y="44"
          width="30"
          height="16.5"
          rx="8.25"
          fill="#0b1b3d"
          fillOpacity="0.97"
          stroke={`url(#${bodyId})`}
          strokeWidth="2.2"
        />
        <text {...CURSOR_TEXT} textAnchor="middle" fill="#ffffff">
          AI
        </text>
      </g>
    </svg>
  )
}