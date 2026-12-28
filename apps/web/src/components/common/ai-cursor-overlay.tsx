'use client'

// 平台特有:依赖 DOM/window。主程序（智汇AI 桌面端 / 网页端）全局 AI 光标层：
// 任何经 UI 动作桥执行的 AI 操作都会在这里显示蓝白 AI 鼠标、动作标签与点击波纹，
// 与内置浏览器页内光标、桌面电脑控制指针保持同一套视觉语言。

import * as React from 'react'
import { rnRadius } from '@ihui/design-tokens'

import { AI_CURSOR_EVENT, aiCursorLabel, type AiCursorEventDetail } from '@/lib/ai-cursor'

interface CursorState {
  x: number
  y: number
  label: string
  action: string
  click: boolean
  seq: number
  visible: boolean
}

const IDLE_HIDE_MS = 2200
const CURSOR_SIZE = 44

export function AiCursorOverlay() {
  const [cursor, setCursor] = React.useState<CursorState>({
    x: 0,
    y: 0,
    label: '',
    action: '',
    click: false,
    seq: 0,
    visible: false,
  })
  const hideTimerRef = React.useRef<number | null>(null)
  const innerRef = React.useRef<HTMLDivElement | null>(null)
  const rippleRef = React.useRef<HTMLSpanElement | null>(null)
  const labelBarRef = React.useRef<HTMLSpanElement | null>(null)

  React.useEffect(() => {
    const onCursor = (event: Event) => {
      const detail = (event as CustomEvent<Partial<AiCursorEventDetail>>).detail
      if (!detail) return
      const x = Number(detail.x)
      const y = Number(detail.y)
      if (!Number.isFinite(x) || !Number.isFinite(y)) return
      const action = String(detail.action || 'operate')
      setCursor((prev) => ({
        x,
        y,
        action,
        label: detail.label || aiCursorLabel(action),
        click: detail.click === true,
        seq: prev.seq + 1,
        visible: true,
      }))
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current)
      hideTimerRef.current = window.setTimeout(() => {
        hideTimerRef.current = null
        setCursor((prev) => ({ ...prev, visible: false }))
      }, IDLE_HIDE_MS)
    }
    window.addEventListener(AI_CURSOR_EVENT, onCursor)
    return () => {
      window.removeEventListener(AI_CURSOR_EVENT, onCursor)
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current)
        hideTimerRef.current = null
      }
    }
  }, [])

  React.useEffect(() => {
    if (!cursor.visible || cursor.seq === 0) return
    const inner = innerRef.current
    if (inner && typeof inner.animate === 'function') {
      try {
        if (cursor.click) {
          inner.animate(
            [
              { transform: 'scale(1)' },
              { transform: 'scale(0.82)' },
              { transform: 'scale(1.08)' },
              { transform: 'scale(1)' },
            ],
            { duration: 260, easing: 'ease-out' },
          )
        } else {
          inner.animate(
            [
              { transform: 'scale(0.82)', opacity: 0.6 },
              { transform: 'scale(1.06)', opacity: 1 },
              { transform: 'scale(1)', opacity: 1 },
            ],
            { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          )
        }
        const ripple = rippleRef.current
        if (ripple) {
          ripple.animate(
            [
              { transform: 'scale(0.45)', opacity: 0.85 },
              { transform: 'scale(1.9)', opacity: 0 },
            ],
            { duration: 560, easing: 'ease-out' },
          )
        }
        const labelBar = labelBarRef.current
        if (labelBar) {
          labelBar.animate(
            [
              { transform: 'scaleY(0.55)', opacity: 0.45 },
              { transform: 'scaleY(1)', opacity: 1, offset: 0.45 },
              { transform: 'scaleY(0.82)', opacity: 0.82 },
            ],
            { duration: 760, easing: 'ease-in-out', fill: 'both' },
          )
        }
      } catch {
        // Web Animations 不可用时保留静态光标与标签
      }
    }
  }, [cursor.seq, cursor.visible, cursor.click])

  if (!cursor.visible) return null

  return (
    <div aria-hidden="true" data-testid="ai-cursor-overlay" data-ai-action={cursor.action}>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 2147483644,
          // 豁免类别：AI 光标全屏描边效果光,不是层级投影
          boxShadow: 'inset 0 0 0 2px color-mix(in srgb, #6366f1 42%, transparent)',
          background: 'color-mix(in srgb, #6366f1 3%, transparent)',
        }}
      />
      <div
        style={{
          position: 'fixed',
          left: 0,
          top: 0,
          width: CURSOR_SIZE,
          height: CURSOR_SIZE,
          pointerEvents: 'none',
          zIndex: 2147483647,
          transform: `translate3d(${Math.round(cursor.x)}px, ${Math.round(cursor.y)}px, 0)`,
          transition: 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'transform',
        }}
      >
        <div
          ref={innerRef}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: CURSOR_SIZE,
            height: CURSOR_SIZE,
            transformOrigin: '4px 4px',
          }}
        >
          <span
            ref={rippleRef}
            style={{
              position: 'absolute',
              left: 3,
              top: 3,
              width: 26,
              height: 26,
              borderRadius: 999,
              border: '1.5px solid color-mix(in srgb, #7dd3fc 75%, transparent)',
              boxSizing: 'border-box',
              pointerEvents: 'none',
            }}
          />
          {/* 与提示框同一套深蓝黑投影，近距离实体阴影 + 远景柔和阴影，让 44px 指针明显悬浮在浅色页面之上 */}
          <svg
            width="44"
            height="44"
            viewBox="0 0 64 64"
            aria-hidden="true"
            style={{
              filter:
                'drop-shadow(0 12px 6px color-mix(in srgb, #020617 68%, transparent)) drop-shadow(0 24px 26px color-mix(in srgb, #020617 52%, transparent))',
            }}
          >
            <defs>
              <linearGradient id="__ihuiWebAiBody" x1="0" y1="0" x2="0.9" y2="1">
                <stop offset="0" stopColor="#f0f9ff" />
                <stop offset="0.3" stopColor="#bae6fd" />
                <stop offset="0.58" stopColor="#38bdf8" />
                <stop offset="0.82" stopColor="#3b82f6" />
                <stop offset="1" stopColor="#1d4ed8" />
              </linearGradient>
              <filter id="__ihuiWebAiGlow" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="2.6" />
              </filter>
            </defs>
            <path
              d="M 2.53 1.20 Q 0.00 0.00 0.89 2.66 L 16.54 49.62 Q 18.50 55.50 22.04 50.41 L 26.89 43.41 Q 31.00 37.50 37.38 34.17 L 48.50 28.37 Q 54.00 25.50 48.39 22.85 Z"
              fill="#38bdf8"
              opacity="0.62"
              filter="url(#__ihuiWebAiGlow)"
            />
            <path
              d="M 2.53 1.20 Q 0.00 0.00 0.89 2.66 L 16.54 49.62 Q 18.50 55.50 22.04 50.41 L 26.89 43.41 Q 31.00 37.50 37.38 34.17 L 48.50 28.37 Q 54.00 25.50 48.39 22.85 Z"
              fill="url(#__ihuiWebAiBody)"
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path d="M 3 3 L 16 41 L 21 31 Z" fill="#ffffff" opacity="0.36" />
            <text
              x="41"
              y="55"
              textAnchor="middle"
              fontSize="21"
              fontWeight="900"
              fontFamily="ui-sans-serif, system-ui, -apple-system, Segoe UI, Arial, sans-serif"
              fill="#ffffff"
              stroke="#0c4a6e"
              strokeWidth="1.6"
              paintOrder="stroke"
            >
              AI
            </text>
          </svg>
          <div
            data-testid="ai-cursor-label"
            style={{
              position: 'absolute',
              left: 46,
              top: 18,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              height: 30,
              padding: '0 12px',
              borderRadius: 'var(--radius-md)',
              background:
                'linear-gradient(180deg, color-mix(in srgb, #111f38 96%, transparent) 0%, color-mix(in srgb, #070d1a 96%, transparent) 100%)',
              color: '#f2f9ff',
              border: '1px solid color-mix(in srgb, #7dd3fc 36%, transparent)',
              fontSize: 'var(--text-body-sm)',
              fontWeight: 'var(--font-weight-semibold)',
              lineHeight: '28px',
              letterSpacing: '0.4px',
              textShadow: '0 1px 1px color-mix(in srgb, #020617 60%, transparent)',
              whiteSpace: 'nowrap',
              // 豁免类别：AI 光标标签立体效果光,不是层级投影
              boxShadow:
                '0 10px 26px color-mix(in srgb, #020617 50%, transparent), 0 0 18px color-mix(in srgb, #38bdf8 18%, transparent), inset 0 1px 0 color-mix(in srgb, #ffffff 12%, transparent), inset 0 -1px 0 color-mix(in srgb, #020617 40%, transparent)',
              boxSizing: 'border-box',
            }}
          >
            <span
              ref={labelBarRef}
              style={{
                flex: 'none',
                width: 3,
                height: 14,
                borderRadius: rnRadius.xs,
                background: 'linear-gradient(180deg, #e0f2fe 0%, #38bdf8 100%)',
                // 豁免类别：AI 光标色条发光效果光,不是层级投影
                boxShadow: '0 0 8px color-mix(in srgb, #38bdf8 45%, transparent)',
                transformOrigin: 'center',
              }}
            />
            <span>{cursor.label}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
