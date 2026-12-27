// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RatingStars } from '../RatingStars'

const lightScheme: 'light' = 'light'
const darkScheme: 'dark' = 'dark'

afterEach(cleanup)

describe('RatingStars 共享评分星星', () => {
  it('只读态按四舍五入渲染五颗星与正确填充数,不生成可点按钮', () => {
    const { container } = render(<RatingStars value={3.6} colorScheme={lightScheme} />)
    const icons = Array.from(container.querySelectorAll('svg'))
    expect(icons).toHaveLength(5)
    const filled = icons.filter((icon) => {
      const fill = icon.getAttribute('fill')
      return fill !== null && fill !== 'transparent'
    })
    expect(filled).toHaveLength(4)
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('负数与超界值被夹在 0..max 之间,支持 vip 配色', () => {
    const low = render(<RatingStars value={-3} colorScheme={darkScheme} tone="vip" />)
    expect(
      Array.from(low.container.querySelectorAll('svg')).filter(
        (icon) => icon.getAttribute('fill') !== 'transparent',
      ),
    ).toHaveLength(0)
    cleanup()
    const high = render(<RatingStars value={99} colorScheme={lightScheme} max={4} />)
    expect(high.container.querySelectorAll('svg')).toHaveLength(4)
    expect(
      Array.from(high.container.querySelectorAll('svg')).filter(
        (icon) => icon.getAttribute('fill') !== 'transparent',
      ),
    ).toHaveLength(4)
  })

  it('可编辑态点击第 n 颗回传 n,并透传无障碍文案与图标尺寸档', () => {
    const onChange = vi.fn()
    const { container } = render(
      <RatingStars
        value={2}
        colorScheme={darkScheme}
        size="2xl"
        onChange={onChange}
        rateLabel={(n) => `评分 ${n} 星`}
      />,
    )
    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(5)
    expect(buttons[2].getAttribute('aria-label')).toBe('评分 3 星')
    fireEvent.click(buttons[2])
    expect(onChange).toHaveBeenCalledWith(3)
    expect(container.querySelectorAll('svg')).toHaveLength(5)
  })
})
