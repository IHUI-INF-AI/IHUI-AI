// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 交易所钱包直付适配层骨架（币安支付 / 欧易支付）。
 *
 * 边界（写死，不许绕）：
 * - 只接官方商户接口（Binance Pay Merchant API / OKX 商户支付），绝不索要用户交易所账号、
 *   密码或 API Key，也不做代提币自动化。
 * - 凭据未配置或协议未接通 ⇒ isAvailable() === false ⇒ 渠道不进入渠道清单（自动隐藏，fail-closed），
 *   页面不会出现点进去不能用的按钮。
 * - 本文件只负责「登记 + 配置探针 + 出渠道条目」；币安支付的签名/请求体构造/响应解析已收口在
 *   payment-binance-pay-protocol.ts（单一真相源，见配套单测），企业 KYB 商户凭据到位后再由本文件接入执行体。
 */
import type { PaymentChannelDescriptor } from './payment-channels.js'

export type ExchangePayCode = 'binance_pay' | 'okx_pay'

export interface ExchangePayAdapter {
  code: ExchangePayCode
  name: string
  /** 商户凭据环境变量名（全部配置才算凭据齐全） */
  requiredEnv: readonly string[]
  /** 凭据是否齐全（只表示配置齐了，不代表协议已接通） */
  isConfigured(): boolean
  /** 是否已具备真实收款能力（协议接通 + 凭据齐全）；骨架阶段恒 false */
  isAvailable(): boolean
  /** 进入渠道清单的条目；不可用时返回 null（自动隐藏） */
  toChannelDescriptor(): PaymentChannelDescriptor | null
}

function hasEnv(names: readonly string[]): boolean {
  return names.every((name) => {
    const value = process.env[name]
    return typeof value === 'string' && value.trim().length > 0
  })
}

const BINANCE_PAY_REQUIRED_ENV = [
  'BINANCE_PAY_API_KEY',
  'BINANCE_PAY_API_SECRET',
  'BINANCE_PAY_CERTIFICATE_SN',
] as const

const OKX_PAY_REQUIRED_ENV = ['OKX_PAY_MERCHANT_ID', 'OKX_PAY_API_KEY', 'OKX_PAY_API_SECRET'] as const

function makeAdapter(
  code: ExchangePayCode,
  name: string,
  requiredEnv: readonly string[],
  ready: boolean,
): ExchangePayAdapter {
  const isConfigured = () => hasEnv(requiredEnv)
  const isAvailable = () => ready && isConfigured()
  return {
    code,
    name,
    requiredEnv,
    isConfigured,
    isAvailable,
    toChannelDescriptor(): PaymentChannelDescriptor | null {
      if (!isAvailable()) return null
      return {
        code,
        name,
        kind: 'exchange',
        available: true,
        note: `在${name} App 内直接付款（官方商户接口），确认后进入真钱账户本金`,
      }
    },
  }
}

const adapters: readonly ExchangePayAdapter[] = [
  // 协议对接完成前置 ready=false：即便有人把凭据填进 env 也不会在页面上出现「能用」的假按钮。
  makeAdapter('binance_pay', '币安支付', BINANCE_PAY_REQUIRED_ENV, false),
  makeAdapter('okx_pay', '欧易支付', OKX_PAY_REQUIRED_ENV, false),
]

export function listExchangePayAdapters(): readonly ExchangePayAdapter[] {
  return adapters
}

export function getExchangePayAdapter(code: ExchangePayCode): ExchangePayAdapter | undefined {
  return adapters.find((adapter) => adapter.code === code)
}

/** 可进入充值渠道清单的交易所渠道：未配置或协议未接通一律不返回（自动隐藏）。 */
export function listAvailableExchangeChannels(): PaymentChannelDescriptor[] {
  return adapters
    .map((adapter) => adapter.toChannelDescriptor())
    .filter((item): item is PaymentChannelDescriptor => item !== null)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
