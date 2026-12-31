'use client'

import * as React from 'react'
import { ChevronLeft, ChevronRight, Search, ZoomIn, ZoomOut } from 'lucide-react'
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

export type DocxZoomPreset = 'page' | 'width' | 'actual'

export interface DocxZoomMetrics {
  readonly naturalWidth: number
  readonly naturalHeight: number
  readonly renderedWidth: number
  readonly currentZoom: number
  readonly availableWidth: number
  readonly availableHeight: number
}

/**
 * 把「整页 / 适应宽度 / 实际大小」换算成相对适应宽度的缩放倍数。
 * renderedWidth 是当前 zoom 下纸张占位宽度，可由它反推出容器适应宽度比例，避免重复测量。
 */
export function computeDocxPresetZoom(preset: DocxZoomPreset, metrics: DocxZoomMetrics): number {
  const current = clampDocxZoom(metrics.currentZoom)
  if (preset === 'width') return 1
  const { naturalWidth, naturalHeight, renderedWidth, availableWidth, availableHeight } = metrics
  if (!(naturalWidth > 0 && naturalHeight > 0 && renderedWidth > 0)) return current
  const fitScale = renderedWidth / (naturalWidth * current)
  if (!Number.isFinite(fitScale) || fitScale <= 0) return current
  if (preset === 'actual') return clampDocxZoom(1 / fitScale)
  const pageScale = Math.min(
    Math.max(1, availableWidth) / naturalWidth,
    Math.max(1, availableHeight) / naturalHeight,
  )
  return clampDocxZoom(pageScale / fitScale)
}

export interface DocxZoomBarProps {
  readonly zoom: number
  readonly onZoomChange: (value: number) => void
  readonly onFitPage?: () => void
  readonly onFitWidth?: () => void
  readonly onActualSize?: () => void
  /** 多页文档页码导航；单页时不显示。 */
  readonly pageCount?: number
  readonly currentPage?: number
  readonly onPageChange?: (page: number) => void
  /** 预览内查找入口 */
  readonly onFind?: () => void
  /** 追加定位类：右侧同时打开 AI 解读/会议纪要时，把缩放条收回预览列右下角。 */
  readonly className?: string
}

/**
 * 工作区 DOCX 悬浮缩放条：拖动滑轨/滑块整体同比例放大缩小纸张，也支持加减按钮、方向键与点击百分比复位。
 * 滑轨是自绘 role=slider 指针控件(不走原生 input，遵守 Web 表单控件单源红线)。
 */
export function DocxZoomBar({
  zoom,
  onZoomChange,
  onFitPage,
  onFitWidth,
  onActualSize,
  pageCount,
  currentPage,
  onPageChange,
  onFind,
  className,
}: DocxZoomBarProps) {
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
      className={cn(
        'absolute bottom-4 right-4 z-20 flex items-center gap-1 rounded-md border border-line-container-strong bg-popover px-2 py-1 text-popover-foreground shadow-elevation-md',
        className,
      )}
    >
      {pageCount && pageCount > 1 && onPageChange ? (
        <>
          <Tooltip content={t('docxPrevPage')}>
            <Button
              variant="icon-muted"
              size="icon-xs"
              aria-label={t('docxPrevPage')}
              data-testid="docx-prev-page"
              disabled={(currentPage ?? 1) <= 1}
              onClick={() => onPageChange(Math.max(1, (currentPage ?? 1) - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          </Tooltip>
          <span
            data-testid="docx-page-indicator"
            className="min-w-10 text-center text-label tabular-nums text-muted-foreground"
          >
            {currentPage ?? 1}/{pageCount}
          </span>
          <Tooltip content={t('docxNextPage')}>
            <Button
              variant="icon-muted"
              size="icon-xs"
              aria-label={t('docxNextPage')}
              data-testid="docx-next-page"
              disabled={(currentPage ?? 1) >= pageCount}
              onClick={() => onPageChange(Math.min(pageCount, (currentPage ?? 1) + 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </Tooltip>
        </>
      ) : null}
      <Tooltip content={t('zoomOut')}>
        <Button
          variant="icon-muted"
          size="icon-xs"
          aria-label={t('zoomOut')}
          disabled={clamped <= DOCX_ZOOM_MIN}
          onClick={() => onZoomChange(clampDocxZoom(clamped - DOCX_ZOOM_STEP))}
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
        className="relative flex h-5 w-24 cursor-pointer touch-none items-center rounded-md outline-none select-none focus-visible:ring-2 focus-visible:ring-line-focus"
      >
        <span
          aria-hidden
          className="absolute h-1 rounded-xs bg-muted"
          style={{ left: 0, right: 0, top: '50%', transform: 'translateY(-50%)' }}
        />
        <span
          aria-hidden
          className="absolute left-0 h-1 rounded-xs bg-foreground"
          style={{ width: `${ratio * 100}%`, top: '50%', transform: 'translateY(-50%)' }}
        />
        <span
          aria-hidden
          className={cn(
            'absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-md border border-line-container-strong bg-background shadow-elevation-sm transition-transform',
            dragging && 'scale-110',
          )}
          style={{ left: `${ratio * 100}%`, top: '50%' }}
        />
      </div>
      <Tooltip content={t('zoomIn')}>
        <Button
          variant="icon-muted"
          size="icon-xs"
          aria-label={t('zoomIn')}
          disabled={clamped >= DOCX_ZOOM_MAX}
          onClick={() => onZoomChange(clampDocxZoom(clamped + DOCX_ZOOM_STEP))}
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
      </Tooltip>
      <Tooltip content={t('mermaidZoomReset')}>
        <Button
          variant="ghost"
          size="xs"
          type="button"
          onClick={() => onZoomChange(1)}
          aria-label={`${t('mermaidZoomLevel')} ${percent}%`}
          className="min-w-11 text-center text-label tabular-nums"
        >
          {percent}%
        </Button>
      </Tooltip>
      {onFind ? (
        <Tooltip content={t('docxFindPlaceholder')}>
          <Button
            variant="icon-muted"
            size="icon-xs"
            aria-label={t('docxFindPlaceholder')}
            data-testid="docx-find-open"
            onClick={onFind}
          >
            <Search className="h-4 w-4" />
          </Button>
        </Tooltip>
      ) : null}
      {onFitPage || onFitWidth || onActualSize ? (
        <>
          {onFitPage ? (
            <Tooltip content={t('docxFitPageHint')}>
              <Button
                variant="ghost"
                size="xs"
                type="button"
                onClick={onFitPage}
                aria-label={t('docxFitPageHint')}
                data-testid="docx-zoom-fit-page"
                className="whitespace-nowrap text-label text-muted-foreground hover:text-foreground"
              >
                {t('docxFitPageLabel')}
              </Button>
            </Tooltip>
          ) : null}
          {onFitWidth ? (
            <Tooltip content={t('docxFitWidthHint')}>
              <Button
                variant="ghost"
                size="xs"
                type="button"
                onClick={onFitWidth}
                aria-label={t('docxFitWidthHint')}
                data-testid="docx-zoom-fit-width"
                className="whitespace-nowrap text-label text-muted-foreground hover:text-foreground"
              >
                {t('docxFitWidthLabel')}
              </Button>
            </Tooltip>
          ) : null}
          {onActualSize ? (
            <Tooltip content={t('docxActualSize')}>
              <Button
                variant="ghost"
                size="xs"
                type="button"
                onClick={onActualSize}
                aria-label={t('docxActualSize')}
                data-testid="docx-zoom-actual-size"
                className="whitespace-nowrap text-label text-muted-foreground hover:text-foreground"
              >
                1:1
              </Button>
            </Tooltip>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
