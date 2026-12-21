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
    expect(svg.querySelector('text')?.getAttribute('x')).toBe('40')
    expect(svg.querySelector('text')?.getAttribute('y')).toBe('53.6')
    expect(svg.querySelector('text')?.getAttribute('font-size')).toBe('21.2')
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

  it('五种状态共用同一飞镖和 AI 字样，只切换状态光感与状态标记', () => {
    const states = [
      { state: 'waiting', marker: 'canvas-ai-cursor-orbit', absent: ['canvas-ai-cursor-orbit-fast', 'canvas-ai-cursor-success-ring', 'canvas-ai-cursor-error-ring'] },
      { state: 'acting', marker: null, absent: ['canvas-ai-cursor-orbit', 'canvas-ai-cursor-orbit-fast', 'canvas-ai-cursor-success-ring', 'canvas-ai-cursor-error-ring'] },
      { state: 'generating', marker: 'canvas-ai-cursor-orbit-fast', absent: ['canvas-ai-cursor-orbit', 'canvas-ai-cursor-success-ring', 'canvas-ai-cursor-error-ring'] },
      { state: 'done', marker: 'canvas-ai-cursor-success-ring', absent: ['canvas-ai-cursor-orbit', 'canvas-ai-cursor-orbit-fast', 'canvas-ai-cursor-error-ring'] },
      { state: 'error', marker: 'canvas-ai-cursor-error-ring', absent: ['canvas-ai-cursor-orbit', 'canvas-ai-cursor-orbit-fast', 'canvas-ai-cursor-success-ring'] },
    ] as const
    const { rerender } = render(<CanvasAiCursor point={{ left: 10, top: 20 }} />)
    for (const item of states) {
      rerender(<CanvasAiCursor point={{ left: 10, top: 20 }} state={item.state} />)
      const svg = screen.getByTestId('canvas-ai-cursor')
      expect(svg.getAttribute('data-ai-cursor-state')).toBe(item.state)
      expect(svg.querySelectorAll('path')).toHaveLength(1)
      expect(svg.querySelectorAll('text')).toHaveLength(1)
      expect(svg.querySelector('text')?.textContent).toBe('AI')
      expect(svg.querySelector('text')?.getAttribute('x')).toBe('40')
      expect(svg.querySelector('text')?.getAttribute('y')).toBe('53.6')
      expect(svg.querySelector('text')?.getAttribute('font-size')).toBe('21.2')
      expect(svg.querySelectorAll('rect[rx]')).toHaveLength(0)
      const shapeId = svg.querySelector('path')?.getAttribute('id')
      svg.querySelectorAll('use').forEach((use) => {
        expect(use.getAttribute('href')).toBe(`#${shapeId}`)
      })
      if (item.marker) {
        expect(svg.querySelector(`[data-testid="${item.marker}"]`)).not.toBeNull()
      }
      item.absent.forEach((testId) => {
        expect(svg.querySelector(`[data-testid="${testId}"]`)).toBeNull()
      })
    }
  })

  it('五种状态各有独立可辨认的状态符号，且互不串场', () => {
    const cues = [
      'canvas-ai-cursor-waiting-dots',
      'canvas-ai-cursor-acting-glint',
      'canvas-ai-cursor-generating-star',
      'canvas-ai-cursor-done-check',
      'canvas-ai-cursor-error-cross',
    ] as const
    const expected: Record<'waiting' | 'acting' | 'generating' | 'done' | 'error', string> = {
      waiting: 'canvas-ai-cursor-waiting-dots',
      acting: 'canvas-ai-cursor-acting-glint',
      generating: 'canvas-ai-cursor-generating-star',
      done: 'canvas-ai-cursor-done-check',
      error: 'canvas-ai-cursor-error-cross',
    }
    const { rerender } = render(<CanvasAiCursor point={{ left: 10, top: 20 }} />)
    for (const state of ['waiting', 'acting', 'generating', 'done', 'error'] as const) {
      rerender(<CanvasAiCursor point={{ left: 10, top: 20 }} state={state} />)
      const svg = screen.getByTestId('canvas-ai-cursor')
      for (const cue of cues) {
        if (cue === expected[state]) {
          expect(svg.querySelector(`[data-testid="${cue}"]`)).not.toBeNull()
        } else {
          expect(svg.querySelector(`[data-testid="${cue}"]`)).toBeNull()
        }
      }
      // 每一态都必须带可见动效类，静态停住不再冒充“有五态”
      expect(svg.querySelector('style')?.textContent).toContain(`cac-${state === 'waiting' ? 'float' : state === 'generating' ? 'gen-pulse' : state === 'done' ? 'done-pop' : state === 'error' ? 'shake' : 'act-pulse'}-`)
    }
  })
})