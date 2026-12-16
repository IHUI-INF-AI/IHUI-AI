// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const { routerPushMock } = vi.hoisted(() => ({ routerPushMock: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: routerPushMock,
    replace: vi.fn(),
    back: vi.fn(),
    prefetch: vi.fn(),
  }),
}))

const refresh = vi.fn()
const ledgerState = {
  summary: null as Record<string, unknown> | null,
  employees: [] as Array<Record<string, unknown>>,
  roster: { registry: 3, workspace: 1, subagentRole: 1, total: 5 } as {
    registry: number
    workspace: number
    subagentRole: number
    total: number
  } | null,
  schedule: null,
  unavailable: false,
  settled: true,
  refresh,
}
vi.mock('@/hooks/use-master-ledger', () => ({
  useMasterLedger: () => ledgerState,
}))

const masterApiMock = vi.fn()
vi.mock('../master-api', () => ({
  masterApi: (...args: unknown[]) => masterApiMock(...args),
}))

const enqueue = vi.fn()
const openMaster = vi.fn()
vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: { getState: () => ({ openMaster }) },
}))
vi.mock('@/stores/master-followup', () => ({
  useMasterFollowupStore: { getState: () => ({ enqueue }) },
}))

const toastSuccess = vi.fn()
vi.mock('@/components/common/Toaster', () => ({
  toast: { success: (...args: unknown[]) => toastSuccess(...args), error: vi.fn() },
}))

import { MasterMonetizeBoard } from '../MasterMonetizeBoard'

const ARTIFACTS_OK = {
  list: [
    { id: 'a1', kind: 'docx', name: '口播稿第 3 版', created_at: '2026-12-16T08:00:00.000Z' },
    { id: 'a2', kind: 'sheet', name: '报价表模板', created_at: '2026-12-14T08:00:00.000Z' },
  ],
  total: 3,
  page: 1,
  pageSize: 6,
}
const MARKET_OK = {
  list: [
    { status: 'published' },
    { status: 'published' },
    { status: 'pending' },
    { status: 'offline' },
  ],
  total: 4,
}

function routeApi(
  over: { artifacts?: () => Promise<unknown>; market?: () => Promise<unknown> } = {},
) {
  masterApiMock.mockImplementation((path: string) => {
    if (path.startsWith('/api/artifacts')) {
      return over.artifacts ? over.artifacts() : Promise.resolve(ARTIFACTS_OK)
    }
    if (path.startsWith('/api/agents/my')) {
      return over.market ? over.market() : Promise.resolve(MARKET_OK)
    }
    return Promise.reject(new Error(`unexpected path ${path}`))
  })
}

beforeEach(() => {
  ledgerState.roster = { registry: 3, workspace: 1, subagentRole: 1, total: 5 }
  ledgerState.settled = true
  ledgerState.unavailable = false
  masterApiMock.mockReset()
  routerPushMock.mockClear()
  refresh.mockClear()
  enqueue.mockClear()
  openMaster.mockClear()
  toastSuccess.mockClear()
  routeApi()
})

afterEach(() => cleanup())

