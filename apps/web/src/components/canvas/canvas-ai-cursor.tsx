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
  altBody?: readonly (readonly [string, string])[]
  bodyOpacity: number
  bodyStroke: string
  auraOuter: string
  auraInner: string
  auraOuterOpacity: number
  auraInnerOpacity: number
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
      ['0.28', '#f0f9ff'],
      ['0.58', '#bae6fd'],
      ['0.82', '#7dd3fc'],
      ['1', '#38bdf8'],
    ],
    bodyOpacity: 0.8,
    bodyStroke: '#ffffff',
    auraOuter: '#38bdf8',
    auraInner: '#e0f2fe',
    auraOuterOpacity: 0.64,
    auraInnerOpacity: 0.54,
    depth: '#1e3a8a',
    facetB: '#0369a1',
    facetBOpacity: 0.28,
    highlight: '#ffffff',
    edge: '#e0f2fe',
    tip: '#ffffff',
    textStroke: '#0c4a6e',
    pulseSeconds: '1.8s',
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
    auraOuterOpacity: 0.68,
    auraInnerOpacity: 0.55,
    depth: '#0c2a63',
    facetB: '#1e3a8a',
    facetBOpacity: 0.5,
    highlight: '#e0f7ff',
    edge: '#dff8ff',
    tip: '#ffffff',
    textStroke: '#0c4a6e',
    pulseSeconds: '1.8s',
    sheenSeconds: '1.8s',
  },
  generating: {
    body: [
      ['0', '#ecfeff'],
      ['0.26', '#67e8f9'],
      ['0.52', '#22d3ee'],
      ['0.76', '#818cf8'],
      ['1', '#5b21b6'],
    ],
    altBody: [
      ['0', '#fdf4ff'],
      ['0.28', '#f5d0fe'],
      ['0.52', '#e879f9'],
      ['0.76', '#a855f7'],
      ['1', '#4c1d95'],
    ],
    bodyOpacity: 1,
    bodyStroke: '#ffffff',
    auraOuter: '#22d3ee',
    auraInner: '#c084fc',
    auraOuterOpacity: 0.82,
    auraInnerOpacity: 0.68,
    depth: '#3b0764',
    facetB: '#6d28d9',
    facetBOpacity: 0.52,
    highlight: '#f5f3ff',
    edge: '#e0f2fe',
    tip: '#ffffff',
    textStroke: '#3b0764',
    pulseSeconds: '1.2s',
    sheenSeconds: '1.2s',
  },
  done: {
    body: [
      ['0', '#f0fdf4'],
      ['0.28', '#6ee7b7'],
      ['0.58', '#10b981'],
      ['0.82', '#059669'],
      ['1', '#065f46'],
    ],
    bodyOpacity: 1,
    bodyStroke: '#ffffff',
    auraOuter: '#34d399',
    auraInner: '#bbf7d0',
    auraOuterOpacity: 0.82,
    auraInnerOpacity: 0.66,
    depth: '#022c22',
    facetB: '#065f46',
    facetBOpacity: 0.52,
    highlight: '#ecfdf5',
    edge: '#d1fae5',
    tip: '#ffffff',
    textStroke: '#064e3b',
    pulseSeconds: '1.2s',
    sheenSeconds: null,
  },
  error: {
    body: [
      ['0', '#fff1f2'],
      ['0.28', '#fda4af'],
      ['0.58', '#f43f5e'],
      ['0.82', '#dc2626'],
      ['1', '#991b1b'],
    ],
    bodyOpacity: 1,
    bodyStroke: '#ffffff',
    auraOuter: '#fb7185',
    auraInner: '#fecdd3',
    auraOuterOpacity: 0.84,
    auraInnerOpacity: 0.68,
    depth: '#7f1d1d',
    facetB: '#7f1d1d',
    facetBOpacity: 0.52,
    highlight: '#ffe4e6',
    edge: '#ffe4e6',
    tip: '#ffffff',
    textStroke: '#7f1d1d',
    pulseSeconds: '0.9s',
    sheenSeconds: null,
  },
}

