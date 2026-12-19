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

describe('CanvasEdge · 渐变连线与选中态', () => {
  it('渲染源色到目标色的渐变、箭头与交互热区,默认不显示流动虚点', () => {
    const { container } = render(
      <svg>
        <CanvasEdge {...edgeProps} />
      </svg>,
    )
    const stops = Array.from(container.querySelectorAll('linearGradient stop'))
    expect(stops.map((stop) => stop.getAttribute('stop-color'))).toEqual(['#0ea5e9', '#8b5cf6'])
    expect(container.querySelector('path.react-flow__edge-interaction')).toBeTruthy()
    expect(container.querySelector('.canvas-edge-flow')).toBeNull()
    expect(container.querySelector('[data-edge-id="edge-test"]')?.getAttribute('data-state')).toBe(
      'idle',
    )
    // 顶层主连线 + 末端箭头 = 两条可见 stroke 路径(另有一条柔光与热区)
    expect(container.querySelectorAll('path').length).toBeGreaterThanOrEqual(4)
  })

  it('选中态显示流动虚点动画并加粗连线', () => {
    const { container } = render(
      <svg>
        <CanvasEdge {...edgeProps} selected />
      </svg>,
    )
    expect(container.querySelector('[data-edge-id="edge-test"]')?.getAttribute('data-state')).toBe(
      'active',
    )
    expect(container.querySelector('.canvas-edge-flow')).toBeTruthy()
  })
})
