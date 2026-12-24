// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AnimatedNumber } from '../AnimatedNumber'
import { MoneyNumberText } from '../MoneyNumberText'

const format = (v: number | undefined) => (v === undefined ? '--' : `${v}元`)
const formatCount = (v: number) => `${Math.round(v)}元`

describe('MoneyNumberText（Web 金额数字动效唯一实现）', () => {
  it('默认 neutral 语义且挂载即显示终值时保留原文本', () => {
    const { container } = render(
      <MoneyNumberText
        value={500}
        format={format}
        formatCount={formatCount}
        enterFromZero={false}
      />,
    )
    const root = container.querySelector('[data-money-number-tone]')
    expect(root?.getAttribute('data-money-number-tone')).toBe('neutral')
    expect(root?.textContent).toBe('500元')
  })

  it('只有显式 tone="money" 才标记涉钱语义', () => {
    const { container } = render(
      <MoneyNumberText
        value={500}
        format={format}
        formatCount={formatCount}
        enterFromZero={false}
        tone="money"
      />,
    )
    expect(
      container.querySelector('[data-money-number-tone]')?.getAttribute('data-money-number-tone'),
    ).toBe('money')
  })

  it('旧 AnimatedNumber 兼容薄壳保留千分位与前缀，并委托唯一实现', () => {
    const { container } = render(<AnimatedNumber value={18000} prefix="¥" />)
    expect(container.textContent).toBe('¥18,000')
    expect(container.querySelector('[data-money-number-tone="neutral"]')).not.toBeNull()
  })
})
