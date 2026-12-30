// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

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
  guest: false,
  refresh,
}
vi.mock('@/hooks/use-master-ledger', () => ({
  useMasterLedger: () => ledgerState,
}))
vi.mock('@/lib/login-dialog-trigger', () => ({ openLoginDialogOnce: vi.fn() }))

import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'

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
import { LISTING_DRAFT_STORAGE_KEY } from '@/lib/listing-draft-prefill'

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

const DRAFT_OK = {
  title: '口播稿代写助手',
  summary: '帮不会写文案的店主写口播稿',
  priceMinYuan: 99,
  priceMaxYuan: 299,
  priceBasis: '同类人工代写 200 元起',
  tags: ['口播', '文案'],
  copy: '一句话说清你的产品，剩下的交给我。',
  delivery: ['一版口播稿', '一次修改'],
}

function routeApi(
  over: {
    artifacts?: () => Promise<unknown>
    market?: () => Promise<unknown>
    draft?: () => Promise<unknown>
    metrics?: (init?: { method?: string; body?: string }) => Promise<unknown>
  } = {},
) {
  masterApiMock.mockImplementation((path: string, init?: { method?: string; body?: string }) => {
    if (path.startsWith('/api/artifacts')) {
      return over.artifacts ? over.artifacts() : Promise.resolve(ARTIFACTS_OK)
    }
    if (path.startsWith('/api/agents/my')) {
      return over.market ? over.market() : Promise.resolve(MARKET_OK)
    }
    if (path === '/api/master/monetize-draft') {
      return over.draft ? over.draft() : Promise.resolve({ draft: DRAFT_OK })
    }
    if (path === '/api/master/monetize-metrics') {
      return over.metrics
        ? over.metrics(init)
        : Promise.resolve({ store: { version: 1, items: [] } })
    }
    return Promise.reject(new Error(`unexpected path ${path}`))
  })
}

