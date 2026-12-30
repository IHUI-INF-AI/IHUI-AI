// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 支付相关常量与类型（API / Web 单一真相源）。
 *
 * 改动这里即同时影响 API 链上取证与 Web 钱包支付链接，禁止在两端各留一份副本。
 */

/** 支付渠道大类：法币第三方 / 链上自选 / 交易所直付。 */
export type PaymentChannelKind = 'fiat' | 'crypto' | 'exchange'

/** 平台收款所用的 USDT 代币合约（按网络）。 */
export const USDT_CONTRACT_ADDRESSES = {
  TRC20: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
  ERC20: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
} as const

/** 平台收款所用的 USDC 代币合约（按网络，多币种扩展；以太坊主网 USDC 为 6 位小数）。 */
export const USDC_CONTRACT_ADDRESSES = {
  ERC20: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
  POLYGON: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359',
} as const

/** X Layer（OKX 的以太坊 L2，chainId 196）上的收款代币合约。 */
export const XLAYER_CONTRACT_ADDRESSES = {
  /** 新 USDT（USDT0，OKX 提币 X Layer 网络默认到账的 USDT） */
  USDT0: '0x779Ded0c9e1022225f8E0630b35a9b54bE713736',
  /** 旧 Wrapped USDT（官方正在迁移淘汰，过渡期仍兼容识别） */
  USDT_LEGACY: '0x1e4a5963abfd975d8c9021ce480b42188849d41d',
  /** USDC（X Layer 原生/桥接 USDC，6 位小数） */
  USDC: '0x74b7F16337b8972027F6196A17a631aC6dE26d22',
} as const

/** BNB Smart Chain（chainId 56）上的收款代币合约（USDT / USDC 均为 18 位小数）。 */
export const BSC_CONTRACT_ADDRESSES = {
  USDT: '0x55d398326f99059fF775485246999027B3197955',
  USDC: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
} as const

/** Base（Coinbase L2，chainId 8453）上的原生 USDC 合约（6 位小数）。 */
export const BASE_CONTRACT_ADDRESSES = {
  USDC: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
} as const

/** Arbitrum One（以太坊 L2，chainId 42161）上的原生 USDC 合约（6 位小数）。 */
export const ARBITRUM_CONTRACT_ADDRESSES = {
  USDC: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831',
} as const

/** Optimism（OP Mainnet，chainId 10）与 Avalanche C-Chain（chainId 43114）上的原生 USDC 合约（6 位小数）。 */
export const OPTIMISM_CONTRACT_ADDRESSES = {
  USDC: '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85',
} as const
export const AVALANCHE_CONTRACT_ADDRESSES = {
  USDC: '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E',
} as const

/** BNB Smart Chain 主网 chainId（EIP-681 钱包付款链接使用）。 */
export const BSC_CHAIN_ID = 56

/** Base 主网 chainId（EIP-681 钱包付款链接使用）。 */
export const BASE_CHAIN_ID = 8453

/** Arbitrum One 主网 chainId（EIP-681 钱包付款链接使用）。 */
export const ARBITRUM_CHAIN_ID = 42161

/** Optimism 与 Avalanche C-Chain 主网 chainId（EIP-681 钱包付款链接使用）。 */
export const OPTIMISM_CHAIN_ID = 10
export const AVALANCHE_CHAIN_ID = 43114

/** X Layer 主网 chainId（EIP-681 钱包付款链接使用）。 */
export const XLAYER_CHAIN_ID = 196

/** 支付方式中文标签（API 业务文案与 Web 页面共用，界面不暴露英文方式码）。 */
export const PAYMENT_METHOD_LABELS: Readonly<Record<string, string>> = {
  alipay: '支付宝',
  wechat: '微信支付',
  wechat_native: '微信支付',
  wechat_android: '微信支付',
  usdt: 'USDT',
  usdt_trc20: 'USDT（TRC20）',
  usdt_erc20: 'USDT（ERC20）',
  usdc_erc20: 'USDC（ERC20）',
  usdc_polygon: 'USDC（Polygon）',
  usdt_xlayer: 'USDT（X Layer）',
  usdc_xlayer: 'USDC（X Layer）',
  usdt_bsc: 'USDT（BNB Chain）',
  usdc_bsc: 'USDC（BNB Chain）',
  usdc_base: 'USDC（Base）',
  usdc_arbitrum: 'USDC（Arbitrum）',
  usdc_optimism: 'USDC（Optimism）',
  usdc_avalanche: 'USDC（Avalanche）',
  bank_card: '银行卡',
  paypal: 'PayPal',
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
