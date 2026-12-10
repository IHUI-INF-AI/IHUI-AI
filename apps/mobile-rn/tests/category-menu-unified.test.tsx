// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 统一分类菜单(台账「RN 分类菜单统一收口」)的取证:唯一组件 CategoryMenu、唯一呈现
// (收起触发按钮 + 锚定换行面板)。无 variant/wrap/横滑 第二形态;选中 chip 走 brand.cta 反转,
// 已激活触发器描边取 stroke.selected 回显。入口从 '@ihui/rn-app' 取,顺带钉住导出链不断。
import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent, waitFor } from '@testing-library/react'

import { CategoryMenu, computePanelStyle } from '../../../packages/app/src/components/category/CategoryMenu'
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

const triggerOf = (container: HTMLElement): HTMLElement =>
  container.querySelector('button') as HTMLElement

describe('CategoryMenu 唯一呈现:收起触发 + 锚定面板', () => {
  it('收起态只回显当前分类,选项不落节点(面板隐藏)', () => {
    const { container } = render(<CategoryMenu items={ITEMS} selectedId="a" onSelect={() => {}} />)
    expect(container.textContent).toContain('AAA')
    expect(container.textContent).not.toContain('BBB')
    expect(container.querySelectorAll('button').length).toBe(1)
  })

  it('点触发器开面板,选项一次铺开,点选项回吐 id 并收面板', () => {
    const onSelect = vi.fn()
    const { container, getAllByText } = render(
      <CategoryMenu items={ITEMS} selectedId="a" onSelect={onSelect} />,
    )
    fireEvent.click(triggerOf(container))
    expect(container.textContent).toContain('BBB')
    expect(container.textContent).toContain('CCC')
    const chips = getAllByText('BBB')
    fireEvent.click(chips[chips.length - 1] as HTMLElement)
    expect(onSelect).toHaveBeenCalledWith('b')
    // 收面板带 130ms 淡出,卸载后选项必须消失(不留残影)
    return waitFor(() => expect(container.textContent).not.toContain('CCC'))
  })

  it('选中 chip 走 brand.cta + ctaForeground 黑白反转成对', () => {
    const tk = getTokens('light')
    const { container } = render(<CategoryMenu items={ITEMS} selectedId="b" onSelect={() => {}} />)
    fireEvent.click(triggerOf(container))
    const bgs = Array.from(container.querySelectorAll<HTMLElement>('[style]')).map(
      (el) => el.style.backgroundColor,
    )
    expect(bgs).toContain(rgbOf(tk.brand.cta))
    const fg = Array.from(container.querySelectorAll<HTMLElement>('[style]')).map(
      (el) => el.style.color,
    )
    expect(fg).toContain(rgbOf(tk.brand.ctaForeground))
  })

  it('已激活(非首项)触发器描边取 stroke.selected 回显', () => {
    const tk = getTokens('light')
    const { container } = render(<CategoryMenu items={ITEMS} selectedId="b" onSelect={() => {}} />)
    const box = triggerOf(container).querySelector('div') as HTMLElement
    expect(box.style.borderColor).toBe(rgbOf(tk.stroke.selected))
  })

  it('disabled:触发器仍回显但按压不开面板', () => {
    const { container } = render(
      <CategoryMenu items={ITEMS} selectedId="a" onSelect={() => {}} disabled />,
    )
    fireEvent.click(triggerOf(container))
    expect(container.textContent).not.toContain('BBB')
  })

  it('受控 visible + hideTrigger:只渲染面板,选中回吐并请求关面板', () => {
    const onSelect = vi.fn()
    const onVisibleChange = vi.fn()
    const { container, getByText } = render(
      <CategoryMenu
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

  it('空数组:触发器回显占位文案,面板无选项', () => {
    const { container } = render(
      <CategoryMenu items={[]} selectedId={null} onSelect={() => {}} placeholder="全部分类" />,
    )
    expect(container.textContent).toContain('全部分类')
    fireEvent.click(triggerOf(container))
    expect(container.querySelectorAll('[role="menuitem"]').length).toBe(0)
  })

  it('选中 id 不在选项里时回显首项,不留空按钮', () => {
    const { container } = render(<CategoryMenu items={ITEMS} selectedId={null} onSelect={() => {}} />)
    expect(container.textContent).toContain('AAA')
    // 回落到首项不算「已激活」,描边仍是 field
    const box = triggerOf(container).querySelector('div') as HTMLElement
    expect(box.style.borderColor).not.toBe(rgbOf(getTokens('light').stroke.selected))
  })
})

// 真机 2026-12-10 反例取证:1640×720 横屏、触发器 y=634 时,旧算法把面板画到 y≈40。
// 判据锁在纯函数上,不再依赖 measureInWindow / jsdom 布局。
describe('computePanelStyle 锚定落位', () => {
  const base = { screenWidth: 1640, screenHeight: 720, panelWidth: 240, panelMaxHeight: 320 }

  it('上方空间充足:贴在触发器下沿', () => {
    const style = computePanelStyle({ ...base, anchor: { x: 16, y: 120, width: 120, height: 32 } })
    expect(style.top).toBe(156)
    expect(style.bottom).toBeUndefined()
  })

  it('下方不足则上翻:bottom 贴触发器上沿,面板底边距触发器 4px', () => {
    const style = computePanelStyle({ ...base, anchor: { x: 16, y: 634, width: 120, height: 32 } })
    // 旧算法 top = 634 - 320 - 4 = 310(且实测更离谱),新算法由 bottom 兜底
    expect(style.top).toBeUndefined()
    expect(style.bottom).toBe(720 - 634 + 4)
  })

  it('矮屏上翻时高度按上方可用空间收缩,不越过状态栏', () => {
    // 400 高的极窄窗口:y=260 上方只剩 248,面板高度必须跟着收
    const style = computePanelStyle({
      anchor: { x: 16, y: 260, width: 120, height: 32 },
      screenWidth: 1640,
      screenHeight: 400,
      panelWidth: 240,
      panelMaxHeight: 320,
    })
    expect(style.bottom).toBe(400 - 260 + 4)
    expect(style.maxHeight).toBe(Math.min(320, Math.max(120, 260 - 12)))
  })

  it('缺锚点(未测到布局)回落固定落位,不抛异常', () => {
    const style = computePanelStyle({ ...base, anchor: null })
    expect(style.top).toBe(96)
    expect(style.left).toBe(16)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
