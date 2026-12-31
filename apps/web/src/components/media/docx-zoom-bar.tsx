'use client'

import * as React from 'react'
import { ZoomIn, ZoomOut } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'

/** 工作区 DOCX 纸张整体缩放范围与步进(1 = 适应宽度；下限 40% 可整页看到四边悬浮)。 */
export const DOCX_ZOOM_MIN = 0.4
export const DOCX_ZOOM_MAX = 2
export const DOCX_ZOOM_STEP = 0.1

export function clampDocxZoom(value: number): number {
  return Math.min(DOCX_ZOOM_MAX, Math.max(DOCX_ZOOM_MIN, Math.round(value * 100) / 100))
}

export interface DocxZoomBarProps {
  readonly zoom: number
  readonly onZoomChange: (value: number) => void
}

/**
 * 工作区 DOCX 悬浮缩放条：拖动滑轨/滑块整体同比例放大缩小纸张，也支持加减按钮、方向键与点击百分比复位。
 * 滑轨是自绘 role=slider 指针控件(不走原生 input，遵守 Web 表单控件单源红线)。
 */
export function DocxZoomBar({ zoom, onZoomChange }: DocxZoomBarProps) {
  const t = useTranslations('a11y')
  const trackRef = React.useRef<HTMLDivElement | null>(null)
  const [dragging, setDragging] = React.useState(false)
  const clamped = clampDocxZoom(zoom)
  const percent = Math.round(clamped * 100)
  const ratio = (clamped - DOCX_ZOOM_MIN) / (DOCX_ZOOM_MAX - DOCX_ZOOM_MIN)

  const updateFromClientX = (clientX: number): void => {
    const track = trackRef.current
    if (!track) return
    const rect = track.getBoundingClientRect()
    if (rect.width <= 0) return
    const nextRatio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    onZoomChange(clampDocxZoom(DOCX_ZOOM_MIN + nextRatio * (DOCX_ZOOM_MAX - DOCX_ZOOM_MIN)))
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) return
    event.preventDefault()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {}
    setDragging(true)
    updateFromClientX(event.clientX)
  }
  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (!dragging) return
    updateFromClientX(event.clientX)
  }
  const handlePointerEnd = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (!dragging) return
    setDragging(false)
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {}
  }
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault()
      onZoomChange(clampDocxZoom(clamped - DOCX_ZOOM_STEP))
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault()
      onZoomChange(clampDocxZoom(clamped + DOCX_ZOOM_STEP))
    } else if (event.key === 'Home') {
      event.preventDefault()
      onZoomChange(DOCX_ZOOM_MIN)
    } else if (event.key === 'End') {
      event.preventDefault()
      onZoomChange(DOCX_ZOOM_MAX)
    } else if (event.key === '0') {
      event.preventDefault()
      onZoomChange(1)
    }
  }

  return (
    <div
      data-testid="docx-zoom-bar"
      role="toolbar"
      aria-label={t('mermaidZoomLevel')}
      className="absolute bottom-4 right-4 z-20 flex items-center gap-1 rounded-full border border-line-container-strong bg-popover px-2 py-1 text-popover-foreground shadow-elevation-md"
    >
      <Tooltip content={t('zoomOut')}>
        <Button
          variant="bare"
          size="icon-xs"
          aria-label={t('zoomOut')}
          disabled={clamped <= DOCX_ZOOM_MIN}
          onClick={() => onZoomChange(clampDocxZoom(clamped - DOCX_ZOOM_STEP))}
          className="text-muted-foreground hover:bg-accent disabled:opacity-30"
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
      </Tooltip>
      <div
        ref={trackRef}
        role="slider"
        aria-label={t('mermaidZoomLevel')}
        aria-valuemin={DOCX_ZOOM_MIN * 100}
        aria-valuemax={DOCX_ZOOM_MAX * 100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}%`}
        tabIndex={0}
        data-testid="docx-zoom-slider"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
        className="relative flex h-5 w-24 cursor-pointer touch-none items-center rounded-full outline-none select-none focus-visible:ring-2 focus-visible:ring-line-focus"
      >
        <span
          aria-hidden
          className="absolute h-1 rounded-full bg-muted"
          style={{ left: 0, right: 0, top: '50%', transform: 'translateY(-50%)' }}
        />
        <span
          aria-hidden
          className="absolute left-0 h-1 rounded-full bg-foreground"
          style={{ width: `${ratio * 100}%`, top: '50%', transform: 'translateY(-50%)' }}
        />
        <span
          aria-hidden
          className={cn(
            'absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-line-container-strong bg-background shadow-elevation-sm transition-transform',
            dragging && 'scale-110',
          )}
          style={{ left: `${ratio * 100}%`, top: '50%' }}
        />
      </div>
      <Tooltip content={t('zoomIn')}>
        <Button
          variant="bare"
          size="icon-xs"
          aria-label={t('zoomIn')}
          disabled={clamped >= DOCX_ZOOM_MAX}
          onClick={() => onZoomChange(clampDocxZoom(clamped + DOCX_ZOOM_STEP))}
          className="text-muted-foreground hover:bg-accent disabled:opacity-30"
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
      </Tooltip>
      <Tooltip content={t('mermaidZoomReset')}>
        <button
          type="button"
          onClick={() => onZoomChange(1)}
          aria-label={`${t('mermaidZoomLevel')} ${percent}%`}
          className="min-w-11 rounded-full px-1.5 py-0.5 text-center text-label tabular-nums hover:bg-accent"
        >
          {percent}%
        </button>
      </Tooltip>
    </div>
  )
}
