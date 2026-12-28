// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  fiatPaymentMethodLabel,
  fiatRechargeStatusLabel,
  fiatTxSourceLabel,
  fiatTxTypeLabel,
  fiatWithdrawChannelLabel,
  fiatWithdrawStatusLabel,
} from '../src/lib/fiat-labels'
import { pickAvailableFiatPayMethod } from '../src/lib/fiat-recharge-channel'

const root = join(__dirname, '..')
const read = (rel: string) => readFileSync(join(root, rel), 'utf8')

describe('真钱账户界面业务中文标签', () => {
  it('流水来源与类型都有中文，未知值不暴露英文键', () => {
    expect(fiatTxSourceLabel('recharge')).toBe('充值本金到账')
    expect(fiatTxSourceLabel('exchange_zhihui')).toBe('兑换智汇值')
    expect(fiatTxSourceLabel('withdrawal_principal')).toBe('本金原路退回申请')
    expect(fiatTxTypeLabel('exchange')).toBe('兑换智汇值')
    expect(fiatTxTypeLabel('unknown_code')).toBe('账户变动')
    expect(fiatTxSourceLabel('unknown_code')).toBe('账户变动')
  })

  it('充值/提现状态与支付方式全部中文化', () => {
    expect(fiatWithdrawStatusLabel('approved')).toBe('审核通过，待打款')
    expect(fiatWithdrawStatusLabel('failed')).toBe('失败')
    expect(fiatWithdrawStatusLabel('unknown')).toBe('状态处理中')
    expect(fiatRechargeStatusLabel('paid')).toBe('已支付')
    expect(fiatRechargeStatusLabel('pending')).toBe('待支付')
    expect(fiatPaymentMethodLabel('wechat_native')).toBe('微信支付')
    expect(fiatPaymentMethodLabel('usdt_trc20')).toBe('USDT（TRC20）')
    expect(fiatPaymentMethodLabel('unknown')).toBe('原支付渠道')
    expect(fiatWithdrawChannelLabel('original')).toBe('原路退回')
    expect(fiatWithdrawChannelLabel('bank_card')).toBe('银行卡')
    expect(fiatWithdrawChannelLabel('unknown')).toBe('收款渠道')
  })

  it('用户页与后台运营台复用同一标签来源，不再保留第二份映射', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    const adminPage = read('app/(main)/admin/fiat-account/page.tsx')
    const withdrawTab = read('app/(main)/admin/orders/FiatWithdrawalsTab.tsx')
    for (const src of [userPage, adminPage, withdrawTab]) {
      expect(src).toContain("@/lib/fiat-labels")
    }
    expect(userPage).not.toContain('const SOURCE_LABELS')
    expect(userPage).not.toContain('const STATUS_LABELS')
    expect(adminPage).not.toContain('{o.status}')
    expect(adminPage).not.toContain('{t.source}')
    expect(adminPage).not.toContain('UUID')
    expect(withdrawTab).not.toContain('const STATUS_LABELS')
  })

  it('默认微信不可用时自动切到已开通渠道，无可用渠道时不伪装成微信支付', () => {
    const channels = [
      { code: 'wechat', name: '微信支付', available: false },
      { code: 'alipay', name: '支付宝', available: true },
      { code: 'usdt_trc20', name: 'USDT（TRC20）', available: true },
    ]
    expect(pickAvailableFiatPayMethod(channels, 'wechat')).toBe('alipay')
    expect(pickAvailableFiatPayMethod(channels, 'alipay')).toBe('alipay')
    expect(pickAvailableFiatPayMethod(channels, 'usdt_trc20')).toBe('usdt_trc20')
    expect(
      pickAvailableFiatPayMethod(
        channels.map((c) => ({ ...c, available: false })),
        'wechat',
      ),
    ).toBeNull()

    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    expect(userPage).toContain('pickAvailableFiatPayMethod')
    expect(userPage).not.toContain("?? '微信支付'")
    expect(userPage).toContain('当前充值渠道暂未开通')
    expect(userPage).toContain('暂无可用充值渠道')
  })
})