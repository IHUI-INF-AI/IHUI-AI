// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { MiniMap, Panel, type MiniMapNodeProps } from '@xyflow/react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'

/** 右下角提示点周围的可触发范围(像素):鼠标进入这个范围就淡入小地图 */
const MINIMAP_HOT_ZONE_PX = 88
/** 鼠标移出后短暂缓冲再收起,避免掠过面板边缘时闪烁 */
const MINIMAP_CLOSE_DELAY_MS = 150
/** 缩略节点收成节点轮廓中央的小圆角标记,不再把整块节点面积铺满灰色 */
const MINIMAP_MARKER_SCALE = 0.56
const MINIMAP_MARKER_FILL = 'color-mix(in srgb, var(--color-muted-foreground) 26%, transparent)'

function CanvasMinimapMarker({ x, y, width, height, selected }: MiniMapNodeProps) {
  const markerWidth = width * MINIMAP_MARKER_SCALE
  const markerHeight = height * MINIMAP_MARKER_SCALE
  return (
    <rect
      x={x + (width - markerWidth) / 2}
      y={y + (height - markerHeight) / 2}
      width={markerWidth}
      height={markerHeight}
      rx={Math.max(1, Math.min(markerWidth, markerHeight) * 0.14)}
      ry={Math.max(1, Math.min(markerWidth, markerHeight) * 0.14)}
      style={{
        fill: selected ? 'var(--color-muted-foreground)' : MINIMAP_MARKER_FILL,
      }}
    />
  )
}

/**
 * 无限画布右下角概览图(2026-12-30 李总定规;同日按极简专业工具风重做):
 * - 默认隐藏,只在右下角留一个很淡的小圆点;
 * - 鼠标靠近或键盘聚焦时淡入一块无标题栏的磨砂小窗,移开自动收起;
 * - 点击小圆点可固定/取消固定,触屏与键盘也能稳定使用;
 * - 缩略映射复用 React Flow MiniMap,节点收成细小的中性灰圆角标记(选中加深),当前视口只留细描边,不再铺满灰块。
 */
export function CanvasMinimap() {
  const t = useTranslations('canvasUi')
  const [hovered, setHovered] = React.useState(false)
  const [focused, setFocused] = React.useState(false)
  const [pinned, setPinned] = React.useState(false)
  const closeTimerRef = React.useRef<number | null>(null)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const panelRef = React.useRef<HTMLDivElement>(null)
  const open = hovered || focused || pinned

  const cancelClose = React.useCallback(() => {
    if (closeTimerRef.current === null) return
    window.clearTimeout(closeTimerRef.current)
    closeTimerRef.current = null
  }, [])

  const scheduleClose = React.useCallback(() => {
    if (closeTimerRef.current !== null) return
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null
      setHovered(false)
      setFocused(false)
    }, MINIMAP_CLOSE_DELAY_MS)
  }, [])

  // 鼠标靠近右下角 88px 热区(或已展开的小窗)时淡入;移到远处再延迟收起。
  // 监听 window 的 pointermove 而不是盖一层透明遮罩,避免挡住画布平移与节点点击。
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const isNear = (rect: DOMRect, x: number, y: number, margin: number) =>
      x >= rect.left - margin &&
      x <= rect.right + margin &&
      y >= rect.top - margin &&
      y <= rect.bottom + margin
    const onPointerMove = (event: PointerEvent) => {
      const root = rootRef.current
      if (!root) return
      const nearTrigger = isNear(
        root.getBoundingClientRect(),
        event.clientX,
        event.clientY,
        MINIMAP_HOT_ZONE_PX,
      )
      const panel = panelRef.current
      const nearPanel =
        open && panel
          ? isNear(panel.getBoundingClientRect(), event.clientX, event.clientY, 12)
          : false
      if (nearTrigger || nearPanel) {
        cancelClose()
        setHovered(true)
      } else if (!pinned && hovered) {
        scheduleClose()
      }
    }
    const onPointerOut = (event: PointerEvent) => {
      if (event.relatedTarget) return
      if (!pinned) scheduleClose()
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerout', onPointerOut)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerout', onPointerOut)
    }
  }, [cancelClose, hovered, open, pinned, scheduleClose])

  React.useEffect(
    () => () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current)
    },
    [],
  )

  const closeOnBlur = React.useCallback(
    (event: React.FocusEvent<HTMLDivElement>) => {
      if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
      setFocused(false)
      if (!pinned) scheduleClose()
    },
    [pinned, scheduleClose],
  )

  const togglePinned = React.useCallback(() => {
    cancelClose()
    const next = !pinned
    setPinned(next)
    if (!next) {
      setHovered(false)
      setFocused(false)
      const active = document.activeElement
      if (active instanceof HTMLElement && rootRef.current?.contains(active)) active.blur()
    }
  }, [cancelClose, pinned])

  const triggerLabel = pinned ? t('minimizeMinimap') : t('expandMinimap')

  return (
    <Panel position="bottom-right" className="!m-2.5">
      <div
        ref={rootRef}
        data-testid="canvas-minimap"
        data-minimap-state={open ? (pinned ? 'pinned' : 'open') : 'hidden'}
        data-minimap-pinned={pinned ? 'true' : 'false'}
        className="relative h-7 w-7"
        onPointerEnter={() => {
          cancelClose()
          setHovered(true)
        }}
        onPointerLeave={() => {
          if (!pinned) scheduleClose()
        }}
        onFocus={() => {
          cancelClose()
          setFocused(true)
        }}
        onBlur={closeOnBlur}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          setPinned(false)
          setHovered(false)
          setFocused(false)
        }}
      >
        <div
          ref={panelRef}
          data-testid="canvas-minimap-panel"
          aria-hidden={!open}
          className={cn(
            'absolute bottom-8 right-0 z-10 h-[90px] w-[138px] overflow-hidden rounded-lg border border-line-container/80 bg-card/70 p-1 shadow-elevation-md backdrop-blur-md motion-safe:transition-[opacity,transform] motion-safe:duration-150 motion-reduce:transition-none',
            open
              ? 'visible scale-100 opacity-100'
              : 'invisible pointer-events-none translate-x-1 scale-95 opacity-0',
          )}
        >
          <MiniMap
            pannable
            zoomable
            nodeComponent={CanvasMinimapMarker}
            nodeStrokeWidth={0}
            nodeBorderRadius={2}
            ariaLabel={t('minimap')}
            style={{
              width: 128,
              height: 80,
              position: 'static',
              margin: 0,
              background: 'transparent',
            }}
            className="!bg-transparent [&_.react-flow__minimap-mask]:!fill-transparent [&_.react-flow__minimap-mask]:stroke-muted-foreground/40 [&_.react-flow__minimap-mask]:[stroke-width:1px] [&_svg]:block"
            maskColor="transparent"
          />
        </div>

        <Tooltip content={triggerLabel}>
          <Button
            type="button"
            variant="icon-muted"
            size="icon-xs"
            data-testid="canvas-minimap-trigger"
            aria-label={triggerLabel}
            aria-expanded={open}
            aria-pressed={pinned}
            onClick={togglePinned}
            className="group relative z-20 rounded-full border-0 bg-transparent text-muted-foreground shadow-none hover:bg-muted-soft/60"
          >
            <span
              aria-hidden="true"
              className={cn(
                'block h-2 w-2 rounded-full transition-colors group-hover:bg-muted-foreground/55',
                open ? 'bg-muted-foreground/45' : 'bg-muted-foreground/25',
              )}
            />
          </Button>
        </Tooltip>
      </div>
    </Panel>
  )
}
