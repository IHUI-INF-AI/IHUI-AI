// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, it, expect, afterEach } from 'vitest'
import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { UnreadCountBadge } from '../unread-badge'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

function render(node: React.ReactNode): HTMLElement {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  roots.push(root)
  React.act(() => {
    root.render(node)
  })
  return host
}

afterEach(() => {
  while (roots.length > 0) {
    const root = roots.pop()
    React.act(() => {
      root?.unmount()
    })
  }
  document.body.replaceChildren()
})

describe('UnreadCountBadge 未读数字角标', () => {
  it('1–999 显示真实数字，>999 显示 999+，0 不渲染', () => {
    expect(render(React.createElement(UnreadCountBadge, { count: 23 })).textContent).toBe('23')
    expect(render(React.createElement(UnreadCountBadge, { count: 999 })).textContent).toBe('999')
    expect(render(React.createElement(UnreadCountBadge, { count: 1000 })).textContent).toBe('999+')
    expect(render(React.createElement(UnreadCountBadge, { count: 0 })).textContent).toBe('')
  })

  it('头像/菜单/任务栏同源红底白字几何:bg-red-500 + text-badge + tabular-nums + rounded-md', () => {
    const host = render(
      React.createElement(UnreadCountBadge, {
        count: 5,
        className: 'absolute -right-1 -top-1 ring-2 ring-background',
        'data-testid': 'unread-test',
      }),
    )
    const badge = host.querySelector('span')
    expect(badge?.getAttribute('data-testid')).toBe('unread-test')
    expect(badge?.getAttribute('aria-hidden')).toBe('true')
    const cls = badge?.className ?? ''
    expect(cls).toContain('bg-red-500')
    expect(cls).toContain('text-white')
    expect(cls).toContain('text-badge')
    expect(cls).toContain('font-semibold')
    expect(cls).toContain('tabular-nums')
    expect(cls).toContain('rounded-md')
    expect(cls).toContain('h-4')
    expect(cls).toContain('min-w-4')
    expect(cls).toContain('absolute')
  })
})
