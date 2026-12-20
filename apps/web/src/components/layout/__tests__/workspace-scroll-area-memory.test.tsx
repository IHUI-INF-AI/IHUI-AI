// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { cleanup, fireEvent, render } from '@testing-library/react'

const nav = vi.hoisted(() => ({ path: '/assets' }))

vi.mock('next/navigation', () => ({
  usePathname: () => nav.path,
}))

import { clearWorkspaceScrollMemory } from '@/lib/workspace-scroll-memory'
import { WorkspaceScrollArea } from '../workspace-frame'

beforeEach(() => {
  clearWorkspaceScrollMemory()
  nav.path = '/assets'
})

afterEach(() => {
  cleanup()
  clearWorkspaceScrollMemory()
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
})
