// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { WorkspaceErrorBoundary } from '../workspace-error-boundary'

let shouldThrow = true

function FlakyPage() {
  if (shouldThrow) throw new Error('页面渲染失败')
  return <div data-testid="recovered">页面已恢复</div>
}

afterEach(() => {
  cleanup()
  shouldThrow = true
  vi.restoreAllMocks()
})

describe('WorkspaceErrorBoundary 工作区页面错误隔离', () => {
  it('渲染异常时显示中文兜底，点重试可重新渲染页面', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    shouldThrow = true
    const { container, getByText } = render(
      <WorkspaceErrorBoundary resetKey="/assets">
        <FlakyPage />
      </WorkspaceErrorBoundary>,
    )
    expect(container.querySelector('[data-workspace-error-fallback]')).not.toBeNull()
    expect(container.textContent).toContain('这个页面暂时没有正常显示')

    shouldThrow = false
    fireEvent.click(getByText('重试'))
    expect(container.querySelector('[data-testid="recovered"]')).not.toBeNull()
  })

  it('路由切换时自动清掉上一页的异常态', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    shouldThrow = true
    const { container, rerender } = render(
      <WorkspaceErrorBoundary resetKey="/assets">
        <FlakyPage />
      </WorkspaceErrorBoundary>,
    )
    expect(container.querySelector('[data-workspace-error-fallback]')).not.toBeNull()

    shouldThrow = false
    rerender(
      <WorkspaceErrorBoundary resetKey="/assets/other">
        <FlakyPage />
      </WorkspaceErrorBoundary>,
    )
    await waitFor(() => {
      expect(container.querySelector('[data-testid="recovered"]')).not.toBeNull()
    })
  })
})
