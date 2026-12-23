// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => (key === 'backToTop' ? '回到顶部' : key),
}))

const nav = vi.hoisted(() => ({ path: '/assets' }))

vi.mock('next/navigation', () => ({
  usePathname: () => nav.path,
}))

import { clearWorkspaceScrollMemory } from '@/lib/workspace-scroll-memory'
import { WorkspaceFrame, WorkspaceScrollArea } from '../workspace-frame'

beforeEach(() => {
  clearWorkspaceScrollMemory()
  nav.path = '/assets'
  window.history.replaceState({}, '', '/')
})

afterEach(() => {
  cleanup()
  clearWorkspaceScrollMemory()
  window.history.replaceState({}, '', '/')
})

describe('WorkspaceScrollArea 内部滚动位置记忆', () => {
  it('切走再切回同一页面时恢复内部滚动位置，换页面不会串位', () => {
    const first = render(
      <WorkspaceScrollArea>
        <div style={{ height: 2000 }} />
      </WorkspaceScrollArea>,
    )
    const firstEl = first.container.querySelector('[data-workspace-scroll-area]') as HTMLDivElement
    expect(firstEl).not.toBeNull()
    firstEl.scrollTop = 420
    fireEvent.scroll(firstEl)
    first.unmount()

    const back = render(
      <WorkspaceScrollArea>
        <div style={{ height: 2000 }} />
      </WorkspaceScrollArea>,
    )
    const backEl = back.container.querySelector('[data-workspace-scroll-area]') as HTMLDivElement
    expect(backEl.scrollTop).toBe(420)
    back.unmount()

    nav.path = '/paper-trading'
    const other = render(
      <WorkspaceScrollArea>
        <div style={{ height: 2000 }} />
      </WorkspaceScrollArea>,
    )
    const otherEl = other.container.querySelector('[data-workspace-scroll-area]') as HTMLDivElement
    expect(otherEl.scrollTop).toBe(0)
  })

  it('同一页面内不同 scrollKey 的滚动位置互不影响', () => {
    const a = render(
      <WorkspaceScrollArea scrollKey="left">
        <div style={{ height: 2000 }} />
      </WorkspaceScrollArea>,
    )
    const aEl = a.container.querySelector('[data-workspace-scroll-area]') as HTMLDivElement
    aEl.scrollTop = 260
    fireEvent.scroll(aEl)
    a.unmount()

    const b = render(
      <WorkspaceScrollArea scrollKey="right">
        <div style={{ height: 2000 }} />
      </WorkspaceScrollArea>,
    )
    const bEl = b.container.querySelector('[data-workspace-scroll-area]') as HTMLDivElement
    expect(bEl.scrollTop).toBe(0)
    b.unmount()

    const aBack = render(
      <WorkspaceScrollArea scrollKey="left">
        <div style={{ height: 2000 }} />
      </WorkspaceScrollArea>,
    )
    const aBackEl = aBack.container.querySelector('[data-workspace-scroll-area]') as HTMLDivElement
    expect(aBackEl.scrollTop).toBe(260)
  })

  it('长页面滚动超过阈值显示回到顶部按钮，点击后回到顶部并隐藏按钮', () => {
    const view = render(
      <WorkspaceScrollArea>
        <div style={{ height: 2400 }} />
      </WorkspaceScrollArea>,
    )
    const el = view.container.querySelector('[data-workspace-scroll-area]') as HTMLDivElement

    expect(screen.queryByRole('button', { name: '回到顶部' })).toBeNull()
    el.scrollTop = 600
    fireEvent.scroll(el)
    const button = screen.getByRole('button', { name: '回到顶部' })
    expect(button).not.toBeNull()

    fireEvent.click(button)
    expect(el.scrollTop).toBe(0)
    expect(screen.queryByRole('button', { name: '回到顶部' })).toBeNull()
  })

  it('同一路径不同查询条件各自记忆滚动位置，互不串位', () => {
    window.history.replaceState({}, '', '/assets?tab=paper-trading')
    const first = render(
      <WorkspaceScrollArea>
        <div style={{ height: 2000 }} />
      </WorkspaceScrollArea>,
    )
    const firstEl = first.container.querySelector('[data-workspace-scroll-area]') as HTMLDivElement
    firstEl.scrollTop = 360
    fireEvent.scroll(firstEl)
    first.unmount()

    window.history.replaceState({}, '', '/assets?tab=overview')
    const other = render(
      <WorkspaceScrollArea>
        <div style={{ height: 2000 }} />
      </WorkspaceScrollArea>,
    )
    const otherEl = other.container.querySelector('[data-workspace-scroll-area]') as HTMLDivElement
    expect(otherEl.scrollTop).toBe(0)
    other.unmount()

    window.history.replaceState({}, '', '/assets?tab=paper-trading')
    const back = render(
      <WorkspaceScrollArea>
        <div style={{ height: 2000 }} />
      </WorkspaceScrollArea>,
    )
    const backEl = back.container.querySelector('[data-workspace-scroll-area]') as HTMLDivElement
    expect(backEl.scrollTop).toBe(360)
  })

  it('Frame 页挂载时锁住外层 main 滚动，卸载后恢复', () => {
    const view = render(
      <main data-testid="main">
        <WorkspaceFrame>
          <WorkspaceScrollArea>
            <div style={{ height: 1200 }} />
          </WorkspaceScrollArea>
        </WorkspaceFrame>
      </main>,
    )
    const main = view.getByTestId('main')
    expect(main.hasAttribute('data-workspace-has-frame')).toBe(true)
    view.unmount()
    expect(main.hasAttribute('data-workspace-has-frame')).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