beforeEach(() => {
  ledgerState.roster = { registry: 3, workspace: 1, subagentRole: 1, total: 5 }
  ledgerState.settled = true
  ledgerState.unavailable = false
  ledgerState.guest = false
  vi.mocked(openLoginDialogOnce).mockClear()
  masterApiMock.mockReset()
  routerPushMock.mockClear()
  refresh.mockClear()
  enqueue.mockClear()
  openMaster.mockClear()
  toastSuccess.mockClear()
  window.sessionStorage.clear()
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
    expect(prompt).toContain('我点名主推的产物：《口播稿第 3 版》')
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
    await waitFor(() => expect(masterApiMock).toHaveBeenCalledTimes(3))

    fireEvent.click(screen.getByRole('button', { name: '让总管根据产物与账本写变现方案' }))

    const prompt = String(enqueue.mock.calls[0]?.[0] ?? '')
    expect(prompt).toContain('变现方案')
    expect(prompt).not.toContain('【我这边的真实情况】')
  })

  it('点刷新会把产物/上架记录、上架真实数据与花名册一起重读', async () => {
    render(<MasterMonetizeBoard onClose={() => {}} />)
    await waitFor(() => expect(masterApiMock).toHaveBeenCalledTimes(3))

    fireEvent.click(screen.getByRole('button', { name: '重新读产物与上架记录' }))
    expect(refresh).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(masterApiMock).toHaveBeenCalledTimes(6))
  })

  it('点「生成上架草案」把现读到的产物与在编数交给后端，草案卡展示各字段', async () => {
    const { container } = render(<MasterMonetizeBoard onClose={() => {}} />)
    await screen.findByRole('list', { name: '最近交付物' })
    await waitFor(() => expect(screen.getByText('已上架 2 个 · 待审 1 个')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: '一键生成上架草案' }))

    await screen.findByText('上架草案（模型建议，上架前请核对）')
    const call = masterApiMock.mock.calls.find((c) => c[0] === '/api/master/monetize-draft')
    expect(call).toBeTruthy()
    const sent = JSON.parse(String((call?.[1] as { body?: string })?.body ?? '{}'))
    expect(sent.artifacts[0].name).toBe('口播稿第 3 版')
    expect(sent.focusName).toBe('口播稿第 3 版')
    expect(sent.staffTotal).toBe(5)
    expect(sent.published).toBe(2)
    expect(sent.pending).toBe(1)

    const text = container.textContent ?? ''
    expect(text).toContain('口播稿代写助手')
    expect(text).toContain('帮不会写文案的店主写口播稿')
    expect(text).toContain('¥99 – ¥299')
    expect(text).toContain('同类人工代写 200 元起')
    expect(text).toContain('一句话说清你的产品，剩下的交给我。')
    expect(text).toContain('一版口播稿')
    expect(text).toContain('一次修改')
    expect(container.querySelector('a[href="/agents/create"]')).toBeTruthy()
  })

  it('点一份产物设为主推：主推标识与提示跟着换，草案请求带新 focusName', async () => {
    const { container } = render(<MasterMonetizeBoard onClose={() => {}} />)
    const list = await screen.findByRole('list', { name: '最近交付物' })

    fireEvent.click(within(list).getByRole('button', { name: '设为主推产物：报价表模板' }))

    expect(container.textContent).toContain('当前主推：《报价表模板》')
    fireEvent.click(screen.getByRole('button', { name: '一键生成上架草案' }))
    await screen.findByText('上架草案（模型建议，上架前请核对）')
    const call = masterApiMock.mock.calls.find((c) => c[0] === '/api/master/monetize-draft')
    const sent = JSON.parse(String((call?.[1] as { body?: string })?.body ?? '{}'))
    expect(sent.focusName).toBe('报价表模板')
  })

  it('「让总管排每天跟进提醒」把定时复盘话术递给总管并收起面板', async () => {
    const onClose = vi.fn()
    render(<MasterMonetizeBoard onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: '一键生成上架草案' }))
    await screen.findByText('上架草案（模型建议，上架前请核对）')

    fireEvent.click(screen.getByRole('button', { name: '让总管排上架后每天跟进提醒' }))

    expect(openMaster).toHaveBeenCalledTimes(1)
    expect(enqueue).toHaveBeenCalledTimes(1)
    const prompt = String(enqueue.mock.calls[0]?.[0] ?? '')
    expect(prompt).toContain('每天 20:00')
    expect(prompt).toContain('上架跟进')
    expect(prompt).toContain('《口播稿代写助手》')
    expect(prompt).toContain('不要替我发消息、上架或收款')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('「复制草案」把整份草案按粘贴格式写进剪贴板并提示', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<MasterMonetizeBoard onClose={() => {}} />)

    fireEvent.click(screen.getByRole('button', { name: '一键生成上架草案' }))
    await screen.findByText('上架草案（模型建议，上架前请核对）')

    fireEvent.click(screen.getByRole('button', { name: '复制上架草案' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    const copied = String(writeText.mock.calls[0]?.[0] ?? '')
    expect(copied).toContain('【上架名称】口播稿代写助手')
    expect(copied).toContain('【建议定价】¥99 – ¥299（依据：同类人工代写 200 元起）')
    expect(copied).toContain('【发布文案】一句话说清你的产品，剩下的交给我。')
    expect(copied).toContain('1. 一版口播稿')
    expect(toastSuccess).toHaveBeenCalledWith('已复制上架草案', expect.anything())
  })

  it('草案卡带「上架前检查清单」：齐全的逐项打勾，缺什么明说缺什么', async () => {
    render(<MasterMonetizeBoard onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '一键生成上架草案' }))
    const checklist = await screen.findByLabelText('上架前检查清单')
    const text = checklist.textContent ?? ''
    expect(text).toContain('名称已填：7 字')
    expect(text).toContain('一句话简介已写')
    expect(text).toContain('建议定价 ¥99 – ¥299，依据：同类人工代写 200 元起')
    expect(text).toContain('交付清单 2 条')
    expect(text).not.toContain('建议：')

    cleanup()
    routeApi({
      draft: () =>
        Promise.resolve({
          draft: { ...DRAFT_OK, copy: '', delivery: [], priceMinYuan: null, priceMaxYuan: null },
        }),
    })
    const { container: warnContainer } = render(<MasterMonetizeBoard onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '一键生成上架草案' }))
    await waitFor(() => expect(warnContainer.textContent).toContain('草案没给出大于 0 的定价'))
    const warnText = (await screen.findByLabelText('上架前检查清单')).textContent ?? ''
    expect(warnText).toContain('发布文案没写')
    expect(warnText).toContain('交付清单是空的')
    expect(warnText).toContain('建议：')
  })

  it('「去上架页」把草案写进本次会话存储，上架页能原样预填', async () => {
    render(<MasterMonetizeBoard onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '一键生成上架草案' }))
    const link = await screen.findByRole('link', { name: '带上草案去上架页' })
    fireEvent.click(link)

    const raw = window.sessionStorage.getItem(LISTING_DRAFT_STORAGE_KEY)
    expect(raw).toBeTruthy()
    const saved = JSON.parse(raw ?? '{}') as Record<string, unknown>
    expect(saved.name).toBe('口播稿代写助手')
    expect(saved.description).toBe('帮不会写文案的店主写口播稿')
    expect(saved.price).toBe('99')
    expect(saved.isFree).toBe(false)
    expect(String(saved.remark ?? '')).toContain('【发布文案】')
    expect(String(saved.remark ?? '')).toContain('【交付清单】')
  })

  it('模型没给出可用草案时明说「没生成出可用的草案」，不给半成品', async () => {
    routeApi({ draft: () => Promise.resolve({ draft: null }) })
    const { container } = render(<MasterMonetizeBoard onClose={() => {}} />)

    fireEvent.click(screen.getByRole('button', { name: '一键生成上架草案' }))
    await waitFor(() => expect(container.textContent).toContain('这次没生成出可用的草案'))
    expect(screen.queryByText('上架草案（模型建议，上架前请核对）')).toBeNull()
  })

  it('草案请求失败时提示网络或服务连不上，不显示草案卡', async () => {
    routeApi({ draft: () => Promise.reject(new Error('boom')) })
    const { container } = render(<MasterMonetizeBoard onClose={() => {}} />)

    fireEvent.click(screen.getByRole('button', { name: '一键生成上架草案' }))
    await waitFor(() => expect(container.textContent).toContain('草案没生成出来'))
    expect(screen.queryByText('上架草案（模型建议，上架前请核对）')).toBeNull()
  })

  it('上架后记一笔真实数据：GET 读回、表单保存走 PUT，列表与汇总跟着更新', async () => {
    let saved: { store: unknown } = { store: { version: 1, items: [] } }
    routeApi({
      metrics: (init) => {
        if (init?.method === 'PUT') {
          saved = JSON.parse(String(init.body ?? '{}'))
          return Promise.resolve(saved)
        }
        return Promise.resolve(saved)
      },
    })
    const { container } = render(<MasterMonetizeBoard onClose={() => {}} />)
    await screen.findByRole('list', { name: '最近交付物' })

    // 名称默认跟着当前主推走
    expect((screen.getByLabelText('在售名称') as HTMLInputElement).value).toBe('口播稿第 3 版')
    fireEvent.change(screen.getByLabelText('曝光量'), { target: { value: '1200' } })
    fireEvent.change(screen.getByLabelText('咨询数'), { target: { value: '15' } })
    fireEvent.change(screen.getByLabelText('成交数'), { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText('收入（元）'), { target: { value: '58' } })
    fireEvent.click(screen.getByRole('button', { name: '记下这笔上架真实数据' }))

    await waitFor(() =>
      expect(container.textContent).toContain('已记下《口播稿第 3 版》这一笔真实数据'),
    )
    const put = masterApiMock.mock.calls.find(
      (call) =>
        call[0] === '/api/master/monetize-metrics' &&
        (call[1] as { method?: string })?.method === 'PUT',
    )
    const body = JSON.parse(String((put?.[1] as { body?: string })?.body ?? '{}'))
    expect(body.store.items[0]).toMatchObject({
      name: '口播稿第 3 版',
      exposure: 1200,
      inquiries: 15,
      orders: 2,
      revenueYuan: 58,
    })
    expect(container.textContent).toContain('曝光 1200 · 咨询 15 · 成交 2 · 收入 ¥58')
    expect(container.textContent).toContain('共 1 条在售 · 曝光 1200 · 咨询 15 · 成交 2 · 收入 ¥58')
  })

  it('真实数据填了乱码：明确报错，不发 PUT，不把脏数字存进去', async () => {
    render(<MasterMonetizeBoard onClose={() => {}} />)
    await screen.findByRole('list', { name: '最近交付物' })

    fireEvent.change(screen.getByLabelText('曝光量'), { target: { value: '-5' } })
    fireEvent.click(screen.getByRole('button', { name: '记下这笔上架真实数据' }))

    expect(await screen.findByText('曝光量要填 0 或正整数')).toBeTruthy()
    const put = masterApiMock.mock.calls.find(
      (call) =>
        call[0] === '/api/master/monetize-metrics' &&
        (call[1] as { method?: string })?.method === 'PUT',
    )
    expect(put).toBeUndefined()
  })

  it('上架真实数据读不到时明说读不到，不冒充「没记过」', async () => {
    routeApi({ metrics: () => Promise.reject(new Error('boom')) })
    render(<MasterMonetizeBoard onClose={() => {}} />)
    expect(await screen.findByText(/上架数据暂时读不到 —— 这不是没记过/)).toBeTruthy()
  })

  it('已经记过数据后，能删掉一条，也能让总管按真实数据给下一步', async () => {
    const onClose = vi.fn()
    let saved: { store: { version: number; items: Array<Record<string, unknown>> } } = {
      store: {
        version: 1,
        items: [
          {
            name: '口播稿代写助手',
            exposure: 1200,
            inquiries: 15,
            orders: 2,
            revenueYuan: 58,
            recordedAt: '2026-12-17T12:00:00.000Z',
          },
        ],
      },
    }
    routeApi({
      metrics: (init) => {
        if (init?.method === 'PUT') {
          saved = JSON.parse(String(init.body ?? '{}'))
          return Promise.resolve(saved)
        }
        return Promise.resolve(saved)
      },
    })
    render(<MasterMonetizeBoard onClose={onClose} />)
    await waitFor(() =>
      expect(screen.getByText('曝光 1200 · 咨询 15 · 成交 2 · 收入 ¥58 · 2026-12-17')).toBeTruthy(),
    )

    fireEvent.click(screen.getByRole('button', { name: '让总管按真实数据给下一步' }))
    const prompt = String(enqueue.mock.calls[0]?.[0] ?? '')
    expect(prompt).toContain('不是平台后台自动同步的')
    expect(prompt).toContain('《口播稿代写助手》：曝光 1200、咨询 15、成交 2、收入 ¥58')
    expect(prompt).toContain('别替我对外发送或改价')
    expect(onClose).toHaveBeenCalledTimes(1)

    cleanup()
    enqueue.mockClear()
    render(<MasterMonetizeBoard onClose={() => {}} />)
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: '删掉《口播稿代写助手》这条真实数据' }),
      ).toBeTruthy(),
    )
    fireEvent.click(screen.getByRole('button', { name: '删掉《口播稿代写助手》这条真实数据' }))
    await waitFor(() => expect(saved.store.items).toHaveLength(0))
    await waitFor(() => expect(screen.queryByText('《口播稿代写助手》')).toBeNull())
  })

  it('游客不拉产物与上架数据，改为引导登录查看变现路径', () => {
    ledgerState.guest = true
    const { container } = render(<MasterMonetizeBoard onClose={() => {}} />)

    expect(container.textContent).toContain('登录后查看变现路径')
    expect(screen.queryByRole('button', { name: '重新读产物与上架记录' })).toBeNull()
    expect(screen.queryByRole('button', { name: '让总管按真实数据给下一步' })).toBeNull()
    expect(
      masterApiMock.mock.calls.some(
        ([path]) =>
          String(path).startsWith('/api/artifacts') || String(path).startsWith('/api/agents/my'),
      ),
    ).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: '登录查看变现路径' }))
    expect(vi.mocked(openLoginDialogOnce)).toHaveBeenCalledWith('/master')
  })

  it('底部动作条给左下角 AI 悬浮球让出左侧空间，避免第一行文案被盖住', () => {
    render(<MasterMonetizeBoard onClose={() => {}} />)
    const footer = screen.getByRole('button', { name: '让总管根据产物与账本写变现方案' })
      .parentElement
    expect(footer?.className).toContain('pl-16')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
