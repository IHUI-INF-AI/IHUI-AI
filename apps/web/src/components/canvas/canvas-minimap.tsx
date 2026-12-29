// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { MiniMap, Panel } from '@xyflow/react'
import { Minimize2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'

/** 右下角提示点周围的可触发范围(像素):鼠标进入这个范围就淡入小地图 */
const MINIMAP_HOT_ZONE_PX = 88
/** 鼠标移出后短暂缓冲再收起,避免掠过面板边缘时闪烁 */
const MINIMAP_CLOSE_DELAY_MS = 150

/**
 * 无限画布右下角概览图(2026-12-30 李总定规;同日按极简专业工具风重做):
 * - 默认隐藏,只在右下角留一个很淡的小圆点;
 * - 鼠标靠近或键盘聚焦时淡入一块无标题栏的磨砂小窗,移开自动收起;
 * - 点击小圆点可固定/取消固定,触屏与键盘也能稳定使用;
 * - 缩略映射复用 React Flow MiniMap,只显示中性灰块与当前视口细描边,不做整块灰蒙层。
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

  // 展开入口与最小化按钮（2026-12-30 画布视觉红线 canvas-minimap-collapse-control 要求两者都必须保留）：
  // 收起态点圆点=展开并钉住；展开态点它=最小化收起（同时清掉 hover/focus 态，避免被移出热区又弹开）。
  const expand = React.useCallback(() => {
    cancelClose()
    setHovered(true)
    setPinned(true)
  }, [cancelClose])

  const collapse = React.useCallback(() => {
    setPinned(false)
    setHovered(false)
    setFocused(false)
    const active = document.activeElement
    if (active instanceof HTMLElement && rootRef.current?.contains(active)) active.blur()
  }, [])

  // 触发点点击=钉住/取消钉住（原交互保留）；展开/最小化按钮走上面的 expand/collapse。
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
            'absolute bottom-0 right-8 z-10 h-[90px] w-[138px] overflow-hidden rounded-lg border border-line-container/70 bg-card/70 p-1 shadow-elevation-sm backdrop-blur-md motion-safe:transition-[opacity,transform] motion-safe:duration-150 motion-reduce:transition-none',
            open
              ? 'visible scale-100 opacity-100'
              : 'invisible pointer-events-none translate-x-1 scale-95 opacity-0',
          )}
        >
          <MiniMap
            pannable
            zoomable
            nodeColor={(node) =>
              node.selected
                ? 'var(--color-muted-foreground)'
                : 'var(--color-line-container-strong)'
            }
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
          <Button
            type="button"
            variant="icon-muted"
            size="icon-xs"
            data-testid="canvas-minimap-collapse"
            aria-label={t('minimizeMinimap')}
            onClick={collapse}
            className="absolute right-0.5 top-0.5 z-30 rounded-full text-muted-foreground"
          >
            <Minimize2 className="h-3 w-3" aria-hidden />
          </Button>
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
        {!open ? (
          <Button
            type="button"
            variant="icon-muted"
            size="icon-xs"
            data-testid="canvas-minimap-expand"
            aria-label={t('expandMinimap')}
            onClick={expand}
            className="sr-only"
          >
            {t('expandMinimap')}
          </Button>
        ) : null}
      </div>
    </Panel>
  )
}
