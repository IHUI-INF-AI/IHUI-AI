// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { useLayerEscape } from '@/hooks/use-layer-escape'
import { useWorkspacePopperBoundary } from '@ihui/ui-react'
import { TOOLTIP_MOTION_CLASS } from '@ihui/ui-react/tooltip'

interface HoverPreviewCardProps {
  visible: boolean
  position: { x: number; y: number }
  content: React.ReactNode
  className?: string
  /** ARIA role: tooltip(纯展示,默认)或 dialog(可交互 + Esc 关闭 + 焦点陷阱) */
  role?: 'tooltip' | 'dialog'
  /** Esc 关闭回调,仅在 role="dialog" 时生效 */
  onClose?: () => void
  /** aria-label 文本(role="dialog" 时推荐提供) */
  ariaLabel?: string
  'data-testid'?: string
}

/** 可聚焦元素选择器(用于焦点陷阱) */
const FOCUSABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

export const HoverPreviewCard = React.memo(function HoverPreviewCard({
  visible,
  position,
  content,
  className,
  role = 'tooltip',
  onClose,
  ariaLabel,
  'data-testid': testId,
}: HoverPreviewCardProps) {
  const cardRef = React.useRef<HTMLDivElement>(null)
  // 工作区卡片内的悬浮预览卡(文档批注钉等)按卡片边界与实际气泡高度收口:
  // 原先调用方只按估算高度 clamp 顶边,长批注文本换行后底部仍会超出卡片被裁。
  const boundary = useWorkspacePopperBoundary()
  const [clampedPosition, setClampedPosition] = React.useState<{
    left: number
    top: number
  } | null>(null)
  React.useLayoutEffect(() => {
    if (!visible) {
      setClampedPosition(null)
      return
    }
    const el = cardRef.current
    if (!boundary || !el) {
      setClampedPosition(null)
      return
    }
    const clamp = () => {
      const rect = boundary.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      const width = el.offsetWidth || 240
      const height = el.offsetHeight || 0
      const pad = 8
      const left = Math.min(
        Math.max(position.x, rect.left + pad),
        Math.max(rect.left + pad, rect.right - width - pad),
      )
      const top = Math.min(
        Math.max(position.y, rect.top + pad),
        Math.max(rect.top + pad, rect.bottom - height - pad),
      )
      setClampedPosition((prev) =>
        prev && Math.abs(prev.left - left) < 0.5 && Math.abs(prev.top - top) < 0.5
          ? prev
          : { left, top },
      )
    }
    clamp()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(clamp)
    ro.observe(el)
    ro.observe(boundary)
    return () => ro.disconnect()
  }, [visible, boundary, position.x, position.y, content])
  // 层栈身份:同组件多实例互不相同;role="dialog" 才入栈(role="tooltip" 不消费 Esc)
  const autoId = React.useId()
  const stackId = `hover-preview-card:${autoId}`

  // dialog 打开时入栈并由栈顶层消费 Esc；tooltip 模式只展示不接管键盘。
  useLayerEscape(visible && role === 'dialog' && !!onClose, stackId, onClose)

  // 焦点陷阱 + 自动聚焦:仅在 visible 时激活
  React.useEffect(() => {
    if (!visible) return
    const card = cardRef.current
    if (!card) return

    // 自动聚焦第一个可聚焦元素(role="dialog" 时若无可聚焦元素则聚焦卡片本身)
    const focusable = card.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
    const firstFocusable = focusable[0]
    if (firstFocusable) {
      firstFocusable.focus()
    } else if (role === 'dialog') {
      card.focus()
    }

    const handleTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const focusableEls = card.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      const first = focusableEls[0]
      const last = focusableEls[focusableEls.length - 1]
      if (!first || !last) return
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault()
          last.focus()
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    card.addEventListener('keydown', handleTab)
    return () => card.removeEventListener('keydown', handleTab)
  }, [visible, role])

  if (!visible) return null

  // tooltip-exempt: 悬浮预览卡(rich 内容,固定 240px 宽,可切 dialog 角色),非单行文字提示气泡;
  // 描边/圆角/底色/投影与 Tooltip 同档,仅内边距按富内容取 p-2。
  return (
    <div
      ref={cardRef}
      className={cn(
        'pointer-events-none fixed z-popover w-[240px] rounded-md border border-line-container-strong bg-popover p-2 text-popover-foreground shadow-elevation-md',
        // 动效与全站 Tooltip 同源:200ms 淡入 + 95%→100% 微缩放 + 4px 方向滑入(项目统一缓动)。
        TOOLTIP_MOTION_CLASS,
        'slide-in-from-left-1',
        className,
      )}
      style={{ left: clampedPosition?.left ?? position.x, top: clampedPosition?.top ?? position.y }}
      data-testid={testId ?? 'hover-preview-card'}
      role={role}
      aria-modal={role === 'dialog' ? false : undefined}
      aria-label={ariaLabel}
      tabIndex={role === 'dialog' ? -1 : undefined}
    >
      {content}
    </div>
  )
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
