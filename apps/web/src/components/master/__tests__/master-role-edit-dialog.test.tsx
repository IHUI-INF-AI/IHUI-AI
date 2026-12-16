// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MasterRoleEditDialog } from '../master-role-edit-dialog'
import type { UnifiedAgentItem } from '../master-types'

const spies = vi.hoisted(() => ({ masterApi: vi.fn() }))

vi.mock('../master-api', () => ({ masterApi: spies.masterApi }))

const target = {
  id: 'role-1',
  displayName: '代码审查',
  name: 'reviewer',
} as unknown as UnifiedAgentItem

const DETAIL = {
  id: 'role-1',
  role: 'reviewer',
  displayName: '代码审查',
  systemPrompt: '只看代码，不擅自改业务逻辑',
  skills: ['查代码', '写测试'],
  recommendedTasks: ['审查 PR', '补单测'],
}

afterEach(() => {
  cleanup()
  spies.masterApi.mockReset()
})

describe('MasterRoleEditDialog', () => {
  it('角色读失败时可重新读取，读到后才摆出可编辑内容', async () => {
    spies.masterApi.mockRejectedValueOnce(new Error('读取失败')).mockResolvedValueOnce({
      role: DETAIL,
    })
    render(<MasterRoleEditDialog target={target} onClose={vi.fn()} onSaved={vi.fn()} />)

    const retry = await screen.findByRole('button', { name: '重新读取' })
    expect(screen.queryByLabelText('角色显示名称')).toBeNull()

    fireEvent.click(retry)
    const nameInput = (await screen.findByLabelText('角色显示名称')) as HTMLInputElement
    expect(nameInput.value).toBe('代码审查')
    expect(screen.queryByRole('button', { name: '重新读取' })).toBeNull()
  })

  it('保存修改提交 PUT，能力标签与擅长任务按约定拆分', async () => {
    spies.masterApi.mockResolvedValueOnce({ role: DETAIL }).mockResolvedValueOnce({
      role: { ...DETAIL, displayName: '代码审查员' },
    })
    const onSaved = vi.fn()
    render(<MasterRoleEditDialog target={target} onClose={vi.fn()} onSaved={onSaved} />)

    const nameInput = await screen.findByLabelText('角色显示名称')
    fireEvent.change(nameInput, { target: { value: '代码审查员' } })
    fireEvent.click(screen.getByRole('button', { name: '保存修改' }))

    await waitFor(() =>
      expect(onSaved).toHaveBeenCalledWith(expect.stringContaining('代码审查员')),
    )
    const [url, init] = spies.masterApi.mock.calls[1] as [string, RequestInit]
    expect(url).toBe('/api/subagents/roles/custom/role-1')
    expect(init.method).toBe('PUT')
    expect(JSON.parse(String(init.body))).toMatchObject({
      role: 'reviewer',
      displayName: '代码审查员',
      skills: ['查代码', '写测试'],
      recommendedTasks: ['审查 PR', '补单测'],
    })
  })
})
