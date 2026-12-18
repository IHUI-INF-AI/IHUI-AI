// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { agentAvatarStatus, agentInitials } from '@ihui/shared'

import { AgentAvatar } from '../agent-avatar'

afterEach(cleanup)

describe('agentInitials', () => {
  it('中文取前两个汉字', () => {
    expect(agentInitials('代码助手')).toBe('代码')
    expect(agentInitials('@客服小助手')).toBe('客服')
  })

  it('英文与混合取前两个词的首字母', () => {
    // 混合名（英文 + 中文）取「英文首字母 + 首个汉字」，比硬凑两个拉丁字母更好认。
    expect(agentInitials('DevOps 工程师')).toBe('D工')
    expect(agentInitials('data analyst')).toBe('DA')
  })

  it('空名字不抛错，给一个占位', () => {
    expect(agentInitials('')).toBe('?')
    expect(agentInitials('   ')).toBe('?')
  })
})

describe('agentAvatarStatus', () => {
  it('在跑优先于一切', () => {
    expect(agentAvatarStatus({ status: 'disabled', lastRunStatus: 'running' })).toBe('running')
    expect(agentAvatarStatus({ status: 'active', lastRunStatus: 'queued' })).toBe('running')
  })

  it('失败与超时是红环，待确认是琥珀而不是红', () => {
    expect(agentAvatarStatus({ status: 'active', lastRunStatus: 'failed' })).toBe('failed')
    expect(agentAvatarStatus({ status: 'active', lastRunStatus: 'timeout' })).toBe('failed')
    expect(agentAvatarStatus({ status: 'active', lastRunStatus: 'blocked' })).toBe('paused')
    expect(agentAvatarStatus({ status: 'active', lastRunStatus: 'paused' })).toBe('paused')
  })

  it('定义状态兜底：可用 / 停用 / 闲置', () => {
    expect(agentAvatarStatus({ status: 'active', lastRunStatus: 'succeeded' })).toBe('active')
    expect(agentAvatarStatus({ status: 'published' })).toBe('active')
    expect(agentAvatarStatus({ status: 'disabled' })).toBe('disabled')
    expect(agentAvatarStatus({})).toBe('idle')
  })
})

describe('AgentAvatar', () => {
  it('首字稳定，同一名字两次渲染完全一致', () => {
    const first = render(<AgentAvatar name="代码助手" size="md" />)
    const firstHtml = first.container.innerHTML
    first.unmount()

    const second = render(<AgentAvatar name="代码助手" size="md" />)
    expect(second.container.innerHTML).toBe(firstHtml)
    expect(screen.getByText('代码')).toBeTruthy()
  })

  it('状态角标按状态取色：在跑金 / 失败红 / 暂停琥珀', () => {
    const { rerender } = render(<AgentAvatar name="写手" status="running" />)
    expect(screen.getByTestId('agent-avatar-status-dot').className).toContain('bg-master-gold')

    rerender(<AgentAvatar name="写手" status="failed" />)
    expect(screen.getByTestId('agent-avatar-status-dot').className).toContain('bg-master-red')

    rerender(<AgentAvatar name="写手" status="paused" />)
    expect(screen.getByTestId('agent-avatar-status-dot').className).toContain('bg-master-orange')
  })

  it('头像框无描边、无状态底色环，闲置态不画状态角标', () => {
    render(<AgentAvatar name="写手" />)
    const root = screen.getByTestId('agent-avatar')
    expect(root.className).not.toMatch(/\bborder\b/)
    expect(root.className).not.toMatch(/\bp-px\b/)
    expect(root.className).not.toContain('bg-master-gold')
    expect(screen.queryByTestId('agent-avatar-status-dot')).toBeNull()
    expect(root.firstElementChild?.className).not.toMatch(/\bborder\b/)
  })

  it('头像本身对读屏隐藏，名字由相邻标题负责', () => {
    render(<AgentAvatar name="写手" />)
    expect(screen.getByTestId('agent-avatar').getAttribute('aria-hidden')).toBe('true')
  })
})
