// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 2026-12-16：从「我的任务」失败卡点「原样重试 / 换人重跑 / 我接手」回到总管时，
 * 恢复指令只预填进输入框、不自动发送；同一口令只生效一次，不覆盖用户后来改过的字。
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MasterScreen } from '../MasterScreen'

const baseProps = {
  messages: [],
  sending: false,
  onSend: vi.fn(),
  onNewSession: vi.fn(),
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('MasterScreen 失败恢复预填', () => {
  it('带预填口令进屏时把话写进输入框，且不自动发送', () => {
    render(
      <MasterScreen
        {...baseProps}
        prefillDraft="刚才「代码评审」这次失败了。请原样重试同一目标：检查登录改动。"
        prefillToken={1}
      />,
    )
    const input = screen.getByLabelText('跟总管说点什么…') as HTMLInputElement
    expect(input.value).toBe('刚才「代码评审」这次失败了。请原样重试同一目标：检查登录改动。')
    expect(baseProps.onSend).not.toHaveBeenCalled()
  })

  it('同一口令不覆盖用户改过的草稿，换新口令才回填新指令', () => {
    const { rerender } = render(
      <MasterScreen {...baseProps} prefillDraft="旧指令" prefillToken={1} />,
    )
    const input = screen.getByLabelText('跟总管说点什么…') as HTMLInputElement
    fireEvent.change(input, { target: { value: '我自己改过的话' } })

    rerender(<MasterScreen {...baseProps} prefillDraft="旧指令" prefillToken={1} />)
    expect(input.value).toBe('我自己改过的话')

    rerender(<MasterScreen {...baseProps} prefillDraft="新指令" prefillToken={2} />)
    expect(input.value).toBe('新指令')
  })
})
