// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 交易所钱包直付适配层骨架（币安支付 / 欧易支付）：
 * 未配置商户凭据、或协议尚未接通时，渠道必须自动隐藏（不返回条目），
 * 页面不会出现点进去不能用的假按钮。
 */
import { describe, it, expect, afterEach } from 'vitest'
import {
  listExchangePayAdapters,
  getExchangePayAdapter,
  listAvailableExchangeChannels,
} from '../src/services/payment-exchange-adapters.js'

const TOUCHED_ENV = [
  'BINANCE_PAY_API_KEY',
  'BINANCE_PAY_API_SECRET',
  'BINANCE_PAY_CERTIFICATE_SN',
  'OKX_PAY_MERCHANT_ID',
  'OKX_PAY_API_KEY',
  'OKX_PAY_API_SECRET',
]
const saved = Object.fromEntries(TOUCHED_ENV.map((k) => [k, process.env[k]]))

afterEach(() => {
  for (const k of TOUCHED_ENV) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
})

describe('交易所钱包直付适配层（骨架）', () => {
  it('币安支付 / 欧易支付都已登记，且声明了各自的商户凭据 env', () => {
    const adapters = listExchangePayAdapters()
    expect(adapters.map((a) => a.code)).toEqual(['binance_pay', 'okx_pay'])
    expect(getExchangePayAdapter('binance_pay')?.requiredEnv).toContain('BINANCE_PAY_API_KEY')
    expect(getExchangePayAdapter('okx_pay')?.requiredEnv).toContain('OKX_PAY_MERCHANT_ID')
  })

  it('未配置凭据 ⇒ 不可用且不进渠道清单（自动隐藏）', () => {
    for (const k of TOUCHED_ENV) delete process.env[k]
    for (const a of listExchangePayAdapters()) {
      expect(a.isConfigured()).toBe(false)
      expect(a.isAvailable()).toBe(false)
      expect(a.toChannelDescriptor()).toBeNull()
    }
    expect(listAvailableExchangeChannels()).toEqual([])
  })

  it('即便凭据填齐，协议未接通前仍不可用（不出假按钮）', () => {
    process.env.BINANCE_PAY_API_KEY = 'k'
    process.env.BINANCE_PAY_API_SECRET = 's'
    process.env.BINANCE_PAY_CERTIFICATE_SN = 'sn'
    process.env.OKX_PAY_MERCHANT_ID = 'm'
    process.env.OKX_PAY_API_KEY = 'k'
    process.env.OKX_PAY_API_SECRET = 's'
    for (const a of listExchangePayAdapters()) {
      expect(a.isConfigured()).toBe(true)
      expect(a.isAvailable()).toBe(false)
      expect(a.toChannelDescriptor()).toBeNull()
    }
    expect(listAvailableExchangeChannels()).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
