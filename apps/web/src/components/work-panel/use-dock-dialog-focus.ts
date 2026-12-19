// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'summary',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/**
 * 停靠浏览器弹层焦点管理（设置 / 书签历史 / 源码 / 下载 / 站点权限）。
 *
 * 原生子 WebView 盖在 HTML 之上，这些弹层打开时它会临时隐藏；如果焦点还留在背后
 * 工具栏的触发按钮上，键盘用户按 Tab/空格会操作被遮住的页面。这里统一做三件事：
 * 1. 打开后焦点进入弹层（优先 `data-dock-autofocus`，否则第一个可聚焦元素）；
 * 2. Tab / Shift+Tab 在弹层内循环，不从末尾漏回背后的工作面板；
 * 3. 关闭后把焦点还给打开它的那颗按钮。
 */
export function useDockDialogFocus<T extends HTMLElement>(
  panelRef: RefObject<T | null>,
  active = true,
) {
  const restoreRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!active) return
    const panel = panelRef.current
    if (!panel) return
    const previous = document.activeElement
    restoreRef.current =
      previous instanceof HTMLElement && previous !== panel && !panel.contains(previous)
        ? previous
        : null

    const focusables = (): HTMLElement[] => {
      const current = panelRef.current
      if (!current) return []
      const hiddenByAncestor = (el: HTMLElement) => {
        let node: HTMLElement | null = el
        while (node && node !== current) {
          if (
            node.hidden ||
            node.getAttribute('aria-hidden') === 'true' ||
            node.hasAttribute('inert')
          ) {
            return true
          }
          const style = window.getComputedStyle(node)
          if (
            style.display === 'none' ||
            style.visibility === 'hidden' ||
            style.visibility === 'collapse'
          ) {
            return true
          }
          node = node.parentElement
        }
        return false
      }
      return Array.from(current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) =>
          !el.hasAttribute('disabled') && el.tabIndex >= 0 && !el.hidden && !hiddenByAncestor(el),
      )
    }

    const initial =
      panel.querySelector<HTMLElement>('[data-dock-autofocus]') ?? focusables()[0] ?? panel
    initial.focus({ preventScroll: true })

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const current = panelRef.current
      if (!current) return
      const items = focusables()
      if (items.length === 0) {
        event.preventDefault()
        current.focus({ preventScroll: true })
        return
      }
      const first = items[0]!
      const last = items[items.length - 1]!
      const activeEl = document.activeElement
      if (event.shiftKey) {
        if (activeEl === first || !current.contains(activeEl)) {
          event.preventDefault()
          last.focus({ preventScroll: true })
        }
      } else if (activeEl === last || !current.contains(activeEl)) {
        event.preventDefault()
        first.focus({ preventScroll: true })
      }
    }

    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      const target = restoreRef.current
      restoreRef.current = null
      if (target && target.isConnected) target.focus({ preventScroll: true })
    }
  }, [active, panelRef])
}
