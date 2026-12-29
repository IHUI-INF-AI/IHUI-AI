// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) =>
    (({
      title: '这个页面暂时没有正常显示',
      hint: '页面内容遇到了异常，侧栏、顶栏和 AI 助手不受影响。可以重试或刷新页面，也可以把问题交给 AI 助手排查。',
      retry: '重试',
      refresh: '刷新页面',
      askAi: '让 AI 排查',
      aiHandedOff: '已转交 AI 排查',
    } as Record<string, string>)[key] ?? key),
}))

const chatSetState = vi.hoisted(() => vi.fn())
const openAiPanel = vi.hoisted(() => vi.fn())

vi.mock('@/stores/chat', () => ({
  useChatStore: { setState: chatSetState },
}))
vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: { getState: () => ({ openPanel: openAiPanel }) },
}))

import { WorkspaceErrorBoundary, buildWorkspaceErrorPrompt } from '../workspace-error-boundary'

let shouldThrow = true

function FlakyPage() {
  if (shouldThrow) throw new Error('页面渲染失败')
  return <div data-testid="recovered">页面已恢复</div>
}

afterEach(() => {
  cleanup()
  shouldThrow = true
  vi.clearAllMocks()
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

  it('可以把异常页面交给 AI 助手排查，并带上路径与错误信息', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    shouldThrow = true
    const { getByText } = render(
      <WorkspaceErrorBoundary resetKey="/assets">
        <FlakyPage />
      </WorkspaceErrorBoundary>,
    )

    fireEvent.click(getByText('让 AI 排查'))
    expect(chatSetState).toHaveBeenCalledWith(
      expect.objectContaining({
        draftAutoSend: true,
        draftInput: expect.stringContaining('页面渲染失败'),
      }),
    )
    expect(openAiPanel).toHaveBeenCalledTimes(1)
    expect(getByText('已转交 AI 排查')).toBeTruthy()
  })

  it('交给 AI 的提示词包含页面路径，并限制过长堆栈', () => {
    const prompt = buildWorkspaceErrorPrompt({
      path: '/assets?tab=paper-trading',
      errorMessage: '渲染失败',
      componentStack: 'x'.repeat(2000),
    })
    expect(prompt).toContain('/assets?tab=paper-trading')
    expect(prompt).toContain('渲染失败')
    expect(prompt.length).toBeLessThan(1800)
  })
})