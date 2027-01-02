// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const { default: sharedZh } = await import('@ihui/i18n/messages/shared/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    for (const dict of [zh, sharedZh]) {
      let node: unknown = dict
      for (const part of (ns ? `${ns}.${key}` : key).split('.')) {
        node = (node as Record<string, unknown> | undefined)?.[part]
      }
      if (typeof node === 'string') return node
    }
    return key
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

vi.mock('@/hooks/use-master-pending-count', () => ({ useMasterPendingCount: () => 2 }))
vi.mock('@/hooks/use-master-run-pulse', () => ({
  useMasterRunPulse: vi.fn(),
  refreshMasterRunPulse: vi.fn(),
}))
vi.mock('@/lib/login-dialog-trigger', () => ({ openLoginDialogOnce: vi.fn() }))
const retryRunMock = vi.hoisted(() => vi.fn(async () => ({ outcome: 'requeued' })))
vi.mock('../master-run-control', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../master-run-control')>()),
  retryMasterRun: retryRunMock,
}))

import { refreshMasterRunPulse, useMasterRunPulse } from '@/hooks/use-master-run-pulse'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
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
    expect(onOpen).toHaveBeenCalledWith('tasks', { statusGroup: 'active' })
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

  it('游客不报「未同步」，而是引导登录查看运行账本', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: null,
      failed: null,
      items: [],
      unavailable: true,
      settled: true,
      guest: true,
    })
    render(<MasterPulseRail />)

    expect(screen.getByText('未登录')).toBeTruthy()
    expect(screen.getByText(/登录后查看运行账本/)).toBeTruthy()
    expect(screen.queryByText('未同步')).toBeNull()
    expect(screen.queryByRole('button', { name: '刷新运行账本' })).toBeNull()
    expect(screen.getByRole('button', { name: '登录后查看在跑' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '登录查看' }))
    expect(vi.mocked(openLoginDialogOnce)).toHaveBeenCalledWith('/master')
    // 三格数字卡与「全部」同样直接唤起登录，不把游客带去需要登录的空页面。
    fireEvent.click(screen.getByRole('button', { name: '登录后查看在跑' }))
    expect(vi.mocked(openLoginDialogOnce)).toHaveBeenCalledTimes(2)
    fireEvent.click(screen.getByRole('button', { name: '全部' }))
    expect(vi.mocked(openLoginDialogOnce)).toHaveBeenCalledTimes(3)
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

/** 统一包络应答：text() 与 json() 同源，满足 fetchApi 的响应契约校验。 */
function envelopeResponse(payload: unknown): Response {
  const body = JSON.stringify(payload)
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => body,
    json: async () => JSON.parse(body),
  } as Response
}

