// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import type { CanvasAiCursorState } from '@ihui/shared/canvas'

export type { CanvasAiCursorState } from '@ihui/shared/canvas'

/**
 * 圆角飞镖箭头轮廓参考 MIT 开源项目 jryang2026-code/morandi-codex-cursors
 * （Codex Computer Use 风格 dart_path）；在智汇 AI 冰晶切面质感上叠加棱面、白色描边、
 * 冷光呼吸与流光扫过动画。遮罩与前景共用同一份箭头几何，AI 仅保留尾巴凹口纯字母。
 */
const CURSOR_PATH =
  'M 2.53 1.20 Q 0.00 0.00 0.89 2.66 L 16.54 49.62 Q 18.50 55.50 22.04 50.41 L 26.89 43.41 Q 31.00 37.50 37.38 34.17 L 48.50 28.37 Q 54.00 25.50 48.39 22.85 Z'
const CURSOR_VIEW_BOX = '0 0 64 64'
const CURSOR_TEXT = {
  x: 40,
  y: 53.6,
  fontSize: 21.2,
  fontWeight: 900,
  fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Arial, sans-serif",
  letterSpacing: -0.1,
} as const

interface CursorPalette {
  body: readonly (readonly [string, string])[]
  bodyOpacity: number
  bodyStroke: string
  auraOuter: string
  auraInner: string
  depth: string
  facetB: string
  facetBOpacity: number
  highlight: string
  edge: string
  tip: string
  textStroke: string
  pulseSeconds: string
  sheenSeconds: string | null
}

const CURSOR_PALETTES: Record<CanvasAiCursorState, CursorPalette> = {
  waiting: {
    body: [
      ['0', '#ffffff'],
      ['0.3', '#e0f2fe'],
      ['0.62', '#93c5fd'],
      ['0.85', '#60a5fa'],
      ['1', '#3b82f6'],
    ],
    bodyOpacity: 0.92,
    bodyStroke: '#ffffff',
    auraOuter: '#93c5fd',
    auraInner: '#dbeafe',
    depth: '#1e3a8a',
    facetB: '#1e40af',
    facetBOpacity: 0.32,
    highlight: '#ffffff',
    edge: '#e0f2fe',
    tip: '#ffffff',
    textStroke: '#0c4a6e',
    pulseSeconds: '3s',
    sheenSeconds: null,
  },
  acting: {
    body: [
      ['0', '#f0f9ff'],
      ['0.26', '#bae6fd'],
      ['0.55', '#38bdf8'],
      ['0.8', '#3b82f6'],
      ['1', '#1d4ed8'],
    ],
    bodyOpacity: 1,
    bodyStroke: '#ffffff',
    auraOuter: '#38bdf8',
    auraInner: '#a5f3fc',
    depth: '#0c2a63',
    facetB: '#1e3a8a',
    facetBOpacity: 0.5,
    highlight: '#e0f7ff',
    edge: '#dff8ff',
    tip: '#ffffff',
    textStroke: '#0c4a6e',
    pulseSeconds: '1.9s',
    sheenSeconds: '2.6s',
  },
  generating: {
    body: [
      ['0', '#ecfeff'],
      ['0.26', '#a5f3fc'],
      ['0.52', '#22d3ee'],
      ['0.78', '#6366f1'],
      ['1', '#4338ca'],
    ],
    bodyOpacity: 1,
    bodyStroke: '#ffffff',
    auraOuter: '#22d3ee',
    auraInner: '#c084fc',
    depth: '#312e81',
    facetB: '#4c1d95',
    facetBOpacity: 0.5,
    highlight: '#ecfeff',
    edge: '#e0f2fe',
    tip: '#ffffff',
    textStroke: '#1e3a8a',
    pulseSeconds: '1.3s',
    sheenSeconds: '1.6s',
  },
  done: {
    body: [
      ['0', '#f0fdf4'],
      ['0.28', '#bbf7d0'],
      ['0.58', '#34d399'],
      ['0.82', '#10b981'],
      ['1', '#047857'],
    ],
    bodyOpacity: 1,
    bodyStroke: '#ffffff',
    auraOuter: '#34d399',
    auraInner: '#a7f3d0',
    depth: '#064e3b',
    facetB: '#065f46',
    facetBOpacity: 0.45,
    highlight: '#ecfdf5',
    edge: '#d1fae5',
    tip: '#ffffff',
    textStroke: '#065f46',
    pulseSeconds: '1.5s',
    sheenSeconds: null,
  },
  error: {
    body: [
      ['0', '#fff1f2'],
      ['0.28', '#fecdd3'],
      ['0.58', '#fb7185'],
      ['0.82', '#ef4444'],
      ['1', '#b91c1c'],
    ],
    bodyOpacity: 1,
    bodyStroke: '#ffffff',
    auraOuter: '#fb7185',
    auraInner: '#fecdd3',
    depth: '#7f1d1d',
    facetB: '#7f1d1d',
    facetBOpacity: 0.45,
    highlight: '#ffe4e6',
    edge: '#ffe4e6',
    tip: '#ffffff',
    textStroke: '#7f1d1d',
    pulseSeconds: '0.85s',
    sheenSeconds: null,
  },
}

