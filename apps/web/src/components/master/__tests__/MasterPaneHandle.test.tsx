// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from './intl-harness'
import { MasterPaneHandle } from '../master-pane-handle'

afterEach(cleanup)

function renderHandle(overrides: Partial<React.ComponentProps<typeof MasterPaneHandle>> = {}) {
  const props: React.ComponentProps<typeof MasterPaneHandle> = {
    side: 'right',
    value: 320,
    onPointerDown: vi.fn(),
    onPointerMove: vi.fn(),
    onPointerUp: vi.fn(),
    onReset: vi.fn(),
    onNudge: vi.fn(),
    ...overrides,
  }
  renderWithIntl(<MasterPaneHandle {...props} />)
  return props
}

describe('MasterPaneHandle', () => {
  it('渲染分隔条无障碍读数与默认提示', () => {
    renderHandle()
    const handle = screen.getByRole('separator')
    expect(handle.getAttribute('aria-valuenow')).toBe('320')
    expect(handle.getAttribute('aria-valuetext')).toBe('320px')
    expect(screen.getByTestId('master-pane-hint').textContent).toBe('拖动调宽 · 双击复位')
  })

  it('拖拽中提示变成实时宽度，松手恢复提示', () => {
    const props = renderHandle()
    const handle = screen.getByRole('separator')

    fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1 })
    expect(props.onPointerDown).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('master-pane-hint').textContent).toBe('320px')

    fireEvent.pointerUp(handle)
    expect(props.onPointerUp).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('master-pane-hint').textContent).toBe('拖动调宽 · 双击复位')
  })

  it('方向键微调与回车/双击复位仍走原回调', () => {
    const props = renderHandle()
    const handle = screen.getByRole('separator')

    fireEvent.keyDown(handle, { key: 'ArrowLeft' })
    expect(props.onNudge).toHaveBeenCalledWith('right', 16)
    fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(props.onNudge).toHaveBeenLastCalledWith('right', -16)
    fireEvent.keyDown(handle, { key: 'Enter' })
    expect(props.onReset).toHaveBeenCalledTimes(1)
    fireEvent.doubleClick(handle)
    expect(props.onReset).toHaveBeenCalledTimes(2)
  })
})
