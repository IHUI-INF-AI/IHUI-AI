// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import * as React from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Tooltip } from '@ihui/ui-react/tooltip'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

/**
 * 抽屉打开时 SidebarHeader 会把「展开」Tooltip 的 content 置空来收起气泡（走全站统一 Tooltip 的
 * 空内容不挂载分支）。此用例锁住隐性回归：气泡已打开时 content 被置空、随后恢复，
 * 恢复瞬间不得带着旧 open=true 自动弹回气泡（必须在抑制期把内部展开态复位）。
 */
describe('统一 Tooltip 空内容抑制后的状态复位', () => {
  it('气泡打开→content 置空收起→content 恢复后不自动弹回，需重新悬停才出现', () => {
    const trigger = (
      <button type="button" aria-label="展开">
        icon
      </button>
    )
    const { rerender } = render(<Tooltip content="展开">{trigger}</Tooltip>)
    const button = screen.getByRole('button', { name: '展开' })
    fireEvent.pointerMove(button)
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(screen.queryByRole('tooltip')?.textContent).toContain('展开')

    rerender(<Tooltip content="">{trigger}</Tooltip>)
    expect(screen.queryByRole('tooltip')).toBeNull()
    expect(button.getAttribute('data-unified-tooltip')).toBeNull()

    rerender(<Tooltip content="展开">{trigger}</Tooltip>)
    expect(screen.queryByRole('tooltip')).toBeNull()
    expect(button.getAttribute('data-unified-tooltip')).toBe('true')
  })

  it('content 在非空与空之间切换时触发按钮保持同一 DOM 节点（不重挂载，焦点不丢）', () => {
    const trigger = (
      <button type="button" aria-label="展开">
        icon
      </button>
    )
    const { rerender } = render(<Tooltip content="展开">{trigger}</Tooltip>)
    const button = screen.getByRole('button', { name: '展开' })
    button.focus()

    rerender(<Tooltip content="">{trigger}</Tooltip>)
    expect(screen.queryByRole('tooltip')).toBeNull()
    expect(screen.getByRole('button', { name: '展开' })).toBe(button)
    expect(document.activeElement).toBe(button)

    rerender(<Tooltip content="展开">{trigger}</Tooltip>)
    expect(screen.getByRole('button', { name: '展开' })).toBe(button)
    expect(document.activeElement).toBe(button)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
