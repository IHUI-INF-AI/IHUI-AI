// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 驾驶舱栏宽拖拽手柄（2026-12-11）。
 *
 * 视觉上只是一条 1px 的竖线（悬停/聚焦才出现），命中区有 8px；
 * 键盘也给一条路：方向键一次 16px，双击或回车复位。
 * 窄屏不出现 —— `lg:block`，与驾驶舱三栏只在 lg 以上成立是同一条件。
 */
/* eslint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex --
   带 aria-valuenow 的 role="separator" 在 ARIA 里就是可聚焦的区间控件(窗口分隔条),
   项目里 ai-side-panel / Sidebar 的拖拽手柄是同一套写法,规则对 separator 误判。 */
import * as React from 'react'
import { useTranslations } from 'next-intl'

import { PANE_LIMITS, type PaneSide } from './use-pane-resize'
import { cn } from '@/lib/utils'
import { TOOLTIP_HOVER_MOTION_CLASS, TOOLTIP_SURFACE_CLASS } from '@ihui/ui-react/tooltip'
import { TapTarget } from '@ihui/ui-react'

export function MasterPaneHandle({
  side,
  value,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onReset,
  onNudge,
  className,
}: {
  side: PaneSide
  value: number
  onPointerDown: (event: React.PointerEvent<HTMLElement>) => void
  onPointerMove: (event: React.PointerEvent<HTMLElement>) => void
  onPointerUp: () => void
  onReset: () => void
  onNudge: (side: PaneSide, step: number) => void
  className?: string
}) {
  const limit = PANE_LIMITS[side]
  const t = useTranslations('masterPaneHandle')
  const label = side === 'left' ? t('left') : t('right')
  // 2026-12-19：给手柄补可见提示 + 拖拽时实时宽度读数。
  // 线本身只在悬停/聚焦时出现，第一次用的人不知道中间这条窄缝能拖；
  // 拖的时候把当前 px 亮出来，松手即写回本地，不用猜拖了多少。
  const [dragging, setDragging] = React.useState(false)
  const handlePointerDown = (event: React.PointerEvent<HTMLElement>) => {
    setDragging(true)
    onPointerDown(event)
  }
  const handlePointerUp = () => {
    setDragging(false)
    onPointerUp()
  }
  const hintText = dragging ? `${value}px` : t('hint')

  return (
    <TapTarget asChild><div
      role="separator"
      aria-orientation="vertical"
      aria-label={t('aria', { label })}
      aria-valuenow={value}
      aria-valuetext={`${value}px`}
      aria-valuemin={limit.min}
      aria-valuemax={limit.max}
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={onReset}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault()
          const grow = event.key === (side === 'left' ? 'ArrowRight' : 'ArrowLeft')
          onNudge(side, grow ? 16 : -16)
          return
        }
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onReset()
        }
      }}
      className={cn(
        'master-pane-handle group relative hidden w-2 shrink-0 -mx-2 cursor-col-resize touch-none select-none rounded-xs focus-visible:bg-master-ink-faint/40 lg:block',
        className,
      )}
    >
      <span
        aria-hidden
        // 触屏(iPad 等)没有 hover:线常显的规则写在 globals.css 的 @media (hover: none) 里,
        // Tailwind 的 arbitrary variant 在这个组合下没生成出来。
        className={cn(
          'resize-handle-line absolute inset-y-2 left-1/2 w-0.5 -translate-x-1/2',
          dragging && 'is-resizing',
        )}
      />
      {/* 悬停 / 聚焦 / 拖拽时出现的提示胶囊：拖拽中显示实时宽度，平时说明能拖与复位。
          用 group-hover / group-focus-visible 与线同步显隐；不接手势（pointer-events-none）。 */}
      <span
        aria-hidden
        data-testid="master-pane-hint"
        className={cn(
          'pointer-events-none absolute right-full top-1/2 z-popover mr-0.5 hidden -translate-y-1/2 translate-x-1 scale-95 whitespace-nowrap opacity-0 lg:block',
          TOOLTIP_HOVER_MOTION_CLASS,
          TOOLTIP_SURFACE_CLASS,
          dragging
            ? 'translate-x-0 scale-100 opacity-100'
            : 'group-hover:translate-x-0 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:scale-100 group-focus-visible:opacity-100',
        )}
      >
        {hintText}
      </span>
    </div></TapTarget>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
