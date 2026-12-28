// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'

import { isTopOverlay } from '@/lib/overlay-stack'

/**
 * 通用焦点圈闭（模态抽屉/自绘弹层用）。
 *
 * 2026-12-27 李总「彻底根治」：移动抽屉只加了 role="dialog" / aria-modal / inert，
 * 但没管焦点——打开后焦点留在 BODY，连续 Tab 会跑到抽屉外顶栏，关闭后也不还原。
 * 本 hook 把四件事一次补齐：
 *  ① 打开即把焦点移入容器（优先 initialFocusRef / [data-autofocus]，其次首个可聚焦元素，最后容器自身）；
 *  ② Tab / Shift+Tab 在容器内首尾循环，不逃到背景；
 *  ③ 鼠标或脚本把焦点挪到容器外时立即拉回；
 *  ④ 关闭 / 卸载时把焦点还原到打开前的元素，找不到则回退 restoreFocus（如抽屉的展开按钮）。
 *
 * 嵌套浮层兼容：传入 overlayId（与 Esc 层栈同一个 id）时，只有该层位于栈顶才执行圈闭。
 * 抽屉里再打开 Dropdown/Dialog 等 Radix 浮层，它们会 push 自己的 id，本层自动让位，
 * 不会把焦点从嵌套菜单里抢回抽屉；嵌套层关闭重新成为栈顶后自动恢复圈闭。
 */

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',')

function isFocusable(element: HTMLElement): boolean {
  if (element.hasAttribute('disabled')) return false
  if (element.getAttribute('aria-hidden') === 'true') return false
  if (element.tabIndex < 0) return false
  if (element.closest('[inert]:not([inert="false"])')) return false
  const style = window.getComputedStyle(element)
  return style.display !== 'none' && style.visibility !== 'hidden'
}

function focusableWithin(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(isFocusable)
}

export interface UseFocusTrapOptions {
  /** 打开后优先聚焦的元素；缺省依次用 [data-autofocus]、首个可聚焦元素、容器本身。 */
  initialFocusRef?: React.RefObject<HTMLElement | null>
  /** 关闭后恢复焦点的兜底目标（如打开抽屉的触发按钮）。 */
  restoreFocus?: () => HTMLElement | null
  /** 与 Esc 层栈共用 id；嵌套浮层压栈时自动暂停圈闭。 */
  overlayId?: string
}

export function useFocusTrap(
  containerRef: React.RefObject<HTMLElement | null>,
  active: boolean,
  options?: UseFocusTrapOptions,
): void {
  const optionsRef = React.useRef(options)
  optionsRef.current = options

  React.useEffect(() => {
    if (!active) return
    const container = containerRef.current
    if (!container || !container.isConnected) return
    const { initialFocusRef, overlayId } = optionsRef.current ?? {}

    const activeElement = document.activeElement
    const previous =
      activeElement instanceof HTMLElement &&
      activeElement !== document.body &&
      !container.contains(activeElement)
        ? activeElement
        : null

    // 容器没有可聚焦子元素时必须能接住焦点（已带 tabindex 的调用方不重复写）
    const addedTabIndex = !container.hasAttribute('tabindex')
    if (addedTabIndex) container.setAttribute('tabindex', '-1')

    const initial =
      initialFocusRef?.current ??
      container.querySelector<HTMLElement>('[data-autofocus]') ??
      focusableWithin(container)[0] ??
      container
    let lastFocused: HTMLElement | null = initial
    const focusInside = (target: HTMLElement) => {
      lastFocused = target
      target.focus({ preventScroll: true })
    }
    focusInside(initial)

    const canTrap = () => !overlayId || isTopOverlay(overlayId)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return
      if (!canTrap()) return
      const list = focusableWithin(container)
      if (list.length === 0) {
        event.preventDefault()
        focusInside(container)
        return
      }
      const current = document.activeElement
      const index = current instanceof HTMLElement ? list.indexOf(current) : -1
      if (event.shiftKey) {
        if (index <= 0) {
          event.preventDefault()
          const target = list[list.length - 1]
          if (target) focusInside(target)
        }
        return
      }
      if (index === -1 || index === list.length - 1) {
        event.preventDefault()
        const target = list[0]
        if (target) focusInside(target)
      }
    }

    const onFocusIn = (event: FocusEvent) => {
      if (!canTrap()) return
      if (event.target instanceof HTMLElement && container.contains(event.target)) {
        lastFocused = event.target
        return
      }
      const target =
        (lastFocused?.isConnected && container.contains(lastFocused) ? lastFocused : null) ??
        focusableWithin(container)[0] ??
        container
      focusInside(target)
    }

    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('focusin', onFocusIn, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('focusin', onFocusIn, true)
      if (addedTabIndex) container.removeAttribute('tabindex')
      // 2026-12-27 彻底根治关闭后焦点丢失：还原目标必须在**关闭这一刻现查**。
      // 打开期间触发按钮可能因条件渲染/提示气泡切换结构被重挂载（如 SidebarHeader 的
      // Tooltip content 置空再恢复），打开时缓存下来的旧节点 isConnected=false，焦点就还原失败。
      // 因此只在关闭时调用 restoreFocus() 取当前在位的展开按钮，避免拿陈旧 DOM 引用。
      const target = previous?.isConnected
        ? previous
        : (optionsRef.current?.restoreFocus?.() ?? null)
      if (target?.isConnected) target.focus({ preventScroll: true })
    }
  }, [active, containerRef])
}
