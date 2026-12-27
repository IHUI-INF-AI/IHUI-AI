// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildTopupOrderPath,
  isTopupPaymentReady,
  isValidTopupAmount,
  parseTopupAmount,
  sanitizeTopupAmountInput,
} from '../topup.js'
import { TOPUP_MAX_YUAN, TOPUP_MIN_YUAN } from '../../constants/topup.js'

describe('充值跨端纯逻辑唯一出口(Web TopupTab / RN 统一购买屏共用)', () => {
  it('金额输入只保留整数元数字', () => {
    expect(sanitizeTopupAmountInput('1a0.5')).toBe('105')
    expect(sanitizeTopupAmountInput('-200')).toBe('200')
    expect(sanitizeTopupAmountInput('')).toBe('')
    expect(parseTopupAmount('abc')).toBe(0)
    expect(parseTopupAmount('0100')).toBe(100)
  })

  it('金额校验按共享上下界闭区间判定', () => {
    expect(isValidTopupAmount(TOPUP_MIN_YUAN)).toBe(true)
    expect(isValidTopupAmount(TOPUP_MAX_YUAN)).toBe(true)
    expect(isValidTopupAmount(TOPUP_MIN_YUAN - 1)).toBe(false)
    expect(isValidTopupAmount(TOPUP_MAX_YUAN + 1)).toBe(false)
    expect(isValidTopupAmount(Number.NaN)).toBe(false)
    expect(isValidTopupAmount(0)).toBe(false)
  })

  it('微信下单金额转分，支付宝保持元，文案统一编码', () => {
    expect(buildTopupOrderPath('wechat', 99, '账户充值')).toBe(
      '/api/payments/wechat/native?amount=9900&orderType=2&description=%E8%B4%A6%E6%88%B7%E5%85%85%E5%80%BC',
    )
    expect(buildTopupOrderPath('alipay', 99, '账户充值')).toBe(
      '/api/payments/alipay/create?amount=99&orderType=2&subject=%E8%B4%A6%E6%88%B7%E5%85%85%E5%80%BC',
    )
  })

  it('支付凭据可用性：mock/空凭据一律不可支付', () => {
    expect(isTopupPaymentReady({ codeUrl: 'weixin://x' })).toBe(true)
    expect(isTopupPaymentReady({ payUrl: 'https://pay' })).toBe(true)
    expect(isTopupPaymentReady({ codeUrl: 'weixin://x', mock: true })).toBe(false)
    expect(isTopupPaymentReady({ codeUrl: '  ' })).toBe(false)
    expect(isTopupPaymentReady(null)).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
