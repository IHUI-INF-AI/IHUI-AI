// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍‌​‌​‌​‌‍‍‌​‌​​‌​​‌‍‍​​‌‌​‌‍‍​‌​​​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { XlsxChartPreview, xlsxWaterfallBars } from '../xlsx-chart-view'

afterEach(() => cleanup())

describe('xlsxWaterfallBars', () => {
  it('按顺序累计正负变化量并给出每根柱的区间', () => {
    expect(xlsxWaterfallBars([100, -30, 50])).toEqual([
      { start: 0, end: 100, delta: 100, low: 0, high: 100 },
      { start: 100, end: 70, delta: -30, low: 70, high: 100 },
      { start: 70, end: 120, delta: 50, low: 70, high: 120 },
    ])
    expect(xlsxWaterfallBars([-40, 10])).toEqual([
      { start: 0, end: -40, delta: -40, low: -40, high: 0 },
      { start: -40, end: -30, delta: 10, low: -40, high: -30 },
    ])
  })
})

describe('XlsxChartPreview 瀑布图', () => {
  const data = {
    categories: ['一月', '二月', '三月'],
    series: [{ name: '利润', values: [100, -30, 50] }],
  }

  it('按累计区间绘制增减柱并显示数值与图例', () => {
    const { container } = render(
      <XlsxChartPreview type="waterfall" title="利润变化" data={data} />,
    )
    expect(screen.getByTestId('xlsx-chart-waterfall')).toBeTruthy()
    expect(screen.getByTestId('xlsx-chart-waterfall-legend').textContent).toContain('增加')
    expect(screen.getByTestId('xlsx-chart-waterfall-legend').textContent).toContain('减少')
    const rects = Array.from(
      container.querySelectorAll('[data-testid="xlsx-chart-waterfall"] rect'),
    )
    expect(rects.map((rect) => rect.getAttribute('data-waterfall-sign'))).toEqual([
      'up',
      'down',
      'up',
    ])
    expect(rects.map((rect) => rect.getAttribute('fill'))).toEqual([
      '#16A34A',
      '#DC2626',
      '#16A34A',
    ])
    const text = screen.getByTestId('xlsx-chart-waterfall').textContent ?? ''
    expect(text).toContain('+100')
    expect(text).toContain('-30')
    expect(text).toContain('+50')
    expect(screen.getByTestId('xlsx-chart-waterfall').parentElement?.textContent).toContain(
      '利润变化',
    )
  })

  it('负值累计时绘制零线，且普通柱状图不进入瀑布分支', () => {
    const { container } = render(
      <XlsxChartPreview
        type="waterfall"
        title=""
        data={{ categories: ['一季度'], series: [{ name: '盈亏', values: [-40] }] }}
      />,
    )
    expect(container.querySelectorAll('[data-waterfall-sign="down"]')).toHaveLength(1)
    expect(
      Array.from(container.querySelectorAll('line')).some(
        (line) => line.getAttribute('stroke-dasharray') === '3 3',
      ),
    ).toBe(true)

    cleanup()
    render(<XlsxChartPreview type="bar" title="销量" data={data} />)
    expect(screen.queryByTestId('xlsx-chart-waterfall')).toBeNull()
  })
})