export interface CanvasAiCursorProps {
  point: { left: number; top: number } | null
  state?: CanvasAiCursorState
}

/** 无限画布里的 AI 操作光标：冰晶切面飞镖 + 尾巴凹口 AI 纯字母，按 AI 状态切换冰晶光感。 */
export function CanvasAiCursor({ point, state = 'acting' }: CanvasAiCursorProps) {
  const uid = React.useId().replace(/:/g, '')
  if (!point) return null
  const palette = CURSOR_PALETTES[state]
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
  const orbitId = `canvas-ai-cursor-orbit-${uid}`
  const pulseClass = `cac-pulse-${uid}`
  const sheenClass = `cac-sheen-${uid}`
  const spinKey = `cac-spin-${uid}`
  const orbitClass = `cac-orbit-${uid}`
  const orbitFastClass = `cac-orbit-fast-${uid}`
  const orbitSlowClass = `cac-orbit-slow-${uid}`
  const successRingClass = `cac-success-ring-${uid}`
  const errorClass = `cac-error-${uid}`
  const errorRingClass = `cac-error-ring-${uid}`
  const textWaitClass = `cac-text-wait-${uid}`
  const doneKey = `cac-done-ring-${uid}`
  const shakeKey = `cac-shake-${uid}`
  const textWaitKey = `cac-text-wait-key-${uid}`

  return (
    <svg
      data-testid="canvas-ai-cursor"
      data-ai-cursor-state={state}
      aria-hidden="true"
      viewBox={CURSOR_VIEW_BOX}
      className="pointer-events-none absolute z-20 h-[52px] w-[52px] shrink-0 overflow-visible drop-shadow-[0_2px_5px_rgba(15,23,42,0.28)] transition-[left,top] duration-300 ease-out motion-reduce:transition-none"
      style={point}
    >
      <style>{`
        @keyframes ${pulseClass} { 0%, 100% { opacity: 0.56; } 50% { opacity: 1; } }
        @keyframes ${sheenClass} { 0% { transform: translateX(-26px) skewX(-18deg); } 55%, 100% { transform: translateX(88px) skewX(-18deg); } }
        @keyframes ${spinKey} { to { transform: rotate(360deg); } }
        @keyframes ${doneKey} { 0% { transform: scale(0.72); opacity: 0.85; } 100% { transform: scale(1.18); opacity: 0; } }
        @keyframes ${shakeKey} { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-1.5px); } 40% { transform: translateX(1.5px); } 60% { transform: translateX(-1px); } 80% { transform: translateX(1px); } }
        @keyframes ${textWaitKey} { 0%, 100% { opacity: 0.7; } 50% { opacity: 1; } }
        .${pulseClass} { animation: ${pulseClass} 1.9s ease-in-out infinite; }
        .${sheenClass} { animation: ${sheenClass} 2.6s cubic-bezier(0.4, 0, 0.2, 1) infinite; }
        .${orbitClass}, .${orbitFastClass}, .${orbitSlowClass}, .${errorRingClass} { transform-box: view-box; transform-origin: 32px 32px; }
        .${orbitClass} { animation: ${spinKey} 3.2s linear infinite; }
        .${orbitFastClass} { animation: ${spinKey} 1.6s linear infinite; }
        .${orbitSlowClass} { animation: ${spinKey} 2.4s linear infinite reverse; }
        .${successRingClass} { transform-box: view-box; transform-origin: 32px 32px; animation: ${doneKey} 1.3s ease-out infinite; }
        .${errorClass} { animation: ${shakeKey} 0.55s ease-in-out 2; }
        .${errorRingClass} { animation: ${spinKey} 2.2s linear infinite; }
        .${textWaitClass} { animation: ${textWaitKey} 2.2s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .${pulseClass}, .${sheenClass}, .${orbitClass}, .${orbitFastClass}, .${orbitSlowClass}, .${successRingClass}, .${errorClass}, .${errorRingClass}, .${textWaitClass} { animation: none; }
          .${sheenClass} { opacity: 0; }
        }
      `}</style>
      <defs>
        <path id={shapeId} d={CURSOR_PATH} />
        <clipPath id={clipId}>
          <use href={`#${shapeId}`} />
        </clipPath>
        <linearGradient id={bodyId} x1="0" y1="0" x2="0.9" y2="1">
          {palette.body.map(([offset, color]) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
        <linearGradient id={facetAId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.08" />
        </linearGradient>
        <linearGradient id={facetBId} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={palette.facetB} stopOpacity={palette.facetBOpacity} />
          <stop offset="1" stopColor={palette.facetB} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={orbitId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#22d3ee" />
          <stop offset="0.55" stopColor="#818cf8" />
          <stop offset="1" stopColor="#f0abfc" />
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
      {state === 'waiting' && (
        <g className={orbitClass} data-testid="canvas-ai-cursor-orbit">
          <circle
            cx="32"
            cy="32"
            r="27.5"
            fill="none"
            stroke={palette.auraInner}
            strokeOpacity="0.95"
            strokeWidth="1.7"
            strokeDasharray="0.9 7.5"
            strokeLinecap="round"
          />
        </g>
      )}
      {state === 'generating' && (
        <>
          <g className={orbitFastClass} data-testid="canvas-ai-cursor-orbit-fast">
            <circle
              cx="32"
              cy="32"
              r="27.5"
              fill="none"
              stroke={`url(#${orbitId})`}
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeDasharray="42 44"
              filter={`url(#${softId})`}
            />
          </g>
          <g className={orbitSlowClass}>
            <circle
              cx="32"
              cy="32"
              r="30.5"
              fill="none"
              stroke="#c4b5fd"
              strokeOpacity="0.85"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeDasharray="26 165"
            />
          </g>
        </>
      )}
      {state === 'done' && (
        <g data-testid="canvas-ai-cursor-success-ring">
          <circle cx="32" cy="32" r="25" fill="none" stroke="#a7f3d0" strokeOpacity="0.5" strokeWidth="1.2" />
          <circle
            className={successRingClass}
            cx="32"
            cy="32"
            r="25"
            fill="none"
            stroke="#6ee7b7"
            strokeWidth="1.6"
          />
        </g>
      )}
      {state === 'error' && (
        <g className={errorRingClass} data-testid="canvas-ai-cursor-error-ring">
          <circle
            cx="32"
            cy="32"
            r="27"
            fill="none"
            stroke="#fda4af"
            strokeOpacity="0.9"
            strokeWidth="1.6"
            strokeDasharray="9 10"
            strokeLinecap="round"
          />
        </g>
      )}
      <g className={state === 'error' ? errorClass : undefined}>
        <g className={pulseClass} style={{ animationDuration: palette.pulseSeconds }}>
          <use href={`#${shapeId}`} fill={palette.auraOuter} opacity="0.68" filter={`url(#${auraId})`} />
          <use href={`#${shapeId}`} fill={palette.auraInner} opacity="0.55" filter={`url(#${auraSoftId})`} />
        </g>
        <use href={`#${shapeId}`} fill={palette.depth} transform="translate(1.4 1.9)" />
        <use
          href={`#${shapeId}`}
          fill={`url(#${bodyId})`}
          fillOpacity={palette.bodyOpacity}
          stroke={palette.bodyStroke}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        <g clipPath={`url(#${clipId})`}>
          <polygon points="2,1 24,49 14,10" fill={`url(#${facetAId})`} />
          <polygon points="2,1 50,27 24,20" fill={palette.highlight} opacity={0.44} />
          <polygon points="20,42 50,29 24,52" fill={`url(#${facetBId})`} />
          <polygon points="14,10 24,20 14,34" fill="#ffffff" opacity={0.3} />
          <line x1="3" y1="2" x2="19" y2="36" stroke="#ffffff" strokeWidth={0.8} opacity={0.66} />
          <line x1="17" y1="8" x2="44" y2="27" stroke="#ffffff" strokeWidth={0.8} opacity={0.66} />
          <line x1="22" y1="45" x2="44" y2="32" stroke="#ffffff" strokeWidth={0.8} opacity={0.66} />
          <use href={`#${shapeId}`} fill="none" stroke={palette.edge} strokeWidth={5} opacity={0.36} />
          <ellipse
            cx="12"
            cy="10"
            rx="10"
            ry="3.2"
            fill={palette.tip}
            opacity={0.8}
            transform="rotate(38 12 10)"
            filter={`url(#${softId})`}
          />
          {palette.sheenSeconds ? (
            <rect
              className={sheenClass}
              x="-6"
              y="-10"
              width="10"
              height="86"
              fill={`url(#${shineId})`}
              style={{ animationDuration: palette.sheenSeconds }}
            />
          ) : null}
        </g>
        <circle cx="2.5" cy="2.5" r="1.5" fill={palette.tip} filter={`url(#${textGlowId})`} />
        <g className={state === 'waiting' ? textWaitClass : undefined} filter={`url(#${textGlowId})`}>
          <text
            {...CURSOR_TEXT}
            textAnchor="middle"
            fill="#ffffff"
            stroke={palette.textStroke}
            strokeWidth={1.6}
            paintOrder="stroke"
            strokeLinejoin="round"
          >
            AI
          </text>
        </g>
      </g>
    </svg>
  )
}