describe('MasterPulseRail 在跑条目就地控制（2026-12-16）', () => {
  beforeEach(() => {
    useMasterFollowupStore.setState({ pending: null })
    useAiPanelStore.setState({ masterMode: false })
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: 1,
      failed: 1,
      items: runs,
      unavailable: false,
    })
    vi.mocked(refreshMasterRunPulse).mockClear()
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('在跑条目旁边直接摆暂停 / 停止 / 查原因，主点击区照常打开任务页', () => {
    const onOpen = vi.fn()
    render(<MasterPulseRail onOpen={onOpen} />)

    expect(screen.getByRole('button', { name: /暂停「代码评审」/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /停止「代码评审」/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /问总管「代码评审」/ })).toBeTruthy()
    // 主点击区还在，点它仍旧去任务页
    fireEvent.click(screen.getByRole('button', { name: /查看正在跑的任务：代码评审/ }))
    expect(onOpen).toHaveBeenCalledWith('tasks', { runId: 'run-1' })
  })

  it('点暂停就走控制面 POST /api/master/runs/{id}/pause，结果出来补一拍读数', async () => {
    const calls: Array<{ url: string; method?: string }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method })
        return Promise.resolve(
          envelopeResponse({
            code: 0,
            message: 'ok',
            data: { outcome: 'paused', runStatus: 'paused' },
          }),
        )
      }),
    )
    render(<MasterPulseRail />)

    fireEvent.click(screen.getByRole('button', { name: /暂停「代码评审」/ }))

    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]).toMatchObject({ url: '/api/master/runs/run-1/pause', method: 'POST' })
    await waitFor(() => expect(refreshMasterRunPulse).toHaveBeenCalled())
  })

  it('暂停中的任务标出已暂停，按钮变成继续并走 /resume', async () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: 1,
      failed: 0,
      items: [{ ...runs[0], status: 'paused' }],
      unavailable: false,
    } as never)
    const calls: Array<{ url: string; method?: string }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method })
        return Promise.resolve(
          envelopeResponse({
            code: 0,
            message: 'ok',
            data: { outcome: 'resumed', runStatus: 'running' },
          }),
        )
      }),
    )
    render(<MasterPulseRail />)

    // 段标题与条目本身都显示「已暂停」，不再顶着绿色「正在跑」。
    expect(screen.getAllByText('已暂停')).toHaveLength(2)
    expect(screen.queryByText('正在跑')).toBeNull()
    expect(screen.getByRole('button', { name: /查看任务：已暂停：代码评审/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /暂停「代码评审」/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /继续「代码评审」/ }))

    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]).toMatchObject({ url: '/api/master/runs/run-1/resume', method: 'POST' })
    await waitFor(() => expect(refreshMasterRunPulse).toHaveBeenCalled())
  })

  it('在跑与暂停同时存在时段标题仍叫正在跑，两个数按状态分色分开', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: 2,
      failed: 0,
      items: [runs[0], { ...runs[1], id: 'run-3', status: 'paused' }],
      unavailable: false,
    } as never)
    render(<MasterPulseRail />)

    expect(screen.getByText('正在跑')).toBeTruthy()
    expect(screen.getByLabelText('正在跑 1')).toBeTruthy()
    expect(screen.getByLabelText('已暂停 1')).toBeTruthy()
    expect(screen.getByRole('button', { name: /查看任务：已暂停：测试执行/ })).toBeTruthy()
  })

  it('等确认的任务用中性色标出等确认，不冒充绿色在跑，图标按钮有读屏说明', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: 1,
      failed: 0,
      items: [{ ...runs[0], status: 'blocked' }],
      unavailable: false,
    } as never)
    render(<MasterPulseRail />)

    expect(screen.getAllByText('等确认')).toHaveLength(2)
    const rowButton = screen.getByRole('button', { name: /查看任务：等确认：代码评审/ })
    expect(rowButton.closest('li')?.className).toContain('bg-master-soft')
    expect(rowButton.closest('li')?.className).not.toContain('bg-master-green-soft')
    const pauseButton = screen.getByRole('button', { name: /暂停「代码评审」/ })
    expect(pauseButton.getAttribute('title')).toBeNull()
    expect(screen.getByRole('button', { name: /停止「代码评审」/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /问总管「代码评审」/ })).toBeTruthy()
  })

  it('点停止走的是同一条控制面的 /stop，结果码翻成人话再提示', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        calls.push(url)
        return Promise.resolve(
          envelopeResponse({
            code: 0,
            message: 'ok',
            data: { outcome: 'stopped', runStatus: 'cancelled' },
          }),
        )
      }),
    )
    render(<MasterPulseRail />)

    fireEvent.click(screen.getByRole('button', { name: /停止「代码评审」/ }))

    await waitFor(() => expect(calls).toContain('/api/master/runs/run-1/stop'))
    await waitFor(() => expect(refreshMasterRunPulse).toHaveBeenCalled())
  })

  it('后端说这条已经结束时，不报成功，仍补一拍读数让列表正确', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          envelopeResponse({
            code: 0,
            message: 'ok',
            data: { outcome: 'already_terminal' },
          }),
        ),
      ),
    )
    render(<MasterPulseRail />)

    fireEvent.click(screen.getByRole('button', { name: /暂停「代码评审」/ }))
    await waitFor(() => expect(refreshMasterRunPulse).toHaveBeenCalled())
  })

  it('点「查原因」把运行编号与智能体名交给总管对话，不跳任务页', () => {
    render(<MasterPulseRail />)

    fireEvent.click(screen.getByRole('button', { name: /问总管「代码评审」/ }))

    expect(useAiPanelStore.getState().masterMode).toBe(true)
    const pending = useMasterFollowupStore.getState().pending ?? ''
    expect(pending).toContain('run-1')
    expect(pending).toContain('代码评审')
    expect(pending).toContain('原因')
  })

  it('在跑条目能就地补一句话：发出去走 /talk 并带上内容，成功后收起输入', async () => {
    const calls: Array<{ url: string; method?: string; body?: string }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method, body: String(init?.body ?? '') })
        return Promise.resolve(
          envelopeResponse({
            code: 0,
            message: 'ok',
            data: { outcome: 'steered', runStatus: 'running' },
          }),
        )
      }),
    )
    render(<MasterPulseRail />)

    const talkButton = screen.getByRole('button', { name: /给「代码评审」补一句话/ })
    fireEvent.click(talkButton)
    const input = screen.getByRole('textbox', { name: /给「代码评审」这条任务补一句话/ })
    expect(document.activeElement).toBe(input)
    fireEvent.change(input, { target: { value: '先别改样式，把接口接上' } })
    fireEvent.click(screen.getByRole('button', { name: '发出去' }))

    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]).toMatchObject({
      url: '/api/master/runs/run-1/talk',
      method: 'POST',
    })
    expect(JSON.parse(calls[0]?.body ?? '{}')).toEqual({ message: '先别改样式，把接口接上' })
    await waitFor(() => expect(refreshMasterRunPulse).toHaveBeenCalled())
    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: /给「代码评审」这条任务补一句话/ })).toBeNull(),
    )
    expect(document.activeElement).toBe(talkButton)
  })

  it('补一句话空着时发不出去，按 Esc 收起不误发', () => {
    render(<MasterPulseRail />)

    const talkButton = screen.getByRole('button', { name: /给「代码评审」补一句话/ })
    fireEvent.click(talkButton)
    const input = screen.getByRole('textbox', { name: /给「代码评审」这条任务补一句话/ })
    expect((screen.getByRole('button', { name: '发出去' }) as HTMLButtonElement).disabled).toBe(
      true,
    )

    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('textbox', { name: /给「代码评审」这条任务补一句话/ })).toBeNull()
    expect(document.activeElement).toBe(talkButton)
  })
})

