// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Maximize, Redo2, Undo2, ZoomIn, ZoomOut } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'

interface CanvasViewDockProps {
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  zoomPercent: number
  onZoomOut: () => void
  onZoomIn: () => void
  onFitView: () => void
}

/**
 * 无限画布左下角悬浮视图工具条:撤销/重做、缩放、适配全部节点。
 * 顶部栏只留标题/同步/更多/保存,视图操作集中在这里,像 Figma 一样不抢画布视线。
 */
export function CanvasViewDock({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  zoomPercent,
  onZoomOut,
  onZoomIn,
  onFitView,
}: CanvasViewDockProps) {
  const t = useTranslations('canvasWorkbench')

  return (
    <div
      data-testid="canvas-view-dock"
      role="toolbar"
      aria-label={t('viewDockAria')}
      className="absolute bottom-3 left-3 z-20 flex items-center gap-0.5 rounded-lg border border-line-container bg-card p-1 text-foreground shadow-elevation-md"
    >
      <Tooltip content={t('undo')}>
        <span className="inline-flex">
          <Button
            type="button"
            size="icon-xs"
            variant="icon-muted"
            aria-label={t('undo')}
            data-testid="canvas-undo"
            className="rounded-md"
            disabled={!canUndo}
            onClick={onUndo}
          >
            <Undo2 className="h-4 w-4" />
          </Button>
        </span>
      </Tooltip>
      <Tooltip content={t('redo')}>
        <span className="inline-flex">
          <Button
            type="button"
            size="icon-xs"
            variant="icon-muted"
            aria-label={t('redo')}
            data-testid="canvas-redo"
            className="rounded-md"
            disabled={!canRedo}
            onClick={onRedo}
          >
            <Redo2 className="h-4 w-4" />
          </Button>
        </span>
      </Tooltip>

      <span className="mx-0.5 h-4 w-px shrink-0 bg-line-container" aria-hidden="true" />

      <Tooltip content={t('zoomOut')}>
        <Button
          type="button"
          size="icon-xs"
          variant="icon-muted"
          aria-label={t('zoomOut')}
          data-testid="canvas-zoom-out"
          className="rounded-md"
          onClick={onZoomOut}
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
      </Tooltip>
      <span
        data-testid="canvas-zoom-percent"
        className="w-9 shrink-0 text-center text-size-badge font-medium tabular-nums text-muted-foreground"
      >
        {zoomPercent}%
      </span>
      <Tooltip content={t('zoomIn')}>
        <Button
          type="button"
          size="icon-xs"
          variant="icon-muted"
          aria-label={t('zoomIn')}
          data-testid="canvas-zoom-in"
          className="rounded-md"
          onClick={onZoomIn}
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
      </Tooltip>

      <span className="mx-0.5 h-4 w-px shrink-0 bg-line-container" aria-hidden="true" />

      <Tooltip content={t('fitAll')}>
        <Button
          type="button"
          size="icon-xs"
          variant="icon-muted"
          aria-label={t('fitAll')}
          data-testid="canvas-fit-view"
          className="rounded-md"
          onClick={onFitView}
        >
          <Maximize className="h-4 w-4" />
        </Button>
      </Tooltip>
    </div>
  )
}
