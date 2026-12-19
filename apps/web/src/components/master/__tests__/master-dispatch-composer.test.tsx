import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const spies = vi.hoisted(() => ({
  openMaster: vi.fn(),
  enqueue: vi.fn(),
}))

vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: { getState: () => ({ openMaster: spies.openMaster }) },
}))
vi.mock('@/stores/master-followup', () => ({
  useMasterFollowupStore: { getState: () => ({ enqueue: spies.enqueue }) },
}))

import { MasterDispatchButton } from '../master-dispatch-composer'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('MasterDispatchButton 派活小弹层', () => {
  it('按 Esc 收起时把焦点还给「派活」触发按钮', async () => {
    render(<MasterDispatchButton agentName="代码助手" />)
    const trigger = screen.getByRole('button', { name: '派活' })
    trigger.focus()
    fireEvent.click(trigger)
    const input = screen.getByTestId('master-dispatch-input')
    await waitFor(() => expect(document.activeElement).toBe(input))

    fireEvent.keyDown(input, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByTestId('master-dispatch-input')).toBeNull())
    expect(document.activeElement).toBe(trigger)
  })

  it('点外面收起时焦点也归还触发按钮', async () => {
    render(<MasterDispatchButton agentName="代码助手" />)
    const trigger = screen.getByRole('button', { name: '派活' })
    trigger.focus()
    fireEvent.click(trigger)
    expect(screen.getByTestId('master-dispatch-input')).toBeTruthy()

    fireEvent.mouseDown(document.body)
    await waitFor(() => expect(screen.queryByTestId('master-dispatch-input')).toBeNull())
    expect(document.activeElement).toBe(trigger)
  })

  it('回车派活成功后把焦点让给总管面板，不抢回触发按钮', async () => {
    render(<MasterDispatchButton agentName="代码助手" />)
    const trigger = screen.getByRole('button', { name: '派活' })
    trigger.focus()
    fireEvent.click(trigger)
    const input = screen.getByTestId('master-dispatch-input')
    await waitFor(() => expect(document.activeElement).toBe(input))
    fireEvent.change(input, { target: { value: '把登录页按钮对齐修一下' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(spies.openMaster).toHaveBeenCalledTimes(1)
    expect(spies.enqueue).toHaveBeenCalledWith('@代码助手 把登录页按钮对齐修一下')
    await waitFor(() => expect(screen.queryByTestId('master-dispatch-input')).toBeNull())
    expect(document.activeElement).not.toBe(trigger)
  })
})
