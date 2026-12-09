// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../MasterChatPanel', () => ({
  MasterChatPanel: () => <div data-testid="master-chat">对话面板</div>,
}))
vi.mock('../MasterCreatedAgentsPanel', () => ({
  MasterCreatedAgentsPanel: () => <div data-testid="master-agents">智能体库</div>,
}))
vi.mock('../MasterPulseRail', () => ({
  MasterPulseRail: () => <div data-testid="master-pulse">动态栏</div>,
}))
vi.mock('../MasterStatusBar', () => ({
  MasterStatusBar: () => <div data-testid="master-status">状态条</div>,
}))
vi.mock('../MasterRegistryConsole', () => ({
  MasterRegistryConsole: () => <div data-testid="master-workspace">工作区面板</div>,
}))
vi.mock('@/hooks/use-master-persona', () => ({
  useMasterPersona: () => ({
    persona: { style: null, proactivity: null, preferredName: null },
    loaded: true,
    save: vi.fn(),
  }),
}))
vi.mock('../MasterPersonaSettings', () => ({
  MasterPersonaSettings: () => <div data-testid="master-persona-form">偏好表单</div>,
}))

import { MasterCockpit } from '../MasterCockpit'

afterEach(cleanup)

describe('MasterCockpit', () => {
  it('一屏三块：对话、智能体库、动态栏都在', () => {
    render(<MasterCockpit />)

    expect(screen.getByTestId('master-chat')).toBeTruthy()
    expect(screen.getByTestId('master-agents')).toBeTruthy()
    expect(screen.getByTestId('master-pulse')).toBeTruthy()
    expect(screen.getByText('AI 总管')).toBeTruthy()
  })

  it('工作区抽屉最多一层：点开显示面板，点关闭收起', () => {
    render(<MasterCockpit />)

    fireEvent.click(screen.getByRole('button', { name: /工作区/ }))
    expect(screen.getByText('总管工作区')).toBeTruthy()
    expect(screen.getByTestId('master-workspace')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '收起工作区' }))
    expect(screen.queryByText('总管工作区')).toBeNull()
  })

  it('偏好按钮打开沟通偏好弹层，关闭即收起', () => {
    render(<MasterCockpit />)

    fireEvent.click(screen.getByRole('button', { name: /偏好/ }))
    expect(screen.getByRole('dialog', { name: '沟通偏好设置' })).toBeTruthy()
    expect(screen.getByTestId('master-persona-form')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '关闭沟通偏好' }))
    expect(screen.queryByTestId('master-persona-form')).toBeNull()
  })

  it('Esc 也能收起沟通偏好弹层', () => {
    render(<MasterCockpit />)

    fireEvent.click(screen.getByRole('button', { name: /偏好/ }))
    expect(screen.getByRole('dialog', { name: '沟通偏好设置' })).toBeTruthy()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByTestId('master-persona-form')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
