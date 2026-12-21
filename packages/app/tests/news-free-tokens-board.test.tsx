// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-free-tokens-rn-test-20261222

import { createElement, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, waitFor } from '@testing-library/react'
import type { FreeTokenOffer } from '@ihui/api-client'
import { NewsFreeTokensBoard } from '../src/features/news/NewsFreeTokensBoard'
import {
  groupFreeTokenOffers,
  formatFreeTokenYuan,
} from '../src/features/news/news-free-tokens-utils'

const apiMocks = vi.hoisted(() => ({
  listFreeTokenOffers: vi.fn(),
  claimFreeTokenOffer: vi.fn(),
  revokeFreeTokenClaim: vi.fn(),
  getFreeTokenSummary: vi.fn(),
  createFreeTokenReport: vi.fn(),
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
  cardSurface: () => ({}),
  buttonForeground: () => '#111111',
  openExternal: vi.fn(),
}))

vi.mock('react-native', () => ({
  ActivityIndicator: () => createElement('span', null, '…'),
  View: (p: { children?: ReactNode }) => createElement('div', null, p.children),
  Text: (p: { children?: ReactNode }) => createElement('span', null, p.children),
  ScrollView: (p: { children?: ReactNode }) => createElement('div', null, p.children),
  StyleSheet: { create: (styles: unknown) => styles },
}))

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

    const { container, getByPlaceholderText } = render(createElement(NewsFreeTokensBoard))
    await waitFor(() => expect(container.textContent || '').toContain('新用户送 20 元额度'))
    const text = container.textContent || ''
    expect(text).toContain('今日可领')
    expect(text).toContain('¥20')
    expect(text).toContain('约 ¥20')
    expect(text).toContain('已核实')
    expect(text).toContain('领取方式：注册并完成实名认证')

    const claimBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '标记为已领',
    )
    expect(claimBtn).toBeTruthy()
    fireEvent.click(claimBtn as Element)
    await waitFor(() => expect(apiMocks.claimFreeTokenOffer).toHaveBeenCalledWith('offer-1'))
    await waitFor(() => expect(container.textContent || '').toContain('撤销已领'))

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
})
