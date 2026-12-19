// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useRef, type RefObject } from 'react'

const MENU_ITEM_SELECTOR = '[role="menuitem"]:not([disabled])'

/**
 * 停靠浏览器页面工具菜单 / 标签右键菜单的键盘管理。
 *
 * 菜单打开后焦点进入第一个可用菜单项，方向键上下循环、Home/End 跳首尾、Tab 关闭菜单；
 * 关闭（Esc、点选、点外部）后把焦点还给打开前的触发元素，避免键盘用户按回车打开菜单却
 * 还停留在工具栏按钮上、或关掉菜单后焦点掉到页面根节点。
 */
export function useDockMenuFocus<T extends HTMLElement>(
  menuRef: RefObject<T | null>,
  active: boolean,
  onClose?: () => void,
) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!active) return
    const menu = menuRef.current
    if (!menu) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null

    const items = (): HTMLElement[] => {
      const current = menuRef.current
      if (!current) return []
      return Array.from(current.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR)).filter(
        (el) => !el.hasAttribute('disabled'),
      )
    }

    const focusAt = (el: HTMLElement | undefined) => {
      if (el) el.focus({ preventScroll: true })
    }

    focusAt(items()[0])

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if (event.key === 'Tab') {
        event.preventDefault()
        onCloseRef.current?.()
        return
      }
      const list = items()
      if (list.length === 0) return
      const activeEl = document.activeElement
      const currentIndex = activeEl instanceof HTMLElement ? list.indexOf(activeEl) : -1
      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault()
          focusAt(list[(currentIndex + 1 + list.length) % list.length])
          break
        case 'ArrowUp':
          event.preventDefault()
          focusAt(list[(currentIndex - 1 + list.length) % list.length])
          break
        case 'Home':
          event.preventDefault()
          focusAt(list[0])
          break
        case 'End':
          event.preventDefault()
          focusAt(list[list.length - 1])
          break
        default:
          break
      }
    }

    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      if (previous && previous.isConnected) previous.focus({ preventScroll: true })
    }
  }, [active, menuRef])
}
