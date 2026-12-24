import { describe, it, expect, vi } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('@tarojs/components', () => ({
  View: (props: Record<string, unknown>) =>
    createElement('div', props, props.children as ReactNode),
  Text: (props: Record<string, unknown>) =>
    createElement('span', props, props.children as ReactNode),
  Button: (props: Record<string, unknown>) =>
    createElement('button', props, props.children as ReactNode),
  ScrollView: (props: Record<string, unknown>) =>
    createElement('div', props, props.children as ReactNode),
}))

vi.mock('@tarojs/taro', () => {
  const Taro = { showLoading: vi.fn(), hideLoading: vi.fn(), navigateTo: vi.fn() }
  return { default: Taro, useDidShow: vi.fn(), ...Taro }
})

vi.mock('@/i18n', () => ({
  useI18n: () => ({ t: (key: string) => key }),
  useTt: () => (key: string, fallback?: string) => fallback ?? key,
}))

vi.mock('@/api', () => ({
  getDeveloperWithdrawalList: vi.fn(async () => ({ list: [], totalAmount: 0 })),
}))

vi.mock('@ihui/api-client', () => ({
  fetchApi: vi.fn(async () => ({ success: true, data: { items: [], total: 0 } })),
}))

vi.mock('@/hooks/use-auth-ready-gate', () => ({
  useAuthReadyGate: () => ({ waitUntilReady: () => () => {} }),
}))

vi.mock('@/components/ThemeRoot', () => {
  const Stub = (props: { children?: ReactNode }) =>
    createElement('div', { 'data-theme-root': '' }, props.children)
  Stub.displayName = 'ThemeRootStub'
  return { default: Stub }
})

vi.mock('@/rn-compat/theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))

import DeveloperWithdrawal from '@/pkg-ai/developer/withdrawal'
import WithdrawalRecordsPage from '@/pkg-shop/wallet/withdrawal-records/index'

describe('小程序原生金额摘要接入统一金额动效', () => {
  it('开发者提现记录页汇总金额用 MoneyNumberText 涉钱档', () => {
    const src = readFileSync(
      resolve(__dirname, '../src/pkg-ai/developer/withdrawal.tsx'),
      'utf8',
    )
    expect(src).toContain("import { MoneyNumberText } from '@ihui/rn-app/components/MoneyNumberText'")
    expect(src).toContain('moneyNumberFormatYuan')
    expect(src).toContain('value={totalAmount}')
    expect(src).toContain('value={totalSuccess}')
    expect(src.match(/tone="money"/g)?.length).toBe(2)
    expect(src).not.toContain("{loading ? '--' : totalAmount}")
    expect(src).not.toContain("{loading ? '--' : totalSuccess}")
    expect(renderToStaticMarkup(createElement(DeveloperWithdrawal))).toContain('--')
  })

  it('提现记录页累计提现与处理中金额用 MoneyNumberText 涉钱档', () => {
    const src = readFileSync(
      resolve(__dirname, '../src/pkg-shop/wallet/withdrawal-records/index.tsx'),
      'utf8',
    )
    expect(src).toContain("import { MoneyNumberText } from '@ihui/rn-app/components/MoneyNumberText'")
    expect(src).toContain('moneyNumberFormatMoney')
    expect(src).toContain('value={summary.totalWithdrawn}')
    expect(src).toContain('value={summary.pendingAmount}')
    expect(src.match(/tone="money"/g)?.length).toBe(2)
    expect(src).not.toContain('formatPriceCny(summary.totalWithdrawn)')
    expect(src).not.toContain('formatPriceCny(summary.pendingAmount)')
    expect(renderToStaticMarkup(createElement(WithdrawalRecordsPage))).toContain(
      'withdrawal-records-hint',
    )
  })
})