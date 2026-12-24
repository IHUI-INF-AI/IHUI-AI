'use client'

// 平台特有:依赖 DOM/window。主程序（智汇AI 桌面端 / 网页端）全局 AI 光标层：
// 任何经 UI 动作桥执行的 AI 操作都会在这里显示蓝白 AI 鼠标、动作标签与点击波纹，
// 与内置浏览器页内光标、桌面电脑控制指针保持同一套视觉语言。

import * as React from 'react'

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

interface CursorPalette {
  border: string
  from: string
  mid: string
  to: string
  ink: string
  text: string
}

const CURSOR_PALETTES: Record<string, CursorPalette> = {
  scroll: {
    border: 'rgba(196, 181, 253, 0.42)',
    from: '#f5f3ff',
    mid: '#c4b5fd',
    to: '#8b7cf6',
    ink: '#1e1b4b',
    text: '#f3efff',
  },
  move: {
    border: 'rgba(110, 231, 183, 0.42)',
    from: '#ecfdf5',
    mid: '#6ee7b7',
    to: '#2dd4a0',
    ink: '#053d2a',
    text: '#eafff6',
  },
}

const DEFAULT_CURSOR_PALETTE: CursorPalette = {
  border: 'rgba(125, 211, 252, 0.42)',
  from: '#f0f9ff',
  mid: '#7dd3fc',
  to: '#38bdf8',
  ink: '#082f49',
  text: '#eaf7ff',
}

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
      } catch {
        // Web Animations 不可用时保留静态光标与标签
      }
    }
  }, [cursor.seq, cursor.visible, cursor.click])

  if (!cursor.visible) return null

  const palette =
    CURSOR_PALETTES[cursor.action === 'hover' ? 'move' : cursor.action] ?? DEFAULT_CURSOR_PALETTE

  return (
    <div aria-hidden="true" data-testid="ai-cursor-overlay" data-ai-action={cursor.action}>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 2147483644,
          boxShadow: 'inset 0 0 0 2px rgba(99, 102, 241, 0.42)',
          background: 'rgba(99, 102, 241, 0.025)',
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
              border: '1.5px solid rgba(125, 211, 252, 0.75)',
              boxSizing: 'border-box',
              pointerEvents: 'none',
            }}
          />
          <svg width="44" height="44" viewBox="0 0 64 64" aria-hidden="true">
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
          </svg>
          <div
            data-testid="ai-cursor-label"
            style={{
              position: 'absolute',
              left: 42,
              top: 24,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              height: 26,
              padding: '0 10px 0 5px',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(8, 15, 30, 0.92)',
              color: palette.text,
              border: `1px solid ${palette.border}`,
              fontSize: 12,
              fontWeight: 600,
              lineHeight: '24px',
              letterSpacing: '0.2px',
              whiteSpace: 'nowrap',
              boxShadow: '0 6px 18px rgba(2, 6, 23, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
              boxSizing: 'border-box',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: 18,
                padding: '0 5px',
                borderRadius: 'var(--radius-md)',
                background: `linear-gradient(135deg, ${palette.from} 0%, ${palette.mid} 48%, ${palette.to} 100%)`,
                color: palette.ink,
                fontSize: 10,
                fontWeight: 800,
                lineHeight: '18px',
                letterSpacing: '0.3px',
              }}
            >
              AI
            </span>
            <span style={{ paddingRight: 1 }}>{cursor.label}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
