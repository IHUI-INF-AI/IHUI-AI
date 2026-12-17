// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
/**
 * /free-ai 额度雷达与卡册渲染测试（2026-11-30 立）。
 *
 * 只钉三件用户能看见的事：
 * 1. 有数据时条目、折算金额、标记按钮都出来；
 * 2. 没数据时是空态，不是空白；
 * 3. 未登录时雷达给「登录后可见」的提示、卡册整块收起 —— 页面本身对游客开放，
 *    接口 401 不能把整页崩掉。
 *
 * 词桥用真词包（zh-CN 的 freeAi 段），不另写一份字面量，避免测试自说自话。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ReactNode } from 'react'

import { render, cleanup, screen, waitFor, fireEvent } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  FreeTokenCard,
  FreeTokenCardsResponse,
  FreeTokenOffer,
  FreeTokenOffersResponse,
} from '@ihui/api-client'
// import() 类型注解被 @typescript-eslint/consistent-type-imports 禁止 ⇒ 顶层 import type 取模块类型
import type * as ApiClientModule from '@ihui/api-client'

import { FreeTokenRadar } from '../app/(main)/free-ai/FreeTokenRadar'
import { FreeTokenCards } from '../app/(main)/free-ai/FreeTokenCards'

const { mockApi, gate } = vi.hoisted(() => ({
  mockApi: {
    listFreeTokenOffers: vi.fn(),
    getFreeTokenSummary: vi.fn(),
    claimFreeTokenOffer: vi.fn(),
    revokeFreeTokenClaim: vi.fn(),
    listFreeTokenCards: vi.fn(),
    createFreeTokenReport: vi.fn(),
  },
  // 登录态门：默认「已就绪且已登录」，未登录场景由用例自己关掉。
  gate: { ready: true, allow: true },
}))

// 卡册组件现在先过登录态门（useAuthGate → stores/auth → lib/api），lib/api 在导入期
// 会调 api-client 的多个注册口（setTokenProvider / setBaseUrl / setStreamBaseUrl / …）。
// 整体替换 mock 会逐个缺失，这里展开真实模块、只覆盖测试要打的 6 个接口。
vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClientModule>()
  return { ...actual, ...mockApi }
})

// 登录态门固定成可控值，免得渲染测试依赖真实 auth store 的启动时序。
vi.mock('../src/hooks/use-auth-gate', () => ({
  useAuthGate: () => ({ ready: gate.ready, allow: gate.allow }),
}))

const HERE = dirname(fileURLToPath(import.meta.url))
const zh = JSON.parse(
  readFileSync(join(HERE, '../../../packages/i18n/messages/shared/zh-CN.json'), 'utf8'),
) as {
  freeAi: Record<string, string>
}

function wrap(node: ReactNode) {
  return (
    <NextIntlClientProvider
      locale="zh-CN"
      timeZone="Asia/Shanghai"
      messages={{ freeAi: zh.freeAi }}
    >
      {node}
    </NextIntlClientProvider>
  )
}

/** 一条最小可用条目。 */
function offer(over: Partial<FreeTokenOffer> = {}): FreeTokenOffer {
  return {
    id: 'o1',
    provider: '硅基流动',
    title: '新用户注册送 100 万 tokens',
    cadence: 'once',
    category: 'newcomer',
    amountText: '100 万 tokens',
    amountCents: 0,
    amountBasis: null,
    howToClaim: '注册后在控制台领取',
    whereUsable: null,
    threshold: null,
    validUntil: null,
    deadline: null,
    claimUrl: 'https://siliconflow.cn/pricing',
    claimMode: 'page',
    verifyStatus: 'ok',
    verifyUrl: null,
    quote: '新用户注册即送 100 万 tokens',
    status: 'active',
    baseLevel: 'paper',
    endedAt: null,
    verifiedAt: '2026-11-30T00:00:00.000Z',
    claimed: false,
    cardLevel: 'paper',
    streakCount: 0,
    ...over,
  }
}

function offersPayload(offers: FreeTokenOffer[]): FreeTokenOffersResponse {
  const empty = { daily: [], weekly: [], monthly: [], once: [], ended: [] }
  return {
    offers,
    groups: {
      ...empty,
      once: offers.filter((o) => o.cadence === 'once'),
      daily: offers.filter((o) => o.cadence === 'daily'),
      weekly: offers.filter((o) => o.cadence === 'weekly'),
      monthly: offers.filter((o) => o.cadence === 'monthly'),
    },
    summary: {
      todayCents: offers.reduce((s, o) => s + o.amountCents, 0),
      unpricedCount: offers.filter((o) => o.amountCents === 0).length,
      activeCount: offers.length,
      myMonthCents: 1200,
      nextRefreshAt: new Date(Date.now() + 3 * 3600_000).toISOString(),
      serverNow: new Date().toISOString(),
    },
  }
}

function card(over: Partial<FreeTokenCard> = {}): FreeTokenCard {
  return {
    id: 'c1',
    offerId: 'o1',
    provider: '硅基流动',
    title: '新用户注册送 100 万 tokens',
    cadence: 'once',
    amountCents: 1200,
    amountText: '12 元赠金',
    claimUrl: null,
    level: 'blue',
    streakCount: 3,
    firstLitAt: '2026-11-01T00:00:00.000Z',
    lastLitAt: '2026-11-30T00:00:00.000Z',
    ended: false,
    endedAt: null,
    endLabel: null,
    sortKey: 5200,
    ...over,
  }
}