function starPoints(cx: number, cy: number, outer: number, inner: number): string {
  const points: string[] = []
  for (let index = 0; index < 8; index += 1) {
    const angle = (Math.PI / 4) * index - Math.PI / 2
    const radius = index % 2 === 0 ? outer : inner
    points.push(
      `${(cx + Math.cos(angle) * radius).toFixed(2)},${(cy + Math.sin(angle) * radius).toFixed(2)}`,
    )
  }
  return points.join(' ')
}

export interface CanvasAiCursorProps {
  point: { left: number; top: number } | null
  state?: CanvasAiCursorState
}

/**
 * 无限画布里的 AI 操作光标：冰晶切面飞镖 + 尾巴凹口 AI 纯字母。
 * 五种状态不再共用转圈圆环，各用一种明确动效：
 * 等待三点冒泡 + 悬浮、执行扫光 + 刃面游光、生成极光变色 + 星芒闪烁、
 * 完成白描对勾轻弹、失败白描叉号 + 抖动。
 */
export function CanvasAiCursor({ point, state = 'acting' }: CanvasAiCursorProps) {
  const uid = React.useId().replace(/:/g, '')
  if (!point) return null
  const palette = CURSOR_PALETTES[state]
  const shapeId = `canvas-ai-cursor-shape-${uid}`
  const bodyId = `canvas-ai-cursor-body-${uid}`
  const altBodyId = `canvas-ai-cursor-alt-${uid}`
  const facetAId = `canvas-ai-cursor-facet-a-${uid}`
  const facetBId = `canvas-ai-cursor-facet-b-${uid}`
  const shineId = `canvas-ai-cursor-shine-${uid}`
  const auraId = `canvas-ai-cursor-aura-${uid}`
  const auraSoftId = `canvas-ai-cursor-aura-soft-${uid}`
  const softId = `canvas-ai-cursor-soft-${uid}`
  const textGlowId = `canvas-ai-cursor-text-glow-${uid}`
  const clipId = `canvas-ai-cursor-clip-${uid}`
  const pulseClass = `cac-pulse-${uid}`
  const pulseKey = `cac-pulse-key-${uid}`
  const sheenClass = `cac-sheen-${uid}`
  const sheenKey = `cac-sheen-key-${uid}`
  const textWaitClass = `cac-text-wait-${uid}`
  const textWaitKey = `cac-text-wait-key-${uid}`
  const floatClass = `cac-float-${uid}`
  const floatKey = `cac-float-key-${uid}`
  const actPulseClass = `cac-act-pulse-${uid}`
  const actPulseKey = `cac-act-pulse-key-${uid}`
  const actGlintClass = `cac-act-glint-${uid}`
  const actGlintKey = `cac-act-glint-key-${uid}`
  const genPulseClass = `cac-gen-pulse-${uid}`
  const genPulseKey = `cac-gen-pulse-key-${uid}`
  const hueClass = `cac-hue-${uid}`
  const hueKey = `cac-hue-key-${uid}`
  const starClass = `cac-star-${uid}`
  const starKey = `cac-star-key-${uid}`
  const donePopClass = `cac-done-pop-${uid}`
  const donePopKey = `cac-done-pop-key-${uid}`
  const checkClass = `cac-check-${uid}`
  const checkKey = `cac-check-key-${uid}`
  const errorClass = `cac-error-${uid}`
  const errorKey = `cac-error-key-${uid}`
  const crossClass = `cac-cross-${uid}`
  const crossKey = `cac-cross-key-${uid}`
  const dotClass = `cac-dot-${uid}`
  const dotKey = `cac-dot-key-${uid}`
  const stateEnterClass = `cac-state-in-${uid}`
  const stateEnterKey = `cac-state-in-key-${uid}`
  const contentClass =
    state === 'error'
      ? errorClass
      : state === 'waiting'
        ? floatClass
        : state === 'acting'
          ? actPulseClass
          : state === 'generating'
            ? genPulseClass
            : state === 'done'
              ? donePopClass
              : undefined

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
        @keyframes ${pulseKey} { 0%, 100% { opacity: 0.5; } 50% { opacity: 1; } }
        @keyframes ${sheenKey} { 0% { transform: translateX(-26px) skewX(-18deg); } 55%, 100% { transform: translateX(88px) skewX(-18deg); } }
        @keyframes ${textWaitKey} { 0%, 100% { opacity: 0.78; } 50% { opacity: 1; } }
        @keyframes ${floatKey} { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2.6px); } }
        @keyframes ${actPulseKey} { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.035); } }
        @keyframes ${actGlintKey} {
          0% { transform: translate(4px, 2px) scale(0.45); opacity: 0; }
          15% { opacity: 0.95; }
          55% { transform: translate(42px, 20px) scale(1); opacity: 1; }
          75%, 100% { transform: translate(48px, 23px) scale(0.5); opacity: 0; }
        }
        @keyframes ${genPulseKey} { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.05); } }
        @keyframes ${hueKey} { 0%, 100% { opacity: 0.15; } 50% { opacity: 0.95; } }
        @keyframes ${starKey} {
          0%, 100% { transform: scale(0.55); opacity: 0.25; }
          50% { transform: translateY(-1px) scale(1.12); opacity: 1; }
        }
        @keyframes ${donePopKey} { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.055); } }
        @keyframes ${checkKey} {
          0% { transform: scale(0.82); opacity: 0.6; }
          32% { transform: scale(1.14); opacity: 1; }
          52% { transform: scale(0.97); opacity: 1; }
          68%, 100% { transform: scale(1); opacity: 1; }
        }
        @keyframes ${errorKey} {
          0%, 36%, 100% { transform: translateX(0); }
          4% { transform: translateX(-2.6px); }
          9% { transform: translateX(2.6px); }
          14% { transform: translateX(-1.9px); }
          19% { transform: translateX(1.9px); }
          24% { transform: translateX(-0.8px); }
          29% { transform: translateX(0.8px); }
        }
        @keyframes ${crossKey} { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.12); } }
        @keyframes ${dotKey} {
          0%, 60%, 100% { transform: translateY(0) scale(0.92); opacity: 0.38; }
          30% { transform: translateY(-4.2px) scale(1.12); opacity: 1; }
        }
        @keyframes ${stateEnterKey} {
          0% { opacity: 0.55; transform: scale(0.9); }
          60% { opacity: 1; transform: scale(1.03); }
          100% { opacity: 1; transform: scale(1); }
        }
        .${pulseClass} { animation: ${pulseKey} 1.8s ease-in-out infinite; }
        .${sheenClass} { animation: ${sheenKey} 1.8s cubic-bezier(0.4, 0, 0.2, 1) infinite; }
        .${actPulseClass}, .${genPulseClass}, .${donePopClass}, .${checkClass}, .${crossClass} { transform-box: view-box; transform-origin: 32px 32px; }
        .${checkClass} { transform-origin: 53px 11.5px; }
        .${crossClass} { transform-origin: 53px 12.25px; }
        .${starClass} { transform-box: view-box; animation: ${starKey} 1.2s ease-in-out infinite; }
        .${stateEnterClass} { transform-box: view-box; transform-origin: 32px 32px; animation: ${stateEnterKey} 0.3s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .${actGlintClass} { transform-box: fill-box; transform-origin: center; }
        .${dotClass} { transform-box: fill-box; transform-origin: center; }
        .${actPulseClass} { animation: ${actPulseKey} 1.8s ease-in-out infinite; }
        .${actGlintClass} { animation: ${actGlintKey} 1.8s ease-in-out infinite; }
        .${textWaitClass} { animation: ${textWaitKey} 1.2s ease-in-out infinite; }
        .${floatClass} { animation: ${floatKey} 1.8s ease-in-out infinite; }
        .${genPulseClass} { animation: ${genPulseKey} 1.2s ease-in-out infinite; }
        .${donePopClass} { animation: ${donePopKey} 1.2s ease-in-out infinite; }
        .${checkClass} { animation: ${checkKey} 1.2s ease-out infinite; }
        .${errorClass} { animation: ${errorKey} 1.8s ease-in-out infinite; }
        .${crossClass} { animation: ${crossKey} 1.2s ease-in-out infinite; }
        .${hueClass} { animation: ${hueKey} 1.8s ease-in-out infinite; }
        .${dotClass} { animation: ${dotKey} 0.9s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .${pulseClass}, .${sheenClass}, .${textWaitClass}, .${floatClass}, .${actPulseClass}, .${actGlintClass}, .${genPulseClass}, .${hueClass}, .${starClass}, .${donePopClass}, .${checkClass}, .${errorClass}, .${crossClass}, .${dotClass}, .${stateEnterClass} { animation: none; }
          .${sheenClass} { opacity: 0; }
          .${actGlintClass} { opacity: 0; }
          .${hueClass} { opacity: 0.5; }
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
        {palette.altBody ? (
          <linearGradient id={altBodyId} x1="0" y1="0" x2="0.9" y2="1">
            {palette.altBody.map(([offset, color]) => (
              <stop key={offset} offset={offset} stopColor={color} />
            ))}
          </linearGradient>
        ) : null}
        <linearGradient id={facetAId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.08" />
        </linearGradient>
        <linearGradient id={facetBId} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={palette.facetB} stopOpacity={palette.facetBOpacity} />
          <stop offset="1" stopColor={palette.facetB} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={shineId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <filter
          id={auraId}
          x="-80%"
          y="-80%"
          width="260%"
          height="260%"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="4.4" />
        </filter>
        <filter
          id={auraSoftId}
          x="-80%"
          y="-80%"
          width="260%"
          height="260%"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="2.6" />
        </filter>
        <filter
          id={softId}
          x="-80%"
          y="-80%"
          width="260%"
          height="260%"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
        <filter
          id={textGlowId}
          x="-60%"
          y="-60%"
          width="220%"
          height="220%"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="1" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g className={contentClass}>
        <g key={state} className={stateEnterClass}>
          <g className={pulseClass} style={{ animationDuration: palette.pulseSeconds }}>
            <use
              href={`#${shapeId}`}
              fill={palette.auraOuter}
              opacity={palette.auraOuterOpacity}
              filter={`url(#${auraId})`}
            />
            <use
              href={`#${shapeId}`}
              fill={palette.auraInner}
              opacity={palette.auraInnerOpacity}
              filter={`url(#${auraSoftId})`}
            />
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
            {palette.altBody ? (
              <use href={`#${shapeId}`} fill={`url(#${altBodyId})`} className={hueClass} />
            ) : null}
            <polygon points="2,1 24,49 14,10" fill={`url(#${facetAId})`} />
            <polygon points="2,1 50,27 24,20" fill={palette.highlight} opacity={0.44} />
            <polygon points="20,42 50,29 24,52" fill={`url(#${facetBId})`} />
            <polygon points="14,10 24,20 14,34" fill="#ffffff" opacity={0.3} />
            <line x1="3" y1="2" x2="19" y2="36" stroke="#ffffff" strokeWidth={0.8} opacity={0.66} />
            <line
              x1="17"
              y1="8"
              x2="44"
              y2="27"
              stroke="#ffffff"
              strokeWidth={0.8}
              opacity={0.66}
            />
            <line
              x1="22"
              y1="45"
              x2="44"
              y2="32"
              stroke="#ffffff"
              strokeWidth={0.8}
              opacity={0.66}
            />
            <use
              href={`#${shapeId}`}
              fill="none"
              stroke={palette.edge}
              strokeWidth={5}
              opacity={0.36}
            />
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
                x="-8"
                y="-14"
                width="20"
                height="92"
                fill={`url(#${shineId})`}
                style={{ animationDuration: palette.sheenSeconds }}
              />
            ) : null}
          </g>
          {state === 'acting' && (
            <g className={actGlintClass} data-testid="canvas-ai-cursor-acting-glint">
              <circle
                cx="0"
                cy="0"
                r="3.4"
                fill="#ffffff"
                opacity="0.72"
                filter={`url(#${softId})`}
              />
              <circle cx="0" cy="0" r="1.6" fill="#ffffff" />
            </g>
          )}
          <circle cx="2.5" cy="2.5" r="1.5" fill={palette.tip} filter={`url(#${textGlowId})`} />
          <g
            className={state === 'waiting' ? textWaitClass : undefined}
            filter={`url(#${textGlowId})`}
          >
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
          {state === 'waiting' && (
            <g data-testid="canvas-ai-cursor-waiting-dots">
              {[0, 1, 2].map((dot) => (
                <circle
                  key={dot}
                  className={dotClass}
                  cx={42.5 + dot * 6}
                  cy="10.5"
                  r={dot === 1 ? 2.8 : 2.45}
                  fill="#e0f2fe"
                  stroke="#0369a1"
                  strokeWidth="1.4"
                  style={{ animationDelay: `${-dot * 0.16}s` }}
                />
              ))}
            </g>
          )}
          {state === 'generating' && (
            <g data-testid="canvas-ai-cursor-generating-star">
              <g
                className={starClass}
                style={{ transformOrigin: '53px 11px', animationDelay: '0s' }}
              >
                <polygon
                  points={starPoints(53, 11, 8.8, 2.3)}
                  fill="#ffffff"
                  stroke="#5b21b6"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
              </g>
              <g
                className={starClass}
                style={{ transformOrigin: '40.5px 4.5px', animationDelay: '-0.4s' }}
              >
                <polygon
                  points={starPoints(40.5, 4.5, 4.4, 1.1)}
                  fill="#f5d0fe"
                  stroke="#5b21b6"
                  strokeWidth="0.9"
                  strokeLinejoin="round"
                />
              </g>
              <g
                className={starClass}
                style={{ transformOrigin: '60.5px 21px', animationDelay: '-0.8s' }}
              >
                <polygon
                  points={starPoints(60.5, 21, 3.6, 1)}
                  fill="#a5f3fc"
                  stroke="#5b21b6"
                  strokeWidth="0.9"
                  strokeLinejoin="round"
                />
              </g>
            </g>
          )}
          {state === 'done' && (
            <g className={checkClass} data-testid="canvas-ai-cursor-done-check">
              <polyline
                points="44.5,11 50,16.5 60,4.5"
                fill="none"
                stroke={palette.textStroke}
                strokeWidth="6.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points="44.5,11 50,16.5 60,4.5"
                fill="none"
                stroke="#ffffff"
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          )}
          {state === 'error' && (
            <g className={crossClass} data-testid="canvas-ai-cursor-error-cross">
              <line
                x1="46.5"
                y1="6"
                x2="59.5"
                y2="18.5"
                stroke={palette.textStroke}
                strokeWidth="6.8"
                strokeLinecap="round"
              />
              <line
                x1="59.5"
                y1="6"
                x2="46.5"
                y2="18.5"
                stroke={palette.textStroke}
                strokeWidth="6.8"
                strokeLinecap="round"
              />
              <line
                x1="46.5"
                y1="6"
                x2="59.5"
                y2="18.5"
                stroke="#ffffff"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <line
                x1="59.5"
                y1="6"
                x2="46.5"
                y2="18.5"
                stroke="#ffffff"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </g>
          )}
        </g>
      </g>
    </svg>
  )
}
