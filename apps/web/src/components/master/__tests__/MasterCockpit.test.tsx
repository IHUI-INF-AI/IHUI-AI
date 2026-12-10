// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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

import { useAiPanelStore } from '@/stores/ai-panel'
import { MasterCockpit } from '../MasterCockpit'

afterEach(cleanup)

/** 面板形态档由视口宽推导（ai-panel-bucket）：这里直接改 innerWidth 模拟档位。 */
function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true })
}

beforeEach(() => {
  // 每个用例从「面板不在总管形态」起步：进页 effect 会把它切过去，断言才说明问题。
  useAiPanelStore.setState({ masterMode: false, open: false, floatMode: false })
  // 默认按停靠档（桌面工作面）跑；手机档另有专门用例。
  setViewportWidth(1440)
})

describe('MasterCockpit', () => {
  it('这一页不再自带对话框：只留智能体库与动态栏', () => {
    render(<MasterCockpit />)

    expect(screen.queryByTestId('master-chat')).toBeNull()
    expect(screen.getByTestId('master-agents')).toBeTruthy()
    expect(screen.getByTestId('master-pulse')).toBeTruthy()
    expect(screen.getByText('AI 总管')).toBeTruthy()
  })

  it('大屏进页即把全局面板切到总管形态（对话唯一入口）', () => {
    setViewportWidth(1440)
    render(<MasterCockpit />)

    expect(useAiPanelStore.getState().masterMode).toBe(true)
  })

  it('手机宽度不自动打开面板：全屏抽屉会把驾驶舱整页盖死', () => {
    setViewportWidth(390)
    render(<MasterCockpit />)

    expect(useAiPanelStore.getState().masterMode).toBe(false)
    expect(useAiPanelStore.getState().open).toBe(false)
    // 页面本身照常渲染，页头仍留着「总管对话」这个手动入口
    expect(screen.getByTestId('master-agents')).toBeTruthy()
    expect(screen.getByRole('button', { name: /打开总管对话/ })).toBeTruthy()
  })

  it('页头「总管对话」把全局面板切回总管形态', () => {
    render(<MasterCockpit />)
    useAiPanelStore.setState({ masterMode: false })

    fireEvent.click(screen.getByRole('button', { name: /打开总管对话/ }))
    expect(useAiPanelStore.getState().masterMode).toBe(true)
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
