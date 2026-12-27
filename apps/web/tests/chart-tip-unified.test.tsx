// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// @vitest-environment happy-dom
//
// Recharts 统一提示薄壳回归锁(2026-12-20):
//  - 只允许走统一表面(TOOLTIP_SURFACE_CLASS)+ 统一入场动效(TOOLTIP_MOTION_CLASS),
//    禁止回落到 Recharts 默认白底灰边默认内容;
//  - 动效时长/缓动与全站 Tooltip 单源一致(200ms + --ease-unified 同值 cubic-bezier);
//  - 未悬停时返回空,每次悬停重新挂载即可重播进入动画。
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

type CapturedTipProps = {
  animationDuration?: number
  animationEasing?: string
  content?: (props: unknown) => React.ReactNode
}

const capture = vi.hoisted(() => ({ props: null as CapturedTipProps | null }))

vi.mock('recharts', () => ({
  Tooltip: (props: CapturedTipProps) => {
    capture.props = props
    return null
  },
}))

import { ChartTip } from '@/components/charts/ChartTip'

afterEach(() => {
  cleanup()
  capture.props = null
})

describe('ChartTip Recharts 统一提示薄壳', () => {
  it('关闭动画默认值:时长 200ms、缓动与 --ease-unified 同值', () => {
    render(<ChartTip />)
    expect(capture.props?.animationDuration).toBe(200)
    expect(capture.props?.animationEasing).toBe('cubic-bezier(0.65, 0, 0.35, 1)')
  })

  it('激活时渲染统一表面与统一入场动效,并展示标签/名称/数值/单位', () => {
    render(<ChartTip />)
    const content = capture.props?.content
    expect(typeof content).toBe('function')
    const node = content?.({
      active: true,
      label: '10月',
      payload: [{ dataKey: 'calls', name: '调用量', value: 42, unit: ' 次', color: '#456f88' }],
    }) as React.ReactElement
    const { container } = render(node)
    const tip = container.querySelector('[role="tooltip"]')
    expect(tip).toBeTruthy()
    const className = tip?.className ?? ''
    for (const cls of [
      'bg-popover',
      'text-popover-foreground',
      'border-line-container-strong',
      'rounded-md',
      'px-3',
      'py-1.5',
      'text-xs',
      'shadow-elevation-md',
      'animate-in',
      'fade-in-0',
      'zoom-in-95',
      'slide-in-from-bottom-1',
    ]) {
      expect(className).toContain(cls)
    }
    expect(tip?.textContent).toContain('10月')
    expect(tip?.textContent).toContain('调用量')
    expect(tip?.textContent).toContain('42 次')
  })

  it('未激活或无数据时不渲染气泡(避免空框与重播失效)', () => {
    render(<ChartTip />)
    const content = capture.props?.content
    const inactive = content?.({ active: false, payload: [{ name: 'a', value: 1 }] })
    const inactiveRender = render(<>{inactive}</>)
    expect(inactiveRender.container.querySelector('[role="tooltip"]')).toBeNull()
    const empty = content?.({ active: true, payload: [] })
    const emptyRender = render(<>{empty}</>)
    expect(emptyRender.container.querySelector('[role="tooltip"]')).toBeNull()
  })
})