describe('MasterPulseRail 运营入口（2026-12-18）', () => {
  it('体检 / 账本 / 扩编 / 变现四枚入口各自回传回调', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: 0,
      failed: 0,
      items: [],
      unavailable: false,
    })
    const onOpenHealth = vi.fn()
    const onOpenLedger = vi.fn()
    const onOpenExpand = vi.fn()
    const onOpenMonetize = vi.fn()
    render(
      <MasterPulseRail
        onOpenHealth={onOpenHealth}
        onOpenLedger={onOpenLedger}
        onOpenExpand={onOpenExpand}
        onOpenMonetize={onOpenMonetize}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /全员体检/ }))
    fireEvent.click(screen.getByRole('button', { name: /经营账本/ }))
    fireEvent.click(screen.getByRole('button', { name: '扩编：一键补齐班组缺的岗位' }))
    fireEvent.click(screen.getByRole('button', { name: '变现路径：盘点产出与出方案' }))

    expect(onOpenHealth).toHaveBeenCalledTimes(1)
    expect(onOpenLedger).toHaveBeenCalledTimes(1)
    expect(onOpenExpand).toHaveBeenCalledTimes(1)
    expect(onOpenMonetize).toHaveBeenCalledTimes(1)
  })

  it('动态栏运营入口在窄栏也显示短标签，不用靠图标猜', () => {
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: 0,
      failed: 0,
      items: [],
      unavailable: false,
    })
    render(<MasterPulseRail />)
    const rail = screen.getByLabelText('总管动态')
    expect(rail.className).toContain('@container')
    expect(rail.querySelector('.\\@\\[400px\\]\\:inline')).toBeNull()
    const labels: Array<[RegExp, string]> = [
      [/复盘最近七天/, '复盘'],
      [/全员体检/, '体检'],
      [/经营账本/, '账本'],
      [/扩编：一键补齐/, '扩编'],
      [/变现路径/, '变现'],
    ]
    for (const [name, label] of labels) {
      expect(screen.getByRole('button', { name }).textContent).toContain(label)
    }
  })
})

