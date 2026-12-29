// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import type { ComponentProps } from 'react'
import { cleanup, render } from '@testing-library/react'
import { Position } from '@xyflow/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CanvasEdge } from '@/components/canvas/canvas-edge'

afterEach(() => {
  cleanup()
})

const edgeProps = {
  id: 'edge-test',
  source: 'source-node',
  target: 'target-node',
  sourceX: 100,
  sourceY: 80,
  targetX: 360,
  targetY: 220,
  sourcePosition: Position.Right,
  targetPosition: Position.Left,
  selected: false,
  data: { fromToneHex: '#0ea5e9', toToneHex: '#8b5cf6' },
} as unknown as ComponentProps<typeof CanvasEdge>

describe('CanvasEdge · 中性细线与 AI 高亮', () => {
  it('默认是中性灰细线,无渐变/发光/流动虚点,保留箭头与交互热区', () => {
    const { container } = render(
      <svg>
        <CanvasEdge {...edgeProps} />
      </svg>,
    )
    expect(container.querySelectorAll('linearGradient')).toHaveLength(0)
    expect(container.querySelector('path.react-flow__edge-interaction')).toBeTruthy()
    expect(container.querySelector('.canvas-edge-flow')).toBeNull()
    const group = container.querySelector('[data-edge-id="edge-test"]')
    expect(group?.getAttribute('data-state')).toBe('idle')
    expect(group?.getAttribute('data-ai-active')).toBe('false')
    // 默认只有主连线 + 箭头 + 透明交互热区三条路径,没有柔光层
    const strokes = Array.from(container.querySelectorAll('path'))
    expect(strokes).toHaveLength(3)
    expect(strokes[0]?.getAttribute('stroke')).toBe('var(--color-line-container-strong)')
    expect(strokes[0]?.getAttribute('stroke-width')).toBe('1.25')
  })

  it('选中态改用更深的中性灰并加粗,但不出现发光或流动虚点', () => {
    const { container } = render(
      <svg>
        <CanvasEdge {...edgeProps} selected />
      </svg>,
    )
    expect(container.querySelector('[data-edge-id="edge-test"]')?.getAttribute('data-state')).toBe(
      'active',
    )
    expect(container.querySelector('.canvas-edge-flow')).toBeNull()
    const main = container.querySelector('path')
    expect(main?.getAttribute('stroke')).toBe('var(--color-muted-foreground)')
    expect(main?.getAttribute('stroke-width')).toBe('1.75')
  })

  it('AI 执行中才显示源色→目标色渐变与流动虚点', () => {
    const { container } = render(
      <svg>
        <CanvasEdge
          {...edgeProps}
          data={{ ...(edgeProps.data as Record<string, unknown>), aiActive: true }}
        />
      </svg>,
    )
    const stops = Array.from(container.querySelectorAll('linearGradient stop'))
    expect(stops.map((stop) => stop.getAttribute('stop-color'))).toEqual(['#0ea5e9', '#8b5cf6'])
    expect(container.querySelector('.canvas-edge-flow')).toBeTruthy()
    expect(container.querySelector('[data-edge-id="edge-test"]')?.getAttribute('data-ai-active')).toBe(
      'true',
    )
  })
})