describe('MasterMonetizeBoard', () => {
  it('三路数字各读各的：在编员工、产物总数、已上架数，并点出最近一份交付物', async () => {
    const { container } = render(<MasterMonetizeBoard onClose={() => {}} />)

    await waitFor(() =>
      expect(container.textContent).toContain('最近一份交付物：《口播稿第 3 版》'),
    )
    const text = container.textContent ?? ''
    expect(text).toContain('变现路径')
    expect(text).toContain('在编数字员工')
    expect(text).toContain('已产出交付物')
    expect(text).toContain('已上架智能体')
    expect(text).toContain('已上架 2 个 · 待审 1 个')
  })

  it('读不到就写「—」：不把读不到画成 0，并点明只是没读到', async () => {
    ledgerState.roster = null
    routeApi({
      artifacts: () => Promise.reject(new Error('boom')),
      market: () => Promise.reject(new Error('boom')),
    })
    const { container } = render(<MasterMonetizeBoard onClose={() => {}} />)

    await waitFor(() => expect(container.textContent).toContain('产物库暂时读不到'))
    const text = container.textContent ?? ''
    expect(text).toContain('有数据源暂时读不到')
    expect(text).toContain('—')
    expect(text).not.toContain('已上架 0 个')
  })

  it('产物库为空时给下一步，而不是只报一个 0', async () => {
    routeApi({ artifacts: () => Promise.resolve({ list: [], total: 0 }) })
    const { container } = render(<MasterMonetizeBoard onClose={() => {}} />)

    await waitFor(() => expect(container.textContent).toContain('产物库还是空的'))
    expect(container.textContent).toContain('先让总管派一件能交付的活')
  })

  it('第一步直接列出最近交付物（名字 + 日期），挑的时候不用先跳走', async () => {
    render(<MasterMonetizeBoard onClose={() => {}} />)

    const list = await screen.findByRole('list', { name: '最近交付物' })
    const text = list.textContent ?? ''
    expect(text).toContain('口播稿第 3 版')
    expect(text).toContain('报价表模板')
    expect(text).toContain('2026-12-16')
    expect(text).toContain('2026-12-14')
  })

  it('「打开产物库」跳 /artifacts', async () => {
    render(<MasterMonetizeBoard onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '打开产物库' }))
    expect(routerPushMock).toHaveBeenCalledWith('/artifacts')
  })

  it('四个落地页链接都指向真实存在的页面', async () => {
    const { container } = render(<MasterMonetizeBoard onClose={() => {}} />)
    for (const href of ['/agents/my', '/publish/new', '/earnings', '/distribution']) {
      expect(container.querySelector(`a[href="${href}"]`)).toBeTruthy()
    }
  })

  it('底部按钮把变现方案递给总管：带「只出方案、不对外动作」口径，并收起面板', async () => {
    const onClose = vi.fn()
    render(<MasterMonetizeBoard onClose={onClose} />)

    fireEvent.click(screen.getByRole('button', { name: '让总管根据产物与账本写变现方案' }))

    expect(openMaster).toHaveBeenCalledTimes(1)
    expect(enqueue).toHaveBeenCalledTimes(1)
    const prompt = String(enqueue.mock.calls[0]?.[0] ?? '')
    expect(prompt).toContain('变现方案')
    expect(prompt).toContain('只出方案')
    expect(toastSuccess).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('递给总管的话术带上面板现读到的真实产物清单、在编数与上架数，不编数字', async () => {
    const onClose = vi.fn()
    render(<MasterMonetizeBoard onClose={onClose} />)
    // 等三路数据都到位后按钮才指向完整话术
    await screen.findByRole('list', { name: '最近交付物' })
    await waitFor(() => expect(screen.getByText('已上架 2 个 · 待审 1 个')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: '让总管根据产物与账本写变现方案' }))

    const prompt = String(enqueue.mock.calls[0]?.[0] ?? '')
    expect(prompt).toContain('【我这边的真实情况】')
    expect(prompt).toContain('在编数字员工：5 个')
    expect(prompt).toContain('产物库共 3 份')
    expect(prompt).toContain('《口播稿第 3 版》（docx，2026-12-16）')
    expect(prompt).toContain('《报价表模板》（sheet，2026-12-14）')
    expect(prompt).toContain('已上架 2 个，待审 1 个')
  })

  it('三路都读不到时话术不带「真实情况」段，也不写 0', async () => {
    ledgerState.roster = null
    routeApi({
      artifacts: () => Promise.reject(new Error('boom')),
      market: () => Promise.reject(new Error('boom')),
    })
    render(<MasterMonetizeBoard onClose={() => {}} />)
    await waitFor(() => expect(masterApiMock).toHaveBeenCalledTimes(2))

    fireEvent.click(screen.getByRole('button', { name: '让总管根据产物与账本写变现方案' }))

    const prompt = String(enqueue.mock.calls[0]?.[0] ?? '')
    expect(prompt).toContain('变现方案')
    expect(prompt).not.toContain('【我这边的真实情况】')
  })

  it('点刷新会把产物/上架记录与花名册一起重读', async () => {
    render(<MasterMonetizeBoard onClose={() => {}} />)
    await waitFor(() => expect(masterApiMock).toHaveBeenCalledTimes(2))

    fireEvent.click(screen.getByRole('button', { name: '重新读产物与上架记录' }))
    expect(refresh).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(masterApiMock).toHaveBeenCalledTimes(4))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
