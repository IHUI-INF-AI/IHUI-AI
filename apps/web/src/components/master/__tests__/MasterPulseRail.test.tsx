// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/hooks/use-master-pending-count', () => ({ useMasterPendingCount: () => 2 }))
vi.mock('@/hooks/use-master-run-pulse', () => ({ useMasterRunPulse: vi.fn() }))

import { useMasterRunPulse } from '@/hooks/use-master-run-pulse'
import { MasterPulseRail } from '../MasterPulseRail'

const runs = [
  {
    id: 'run-1',
    definitionName: '代码评审',
    status: 'running',
    createdAt: '2026-12-09T01:00:00.000Z',
  },
  {
    id: 'run-2',
    definitionName: '测试执行',
    status: 'failed',
    createdAt: '2026-12-09T02:00:00.000Z',
  },
]

beforeEach(() => {
  vi.mocked(useMasterRunPulse).mockReset()
})

afterEach(cleanup)

describe('MasterPulseRail', () => {
  it('把运行中、待确认、失败三个数摆出来，并列出最近运行', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: 1,
      failed: 1,
      items: runs,
      unavailable: false,
    })
    render(<MasterPulseRail />)

    expect(screen.getByText('总管动态')).toBeTruthy()
    expect(screen.getByText('代码评审')).toBeTruthy()
    expect(screen.getByText('测试执行')).toBeTruthy()
    expect(screen.getAllByText('在跑').length).toBeGreaterThan(0)
    expect(screen.getByText('待确认')).toBeTruthy()
    expect(screen.getAllByText('失败').length).toBeGreaterThan(0)
  })

  it('取不到运行账本时显示未同步，不拿 0 冒充一切正常', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: null,
      failed: null,
      items: [],
      unavailable: true,
    })
    render(<MasterPulseRail />)

    expect(screen.getByText('未同步')).toBeTruthy()
    expect(screen.getByText(/运行账本暂时读不到/)).toBeTruthy()
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  })

  it('点「待确认」把用户送到审批工作区', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: 1,
      failed: 1,
      items: runs,
      unavailable: false,
    })
    const onOpen = vi.fn()
    render(<MasterPulseRail onOpen={onOpen} />)

    fireEvent.click(screen.getByRole('button', { name: /待确认/ }))

    expect(onOpen).toHaveBeenCalledWith('approvals')
  })

  it('待办入口挂待确认角标:与侧栏同一份读数', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: null,
      failed: null,
      items: [],
      unavailable: false,
    })
    render(<MasterPulseRail />)

    const entry = screen.getByRole('button', { name: '待办：定时任务与待你确认的事' })
    expect(entry.textContent).toContain('2')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
