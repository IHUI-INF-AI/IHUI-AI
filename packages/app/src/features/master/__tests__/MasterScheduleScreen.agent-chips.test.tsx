// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 定时任务「指派给谁」智能体建议回归（2026-12-17）：
 * 宿主注入 agentNames 后表单出现可点的名字标签，点选后提交带上 dispatchTo，避免手打错名。
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  MasterScheduleScreen,
  type MasterScheduleItem,
  type MasterSchedulePayload,
} from '../MasterScheduleScreen'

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
    expect(screen.getByRole('checkbox', { name: '指派给 周报整理员' })).toBeTruthy()
    fireEvent.change(screen.getByLabelText('提醒什么'), {
      target: { value: '每天早上提醒我看账本' },
    })
    fireEvent.click(screen.getByRole('checkbox', { name: '指派给 周报整理员' }))
    fireEvent.click(screen.getByRole('button', { name: '保存新建' }))
    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1))
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ dispatchTo: '周报整理员' }))
  })

  it('7×24 常驻点「暂停/恢复」把 enabled 交给宿主，列表里看得见已暂停', async () => {
    const baseItem: MasterScheduleItem = {
      taskId: 'always-1',
      kind: 'dispatch',
      mode: 'parallel',
      target: '并行分工 3 人',
      title: '7×24 常驻运转 · 内容组',
      text: '全天候自动推进',
      triggerType: 'interval',
      triggerConfig: { minutes: 5 },
      nextRunAt: '2026-12-12T09:00:00+08:00',
      createdAt: '2026-12-12T01:00:00+08:00',
      enabled: true,
      lastRunAt: null,
      lastStatus: null,
      lastError: null,
      lastResult: null,
    }
    const onToggle = vi.fn(async (_taskId: string, _enabled: boolean) => ({ ok: true }))
    const { rerender } = render(
      <MasterScheduleScreen colorScheme={LIGHT_SCHEME} items={[baseItem]} onToggle={onToggle} />,
    )
    fireEvent.click(screen.getByRole('button', { name: '暂停:7×24 常驻运转 · 内容组' }))
    await waitFor(() => expect(onToggle).toHaveBeenCalledWith('always-1', false))

    rerender(
      <MasterScheduleScreen
        colorScheme={LIGHT_SCHEME}
        items={[{ ...baseItem, enabled: false }]}
        onToggle={onToggle}
      />,
    )
    expect(screen.getByText(/已暂停 · 恢复后按原节奏接着跑/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '恢复:7×24 常驻运转 · 内容组' }))
    await waitFor(() => expect(onToggle).toHaveBeenCalledWith('always-1', true))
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
    const chip = screen.getByRole('checkbox', { name: '指派给 周报整理员' })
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
