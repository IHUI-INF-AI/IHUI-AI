// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AutoTooltipLayer, Tooltip } from '@ihui/ui-react/tooltip'

function mockRect(element: Element, rect: Partial<DOMRect> = {}) {
  const full = {
    x: 100,
    y: 100,
    top: 100,
    left: 100,
    right: 124,
    bottom: 124,
    width: 24,
    height: 24,
    toJSON: () => ({}),
    ...rect,
  } as DOMRect
  Object.defineProperty(element, 'getBoundingClientRect', { configurable: true, value: () => full })
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('AutoTooltipLayer 全局自动提示', () => {
  it('悬停纯图标 aria-label 按钮时弹出统一气泡,离开后收起', () => {
    render(
      <div>
        <button type="button" aria-label="刷新列表">
          <svg aria-hidden="true" />
        </button>
        <AutoTooltipLayer />
      </div>,
    )
    const button = screen.getByRole('button', { name: '刷新列表' })
    mockRect(button)
    fireEvent.pointerOver(button, { pointerType: 'mouse' })
    act(() => {
      vi.advanceTimersByTime(300)
    })
    const tooltip = screen.getByRole('tooltip')
    expect(tooltip.textContent).toContain('刷新列表')
    expect(tooltip.className).toContain('data-[state=closed]:animate-out')
    expect(button.getAttribute('aria-describedby')).toBe(tooltip.id)
    expect(button.getAttribute('data-unified-tooltip')).toBeNull()

    fireEvent.pointerDown(button)
    expect(button.hasAttribute('aria-describedby')).toBe(false)
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('带 aria-label 的紧凑图标容器(非 button)悬停也弹提示', () => {
    render(
      <div>
        <div role="presentation" aria-label="对话状态指示">
          <svg aria-hidden="true" />
        </div>
        <AutoTooltipLayer />
      </div>,
    )
    const box = screen.getByLabelText('对话状态指示')
    mockRect(box)
    fireEvent.pointerOver(box, { pointerType: 'mouse' })
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.getByRole('tooltip').textContent).toContain('对话状态指示')
  })

  it('有可见文字的按钮不弹自动气泡', () => {
    render(
      <div>
        <button type="button" aria-label="保存">
          保存
        </button>
        <AutoTooltipLayer />
      </div>,
    )
    const button = screen.getByRole('button', { name: '保存' })
    mockRect(button)
    fireEvent.pointerOver(button, { pointerType: 'mouse' })
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('已被统一 Tooltip 接管的触发件不再重复弹自动气泡', () => {
    render(
      <div>
        <Tooltip content="统一提示">
          <button type="button" aria-label="设置">
            <svg aria-hidden="true" />
          </button>
        </Tooltip>
        <AutoTooltipLayer />
      </div>,
    )
    const button = screen.getByRole('button', { name: '设置' })
    expect(button.getAttribute('data-unified-tooltip')).toBe('true')
    mockRect(button)
    fireEvent.pointerOver(button, { pointerType: 'mouse' })
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('符号图标按钮(如 ⋯)带 aria-label 时仍弹提示', () => {
    render(
      <div>
        <button type="button" aria-label="更多操作">
          ⋯
        </button>
        <AutoTooltipLayer />
      </div>,
    )
    const button = screen.getByRole('button', { name: '更多操作' })
    mockRect(button)
    fireEvent.pointerOver(button, { pointerType: 'mouse' })
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.getByRole('tooltip').textContent).toContain('更多操作')
  })

  it('图片链接没有可见文字时用 img alt 作为提示', () => {
    render(
      <div>
        <a href="https://github.com/example">
          <img alt="前往 GitHub 开源仓库" src="https://example.com/gh.png" />
        </a>
        <AutoTooltipLayer />
      </div>,
    )
    const link = screen.getByRole('link', { name: '前往 GitHub 开源仓库' })
    mockRect(link)
    fireEvent.pointerOver(link, { pointerType: 'mouse' })
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.getByRole('tooltip').textContent).toContain('前往 GitHub 开源仓库')
  })

  it('显式 data-tooltip 可给紧凑容器补提示,data-tooltip=false 可关闭', () => {
    render(
      <div>
        <div data-testid="explicit" data-tooltip="查看完整说明">
          <span>说明</span>
        </div>
        <div data-testid="disabled" data-tooltip="false" aria-label="关闭提示">
          <svg aria-hidden="true" />
        </div>
        <AutoTooltipLayer />
      </div>,
    )
    const explicit = screen.getByTestId('explicit')
    mockRect(explicit)
    fireEvent.pointerOver(explicit, { pointerType: 'mouse' })
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.getByRole('tooltip').textContent).toContain('查看完整说明')

    fireEvent.pointerDown(explicit)
    act(() => {
      vi.advanceTimersByTime(300)
    })
    const disabled = screen.getByTestId('disabled')
    mockRect(disabled)
    fireEvent.pointerOver(disabled, { pointerType: 'mouse' })
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('被截断的文本容器悬停时显示完整文本', () => {
    render(
      <div>
        <span
          data-testid="truncated"
          style={{
            display: 'block',
            width: 40,
            overflow: 'hidden',
            whiteSpace: 'nowrap',
            textOverflow: 'ellipsis',
          }}
        >
          这是一个被截断的完整标题文本
        </span>
        <AutoTooltipLayer />
      </div>,
    )
    const span = screen.getByTestId('truncated')
    Object.defineProperty(span, 'scrollWidth', { configurable: true, value: 200 })
    Object.defineProperty(span, 'clientWidth', { configurable: true, value: 40 })
    mockRect(span, { width: 40, height: 20 })
    fireEvent.pointerOver(span, { pointerType: 'mouse' })
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.getByRole('tooltip').textContent).toContain('这是一个被截断的完整标题文本')
  })

  it('无 aria-label 的纯图标按钮按 lucide 图标类名兜底提示', () => {
    const { container } = render(
      <div>
        <button type="button">
          <svg className="lucide lucide-trash-2" aria-hidden="true" />
        </button>
        <AutoTooltipLayer />
      </div>,
    )
    const button = container.querySelector('button') as HTMLButtonElement
    mockRect(button)
    fireEvent.pointerOver(button, { pointerType: 'mouse' })
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.getByRole('tooltip').textContent).toContain('删除')
  })

  it('显式 aria-label 优先于图标类名兜底', () => {
    render(
      <div>
        <button type="button" aria-label="删除备份记录">
          <svg className="lucide lucide-trash-2" aria-hidden="true" />
        </button>
        <AutoTooltipLayer />
      </div>,
    )
    const button = screen.getByRole('button', { name: '删除备份记录' })
    mockRect(button)
    fireEvent.pointerOver(button, { pointerType: 'mouse' })
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.getByRole('tooltip').textContent).toContain('删除备份记录')
  })
})
