// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 充值渠道选择与智能推荐（Web 页面与 API 推荐端点共用的单一真相源）。
 */

export type FiatPayMethod =
  | 'wechat'
  | 'alipay'
  | 'usdt_trc20'
  | 'usdt_erc20'
  | 'usdc_erc20'
  | 'usdc_polygon'
  | 'usdt_xlayer'
  | 'usdc_xlayer'
  | 'usdt_bsc'
  | 'usdc_bsc'
  | 'usdc_base'
  | 'usdc_arbitrum'
  | 'usdc_optimism'
  | 'usdc_avalanche'

interface FiatRechargeChannelOption {
  code: string
  name: string
  available: boolean
  note?: string
}

const FIAT_PAY_METHODS: ReadonlySet<string> = new Set([
  'wechat',
  'alipay',
  'usdt_trc20',
  'usdt_erc20',
  'usdc_erc20',
  'usdc_polygon',
  'usdt_xlayer',
  'usdc_xlayer',
  'usdt_bsc',
  'usdc_bsc',
  'usdc_base',
  'usdc_arbitrum',
  'usdc_optimism',
  'usdc_avalanche',
])

function isFiatPayMethod(code: string): code is FiatPayMethod {
  return FIAT_PAY_METHODS.has(code)
}

/**
 * 选择当前可用的充值渠道：原选择仍可用则保持不动；否则自动切到第一个已开通渠道。
 * 全部渠道未开通时返回 null，页面据此禁用充值按钮并提示，避免向未开通渠道下单。
 */
export function pickAvailableFiatPayMethod(
  channels: ReadonlyArray<FiatRechargeChannelOption>,
  current: FiatPayMethod,
): FiatPayMethod | null {
  const currentAvailable = channels.some((item) => item.code === current && item.available)
  if (currentAvailable) return current
  const first = channels.find((item) => item.available && isFiatPayMethod(item.code))
  return first && isFiatPayMethod(first.code) ? first.code : null
}

export interface FiatPayRecommendation {
  code: FiatPayMethod
  name: string
  reason: string
}

/**
 * 智能推荐充值渠道（确定性规则，纯函数不调大模型）：
 * 1. 法币渠道已开通优先（实时到账、无链上手续费），微信与支付宝等价，谁开通用谁；
 * 2. 无法币渠道时走链上：USDT(TRC20) 优先于 ERC20（手续费更低、确认更快）；
 * 3. 全部未开通返回 null（页面据此禁用下单并提示，不推荐不可用渠道）。
 */
export function recommendFiatPayMethod(
  channels: ReadonlyArray<FiatRechargeChannelOption>,
): FiatPayRecommendation | null {
  const available = channels.filter(
    (item): item is FiatRechargeChannelOption & { code: FiatPayMethod } =>
      item.available && isFiatPayMethod(item.code),
  )
  const fiat = available.find((item) => item.code === 'wechat' || item.code === 'alipay')
  if (fiat) {
    return { code: fiat.code, name: fiat.name, reason: '法币渠道实时到账，无链上手续费' }
  }
  const trc20 = available.find((item) => item.code === 'usdt_trc20')
  if (trc20) {
    return { code: trc20.code, name: trc20.name, reason: '链上渠道中手续费更低、到账更快' }
  }
  const erc20 = available.find((item) => item.code === 'usdt_erc20')
  if (erc20) {
    return { code: erc20.code, name: erc20.name, reason: '当前唯一可用的链上渠道' }
  }
  const erc20Usdc = available.find((item) => item.code === 'usdc_erc20')
  if (erc20Usdc) {
    return { code: erc20Usdc.code, name: erc20Usdc.name, reason: '当前唯一可用的链上渠道' }
  }
  const usdc = available.find((item) => item.code === 'usdc_polygon')
  if (usdc) {
    return { code: usdc.code, name: usdc.name, reason: '当前唯一可用的链上渠道' }
  }
  const xlayerUsdt = available.find((item) => item.code === 'usdt_xlayer')
  if (xlayerUsdt) {
    return { code: xlayerUsdt.code, name: xlayerUsdt.name, reason: '当前唯一可用的链上渠道' }
  }
  const xlayerUsdc = available.find((item) => item.code === 'usdc_xlayer')
  if (xlayerUsdc) {
    return { code: xlayerUsdc.code, name: xlayerUsdc.name, reason: '当前唯一可用的链上渠道' }
  }
  const bscUsdt = available.find((item) => item.code === 'usdt_bsc')
  if (bscUsdt) {
    return { code: bscUsdt.code, name: bscUsdt.name, reason: '当前唯一可用的链上渠道' }
  }
  const bscUsdc = available.find((item) => item.code === 'usdc_bsc')
  if (bscUsdc) {
    return { code: bscUsdc.code, name: bscUsdc.name, reason: '当前唯一可用的链上渠道' }
  }
  const baseUsdc = available.find((item) => item.code === 'usdc_base')
  if (baseUsdc) {
    return { code: baseUsdc.code, name: baseUsdc.name, reason: '当前唯一可用的链上渠道' }
  }
  const arbitrumUsdc = available.find((item) => item.code === 'usdc_arbitrum')
  if (arbitrumUsdc) {
    return { code: arbitrumUsdc.code, name: arbitrumUsdc.name, reason: '当前唯一可用的链上渠道' }
  }
  const optimismUsdc = available.find((item) => item.code === 'usdc_optimism')
  if (optimismUsdc) {
    return { code: optimismUsdc.code, name: optimismUsdc.name, reason: '当前唯一可用的链上渠道' }
  }
  const avalancheUsdc = available.find((item) => item.code === 'usdc_avalanche')
  if (avalancheUsdc) {
    return { code: avalancheUsdc.code, name: avalancheUsdc.name, reason: '当前唯一可用的链上渠道' }
  }
  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
