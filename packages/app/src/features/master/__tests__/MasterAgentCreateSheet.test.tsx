// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 新建智能体抽屉角色选择回归（2026-12-17）：角色状态早已在表单模型里，
 * 但字段区缺了选择入口，补上后锁住提交时真的带上所选角色。
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MasterAgentCreateSheet } from '../MasterAgentCreateSheet'
import type { MasterAgentCreateInput } from '../use-master-agents'

const LIGHT_SCHEME = 'light' as const

afterEach(cleanup)

describe('MasterAgentCreateSheet 角色', () => {
  it('点选角色后提交，onSubmit 带上 role', async () => {
    const onSubmit = vi.fn(async (_input: MasterAgentCreateInput) => undefined)
    render(
      <MasterAgentCreateSheet
        visible
        colorScheme={LIGHT_SCHEME}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    )
    fireEvent.change(screen.getByLabelText('显示名'), { target: { value: '周报助手' } })
    fireEvent.click(screen.getByRole('button', { name: '角色 编码' }))
    fireEvent.click(screen.getByRole('button', { name: '创建' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ displayName: '周报助手', role: 'coder' }),
    )
  })

  it('点「周报整理」模板即可一键起草，提交带上角色、描述、提示词与技能', async () => {
    const onSubmit = vi.fn(async (_input: MasterAgentCreateInput) => undefined)
    render(
      <MasterAgentCreateSheet
        visible
        colorScheme={LIGHT_SCHEME}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '模板 周报整理' }))
    expect(screen.getByText(/按「周报整理」模板起草/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '创建' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        displayName: '周报整理员',
        role: 'custom',
        description: '把一周的群消息和文档整理成一份周报',
        skills: ['周报'],
      }),
    )
    expect(onSubmit.mock.calls[0]?.[0]?.systemPrompt).toContain('本周完成')
  })

  it('输入一句话点「生成草案」，没命中模板也按通用助手起草', async () => {
    const onSubmit = vi.fn(async (_input: MasterAgentCreateInput) => undefined)
    render(
      <MasterAgentCreateSheet
        visible
        colorScheme={LIGHT_SCHEME}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    )
    fireEvent.change(screen.getByLabelText('一句话说你要它干什么'), {
      target: { value: '帮我看住仓库里的依赖版本' },
    })
    fireEvent.click(screen.getByRole('button', { name: '生成草案' }))
    expect(screen.getByText(/没有命中现成模板/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '创建' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'custom', description: '帮我看住仓库里的依赖版本' }),
    )
    expect(onSubmit.mock.calls[0]?.[0]?.displayName.endsWith('助手')).toBe(true)
  })

  it('关闭抽屉再打开会清空上次填写与草案，不把旧内容带进新建', () => {
    const onSubmit = vi.fn(async (_input: MasterAgentCreateInput) => undefined)
    const base = {
      colorScheme: LIGHT_SCHEME,
      onClose: vi.fn(),
      onSubmit,
    }
    const { rerender } = render(<MasterAgentCreateSheet visible {...base} />)
    fireEvent.click(screen.getByRole('button', { name: '模板 周报整理' }))
    expect(screen.getByText(/按「周报整理」模板起草/)).toBeTruthy()
    rerender(<MasterAgentCreateSheet visible={false} {...base} />)
    rerender(<MasterAgentCreateSheet visible {...base} />)
    expect(screen.queryByText(/按「周报整理」模板起草/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '创建' }))
    expect(screen.getByText('先给智能体起个名字。')).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
