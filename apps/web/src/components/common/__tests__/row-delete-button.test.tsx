// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { IconDeleteButton, RowDeleteButton } from '../row-delete-button'

afterEach(() => cleanup())

describe('RowDeleteButton', () => {
  it('默认保留幽灵危险样式、文案与点击事件', () => {
    let clicked = 0
    const { container } = render(
      <RowDeleteButton onClick={() => (clicked += 1)}>删除记录</RowDeleteButton>,
    )
    const button = container.querySelector('button')!
    const icon = container.querySelector('svg')!
    expect(button.className).toContain('text-destructive')
    expect(button.textContent).toBe('删除记录')
    expect(icon.classList.contains('h-4')).toBe(true)
    expect(icon.classList.contains('w-4')).toBe(true)
    fireEvent.click(button)
    expect(clicked).toBe(1)
  })

  it('tone=default 时不追加危险色，并透传 variant、图标类名与图标属性', () => {
    const { container } = render(
      <RowDeleteButton
        variant="outline"
        tone="default"
        className="custom-delete"
        iconClassName="h-3.5 w-3.5"
        iconProps={{ 'aria-hidden': true, 'data-testid': 'row-delete-icon' }}
      >
        移除
      </RowDeleteButton>,
    )
    const button = container.querySelector('button')!
    const icon = container.querySelector('svg')!
    expect(button.className).toContain('custom-delete')
    expect(button.className).not.toContain('text-destructive')
    expect(icon.classList.contains('h-3.5')).toBe(true)
    expect(icon.classList.contains('w-3.5')).toBe(true)
    expect(icon.getAttribute('data-testid')).toBe('row-delete-icon')
  })

  it('loading 时用旋转图标替换垃圾桶图标并保留文案', () => {
    const { container } = render(
      <RowDeleteButton loading loadingIconClassName="h-3.5 w-3.5" iconClassName="h-4 w-4">
        删除
      </RowDeleteButton>,
    )
    const icon = container.querySelector('svg')!
    expect(container.querySelector('button')?.textContent).toBe('删除')
    expect(icon.classList.contains('animate-spin')).toBe(true)
    expect(icon.classList.contains('h-3.5')).toBe(true)
  })

  it('iconClassName 为 null 时不追加默认尺寸类', () => {
    const { container } = render(<RowDeleteButton aria-label="删除" iconClassName={null} />)
    const icon = container.querySelector('svg')!
    expect(icon.classList.contains('h-4')).toBe(false)
    expect(container.querySelector('button')?.getAttribute('aria-label')).toBe('删除')
  })
  it('IconDeleteButton 保留调用方类名并支持 TapTarget 承载', () => {
    let clicked = 0
    const { container } = render(
      <IconDeleteButton
        as="tap"
        aria-label="删除"
        className="custom-icon-delete"
        iconClassName="h-3 w-3"
        onClick={() => (clicked += 1)}
      />,
    )
    const button = container.querySelector('button')!
    const icon = container.querySelector('svg')!
    expect(button.className).toContain('custom-icon-delete')
    expect(icon.classList.contains('h-3')).toBe(true)
    fireEvent.click(button)
    expect(clicked).toBe(1)
  })

  it('IconDeleteButton 加载态替换图标且保留文案', () => {
    const { container } = render(<IconDeleteButton loading>清空</IconDeleteButton>)
    expect(container.querySelector('button')?.textContent).toBe('清空')
    expect(container.querySelector('svg')?.classList.contains('animate-spin')).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
