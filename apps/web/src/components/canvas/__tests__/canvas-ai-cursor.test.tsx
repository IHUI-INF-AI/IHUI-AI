// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CanvasAiCursor } from '@/components/canvas/canvas-ai-cursor'

afterEach(() => {
  cleanup()
})

describe('CanvasAiCursor · 单一几何源', () => {
  it('箭头轮廓与 AI 字样各只定义一份，光晕、描边与扫光共用引用', () => {
    const { container } = render(<CanvasAiCursor point={{ left: 12, top: 34 }} />)
    const svg = screen.getByTestId('canvas-ai-cursor')
    expect(svg.querySelectorAll('path')).toHaveLength(1)
    expect(svg.querySelectorAll('text')).toHaveLength(1)
    expect(svg.querySelectorAll('use').length).toBeGreaterThanOrEqual(3)
    expect(svg.querySelector('text')?.textContent).toBe('AI')
    expect(svg.querySelector('text')?.getAttribute('x')).toBe('39.5')
    expect(svg.querySelector('text')?.getAttribute('y')).toBe('52.2')
    expect(svg.querySelector('text')?.getAttribute('font-size')).toBe('17.2')
    expect(svg.querySelectorAll('rect[rx]')).toHaveLength(0)
    const shapeId = svg.querySelector('path')?.getAttribute('id')
    expect(shapeId).toMatch(/^canvas-ai-cursor-shape-/)
    svg.querySelectorAll('use').forEach((use) => {
      expect(use.getAttribute('href')).toBe(`#${shapeId}`)
    })
    expect(container.querySelectorAll('svg')).toHaveLength(1)
  })

  it('没有 AI 操作目标时不渲染光标', () => {
    const { container } = render(<CanvasAiCursor point={null} />)
    expect(container.querySelector('[data-testid="canvas-ai-cursor"]')).toBeNull()
  })
})