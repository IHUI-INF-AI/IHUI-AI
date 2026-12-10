// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 分段页签(全仓唯一「页面级切换」控件)的取证:等宽常驻两格、选中态唯一、
// 点一次只回吐被点的 id、禁用态不触发回调。入口从 '@ihui/rn-app' 取,顺带钉住导出链不断。
import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent } from '@testing-library/react'

import { SegmentedTabs, computeTabDensity } from '@ihui/rn-app'

const ITEMS = [
  { id: 'projects', label: '项目' },
  { id: 'permissions', label: '权限' },
]

describe('SegmentedTabs 唯一页签形态', () => {
  it('两格都在场,不收起、不浮层', () => {
    const { container } = render(<SegmentedTabs items={ITEMS} value="projects" onChange={() => {}} />)
    expect(container.textContent).toContain('项目')
    expect(container.textContent).toContain('权限')
    expect(container.querySelectorAll('button').length).toBe(2)
  })

  it('点未选中的那一格回调其 id', () => {
    const onChange = vi.fn()
    const { getByText } = render(
      <SegmentedTabs items={ITEMS} value="projects" onChange={onChange} />,
    )
    fireEvent.click(getByText('权限'))
    expect(onChange).toHaveBeenCalledWith('permissions')
  })

  it('禁用态点了不回调', () => {
    const onChange = vi.fn()
    const { getByText } = render(
      <SegmentedTabs items={ITEMS} value="projects" onChange={onChange} disabled />,
    )
    fireEvent.click(getByText('权限'))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('无障碍:选中格 selected=true,其余 false', () => {
    const { getByText } = render(<SegmentedTabs items={ITEMS} value="permissions" onChange={() => {}} />)
    const active = getByText('权限').closest('button') as HTMLElement
    const idle = getByText('项目').closest('button') as HTMLElement
    expect(active.getAttribute('aria-selected')).toBe('true')
    expect(idle.getAttribute('aria-selected')).toBe('false')
  })
})

describe('SegmentedTabs 档位按实际可用宽度自适应', () => {
  it('横屏 820dp 四格:每格约 194dp,维持标准档', () => {
    expect(computeTabDensity(4, 820).dense).toBe(false)
  })

  it('竖屏 360dp 四格:每格约 79dp,落紧凑档(否则 4 字标签被压成省略号)', () => {
    const { dense, perItemWidth } = computeTabDensity(4, 360)
    expect(dense).toBe(true)
    expect(Math.round(perItemWidth)).toBeLessThan(100)
  })

  it('竖屏 360dp 两格:每格约 162dp,仍维持标准档', () => {
    expect(computeTabDensity(2, 360).dense).toBe(false)
  })

  it('未量到宽度时不误判(Infinity 走标准档),五格以上仍强制紧凑', () => {
    expect(computeTabDensity(3, 0).dense).toBe(false)
    expect(computeTabDensity(6, 820).dense).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
