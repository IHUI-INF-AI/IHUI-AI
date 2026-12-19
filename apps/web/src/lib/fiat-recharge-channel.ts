// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

export type FiatPayMethod = 'wechat' | 'alipay' | 'usdt_trc20' | 'usdt_erc20'

export interface FiatRechargeChannelOption {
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