describe('MasterPulseRail 失败行三选一（2026-12-27，2027-01-02 直连控制面）', () => {
  const failedRun = {
    id: 'run-fail-9',
    definitionName: '测试执行',
    definitionDisplayName: '测试执行',
    status: 'failed',
    createdAt: '2026-12-09T02:00:00.000Z',
    startedAt: '2026-12-09T02:00:00.000Z',
    goal: '把接口接上',
    errorMessage: '超时',
  }
  const okRun = {
    id: 'run-ok-9',
    definitionName: '会议纪要助手',
    definitionDisplayName: '会议纪要助手',
    status: 'succeeded',
    createdAt: '2026-12-09T03:00:00.000Z',
    startedAt: '2026-12-09T03:00:00.000Z',
  }

  beforeEach(() => {
    vi.mocked(refreshMasterRunPulse).mockClear()
    retryRunMock.mockReset()
    retryRunMock.mockResolvedValue({ outcome: 'requeued' })
    useMasterFollowupStore.setState({ pending: null })
    useAiPanelStore.setState({ masterMode: false })
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: 0,
      failed: 1,
      items: [failedRun, okRun],
      unavailable: false,
    })
  })

  it('失败行摆出原样重试 / 换人重跑 / 改要求，成功行不摆', () => {
    render(<MasterPulseRail />)

    expect(screen.getByRole('button', { name: '原样重试' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '换人重跑' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '改要求' })).toBeTruthy()
    expect(screen.getAllByTestId('master-recent-run-recovery')).toHaveLength(1)
  })

  it('原样重试直接 POST 控制面并刷新运行账本，不再只往总管输入框塞话', async () => {
    render(<MasterPulseRail />)

    fireEvent.click(screen.getByRole('button', { name: '原样重试' }))
    await waitFor(() => expect(retryRunMock).toHaveBeenCalledWith('run-fail-9', undefined))
    await waitFor(() => expect(refreshMasterRunPulse).toHaveBeenCalled())
    expect(useAiPanelStore.getState().masterMode).toBe(false)
    expect(useMasterFollowupStore.getState().pending ?? '').toBe('')
  })

  it('换人重跑展开内联表单，填接手智能体后直接调控制面', async () => {
    render(<MasterPulseRail />)

    fireEvent.click(screen.getByRole('button', { name: '换人重跑' }))
    const input = screen.getByTestId('master-recovery-reassign-input') as HTMLInputElement
    fireEvent.change(input, { target: { value: '分析员' } })
    fireEvent.click(screen.getByTestId('master-recovery-reassign-submit'))
    await waitFor(() => expect(retryRunMock).toHaveBeenCalledWith('run-fail-9', '分析员'))
    await waitFor(() => expect(refreshMasterRunPulse).toHaveBeenCalled())
  })

  it('改要求仍把新要求交回总管队列并打开总管面板', () => {
    render(<MasterPulseRail />)

    fireEvent.click(screen.getByRole('button', { name: '改要求' }))
    const input = screen.getByPlaceholderText('写清新的要求') as HTMLInputElement
    expect(input.value).toBe('把接口接上')
    fireEvent.change(input, { target: { value: '只把登录接口接上，先不接订单' } })
    fireEvent.click(screen.getByRole('button', { name: '按新要求重跑' }))
    const pending = useMasterFollowupStore.getState().pending ?? ''
    expect(pending).toContain('只把登录接口接上，先不接订单')
    expect(pending).toContain('我改了要求')
    expect(useAiPanelStore.getState().masterMode).toBe(true)
  })
})
