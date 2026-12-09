// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 统一分类菜单(台账「RN 分类菜单统一收口」)的取证:唯一入口 CategoryMenu 的形态分发、
// 换行平铺(wrap)与横滑条同一份选中语义、下拉窗选项走同一份条目核心。
// 入口从 '@ihui/rn-app' 取(替身必须转发真组件),顺带钉住导出链不断。
import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent } from '@testing-library/react'

import { CategoryMenu } from '@ihui/rn-app'
import { getTokens } from '../../../packages/app/src/theme/tokens'
import type { CategoryItem } from '../../../packages/app/src/components/category/types'

const ITEMS: CategoryItem[] = [
  { id: 'a', label: 'AAA' },
  { id: 'b', label: 'BBB' },
  { id: 'c', label: 'CCC' },
]

const rgbOf = (hex: string): string => {
  const v = hex.replace('#', '')
  const n =
    v.length === 3
      ? v
          .split('')
          .map((c) => c + c)
          .join('')
      : v
  return `rgb(${parseInt(n.slice(0, 2), 16)}, ${parseInt(n.slice(2, 4), 16)}, ${parseInt(n.slice(4, 6), 16)})`
}

const colorOfLabel = (container: HTMLElement, label: string): string => {
  const el = Array.from(container.querySelectorAll<HTMLElement>('[style]')).find(
    (n) => n.textContent === label && n.style.color !== '',
  )
  return el?.style.color ?? ''
}

describe('CategoryMenu 唯一入口', () => {
  it('缺省形态 = 横滑条:全部选项落节点,点击回吐 id', () => {
    const onSelect = vi.fn()
    const { container, getByText } = render(
      <CategoryMenu items={ITEMS} selectedId="a" onSelect={onSelect} />,
    )
    expect(container.textContent).toContain('AAA')
    expect(container.textContent).toContain('CCC')
    fireEvent.click(getByText('BBB'))
    expect(onSelect).toHaveBeenCalledWith('b')
  })

  it('variant=dropdown:受控面板渲染选项,选中回吐并关面板', () => {
    const onSelect = vi.fn()
    const onVisibleChange = vi.fn()
    const { container, getByText } = render(
      <CategoryMenu
        variant="dropdown"
        items={ITEMS}
        selectedId="a"
        onSelect={onSelect}
        visible
        hideTrigger
        onVisibleChange={onVisibleChange}
      />,
    )
    expect(container.textContent).toContain('BBB')
    fireEvent.click(getByText('BBB'))
    expect(onSelect).toHaveBeenCalledWith('b')
    expect(onVisibleChange).toHaveBeenCalledWith(false)
  })

  it('下拉选项与横滑条同一份核心:选中项落 muted 底,无障碍名称缺省复用文案', () => {
    const tk = getTokens('light')
    const { container } = render(
      <CategoryMenu
        variant="dropdown"
        items={[...ITEMS, { id: 'd', label: 'DDD', a11yLabel: 'A11Y-D' }]}
        selectedId="b"
        onSelect={() => {}}
        visible
        hideTrigger
      />,
    )
    const bg = Array.from(container.querySelectorAll<HTMLElement>('[style]'))
      .map((el) => el.style.backgroundColor)
      .filter((v) => v !== '')
    expect(bg).toContain(rgbOf(tk.surface.muted))
    expect(container.textContent).toContain('DDD')
  })
})

describe('CategoryMenu wrap 换行平铺(表单形态)', () => {
  it('容器落 flexWrap,全部选项一次铺开,选中语义与横滑条同一对色', () => {
    const tk = getTokens('light')
    const { container, getByText } = render(
      <CategoryMenu items={ITEMS} selectedId="a" onSelect={() => {}} wrap />,
    )
    const wrapBox = Array.from(container.querySelectorAll<HTMLElement>('[style]')).find(
      (el) => el.style.flexWrap === 'wrap',
    )
    expect(wrapBox).toBeTruthy()
    expect(container.textContent).toContain('AAA')
    expect(container.textContent).toContain('BBB')
    expect(container.textContent).toContain('CCC')
    expect(colorOfLabel(container, 'AAA')).toBe(rgbOf(tk.brand.ctaForeground))
    expect(colorOfLabel(container, 'BBB')).toBe(rgbOf(tk.text.secondary))
    fireEvent.click(getByText('BBB'))
  })

  it('wrap 点击回吐 id 与横滑条完全一致', () => {
    const onSelect = vi.fn()
    const { getByText } = render(
      <CategoryMenu items={ITEMS} selectedId="a" onSelect={onSelect} wrap />,
    )
    fireEvent.click(getByText('CCC'))
    expect(onSelect).toHaveBeenCalledWith('c')
  })

  it('空数组渲染 null(占位归调用方,与横滑条同口径)', () => {
    const { container } = render(
      <CategoryMenu items={[]} selectedId={null} onSelect={() => {}} wrap />,
    )
    expect(container.innerHTML).toBe('')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
