// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-free-tokens-rn-test-20261222

import { createElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, waitFor } from '@testing-library/react'
import type { FreeTokenOffer } from '@ihui/api-client'
import { NewsFreeTokensBoard } from '../src/features/news/NewsFreeTokensBoard'
import zhCN from '../../i18n/messages/mobile-rn/zh-CN.json'
import {
  groupFreeTokenOffers,
  formatFreeTokenYuan,
} from '../src/features/news/news-free-tokens-utils'

const dict = zhCN as Record<string, unknown>
const t = (key: string, params?: Record<string, string | number>): string => {
  let cur: unknown = dict
  for (const part of key.split('.')) {
    cur = cur && typeof cur === 'object' ? (cur as Record<string, unknown>)[part] : undefined
  }
  const raw = typeof cur === 'string' ? cur : key
  if (!params) return raw
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`))
}

const apiMocks = vi.hoisted(() => ({
  listFreeTokenOffers: vi.fn(),
  claimFreeTokenOffer: vi.fn(),
  revokeFreeTokenClaim: vi.fn(),
  getFreeTokenSummary: vi.fn(),
  listFreeTokenCards: vi.fn(),
  createFreeTokenReport: vi.fn(),
  startFreeTokenAgentClaim: vi.fn(),
  getFreeTokenAgentClaimRun: vi.fn(),
  resumeFreeTokenAgentClaim: vi.fn(),
}))

vi.mock('@ihui/api-client', () => apiMocks)

vi.mock('@ihui/ui-native', () => ({
  Button: (p: { children?: ReactNode; onPress?: () => void; disabled?: boolean }) =>
    createElement('button', { onClick: p.onPress, disabled: p.disabled }, p.children),
  OptionChip: (p: { label: string; onPress?: () => void }) =>
    createElement('button', { onClick: p.onPress }, p.label),
  Input: (p: { value?: string; placeholder?: string; onChangeText?: (value: string) => void }) =>
    createElement('input', {
      value: p.value,
      placeholder: p.placeholder,
      onChange: (event: { target: { value: string } }) => p.onChangeText?.(event.target.value),
    }),
  Tappable: (p: { children?: ReactNode; onPress?: () => void }) =>
    createElement('button', { onClick: p.onPress }, p.children),
  Refreshable: () => null,
  PressScale: (p: { children?: ReactNode; onPress?: () => void }) =>
    createElement('button', { onClick: p.onPress }, p.children),
  useReduceMotionEnabled: () => true,
  useDialogMaxHeightStyle: () => ({}),
  DIALOG_HEIGHT_RATIOS: {
    stats: 0.45,
    standard: 0.7,
    articleComment: 0.72,
    businessForm: 0.78,
    tall: 0.8,
    extraTall: 0.85,
    nearFull: 0.88,
  },
  badgeBox: {},
  badgeTextStyle: {},
  AppModal: (p: { visible?: boolean; children?: ReactNode }) =>
    p.visible ? createElement('div', { 'data-modal': 'true' }, p.children) : null,
  Loading: () => null,
  cardSurface: () => ({}),
  buttonForeground: () => '#111111',
  openExternal: vi.fn(),
}))

vi.mock('react-native', () => ({
  Platform: {
    OS: 'ios',
    select: (choices: Record<string, string>) => choices.default ?? choices.ios ?? '',
  },
  useWindowDimensions: () => ({ width: 390, height: 844, scale: 2, fontScale: 1 }),
  ActivityIndicator: () => createElement('span', null, '…'),
  View: (p: { children?: ReactNode }) => createElement('div', null, p.children),
  Text: (p: { children?: ReactNode }) => createElement('span', null, p.children),
  ScrollView: (p: { children?: ReactNode }) => createElement('div', null, p.children),
  Modal: (p: { visible?: boolean; children?: ReactNode }) =>
    p.visible ? createElement('div', { 'data-modal': 'true' }, p.children) : null,
  StyleSheet: { create: (styles: unknown) => styles },
  Animated: {
    Value: class {
      setValue() {}
      interpolate() {
        return 0
      }
    },
    View: (p: { children?: ReactNode }) => createElement('div', null, p.children),
    timing: () => ({ start: () => ({ stop() {} }) }),
    loop: () => ({ start() {}, stop() {} }),
    sequence: () => ({ start() {} }),
  },
  Easing: {
    inOut: (f: unknown) => f,
    ease: (v: number) => v,
    out: (f: unknown) => f,
    quad: (v: number) => v,
  },
}))

beforeEach(() => {
  vi.clearAllMocks()
  apiMocks.listFreeTokenCards.mockResolvedValue({
    success: true,
    data: {
      cards: [],
      stats: { total: 0, rainbow: 0, gold: 0, blue: 0, lit: 0, ended: 0 },
    },
  })
})

const offer: FreeTokenOffer = {
  id: 'offer-1',
  provider: '硅基流动',
  title: '新用户送 20 元额度',
  cadence: 'daily',
  category: 'api',
  amountText: '注册即送',
  amountCents: 2000,
  amountBasis: null,
  howToClaim: '注册并完成实名认证',
  whereUsable: null,
  threshold: '新用户',
  validUntil: null,
  deadline: '2026-12-31T00:00:00Z',
  claimUrl: 'https://example.com/claim',
  claimMode: null,
  deepLink: null,
  downloadUrl: null,
  verifyStatus: 'verified',
  verifyUrl: null,
  quote: '官方原话：注册即送额度',
  status: 'active',
  baseLevel: 'paper',
  endedAt: null,
  verifiedAt: '2026-12-20T00:00:00Z',
  claimed: false,
  cardLevel: 'paper',
  streakCount: 0,
}

const summary = {
  todayCents: 2000,
  unpricedCount: 0,
  activeCount: 1,
  myMonthCents: 0,
  nextRefreshAt: '2026-12-22T08:00:00Z',
  serverNow: '2026-12-22T00:00:00Z',
}

describe('RN Token 羊毛：分组与展示', () => {
  it('在架条目按节奏分组，已结束条目单独保留，非法筛选不串组', () => {
    const ended = { ...offer, id: 'offer-2', status: 'ended', title: '已结束活动' }
    const grouped = groupFreeTokenOffers([offer, ended], 'all')
    expect(grouped.active.map((group) => [group.cadence, group.items.length])).toEqual([
      ['daily', 1],
    ])
    expect(grouped.ended.map((item) => item.id)).toEqual(['offer-2'])
    expect(groupFreeTokenOffers([offer], 'monthly')).toEqual({ active: [], ended: [] })
    expect(formatFreeTokenYuan(2000)).toBe('20')
    expect(formatFreeTokenYuan(1250)).toBe('12.5')
  })

  it('展示汇总与羊毛卡片，可标记已领并提交提报线索', async () => {
    apiMocks.listFreeTokenOffers.mockResolvedValue({
      success: true,
      data: { offers: [offer], groups: {}, summary },
    })
    apiMocks.claimFreeTokenOffer.mockResolvedValue({
      success: true,
      data: {
        claimed: true,
        alreadyClaimed: false,
        amountCents: 2000,
        cardLevel: 'lit',
        streakCount: 1,
      },
    })
    apiMocks.getFreeTokenSummary.mockResolvedValue({
      success: true,
      data: { ...summary, myMonthCents: 2000 },
    })
    apiMocks.createFreeTokenReport.mockResolvedValue({
      success: true,
      data: {
        id: 'report-1',
        status: 'pending',
        message: '已收到提报，审核后告诉你结果',
        createdAt: '2026-12-22T00:00:00Z',
      },
    })
    apiMocks.listFreeTokenCards.mockResolvedValue({
      success: true,
      data: {
        cards: [
          {
            id: 'card-1',
            offerId: 'offer-1',
            provider: '硅基流动',
            title: '新用户送 20 元额度',
            cadence: 'daily',
            amountCents: 2000,
            amountText: null,
            claimUrl: null,
            level: 'rainbow',
            streakCount: 3,
            firstLitAt: '2026-12-01T00:00:00Z',
            lastLitAt: '2026-12-22T00:00:00Z',
            ended: false,
            endedAt: null,
            endLabel: null,
            sortKey: 1,
          },
          {
            id: 'card-2',
            offerId: 'offer-old',
            provider: '旧厂商',
            title: '已结束的月度额度',
            cadence: 'monthly',
            amountCents: 0,
            amountText: '每月 100 万 tokens',
            claimUrl: null,
            level: 'paper',
            streakCount: 1,
            firstLitAt: '2026-11-01T00:00:00Z',
            lastLitAt: '2026-11-01T00:00:00Z',
            ended: true,
            endedAt: '2026-12-01T00:00:00Z',
            endLabel: '已结束',
            sortKey: 2,
          },
        ],
        stats: { total: 2, rainbow: 1, gold: 0, blue: 0, lit: 0, ended: 1 },
      },
    })

    const { container, getByPlaceholderText } = render(createElement(NewsFreeTokensBoard, { t }))
    await waitFor(() => expect(container.textContent || '').toContain('新用户送 20 元额度'))
    const text = container.textContent || ''
    expect(text).toContain('今日可领')
    expect(text).toContain('¥20')
    expect(text).toContain('约 ¥20')
    expect(text).toContain('已核实')
    expect(text).toContain('领取方式：注册并完成实名认证')

    await waitFor(() => expect(container.textContent || '').toContain('我的额度卡册'))
    expect(container.textContent || '').toContain('共 2 张')
    expect(container.textContent || '').toContain('闪 1')
    expect(container.textContent || '').toContain('绝版 1')
    expect(container.textContent || '').toContain('已领 3 次')
    expect(container.textContent || '').toContain('每月 100 万 tokens')
    expect(container.textContent || '').toContain('闪卡')
    expect(apiMocks.listFreeTokenCards).toHaveBeenCalledTimes(1)

    const claimBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '标记为已领',
    )
    expect(claimBtn).toBeTruthy()
    fireEvent.click(claimBtn as Element)
    await waitFor(() => expect(apiMocks.claimFreeTokenOffer).toHaveBeenCalledWith('offer-1'))
    await waitFor(() => expect(container.textContent || '').toContain('撤销已领'))
    await waitFor(() =>
      expect(apiMocks.listFreeTokenCards.mock.calls.length).toBeGreaterThanOrEqual(2),
    )

    const reportBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '提报羊毛',
    )
    expect(reportBtn).toBeTruthy()
    fireEvent.click(reportBtn as Element)
    fireEvent.change(getByPlaceholderText('活动官方链接（必填）'), {
      target: { value: 'https://example.com/new-offer' },
    })
    const submitBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '提交提报',
    )
    expect(submitBtn).toBeTruthy()
    fireEvent.click(submitBtn as Element)
    await waitFor(() =>
      expect(apiMocks.createFreeTokenReport).toHaveBeenCalledWith({
        url: 'https://example.com/new-offer',
        note: undefined,
        providerHint: undefined,
      }),
    )
    await waitFor(() =>
      expect(container.textContent || '').toContain('已收到提报，审核后告诉你结果'),
    )
  })

  it('有代领配方时显示「让 AI 帮我领」，遇到登录停点可通知继续', async () => {
    const agentOffer: FreeTokenOffer = {
      ...offer,
      id: 'offer-agent',
      agentClaim: { available: true, capability: 'AI 会打开官网并点到领取按钮' },
    }
    apiMocks.listFreeTokenOffers.mockResolvedValue({
      success: true,
      data: { offers: [agentOffer], groups: {}, summary },
    })
    apiMocks.startFreeTokenAgentClaim.mockResolvedValue({
      success: true,
      data: { runId: 'run-1', recipeKey: 'demo', level: 'guided', capability: '带你到登录页' },
    })
    apiMocks.getFreeTokenAgentClaimRun.mockResolvedValue({
      success: true,
      data: {
        id: 'run-1',
        offerId: 'offer-agent',
        recipeKey: 'demo',
        status: 'needs_login',
        stepIndex: 1,
        stepTotal: 3,
        stepLabel: '打开登录页',
        needsHumanReason: '请在弹出的窗口里扫码登录',
        error: null,
        finishedAt: null,
        createdAt: '2026-12-22T00:00:00Z',
        resumeRequestedAt: null,
        capability: '带你到登录页',
        successHint: null,
        loginHint: null,
        logs: [{ step: 1, label: '打开官网', ok: true }],
        claim: null,
      },
    })
    apiMocks.resumeFreeTokenAgentClaim.mockResolvedValue({ success: true, data: { resumed: true } })

    const { container } = render(createElement(NewsFreeTokensBoard, { t }))
    await waitFor(() => expect(container.textContent || '').toContain('新用户送 20 元额度'))
    const agentBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '让 AI 帮我领',
    )
    expect(agentBtn).toBeTruthy()
    fireEvent.click(agentBtn as Element)
    await waitFor(() =>
      expect(apiMocks.startFreeTokenAgentClaim).toHaveBeenCalledWith('offer-agent'),
    )
    await waitFor(() => expect(container.textContent || '').toContain('需要你先登录'))
    expect(container.textContent || '').toContain('请在弹出的窗口里扫码登录')
    expect(container.textContent || '').toContain('关掉这个面板不影响它继续跑')
    const resumeBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '我已经处理好了，继续',
    )
    expect(resumeBtn).toBeTruthy()
    fireEvent.click(resumeBtn as Element)
    await waitFor(() => expect(apiMocks.resumeFreeTokenAgentClaim).toHaveBeenCalledWith('run-1'))
    await waitFor(() => expect(container.textContent || '').toContain('已通知它继续'))
  })

  it('代领成功后就地回写已领并刷新汇总', async () => {
    const agentOffer: FreeTokenOffer = {
      ...offer,
      id: 'offer-agent-2',
      agentClaim: { available: true },
    }
    apiMocks.listFreeTokenOffers.mockResolvedValue({
      success: true,
      data: { offers: [agentOffer], groups: {}, summary },
    })
    apiMocks.startFreeTokenAgentClaim.mockResolvedValue({
      success: true,
      data: { runId: 'run-2', recipeKey: 'demo', level: 'auto', capability: 'AI 全程代点' },
    })
    apiMocks.getFreeTokenAgentClaimRun.mockResolvedValue({
      success: true,
      data: {
        id: 'run-2',
        offerId: 'offer-agent-2',
        recipeKey: 'demo',
        status: 'succeeded',
        stepIndex: 3,
        stepTotal: 3,
        stepLabel: '领取成功',
        needsHumanReason: null,
        error: null,
        finishedAt: '2026-12-22T00:01:00Z',
        createdAt: '2026-12-22T00:00:00Z',
        resumeRequestedAt: null,
        capability: 'AI 全程代点',
        successHint: '已替你点过领取按钮',
        loginHint: null,
        logs: [{ step: 3, label: '领取成功', ok: true }],
        claim: { cardLevel: 'lit', streakCount: 1, amountCents: 2000 },
      },
    })
    apiMocks.getFreeTokenSummary.mockResolvedValue({
      success: true,
      data: { ...summary, myMonthCents: 2000 },
    })

    const { container } = render(createElement(NewsFreeTokensBoard, { t }))
    await waitFor(() => expect(container.textContent || '').toContain('新用户送 20 元额度'))
    const agentBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '让 AI 帮我领',
    )
    expect(agentBtn).toBeTruthy()
    fireEvent.click(agentBtn as Element)
    await waitFor(() => expect(container.textContent || '').toContain('领好了，已记进你的卡册'))
    await waitFor(() => expect(apiMocks.getFreeTokenSummary).toHaveBeenCalled())
    expect(container.textContent || '').toContain('撤销已领')
    expect(container.textContent || '').not.toContain('让 AI 帮我领')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
