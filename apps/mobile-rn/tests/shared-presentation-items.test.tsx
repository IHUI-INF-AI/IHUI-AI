// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { render, fireEvent } from '@testing-library/react'
import { PaymentMethodOption } from '../src/components/common/PaymentMethodOption'
import { BenefitItem } from '../src/components/common/BenefitItem'
import { CheckBenefitList } from '../src/components/common/CheckBenefitList'

describe('PaymentMethodOption 共享支付单选项', () => {
  it('渲染图标首字与名称,点击触发选择回调', () => {
    const onPress = vi.fn()
    const { container, getByText } = render(
      <PaymentMethodOption
        method={{ id: 'wxpay', name: '微信支付' }}
        active={false}
        onPress={onPress}
      />,
    )
    expect(getByText('微')).toBeTruthy()
    expect(getByText('微信支付')).toBeTruthy()
    fireEvent.click(getByText('微信支付'))
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(container.querySelector('[role="radio"]')).toBeTruthy()
  })
})

describe('BenefitItem 共享权益行', () => {
  it('序号形态渲染编号与文案', () => {
    const { container } = render(<BenefitItem index={0} text="无限次对话" />)
    expect(container.textContent).toContain('1.')
    expect(container.textContent).toContain('无限次对话')
  })

  it('图标形态渲染前置图标与文案', () => {
    const { getByTestId, getByText } = render(
      <BenefitItem
        icon={createElement('span', { 'data-testid': 'benefit-icon' })}
        text="邀请好友得奖励"
      />,
    )
    expect(getByTestId('benefit-icon')).toBeTruthy()
    expect(getByText('邀请好友得奖励')).toBeTruthy()
  })
})

describe('CheckBenefitList 共享权益清单', () => {
  it('逐条渲染勾选与文案,空清单不渲染内容', () => {
    const { container, rerender } = render(<CheckBenefitList items={['无限次对话', '专属客服']} />)
    expect(container.textContent).toContain('无限次对话')
    expect(container.textContent).toContain('专属客服')
    rerender(<CheckBenefitList items={[]} />)
    expect(container.textContent).toBe('')
  })

  it('highlightLast=false 时逐条平铺渲染(购买须知口径)', () => {
    const { container } = render(
      <CheckBenefitList
        items={['虚拟商品不支持退款', '支付即视为同意协议']}
        highlightLast={false}
      />,
    )
    expect(container.textContent).toContain('虚拟商品不支持退款')
    expect(container.textContent).toContain('支付即视为同意协议')
  })
})
