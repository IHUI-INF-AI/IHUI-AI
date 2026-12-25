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

  it('头像/菜单/任务栏同源红底白字几何:数值直接取自 UNREAD_BADGE_STYLE', () => {
    const host = render(
      React.createElement(UnreadCountBadge, {
        count: 5,
        withRing: true,
        className: 'absolute -right-1 -top-1',
        'data-testid': 'unread-test',
      }),
    )
    const badge = host.querySelector('span') as HTMLSpanElement | null
    expect(badge?.getAttribute('data-testid')).toBe('unread-test')
    expect(badge?.getAttribute('aria-hidden')).toBe('true')
    expect(badge?.className ?? '').toContain('tabular-nums')
    expect(badge?.className ?? '').toContain('absolute')
    // 视觉值来自 @ihui/shared/ui/unread-badge-spec 的 UNREAD_BADGE_STYLE,不是组件里手写的 class
    expect(badge?.style.height).toBe('16px')
    expect(badge?.style.minWidth).toBe('16px')
    expect(badge?.style.paddingLeft).toBe('4px')
    expect(badge?.style.paddingRight).toBe('4px')
    expect(badge?.style.borderRadius).toBe('6px')
    expect(badge?.style.backgroundColor).toBe('#ef4444')
    expect(badge?.style.color).toBe('#ffffff')
    expect(badge?.style.fontSize).toBe('10px')
    expect(badge?.style.lineHeight).toBe('1')
    expect(badge?.style.fontWeight).toBe('600')
    // 头像处 ring-2 走共享规格的 ringWidth/ring,页面里跟着 --color-background 自适应暗色
    expect(badge?.getAttribute('style')).toContain('box-shadow')
    expect(badge?.getAttribute('style')).toContain('var(--color-background, #f5f5f5)')
  })
})
