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

describe('MasterScreen 本会话任务坞', () => {
  it('有任务时在输入框上方显示摘要，点一下去我的任务', () => {
    const onOpenTasks = vi.fn()
    render(
      <MasterScreen
        {...baseProps}
        onOpenTasks={onOpenTasks}
        sessionTasks={{ total: 3, active: 1, latestStatus: 'running' }}
      />,
    )
    const bar = screen.getByRole('button', { name: '查看本会话3个任务' })
    expect(bar.textContent).toContain('3 个任务 · 1 个在跑')
    expect(bar.textContent).toContain('最新：')
    fireEvent.click(bar)
    expect(onOpenTasks).toHaveBeenCalledTimes(1)
  })

  it('没有任务或宿主没接任务屏时不出这条', () => {
    render(<MasterScreen {...baseProps} onOpenTasks={vi.fn()} sessionTasks={null} />)
    expect(screen.queryByRole('button', { name: /查看本会话/ })).toBeNull()
    cleanup()
    render(
      <MasterScreen
        {...baseProps}
        sessionTasks={{ total: 2, active: 0, latestStatus: 'succeeded' }}
      />,
    )
    expect(screen.queryByRole('button', { name: /查看本会话/ })).toBeNull()
  })
})
