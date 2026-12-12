// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 测试显式固定的主题档案(非生产写死):本套用例只对照该档案下的渲染。 */
const TEST_THEME_LIGHT = 'light' as const
const TEST_THEME_DARK = 'dark' as const

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MasterApprovalsScreen, type MasterApprovalSummary } from '../MasterApprovalsScreen'

const TEXTS: Record<string, string> = {
  'masterApprovals.title': '待你确认',
  'masterApprovals.refresh': '刷新',
  'masterApprovals.empty': '没有待确认',
  'masterApprovals.emptyHint': '删除申请会出现在这里，过期自动收起。',
  'masterApprovals.deleteTitle': '删除「{name}」',
  'masterApprovals.reasonLabel': '原因：',
  'masterApprovals.review': '去确认',
  'masterApprovals.confirmHint': '输入「{name}」确认',
  'masterApprovals.mismatch': '名字不一致，还不能批准',
  'masterApprovals.approve': '批准删除',
  'masterApprovals.reject': '不删了',
  'masterApprovals.busy': '正在提交…',
  'masterApprovals.failed': '操作没成功，稍后再试',
  'masterApprovals.approveReason': '移动端确认',
  'masterApprovals.rejectReason': '移动端取消',
  'masterApprovals.locale': 'zh',
}

function t(key: string, values?: Record<string, unknown>): string {
  const template = TEXTS[key] ?? key
  if (!values) return template
  return Object.entries(values).reduce(
    (acc, [name, value]) => acc.replaceAll(`{${name}}`, String(value)),
    template,
  )
}

const approval: MasterApprovalSummary = {
  id: 'a-1',
  action: 'delete',
  status: 'pending',
  definitionName: '内容策划助手',
  reason: '重复定义',
  expiresAt: '2026-12-10T00:00:00.000Z',
  impactFindings: [{ domain: '调度定义', count: 1 }],
}

afterEach(cleanup)

describe('MasterApprovalsScreen', () => {
  it('列出待确认申请：名字、影响面、原因都在卡上', () => {
    render(
      <MasterApprovalsScreen
        t={t}
        colorScheme={TEST_THEME_LIGHT}
        items={[approval]}
        onApprove={vi.fn()}
        onReject={vi.fn()}
      />,
    )

    expect(screen.getByText('删除「内容策划助手」')).toBeTruthy()
    expect(screen.getByText('调度定义 1 项')).toBeTruthy()
    expect(screen.getByText('原因：重复定义')).toBeTruthy()
    expect(screen.getByRole('button', { name: '去确认' })).toBeTruthy()
  })

  it('名字逐字对上才放行批准；输入错名点不动', async () => {
    const onApprove = vi.fn(async () => undefined)
    render(
      <MasterApprovalsScreen
        t={t}
        colorScheme={TEST_THEME_LIGHT}
        items={[approval]}
        onApprove={onApprove}
        onReject={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '去确认' }))
    const input = screen.getByPlaceholderText('内容策划助手')
    fireEvent.change(input, { target: { value: '内容策划' } })

    expect(screen.getByText('名字不一致，还不能批准')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '批准删除' }))
    expect(onApprove).not.toHaveBeenCalled()

    fireEvent.change(input, { target: { value: '内容策划助手' } })
    fireEvent.click(screen.getByRole('button', { name: '批准删除' }))
    expect(onApprove).toHaveBeenCalledWith('a-1', '内容策划助手', '移动端确认')
    // 批准后确认区收起，回到列表（输入框随卡片卸载，不再留半截状态）
    await waitFor(() => expect(screen.queryByPlaceholderText('内容策划助手')).toBeNull())
  })

  it('「不删了」直接驳回，不要求输名字', async () => {
    const onReject = vi.fn(async () => undefined)
    render(
      <MasterApprovalsScreen
        t={t}
        colorScheme={TEST_THEME_DARK}
        items={[approval]}
        onApprove={vi.fn()}
        onReject={onReject}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '去确认' }))
    fireEvent.click(screen.getByRole('button', { name: '不删了' }))

    expect(onReject).toHaveBeenCalledWith('a-1', '移动端取消')
  })

  it('提交失败把原因说在卡上，不静默吞掉', async () => {
    const onApprove = vi.fn(async () => {
      throw new Error('403')
    })
    render(
      <MasterApprovalsScreen
        t={t}
        colorScheme={TEST_THEME_LIGHT}
        items={[approval]}
        onApprove={onApprove}
        onReject={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '去确认' }))
    fireEvent.change(screen.getByPlaceholderText('内容策划助手'), {
      target: { value: '内容策划助手' },
    })
    fireEvent.click(screen.getByRole('button', { name: '批准删除' }))

    expect(await screen.findByText('操作没成功，稍后再试')).toBeTruthy()
  })

  it('没有待确认时给人话空态，不摆空表', () => {
    render(
      <MasterApprovalsScreen
        t={t}
        colorScheme={TEST_THEME_LIGHT}
        items={[]}
        onApprove={vi.fn()}
        onReject={vi.fn()}
      />,
    )

    expect(screen.getByText('没有待确认')).toBeTruthy()
    expect(screen.getByText('删除申请会出现在这里，过期自动收起。')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
