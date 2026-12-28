// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { __resetOverlayStack, pushOverlay, popOverlay } from '@/lib/overlay-stack'
import { useFocusTrap } from '../use-focus-trap'

const TEST_OVERLAY = 'test-mobile-drawer'

afterEach(() => {
  cleanup()
  __resetOverlayStack()
})

function TrapHost({ overlayId }: { overlayId?: string }) {
  const [open, setOpen] = React.useState(false)
  const containerRef = React.useRef<HTMLDivElement>(null)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const restoreFocus = React.useCallback(() => triggerRef.current, [])
  useFocusTrap(containerRef, open, { overlayId, restoreFocus })
  return (
    <div>
      <button ref={triggerRef} onClick={() => setOpen(true)}>
        展开侧栏
      </button>
      <button>外部搜索</button>
      {open && (
        <div ref={containerRef} role="dialog" aria-modal="true" tabIndex={-1}>
          <button>抽屉首页</button>
          <button data-autofocus="" onClick={() => setOpen(false)}>
            关闭
          </button>
          <button>最后一个</button>
        </div>
      )}
    </div>
  )
}

function openDrawer() {
  const trigger = screen.getByRole('button', { name: '展开侧栏' })
  trigger.focus()
  fireEvent.click(trigger)
}

describe('useFocusTrap 焦点圈闭', () => {
  it('打开后聚焦 [data-autofocus]，Tab 与 Shift+Tab 在抽屉内首尾循环，不逃到外部', () => {
    render(<TrapHost />)
    openDrawer()
    const first = screen.getByRole('button', { name: '抽屉首页' })
    const close = screen.getByRole('button', { name: '关闭' })
    const last = screen.getByRole('button', { name: '最后一个' })
    const search = screen.getByRole('button', { name: '外部搜索' })

    expect(document.activeElement).toBe(close)

    // jsdom 不执行浏览器默认 Tab 位移，这里验证边界拦截：末项 Tab 回卷首项，首项 Shift+Tab 回卷末项。
    last.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(first)

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)
    expect(document.activeElement).not.toBe(search)
  })

  it('外部元素被聚焦时立即拉回抽屉内，关闭后焦点还原到触发展开按钮', () => {
    render(<TrapHost />)
    openDrawer()
    const close = screen.getByRole('button', { name: '关闭' })
    const search = screen.getByRole('button', { name: '外部搜索' })
    const trigger = screen.getByRole('button', { name: '展开侧栏' })

    search.focus()
    expect(document.activeElement).toBe(close)

    fireEvent.click(close)
    expect(document.activeElement).toBe(trigger)
  })

  it('嵌套浮层压栈时自动让位，不抢嵌套菜单的焦点；重新成为栈顶后恢复圈闭', () => {
    pushOverlay(TEST_OVERLAY)
    render(<TrapHost overlayId={TEST_OVERLAY} />)
    openDrawer()
    const close = screen.getByRole('button', { name: '关闭' })
    const nested = document.createElement('button')
    nested.textContent = '嵌套菜单项'
    document.body.appendChild(nested)

    pushOverlay('nested-overlay')
    nested.focus()
    expect(document.activeElement).toBe(nested)

    popOverlay('nested-overlay')
    const search = screen.getByRole('button', { name: '外部搜索' })
    search.focus()
    expect(document.activeElement).toBe(close)
    nested.remove()
  })

  it('触发按钮在打开期间被重挂载时，关闭后仍还原到新的展开按钮', () => {
    function RemountHost() {
      const [open, setOpen] = React.useState(false)
      const containerRef = React.useRef<HTMLDivElement>(null)
      const triggerRef = React.useRef<HTMLButtonElement>(null)
      const restoreFocus = React.useCallback(() => triggerRef.current, [])
      useFocusTrap(containerRef, open, { restoreFocus })
      return (
        <div>
          {/* 模拟 SidebarHeader 的 Tooltip content 在抽屉打开时置空：返回结构变化会把按钮重挂载 */}
          {open ? (
            <button ref={triggerRef} data-sidebar-toggle="" onClick={() => setOpen(true)}>
              展开侧栏
            </button>
          ) : (
            <span data-tooltip-wrapper="">
              <button ref={triggerRef} data-sidebar-toggle="" onClick={() => setOpen(true)}>
                展开侧栏
              </button>
            </span>
          )}
          {open && (
            <div ref={containerRef} role="dialog" aria-modal="true" tabIndex={-1}>
              <button data-autofocus="" onClick={() => setOpen(false)}>
                关闭
              </button>
            </div>
          )}
        </div>
      )
    }
    render(<RemountHost />)
    const initialTrigger = screen.getByRole('button', { name: '展开侧栏' })
    initialTrigger.focus()
    fireEvent.click(initialTrigger)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '关闭' }))
    fireEvent.click(screen.getByRole('button', { name: '关闭' }))
    const restored = screen.getByRole('button', { name: '展开侧栏' })
    expect(restored).not.toBe(initialTrigger)
    expect(document.activeElement).toBe(restored)
  })

  it('容器内没有可聚焦元素时聚焦容器本身，Tab 不会逃出', () => {
    function EmptyHost() {
      const containerRef = React.useRef<HTMLDivElement>(null)
      useFocusTrap(containerRef, true)
      return (
        <div ref={containerRef} role="dialog" tabIndex={-1}>
          空抽屉
        </div>
      )
    }
    render(<EmptyHost />)
    const dialog = screen.getByRole('dialog')
    expect(document.activeElement).toBe(dialog)
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(dialog)
  })
})