beforeEach(() => {
  gate.ready = true
  gate.allow = true
  mockApi.listFreeTokenOffers.mockResolvedValue({
    success: true,
    data: offersPayload([offer()]),
  })
  mockApi.getFreeTokenSummary.mockResolvedValue({
    success: true,
    data: offersPayload([offer()]).summary,
  })
  mockApi.listFreeTokenCards.mockResolvedValue({
    success: true,
    data: {
      cards: [card()],
      stats: { total: 1, rainbow: 0, gold: 0, blue: 1, lit: 0, ended: 0 },
    } satisfies FreeTokenCardsResponse,
  })
  mockApi.claimFreeTokenOffer.mockResolvedValue({
    success: true,
    data: {
      claimed: true,
      alreadyClaimed: false,
      amountCents: 0,
      cardLevel: 'lit',
      streakCount: 1,
    },
  })
  mockApi.revokeFreeTokenClaim.mockResolvedValue({
    success: true,
    data: { revoked: true, cardLevel: 'paper', streakCount: 0 },
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('FreeTokenRadar 渲染', () => {
  it('有数据时出条目、原文额度与标记按钮', async () => {
    render(wrap(<FreeTokenRadar />))
    await waitFor(() => expect(screen.getByTestId('free-token-radar')).toBeTruthy())
    expect(await screen.findByText('新用户注册送 100 万 tokens')).toBeTruthy()
    expect(screen.getByText('100 万 tokens')).toBeTruthy()
    expect(screen.getByText('标记为已领')).toBeTruthy()
    expect(screen.getByText('免费额度雷达')).toBeTruthy()
  })

  it('空列表是空态而不是空白', async () => {
    mockApi.listFreeTokenOffers.mockResolvedValue({
      success: true,
      data: offersPayload([]),
    })
    render(wrap(<FreeTokenRadar />))
    expect(await screen.findByText('雷达正在扫描')).toBeTruthy()
  })

  it('点「提报一条羊毛」展开表单，填链接提交后回显服务端的说法', async () => {
    mockApi.listFreeTokenOffers.mockResolvedValue({
      success: true,
      data: offersPayload([offer()]),
    })
    mockApi.createFreeTokenReport.mockResolvedValue({
      success: true,
      data: {
        id: 'r1',
        status: 'pending',
        message: '收到，核实通过后会自动出现在列表里',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    })
    render(wrap(<FreeTokenRadar />))
    await screen.findByText('提报一条羊毛')
    fireEvent.click(screen.getAllByText('提报一条羊毛')[0])
    const input = await screen.findByLabelText('活动页链接（https://…）')
    fireEvent.change(input, { target: { value: 'https://kimi.com/activity' } })
    fireEvent.click(screen.getByText('提交'))
    await waitFor(() => expect(mockApi.createFreeTokenReport).toHaveBeenCalled())
    expect(await screen.findByText('收到，核实通过后会自动出现在列表里')).toBeTruthy()
  })

  it('有客户端深链时给「打开客户端去领」，不冒充普通网页链接', async () => {
    mockApi.listFreeTokenOffers.mockResolvedValue({
      success: true,
      data: offersPayload([
        offer({
          deepLink: 'workbuddy://open?id=1',
          downloadUrl: 'https://workbuddy.example/download',
        }),
      ]),
    })
    render(wrap(<FreeTokenRadar />))
    const label = await screen.findByText('打开客户端去领')
    expect(label.closest('button')).toBeTruthy()
  })

  it('没核实过的条目标「未核实」，不冒充已核实', async () => {
    mockApi.listFreeTokenOffers.mockResolvedValue({
      success: true,
      data: offersPayload([offer({ verifyStatus: 'unverified', verifiedAt: null, quote: null })]),
    })
    render(wrap(<FreeTokenRadar />))
    expect(await screen.findByText('未核实')).toBeTruthy()
    expect(screen.queryByText(/核实于/)).toBeNull()
  })

  it('已结束的条目单独成组，不偷偷消失', async () => {
    mockApi.listFreeTokenOffers.mockResolvedValue({
      success: true,
      data: offersPayload([offer({ status: 'ended', endedAt: '2026-11-28T00:00:00.000Z' })]),
    })
    render(wrap(<FreeTokenRadar />))
    expect((await screen.findAllByText('已结束')).length).toBeGreaterThan(0)
    expect(screen.getByText('新用户注册送 100 万 tokens')).toBeTruthy()
    // 结束条目不能还挂着「标记为已领」，否则点了必然 409
    expect(screen.queryByText('标记为已领')).toBeNull()
  })

  it('未登录只显示登录提示，不整块崩掉', async () => {
    mockApi.listFreeTokenOffers.mockResolvedValue({ success: false, error: '请先登录' })
    render(wrap(<FreeTokenRadar />))
    expect(await screen.findByText('登录后能看到你领过哪些、卡册亮到几级。')).toBeTruthy()
  })
})

describe('FreeTokenCards 渲染', () => {
  it('有卡时出卡册与等级', async () => {
    render(wrap(<FreeTokenCards />))
    expect(await screen.findByText('我的额度卡册')).toBeTruthy()
    expect(screen.getByText('蓝卡')).toBeTruthy()
    expect(screen.getByText('已领 3 次')).toBeTruthy()
  })

  it('绝版卡盖戳', async () => {
    mockApi.listFreeTokenCards.mockResolvedValue({
      success: true,
      data: {
        cards: [card({ level: 'rainbow', ended: true, endLabel: '2026-11-30' })],
        stats: { total: 1, rainbow: 1, gold: 0, blue: 0, lit: 0, ended: 1 },
      },
    })
    render(wrap(<FreeTokenCards />))
    expect((await screen.findAllByText('绝版')).length).toBeGreaterThan(0)
  })

  it('未登录时整块收起，且不发注定 401 的请求', async () => {
    gate.allow = false
    render(wrap(<FreeTokenCards />))
    await waitFor(() => expect(screen.queryByTestId('free-token-cards')).toBeNull())
    expect(mockApi.listFreeTokenCards).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
