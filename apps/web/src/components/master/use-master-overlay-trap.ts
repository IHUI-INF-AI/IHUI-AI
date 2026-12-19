// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useEffect, useRef, type RefObject } from 'react'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'

/**
 * 总管模态抽屉共用：Esc 只退栈顶、Tab 不逃出面板、关闭后焦点归还触发元素。
 *
 * 可选 initialFocusRef：打开时优先把焦点交给它（例如工作区抽屉的「收起工作区」），
 * 不给时退回面板内第一个可聚焦元素。
 *
 * Esc 走 document 捕获阶段并 stopImmediatePropagation（2026-12-18）：
 * 同一个 Esc 只归最上面这层，绝不允许再冒泡到底层 AI 侧栏的「Esc 收起面板」监听，
 * 否则关一个抽屉会连带把整个面板关掉。
 */
export function useMasterOverlayTrap<T extends HTMLElement>(
  stackId: string,
  panelRef: RefObject<T | null>,
  onClose: () => void,
  initialFocusRef?: RefObject<HTMLElement | null>,
  enabled = true,
) {
  const triggerRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!enabled) return
    pushOverlay(stackId)
    triggerRef.current = document.activeElement as HTMLElement | null
    const onKeyDown = (event: KeyboardEvent) => {
      // 只有栈顶这一层负责键盘：嵌套弹层（例如编辑器里的回滚确认）开着时，
      // 底层陷阱不能抢 Tab 循环，否则会把焦点从内层弹层拽回外层抽屉。
      if (!isTopOverlay(stackId)) return
      if (event.key === 'Escape') {
        if (event.isComposing) return
        event.preventDefault()
        event.stopImmediatePropagation()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !panelRef.current) return
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      )
      if (focusable.length === 0) return
      const first = focusable[0]!
      const last = focusable[focusable.length - 1]!
      const active = document.activeElement
      // 焦点因 DOM 变更或页面点击掉到框外时，Tab 主动把焦点拉回框内（Shift+Tab 从末尾进）。
      const activeIndex = focusable.findIndex((el) => el === active || el.isSameNode(active))
      if (activeIndex === -1) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
        return
      }
      if (event.shiftKey && activeIndex === 0) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && activeIndex === focusable.length - 1) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    const initialTarget =
      initialFocusRef?.current ?? panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
    initialTarget?.focus()
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      popOverlay(stackId)
      // 还给「点开它的那颗按钮」，不是页面顶部。
      triggerRef.current?.focus()
    }
  }, [stackId, panelRef, initialFocusRef, enabled])
}
