// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 定时任务「指派给谁」智能体建议回归（2026-12-17）：
 * 宿主注入 agentNames 后表单出现可点的名字标签，点选后提交带上 dispatchTo，避免手打错名。
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MasterScheduleScreen, type MasterSchedulePayload } from '../MasterScheduleScreen'

const LIGHT_SCHEME = 'light' as const

afterEach(cleanup)

describe('MasterScheduleScreen 智能体建议', () => {
  it('点选智能体标签后再保存，提交载荷带上 dispatchTo', async () => {
    const onCreate = vi.fn(async (_payload: MasterSchedulePayload) => ({ ok: true }))
    render(
      <MasterScheduleScreen
        colorScheme={LIGHT_SCHEME}
        items={[]}
        agentNames={['周报整理员', '调研员']}
        onCreate={onCreate}
      />,
    )
    fireEvent.click(screen.getAllByRole('button', { name: '新建定时任务' })[0]!)
    expect(screen.getByRole('button', { name: '指派给 周报整理员' })).toBeTruthy()
    fireEvent.change(screen.getByLabelText('提醒什么'), {
      target: { value: '每天早上提醒我看账本' },
    })
    fireEvent.click(screen.getByRole('button', { name: '指派给 周报整理员' }))
    fireEvent.click(screen.getByRole('button', { name: '保存新建' }))
    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1))
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ dispatchTo: '周报整理员' }))
  })

  it('再点一次已选中的标签会取消指派，回到纯提醒', async () => {
    const onCreate = vi.fn(async (_payload: MasterSchedulePayload) => ({ ok: true }))
    render(
      <MasterScheduleScreen
        colorScheme={LIGHT_SCHEME}
        items={[]}
        agentNames={['周报整理员']}
        onCreate={onCreate}
      />,
    )
    fireEvent.click(screen.getAllByRole('button', { name: '新建定时任务' })[0]!)
    const chip = screen.getByRole('button', { name: '指派给 周报整理员' })
    fireEvent.click(chip)
    fireEvent.click(chip)
    fireEvent.change(screen.getByLabelText('提醒什么'), {
      target: { value: '只提醒我看账本' },
    })
    fireEvent.click(screen.getByRole('button', { name: '保存新建' }))
    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1))
    expect(onCreate.mock.calls[0]?.[0]?.dispatchTo).toBeUndefined()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
