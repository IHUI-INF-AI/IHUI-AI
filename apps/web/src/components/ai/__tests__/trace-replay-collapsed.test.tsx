// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TraceReplay 默认收起（2026-12-15）：
 * 每条带 ≥2 个工具的消息都会挂这个组件，摊开时固定占掉「标题 + 三枚控制钮 + 整条时间线」，
 * 历史长对话里正文被回放器挤走。这里锁住三件事：
 *   1) 首屏只有一行开关，时间线不渲染；
 *   2) 开关带 aria-expanded=false（状态语义、不是动作图标）；
 *   3) 点开后时间线与播放/单步/重置全部回来。
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ToolCall } from '@ihui/types'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

// StreamRow 会牵出活动行全家（图标/耗时/状态徽标），这里只关心显隐门，替身即可。
vi.mock('@/components/chat/stream/stream-ui', () => ({
  StreamRow: ({ testId, title }: { testId?: string; title: string }) => (
    <div data-testid={testId}>{title}</div>
  ),
}))

import { TraceReplay } from '../trace-replay'

const calls = [
  { id: 'a', toolName: 'read_file', args: {}, result: {}, status: 'success', durationMs: 120 },
  { id: 'b', toolName: 'write_file', args: {}, result: {}, status: 'success', durationMs: 80 },
] as unknown as ToolCall[]

afterEach(cleanup)

describe('TraceReplay 默认收起', () => {
  it('首屏只有一行开关，时间线不占位', () => {
    render(<TraceReplay toolCalls={calls} />)
    const toggle = screen.getByTestId('trace-replay-toggle')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByTestId('trace-step-0')).toBeNull()
    expect(screen.queryByTestId('trace-replay-play')).toBeNull()
  })

  it('点开后露出时间线与控制钮，再点收回', () => {
    render(<TraceReplay toolCalls={calls} />)
    fireEvent.click(screen.getByTestId('trace-replay-toggle'))
    expect(screen.getByTestId('trace-replay-toggle').getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByTestId('trace-step-0')).toBeTruthy()
    expect(screen.getByTestId('trace-replay-play')).toBeTruthy()
    fireEvent.click(screen.getByTestId('trace-replay-toggle'))
    expect(screen.queryByTestId('trace-step-0')).toBeNull()
  })

  /**
   * 收起态的摘要（2026-12-15）：只写标题的话，用户不点开永远不知道这轮跑了几步、
   * 有没有翻车。这里锁两档：全成功报步数、有失败另报失败数并换成危险色。
   */
  it('收起时也报步数；有失败时点名失败数并换危险色', () => {
    const withFailure = [{ ...calls[0], status: 'error' }, calls[1]] as unknown as ToolCall[]
    const { rerender } = render(<TraceReplay toolCalls={calls} />)
    let toggle = screen.getByTestId('trace-replay-toggle')
    expect(toggle.textContent).toContain('collapsedSteps')
    expect(toggle.querySelector('.text-danger')).toBeNull()

    rerender(<TraceReplay toolCalls={withFailure} />)
    toggle = screen.getByTestId('trace-replay-toggle')
    expect(toggle.textContent).toContain('collapsedStepsFailed')
    expect(toggle.querySelector('.text-danger')).toBeTruthy()
  })

  /**
   * 展开态的失败数（2026-12-15 补）：收起能看到的失败数，点开不能反而消失 ——
   * 否则信息在展开瞬间倒退。头部保留「N 步失败」红字，步骤行仍逐条标状态。
   */
  it('展开后头部仍保留失败数', () => {
    const withFailure = [{ ...calls[0], status: 'error' }, calls[1]] as unknown as ToolCall[]
    render(<TraceReplay toolCalls={withFailure} />)
    fireEvent.click(screen.getByTestId('trace-replay-toggle'))
    const toggle = screen.getByTestId('trace-replay-toggle')
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(toggle.textContent).toContain('failedBadge')
    expect(toggle.querySelector('.text-danger')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
