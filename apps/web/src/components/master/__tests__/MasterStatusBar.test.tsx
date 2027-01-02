// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { TooltipProvider } from '@radix-ui/react-tooltip'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import { MasterStatusBar } from '../MasterStatusBar'

const state = vi.hoisted(() => ({
  pulse: {
    active: null as number | null,
    failed: null as number | null,
    items: [] as unknown[],
    unavailable: true,
  },
  pending: null as number | null,
  pendingQueue: null as {
    total: number
    items: Array<Record<string, unknown>>
  } | null,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

vi.mock('@/hooks/use-master-run-pulse', () => ({
  useMasterRunPulse: () => state.pulse,
  refreshMasterRunPulse: vi.fn(),
}))
vi.mock('@/hooks/use-master-pending-count', () => ({
  useMasterPendingCount: () => state.pending,
  useMasterPendingQueue: () => state.pendingQueue,
  refreshMasterPendingCount: vi.fn(),
}))

function renderBar() {
  return render(
    <TooltipProvider>
      <MasterStatusBar />
    </TooltipProvider>,
  )
}

beforeEach(() => {
  state.pulse = { active: null, failed: null, items: [], unavailable: true }
  state.pending = null
  state.pendingQueue = null
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MasterStatusBar', () => {
  it('在跑、待确认、24h 失败分别给出计数', () => {
    state.pulse = { active: 2, failed: 1, items: [], unavailable: false }
    state.pending = 2

    renderBar()

    expect(screen.getByLabelText(/2 个任务在跑/)).toBeTruthy()
    expect(screen.getByLabelText(/2 条申请等你确认/)).toBeTruthy()
    expect(screen.getByLabelText(/1 个任务没跑成/)).toBeTruthy()
    expect(screen.queryByText('未同步')).toBeNull()
  })

  it('三项全为 0 时只显示空闲，不堆三个 0', () => {
    state.pulse = { active: 0, failed: 0, items: [], unavailable: false }
    state.pending = 0

    renderBar()

    expect(screen.getByText('空闲')).toBeTruthy()
    expect(screen.queryByText('0')).toBeNull()
  })

  it('任一维度取不到时显示未同步，不把 0 冒充成一切正常', () => {
    state.pulse = { active: 0, failed: 0, items: [], unavailable: false }
    state.pending = null

    renderBar()

    expect(screen.getByText('未同步')).toBeTruthy()
    expect(screen.queryByText('空闲')).toBeNull()
  })

  it('首屏读取中显示同步中，只有真的失败才说未同步', () => {
    state.pulse = Object.assign(
      { active: null, failed: null, items: [], unavailable: true },
      { settled: false },
    )
    state.pending = null

    renderBar()

    expect(screen.getByText('同步中')).toBeTruthy()
    expect(screen.queryByText('未同步')).toBeNull()
  })

  it('只读共享快照，不自己再发一份运行请求（页头与右栏必须同一个数）', () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    state.pulse = { active: 3, failed: 0, items: [], unavailable: false }
    state.pending = 0

    renderBar()

    expect(screen.getByLabelText(/3 个任务在跑/)).toBeTruthy()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('点状态条可展开活动流明细，三组可切换', () => {
    state.pulse = {
      active: 1,
      failed: 1,
      unavailable: false,
      items: [
        {
          id: 'run-active-1',
          definitionName: 'code-reviewer',
          definitionDisplayName: '代码审查员',
          status: 'running',
          createdAt: new Date().toISOString(),
          startedAt: new Date().toISOString(),
          goal: '检查登录页的输入校验',
        },
        {
          id: 'run-failed-1',
          definitionName: 'report-writer',
          definitionDisplayName: '周报写手',
          status: 'failed',
          createdAt: new Date().toISOString(),
          startedAt: null,
          errorMessage: '模型超时',
        },
      ],
    }
    state.pending = 1
    state.pendingQueue = {
      total: 1,
      items: [
        {
          id: 'pending-1',
          kind: 'agent_delete',
          source: 'registry',
          title: '删除智能体「验收助手」',
          summary: '删除后可在回收站恢复',
          detail: '',
          createdAt: null,
          expiresAt: null,
          confirmable: true,
        },
      ],
    }

    renderBar()
    fireEvent.click(screen.getByLabelText(/1 个任务在跑/))

    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText('总管现在在替我干什么')).toBeTruthy()
    expect(screen.getByText('代码审查员')).toBeTruthy()
    expect(screen.getByText('检查登录页的输入校验')).toBeTruthy()

    fireEvent.click(screen.getByTestId('master-activity-tab-pending'))
    expect(screen.getByText('删除智能体「验收助手」')).toBeTruthy()

    fireEvent.click(screen.getByTestId('master-activity-tab-failed'))
    expect(screen.getByText('周报写手')).toBeTruthy()
    expect(screen.getByText('模型超时')).toBeTruthy()
  })

  it('活动明细失败行给三选一，改要求提交后把新要求交回宿主', () => {
    const onFollowupRun = vi.fn()
    state.pulse = {
      active: 0,
      failed: 1,
      unavailable: false,
      items: [
        {
          id: 'run-failed-1',
          definitionName: 'report-writer',
          definitionDisplayName: '周报写手',
          status: 'failed',
          createdAt: new Date().toISOString(),
          startedAt: null,
          goal: '整理本周周报',
          errorMessage: '模型超时',
        },
      ],
    }
    state.pending = 0

    render(
      <TooltipProvider>
        <MasterStatusBar onFollowupRun={onFollowupRun} />
      </TooltipProvider>,
    )
    fireEvent.click(screen.getByLabelText(/1 个任务没跑成/))
    fireEvent.click(screen.getByTestId('master-activity-tab-failed'))
    expect(screen.getByText('周报写手')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '改要求' }))
    const input = screen.getByPlaceholderText('写清新的要求') as HTMLInputElement
    expect(input.value).toBe('整理本周周报')
    fireEvent.change(input, { target: { value: '只整理本周销售数据' } })
    fireEvent.click(screen.getByRole('button', { name: '按新要求重跑' }))
    expect(onFollowupRun).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'run-failed-1' }),
      'modify',
      '只整理本周销售数据',
    )
  })

  it('活动明细的「查看全部」交给宿主既有任务出口', () => {
    const onOpen = vi.fn()
    state.pulse = {
      active: 1,
      failed: 0,
      unavailable: false,
      items: [
        {
          id: 'run-active-1',
          definitionName: 'code-reviewer',
          definitionDisplayName: '代码审查员',
          status: 'running',
          createdAt: new Date().toISOString(),
          startedAt: new Date().toISOString(),
        },
      ],
    }
    state.pending = 0

    render(
      <TooltipProvider>
        <MasterStatusBar onOpenActivity={onOpen} />
      </TooltipProvider>,
    )
    fireEvent.click(screen.getByLabelText(/1 个任务在跑/))
    fireEvent.click(screen.getByText('查看全部'))
    expect(onOpen).toHaveBeenCalledWith('tasks', { statusGroup: 'active' })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
