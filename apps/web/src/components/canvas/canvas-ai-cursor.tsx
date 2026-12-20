// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'

/**
 * 圆角飞镖箭头轮廓参考 MIT 开源项目 jryang2026-code/morandi-codex-cursors
 * （Codex Computer Use 风格 dart_path）；在智汇 AI 冰晶切面质感上叠加棱面、白色描边、
 * 冷光呼吸与流光扫过动画。遮罩与前景共用同一份箭头几何，AI 仅保留尾巴凹口纯字母。
 */
const CURSOR_PATH =
  'M 2.53 1.20 Q 0.00 0.00 0.89 2.66 L 16.54 49.62 Q 18.50 55.50 22.04 50.41 L 26.89 43.41 Q 31.00 37.50 37.38 34.17 L 48.50 28.37 Q 54.00 25.50 48.39 22.85 Z'
const CURSOR_VIEW_BOX = '0 0 64 64'
const CURSOR_TEXT = {
  x: 39.5,
  y: 52.2,
  fontSize: 17.2,
  fontWeight: 900,
  fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Arial, sans-serif",
  letterSpacing: -0.1,
} as const

export interface CanvasAiCursorProps {
  point: { left: number; top: number } | null
}

/** 无限画布里的 AI 操作光标：冰晶切面飞镖 + 尾巴凹口 AI 纯字母，带呼吸光晕和流光扫过动效。 */
export function CanvasAiCursor({ point }: CanvasAiCursorProps) {
  const uid = React.useId().replace(/:/g, '')
  if (!point) return null
  const shapeId = `canvas-ai-cursor-shape-${uid}`
  const bodyId = `canvas-ai-cursor-body-${uid}`
  const facetAId = `canvas-ai-cursor-facet-a-${uid}`
  const facetBId = `canvas-ai-cursor-facet-b-${uid}`
  const shineId = `canvas-ai-cursor-shine-${uid}`
  const auraId = `canvas-ai-cursor-aura-${uid}`
  const auraSoftId = `canvas-ai-cursor-aura-soft-${uid}`
  const softId = `canvas-ai-cursor-soft-${uid}`
  const textGlowId = `canvas-ai-cursor-text-glow-${uid}`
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
        @keyframes ${pulseClass} { 0%, 100% { opacity: 0.56; } 50% { opacity: 1; } }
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
        <clipPath id={clipId}>
          <use href={`#${shapeId}`} />
        </clipPath>
        <linearGradient id={bodyId} x1="0" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#f0f9ff" />
          <stop offset="0.26" stopColor="#bae6fd" />
          <stop offset="0.55" stopColor="#38bdf8" />
          <stop offset="0.8" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#1d4ed8" />
        </linearGradient>
        <linearGradient id={facetAId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.08" />
        </linearGradient>
        <linearGradient id={facetBId} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#1e3a8a" stopOpacity="0.5" />
          <stop offset="1" stopColor="#1e3a8a" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={shineId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.78" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <filter id={auraId} x="-80%" y="-80%" width="260%" height="260%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="4.4" />
        </filter>
        <filter id={auraSoftId} x="-80%" y="-80%" width="260%" height="260%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="2.6" />
        </filter>
        <filter id={softId} x="-80%" y="-80%" width="260%" height="260%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
        <filter id={textGlowId} x="-60%" y="-60%" width="220%" height="220%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="1" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g className={pulseClass}>
        <use href={`#${shapeId}`} fill="#38bdf8" opacity="0.68" filter={`url(#${auraId})`} />
        <use href={`#${shapeId}`} fill="#a5f3fc" opacity="0.55" filter={`url(#${auraSoftId})`} />
      </g>
      <use href={`#${shapeId}`} fill="#0c2a63" transform="translate(1.4 1.9)" />
      <use
        href={`#${shapeId}`}
        fill={`url(#${bodyId})`}
        stroke="#ffffff"
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      <g clipPath={`url(#${clipId})`}>
        <polygon points="2,1 24,49 14,10" fill={`url(#${facetAId})`} />
        <polygon points="2,1 50,27 24,20" fill="#e0f7ff" opacity={0.44} />
        <polygon points="20,42 50,29 24,52" fill={`url(#${facetBId})`} />
        <polygon points="14,10 24,20 14,34" fill="#ffffff" opacity={0.3} />
        <line x1="3" y1="2" x2="19" y2="36" stroke="#ffffff" strokeWidth={0.8} opacity={0.66} />
        <line x1="17" y1="8" x2="44" y2="27" stroke="#ffffff" strokeWidth={0.8} opacity={0.66} />
        <line x1="22" y1="45" x2="44" y2="32" stroke="#ffffff" strokeWidth={0.8} opacity={0.66} />
        <use href={`#${shapeId}`} fill="none" stroke="#dff8ff" strokeWidth={5} opacity={0.36} />
        <ellipse
          cx="12"
          cy="10"
          rx="10"
          ry="3.2"
          fill="#ffffff"
          opacity={0.8}
          transform="rotate(38 12 10)"
          filter={`url(#${softId})`}
        />
        <rect className={sheenClass} x="-6" y="-10" width="10" height="86" fill={`url(#${shineId})`} />
      </g>
      <circle cx="2.5" cy="2.5" r="1.5" fill="#ffffff" filter={`url(#${textGlowId})`} />
      <g filter={`url(#${textGlowId})`}>
        <text
          {...CURSOR_TEXT}
          textAnchor="middle"
          fill="#ffffff"
          stroke="#0c4a6e"
          strokeWidth={1.6}
          paintOrder="stroke"
          strokeLinejoin="round"
        >
          AI
        </text>
      </g>
    </svg>
  )
}