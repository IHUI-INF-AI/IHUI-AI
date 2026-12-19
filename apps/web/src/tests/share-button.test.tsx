// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ShareButton, ShareGlyph } from '@ihui/ui-react'

afterEach(() => {
  cleanup()
})

describe('Web ShareButton / ShareGlyph:唯一分享按钮与图标', () => {
  it('图标按钮:type=button、缺省 icon-muted 档、无障碍名称取 aria-label,点击可触发', () => {
    const onClick = vi.fn()
    const { container } = render(<ShareButton aria-label="分享" onClick={onClick} />)
    const btn = container.querySelector('button')!
    expect(btn.getAttribute('type')).toBe('button')
    expect(btn.getAttribute('aria-label')).toBe('分享')
    expect(btn.className).toContain('shrink-0')
    expect(btn.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    fireEvent.click(btn)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('带文案:缺省 outline/sm,渲染文案并回落为无障碍名称', () => {
    const { container, getByText } = render(<ShareButton label="分享给好友" />)
    const btn = container.querySelector('button')!
    expect(btn.getAttribute('aria-label')).toBe('分享给好友')
    expect(getByText('分享给好友')).toBeTruthy()
    expect(btn.className).toContain('text-xs')
  })

  it('显式 aria-label 优先于文案;iconClassName 合入分享图标', () => {
    const { container } = render(
      <ShareButton label="分享" aria-label="分享这条资讯" iconClassName="h-3.5 w-3.5" />,
    )
    const btn = container.querySelector('button')!
    expect(btn.getAttribute('aria-label')).toBe('分享这条资讯')
    const svg = btn.querySelector('svg')!
    expect(svg.getAttribute('class') ?? '').toContain('h-3.5')
    expect(svg.getAttribute('class') ?? '').toContain('w-3.5')
  })

  it('hideIcon:只保留文案,不渲染分享图标', () => {
    const { container, getByText } = render(<ShareButton label="分享" hideIcon />)
    expect(container.querySelector('svg')).toBeNull()
    expect(getByText('分享')).toBeTruthy()
  })

  it('ShareGlyph:只读位置默认 aria-hidden=true,可改尺寸类与取消隐藏', () => {
    const { container, rerender } = render(<ShareGlyph />)
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('class') ?? '').toContain('h-4')
    rerender(<ShareGlyph className="h-3 w-3" aria-hidden={false} />)
    const next = container.querySelector('svg')!
    expect(next.getAttribute('aria-hidden')).toBe('false')
    expect(next.getAttribute('class') ?? '').toContain('h-3')
  })
})
