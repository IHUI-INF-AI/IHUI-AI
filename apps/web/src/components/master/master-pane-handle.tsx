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

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t('aria', { label })}
      aria-valuenow={value}
      aria-valuemin={limit.min}
      aria-valuemax={limit.max}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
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
        className="resize-handle-line absolute inset-y-2 left-1/2 w-0.5 -translate-x-1/2"
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
