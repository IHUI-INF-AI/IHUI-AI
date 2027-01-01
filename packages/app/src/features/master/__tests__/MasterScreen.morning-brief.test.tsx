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

describe('MasterScreen 交给总管派活（子智能体单聊）', () => {
  it('宿主传入后在输入框上方显示可点提示，点一下回调', () => {
    const onDelegateToMaster = vi.fn()
    render(
      <MasterScreen
        {...baseProps}
        onDelegateToMaster={onDelegateToMaster}
        delegateLabel="交给总管派活给「小红书专家」"
      />,
    )
    const bar = screen.getByRole('button', { name: '交给总管派活给「小红书专家」' })
    expect(bar.textContent).toContain('交给总管派活给「小红书专家」')
    fireEvent.click(bar)
    expect(onDelegateToMaster).toHaveBeenCalledTimes(1)
  })

  it('不传时不出这条，也不占位', () => {
    render(<MasterScreen {...baseProps} />)
    expect(screen.queryByRole('button', { name: /交给总管派活/ })).toBeNull()
  })
})

describe('MasterScreen 今日总账按宿主接线显示', () => {
  it('没接总管三态和定时数据（如子智能体单聊）时不画四个全「—」的假面板', () => {
    render(<MasterScreen {...baseProps} />)
    expect(screen.queryByText('今日总账')).toBeNull()
  })

  it('接了总账数据时照常显示', () => {
    render(
      <MasterScreen
        {...baseProps}
        pulse={{ active: 2, pending: 1, failed: 0 }}
        todaySchedule={3}
      />,
    )
    expect(screen.getByText('今日总账')).toBeTruthy()
  })
})

describe('MasterScreen 空态开口示例', () => {
  it('点一句只填进输入框、不自动发送', () => {
    const onSend = vi.fn()
    render(
      <MasterScreen
        {...baseProps}
        onSend={onSend}
        starterPrompts={[
          { label: '盯竞品', prompt: '帮我建一个每天盯竞品更新的智能体' },
          { label: '周复盘', prompt: '每周一早上出一份复盘' },
        ]}
      />,
    )
    expect(screen.getByText(/点一句填进输入框/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '填入示例：每周一早上出一份复盘' }))
    const input = screen.getByLabelText('跟总管说点什么…') as HTMLInputElement
    expect(input.value).toBe('每周一早上出一份复盘')
    expect(onSend).not.toHaveBeenCalled()
  })

  it('不传示例（如子智能体单聊）时不出这一块', () => {
    render(<MasterScreen {...baseProps} />)
    expect(screen.queryByRole('button', { name: /填入示例/ })).toBeNull()
    expect(screen.queryByText(/点一句填进输入框/)).toBeNull()
  })

  it('传角色与回调时显示三枚角色单选片，点一下把新角色交给宿主', () => {
    const onChangeStarterRole = vi.fn()
    render(
      <MasterScreen
        {...baseProps}
        starterPrompts={[{ label: '查报错', prompt: '让代码助手查一下最近的构建报错' }]}
        starterRole="developer"
        onChangeStarterRole={onChangeStarterRole}
      />,
    )
    expect(screen.getByRole('radio', { name: '开发者' }).getAttribute('aria-pressed')).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: '运营' }))
    expect(onChangeStarterRole).toHaveBeenCalledWith('operations')
  })
})
