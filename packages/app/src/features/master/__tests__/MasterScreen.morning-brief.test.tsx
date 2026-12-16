// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MasterScreen } from '../MasterScreen'

afterEach(cleanup)

const baseProps = {
  messages: [],
  sending: false,
  onSend: vi.fn(),
  onNewSession: vi.fn(),
}

describe('MasterScreen 总管晨报', () => {
  it('宿主传入晨报时显示在输入框上方，点 × 收起', () => {
    const onDismissMorningBrief = vi.fn()
    render(
      <MasterScreen
        {...baseProps}
        morningBrief={{
          title: '早，昨天的账我看过了',
          detail: '昨儿跑了 2 件，1 件没成。要细账就说「复盘一下最近七天的运行」。',
        }}
        onDismissMorningBrief={onDismissMorningBrief}
      />,
    )
    expect(screen.getByText('早，昨天的账我看过了')).toBeTruthy()
    expect(screen.getByText(/跑了 2 件，1 件没成/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '收起晨报' }))
    expect(onDismissMorningBrief).toHaveBeenCalledTimes(1)
  })

  it('没有晨报时不占位，也不多一个点不动的收起按钮', () => {
    render(<MasterScreen {...baseProps} morningBrief={null} />)
    expect(screen.queryByText('早，昨天的账我看过了')).toBeNull()
    expect(screen.queryByRole('button', { name: '收起晨报' })).toBeNull()
  })
})

describe('MasterScreen 总管留言条', () => {
  it('宿主传入留言时显示，点 × 收起；优先级文案原样展示', () => {
    const onDismissNudge = vi.fn()
    render(
      <MasterScreen
        {...baseProps}
        nudge={{
          tone: 'gold',
          title: '有件事卡在我这了',
          detail: '压着 2 件删除申请，你不点头我不能动手。去「更多 → 待你确认」处理一下。',
        }}
        onDismissNudge={onDismissNudge}
      />,
    )
    expect(screen.getByText('有件事卡在我这了')).toBeTruthy()
    expect(screen.getByText(/压着 2 件删除申请/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '收起总管留言' }))
    expect(onDismissNudge).toHaveBeenCalledTimes(1)
  })
})
