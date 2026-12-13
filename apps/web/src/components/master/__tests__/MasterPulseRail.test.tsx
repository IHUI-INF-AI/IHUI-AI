// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/hooks/use-master-pending-count', () => ({ useMasterPendingCount: () => 2 }))
vi.mock('@/hooks/use-master-run-pulse', () => ({
  useMasterRunPulse: vi.fn(),
  refreshMasterRunPulse: vi.fn(),
}))

import { refreshMasterRunPulse, useMasterRunPulse } from '@/hooks/use-master-run-pulse'
import { MasterPulseRail } from '../MasterPulseRail'

const runs = [
  {
    id: 'run-1',
    definitionName: '代码评审',
    definitionDisplayName: '代码评审',
    status: 'running',
    createdAt: '2026-12-13T00:00:00.000Z',
    startedAt: '2026-12-13T00:00:00.000Z',
  },
  {
    id: 'run-2',
    definitionName: '测试执行',
    definitionDisplayName: '测试执行',
    status: 'failed',
    createdAt: '2026-12-09T02:00:00.000Z',
    startedAt: '2026-12-09T02:00:00.000Z',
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

  it('首屏还没读回来时显示同步中，不先吓用户一跳', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: null,
      failed: null,
      items: [],
      unavailable: true,
      settled: false,
    })
    render(<MasterPulseRail />)

    expect(screen.getByText('同步中')).toBeTruthy()
    expect(screen.queryByText('未同步')).toBeNull()
    expect(screen.getByText(/正在读取运行账本/)).toBeTruthy()
  })

  it('老 run 只存机器名时，优先显示中文定义名；取不到也不把英文机器名丢给用户', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: 0,
      failed: 0,
      items: [
        {
          id: 'run-3',
          definitionName: 'meeting-minutes-assistant',
          definitionDisplayName: '会议纪要助手',
          status: 'succeeded',
          createdAt: '2026-12-09T03:00:00.000Z',
          startedAt: '2026-12-09T03:00:00.000Z',
        },
        {
          id: 'run-4',
          definitionName: 'polite-rewrite-assistant',
          definitionDisplayName: null,
          status: 'succeeded',
          createdAt: '2026-12-09T04:00:00.000Z',
          startedAt: null,
        },
      ],
      unavailable: false,
    })
    render(<MasterPulseRail />)

    expect(screen.getByText('会议纪要助手')).toBeTruthy()
    expect(screen.queryByText(/meeting-minutes-assistant/)).toBeNull()
    expect(screen.queryByText(/polite-rewrite-assistant/)).toBeNull()
    expect(screen.getByText('执行者')).toBeTruthy()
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

  it('三张数字卡能点开对应工作区，读屏听到的是条数与去向', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: 1,
      failed: 3,
      items: runs,
      unavailable: false,
    })
    const onOpen = vi.fn()
    render(<MasterPulseRail onOpen={onOpen} />)

    expect(screen.getByRole('button', { name: '在跑 1 条，查看任务' })).toBeTruthy()
    const pendingCard = screen.getByRole('button', { name: '待确认 2 件，去审批处理' })
    expect(screen.getByRole('button', { name: '失败 3 条，查看任务' })).toBeTruthy()

    fireEvent.click(pendingCard)
    expect(onOpen).toHaveBeenCalledWith('approvals')

    // 点哪张卡就只看哪一组：失败卡别把「全部任务」丢给用户自己找。
    fireEvent.click(screen.getByRole('button', { name: '失败 3 条，查看任务' }))
    expect(onOpen).toHaveBeenCalledWith('tasks', { statusGroup: 'failed' })
    fireEvent.click(screen.getByRole('button', { name: '在跑 1 条，查看任务' }))
    expect(onOpen).toHaveBeenCalledWith('tasks', { statusGroup: 'running' })
  })

  it('未同步时点一下立刻重试，不必干等 30 秒', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: null,
      failed: null,
      items: [],
      unavailable: true,
    })
    render(<MasterPulseRail />)

    fireEvent.click(screen.getByRole('button', { name: '重试读取运行账本' }))
    expect(vi.mocked(refreshMasterRunPulse)).toHaveBeenCalledTimes(1)
  })

  it('正在跑的单独成段并显示已跑时长，不混进「最近运行」', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: 1,
      failed: 1,
      items: runs,
      unavailable: false,
    })
    render(<MasterPulseRail />)

    expect(screen.getByText('正在跑')).toBeTruthy()
    // 代码评审是 running：只出现在进行时段，不该再在「最近运行」里重影一次。
    expect(screen.getAllByText('代码评审')).toHaveLength(1)
    expect(screen.getByText(/^已跑 /)).toBeTruthy()
  })

  it('点正在跑的某一条，带着 runId 直达那一条', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: 1,
      failed: 1,
      items: runs,
      unavailable: false,
    })
    const onOpen = vi.fn()
    render(<MasterPulseRail onOpen={onOpen} />)

    fireEvent.click(screen.getByRole('button', { name: /查看正在跑的任务：代码评审/ }))
    expect(onOpen).toHaveBeenCalledWith('tasks', { runId: 'run-1' })
  })

  it('点最近运行的某一条，带着 runId 直达那一条（不再让用户自己翻列表）', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: 1,
      failed: 1,
      items: runs,
      unavailable: false,
    })
    const onOpen = vi.fn()
    render(<MasterPulseRail onOpen={onOpen} />)

    fireEvent.click(screen.getByRole('button', { name: /查看任务：测试执行/ }))
    expect(onOpen).toHaveBeenCalledWith('tasks', { runId: 'run-2' })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
