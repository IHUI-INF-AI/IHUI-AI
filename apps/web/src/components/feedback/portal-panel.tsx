// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import { PORTAL_PANEL_POSITION_STYLE, type PortalPanelAnchor } from '@/lib/portal-panel-position'
import { DEFAULT_FLOATING_LAYER_ALIGN } from '@ihui/shared/ui/floating-layer-spec'
import { usePortalPanelPosition } from '@/hooks/use-portal-panel-position'
import { useLayerEscape } from '@/hooks/use-layer-escape'
import { cn } from '@/lib/utils'
import { useWorkspacePopperBoundary } from '@ihui/ui-react'
import { TOOLTIP_MOTION_CLASS } from '@ihui/ui-react/tooltip'

/**
 * 全项目浮层统一组件(2026-09-15 立)。
 *
 * 新建浮层一律用它,不要再手写 createPortal + 坐标计算(病根历史见
 * lib/portal-panel-position.ts 文件头:各组件手写 fixed 坐标曾导致
 * position 失效 → 面板追加到 body 末尾撑高布局、被 overflow-hidden
 * 祖先裁剪、z-index 各写各的等问题)。
 *
 * 提供(统一逻辑,一处修改全项目生效):
 * - createPortal 到 document.body,彻底脱离 overflow-hidden 祖先;
 * - position: fixed + 视口 clamp + 上下翻转 + maxHeight 收敛
 *   (由 usePortalPanelPosition → computePortalPanelCoords 提供);
 * - 统一 z-popover 层级 token(可用 zIndexClassName 覆盖);
 * - 传 onClose 时统一 Escape + 外点(mousedown/touchstart)关闭。
 *
 * 用法:
 *   <PortalPanel open={open} anchorRef={triggerRef} side="bottom" align="start"
 *     onClose={() => setOpen(false)} className="w-60 rounded-md border border-line-container-strong bg-popover shadow-md">
 *     ...内容...
 *   </PortalPanel>
 *
 * 面板默认没有任何外观样式,className 按需给(与旧手写浮层一致的
 * rounded/border/bg-popover/shadow 组合)。
 */
interface PortalPanelProps extends PortalPanelAnchor {
  /** 浮层打开状态 */
  open: boolean
  /**
   * 锚点(触发器)元素 ref:定位基准 + 外点关闭时排除点击。
   * 类型放宽到 Element:同时容纳 HTML 与 SVG 锚点(如图拓扑节点的 <g>)。
   */
  anchorRef: React.RefObject<Element | null>
  /** 提供 → 统一 Escape + 外点关闭;不传则关闭逻辑由调用方自理 */
  onClose?: () => void
  /** 面板外观(z-popover 已内置,无需重复) */
  className?: string
  /** 追加内联样式(坐标由组件写入,同名键以这里的为准) */
  style?: React.CSSProperties
  /** 无障碍角色(menu / dialog / tooltip 等) */
  role?: string
  /** 测试锚点 → data-testid */
  testId?: string
  /** 覆盖默认 z-popover(极少用;如 GlobalTopBar 需要压 header 层) */
  zIndexClassName?: string
  /** 需要在面板元素上做焦点管理/contains 判断时,透传面板 ref */
  panelRef?: React.RefObject<HTMLDivElement | null>
  /**
   * 层栈 id(可选):传入则内部 Esc 与调用方自己的 Esc 处理器可共用
   * `isTopOverlay(overlayId)` 判定,实现"一次 Esc 只关最上层"。
   * 不传时用组件自动生成的实例 id(仍是栈顶独占 Esc)。
   */
  overlayId?: string
  children: React.ReactNode
}

export function PortalPanel({
  open,
  anchorRef,
  onClose,
  className,
  style,
  role,
  testId,
  zIndexClassName = 'z-popover',
  panelRef: externalPanelRef,
  overlayId,
  side,
  align = DEFAULT_FLOATING_LAYER_ALIGN,
  gap,
  children,
}: PortalPanelProps) {
  const innerPanelRef = React.useRef<HTMLDivElement>(null)
  const panelRef = externalPanelRef ?? innerPanelRef
  // 层栈身份:优先用调用方给的稳定 id(便于其自有 Esc 处理器共用同一判定),
  // 否则用 React 实例 id(同一组件多实例也互不相同)。
  const autoId = React.useId()
  const stackId = overlayId ?? `portal-panel:${autoId}`
  // 工作区作用域内以工作区卡片为碰撞边界(见 workspace-portal.tsx);
  // 靠卡片边翻转/内收,不再按整窗 clamp 探出卡片盖住 AI 面板/标签栏;作用域外为 null 保持视口口径。
  const workspaceBoundary = useWorkspacePopperBoundary()
  const coords = usePortalPanelPosition({
    anchorRef,
    panelRef,
    open,
    anchor: { side, align, gap },
    boundary: workspaceBoundary,
  })

  // 打开时入栈；带 onClose 时 Esc 由栈顶层统一消费。
  useLayerEscape(open, stackId, onClose)

  // 外点关闭（mousedown/touchstart，排除面板与锚点内部）
  React.useEffect(() => {
    if (!open || !onClose) return
    const onPointer = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null
      if (!target) return
      if (panelRef.current?.contains(target)) return
      if (anchorRef.current?.contains(target)) return
      onClose()
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('touchstart', onPointer)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('touchstart', onPointer)
    }
  }, [open, onClose, anchorRef, panelRef])

  if (!open || typeof document === 'undefined') return null

  // 首帧坐标未测得 → 藏屏外渲染一次供测量(与旧手写浮层行为一致)
  const panelStyle: React.CSSProperties = coords
    ? {
        ...PORTAL_PANEL_POSITION_STYLE,
        top: coords.top,
        left: coords.left,
        maxHeight: coords.maxHeight,
        maxWidth: coords.maxWidth,
        // 弹窗打开时 body 会被锁定为 pointer-events:none;浮层挂在 body 下必须显式恢复可点。
        pointerEvents: 'auto',
      }
    : {
        ...PORTAL_PANEL_POSITION_STYLE,
        top: -9999,
        left: -9999,
        pointerEvents: 'auto',
      }

  return createPortal(
    <div
      ref={panelRef}
      role={role}
      data-testid={testId}
      data-workspace-origin={
        workspaceBoundary
          ? workspaceBoundary.hasAttribute('data-workspace-card')
            ? 'card'
            : 'panel'
          : undefined
      }
      className={cn(
        zIndexClassName,
        // 手写 tooltip 角色(如拓扑图节点详情)与全站 Tooltip 共用同一套进出场动效,
        // 4px 滑入方向跟随浮层在锚点上方/下方。
        role === 'tooltip' && TOOLTIP_MOTION_CLASS,
        role === 'tooltip' && (side === 'top' ? 'slide-in-from-bottom-1' : 'slide-in-from-top-1'),
        className,
      )}
      style={{ ...panelStyle, ...style }}
    >
      {children}
    </div>,
    document.body,
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
