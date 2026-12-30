// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 非托管钱包直付链接（EIP-681）。
 *
 * 只构造「用户自己的钱包签名付款」的标准链接：点击后钱包自动带入 USDT 合约、
 * 收款地址与金额，平台不接触私钥、不托管资产。TRON（TRC20）钱包普遍只认裸地址，
 * 不发明各家私有 deep link，避免把用户引到打不开的链接。
 */
import {
  ARBITRUM_CHAIN_ID,
  ARBITRUM_CONTRACT_ADDRESSES,
  AVALANCHE_CHAIN_ID,
  AVALANCHE_CONTRACT_ADDRESSES,
  BASE_CHAIN_ID,
  BASE_CONTRACT_ADDRESSES,
  BSC_CHAIN_ID,
  BSC_CONTRACT_ADDRESSES,
  OPTIMISM_CHAIN_ID,
  OPTIMISM_CONTRACT_ADDRESSES,
  USDC_CONTRACT_ADDRESSES,
  USDT_CONTRACT_ADDRESSES,
  XLAYER_CHAIN_ID,
  XLAYER_CONTRACT_ADDRESSES,
} from '@ihui/shared/constants/payment'

/** 以太坊主网 USDT（ERC20）合约地址（单一真相源 @ihui/shared/constants/payment）。 */
export const ETHEREUM_USDT_CONTRACT = USDT_CONTRACT_ADDRESSES.ERC20

/** 以太坊主网 USDC（ERC20）合约地址（单一真相源 @ihui/shared/constants/payment）。 */
export const ERC20_USDC_CONTRACT = USDC_CONTRACT_ADDRESSES.ERC20

/** Polygon PoS 网络 USDC 合约地址（单一真相源 @ihui/shared/constants/payment）。 */
export const POLYGON_USDC_CONTRACT = USDC_CONTRACT_ADDRESSES.POLYGON

/** X Layer（chainId 196）上的 USDT（USDT0）与 USDC 合约地址。 */
export const XLAYER_USDT_CONTRACT = XLAYER_CONTRACT_ADDRESSES.USDT0
export const XLAYER_USDC_CONTRACT = XLAYER_CONTRACT_ADDRESSES.USDC

/** BNB Smart Chain（chainId 56）上的 USDT / USDC 合约地址（均为 18 位小数）。 */
export const BSC_USDT_CONTRACT = BSC_CONTRACT_ADDRESSES.USDT
export const BSC_USDC_CONTRACT = BSC_CONTRACT_ADDRESSES.USDC

/** Base（chainId 8453）与 Arbitrum One（chainId 42161）上原生 USDC（6 位小数）。 */
export const BASE_USDC_CONTRACT = BASE_CONTRACT_ADDRESSES.USDC
export const ARBITRUM_USDC_CONTRACT = ARBITRUM_CONTRACT_ADDRESSES.USDC
export const OPTIMISM_USDC_CONTRACT = OPTIMISM_CONTRACT_ADDRESSES.USDC
export const AVALANCHE_USDC_CONTRACT = AVALANCHE_CONTRACT_ADDRESSES.USDC

/**
 * 代币数量 → 指定精度最小单位整数字符串（纯字符串换算，避免浮点尾差）。
 * 注意：BNB Chain 上的 USDT/USDC 为 18 位小数，与以太坊/Polygon/X Layer 的 6 位不同。
 */
export function usdtAmountToUnits(amount: string | number, decimals: number): string {
  const raw = typeof amount === 'number' ? amount.toFixed(decimals) : amount.trim()
  const negative = raw.startsWith('-')
  const body = negative ? raw.slice(1) : raw
  const [wholeRaw = '0', fracRaw = ''] = body.split('.')
  const whole = wholeRaw.replace(/\D/g, '').replace(/^0+(?=\d)/, '') || '0'
  const frac = (fracRaw.replace(/\D/g, '') + '0'.repeat(decimals)).slice(0, decimals)
  const unit = 10n ** BigInt(decimals)
  const value = BigInt(whole) * unit + BigInt(frac || '0')
  return (negative ? '-' : '') + value.toString()
}

/** USDT（6 位小数）→ 最小单位整数字符串（兼容既有调用方）。 */
export function usdtAmountToMicroUnits(amount: string | number): string {
  return usdtAmountToUnits(amount, 6)
}

/**
 * EIP-681 的 ERC20 `transfer` 链接：
 * `ethereum:<USDT合约>@1/transfer?address=<收款地址>&uint256=<金额最小单位>`
 */
export function buildErc20UsdtPayUri(to: string, amountUsdt: string | number): string {
  return `ethereum:${ETHEREUM_USDT_CONTRACT}@1/transfer?address=${to}&uint256=${usdtAmountToMicroUnits(amountUsdt)}`
}

/** 以太坊主网 USDC（ERC20，chainId=1，6 位小数）的 EIP-681 `transfer` 链接。 */
export function buildErc20UsdcPayUri(to: string, amountUsdc: string | number): string {
  return `ethereum:${ERC20_USDC_CONTRACT}@1/transfer?address=${to}&uint256=${usdtAmountToMicroUnits(amountUsdc)}`
}

/**
 * Polygon 链 USDC 的 EIP-681 `transfer` 链接（chainId=137，USDC 同为 6 位小数）：
 * `ethereum:<USDC合约>@137/transfer?address=<收款地址>&uint256=<金额最小单位>`
 */
export function buildPolygonUsdcPayUri(to: string, amountUsdc: string | number): string {
  return `ethereum:${POLYGON_USDC_CONTRACT}@137/transfer?address=${to}&uint256=${usdtAmountToMicroUnits(amountUsdc)}`
}

/** X Layer 链上 USDT（USDT0，chainId=196，6 位小数）的 EIP-681 `transfer` 链接。 */
export function buildXLayerUsdtPayUri(to: string, amountUsdt: string | number): string {
  return `ethereum:${XLAYER_USDT_CONTRACT}@${XLAYER_CHAIN_ID}/transfer?address=${to}&uint256=${usdtAmountToMicroUnits(amountUsdt)}`
}

/** X Layer 链上 USDC（chainId=196，6 位小数）的 EIP-681 `transfer` 链接。 */
export function buildXLayerUsdcPayUri(to: string, amountUsdc: string | number): string {
  return `ethereum:${XLAYER_USDC_CONTRACT}@${XLAYER_CHAIN_ID}/transfer?address=${to}&uint256=${usdtAmountToMicroUnits(amountUsdc)}`
}

/** BNB Smart Chain 链上 USDT（chainId=56，18 位小数）的 EIP-681 `transfer` 链接。 */
export function buildBscUsdtPayUri(to: string, amountUsdt: string | number): string {
  return `ethereum:${BSC_USDT_CONTRACT}@${BSC_CHAIN_ID}/transfer?address=${to}&uint256=${usdtAmountToUnits(amountUsdt, 18)}`
}

/** BNB Smart Chain 链上 USDC（chainId=56，18 位小数）的 EIP-681 `transfer` 链接。 */
export function buildBscUsdcPayUri(to: string, amountUsdc: string | number): string {
  return `ethereum:${BSC_USDC_CONTRACT}@${BSC_CHAIN_ID}/transfer?address=${to}&uint256=${usdtAmountToUnits(amountUsdc, 18)}`
}

/** Base 链原生 USDC（chainId=8453，6 位小数）的 EIP-681 `transfer` 链接。 */
export function buildBaseUsdcPayUri(to: string, amountUsdc: string | number): string {
  return `ethereum:${BASE_USDC_CONTRACT}@${BASE_CHAIN_ID}/transfer?address=${to}&uint256=${usdtAmountToMicroUnits(amountUsdc)}`
}

/** Arbitrum One 链原生 USDC（chainId=42161，6 位小数）的 EIP-681 `transfer` 链接。 */
export function buildArbitrumUsdcPayUri(to: string, amountUsdc: string | number): string {
  return `ethereum:${ARBITRUM_USDC_CONTRACT}@${ARBITRUM_CHAIN_ID}/transfer?address=${to}&uint256=${usdtAmountToMicroUnits(amountUsdc)}`
}

/** Optimism 链原生 USDC（chainId=10，6 位小数）的 EIP-681 `transfer` 链接。 */
export function buildOptimismUsdcPayUri(to: string, amountUsdc: string | number): string {
  return `ethereum:${OPTIMISM_USDC_CONTRACT}@${OPTIMISM_CHAIN_ID}/transfer?address=${to}&uint256=${usdtAmountToMicroUnits(amountUsdc)}`
}

/** Avalanche C-Chain 原生 USDC（chainId=43114，6 位小数）的 EIP-681 `transfer` 链接。 */
export function buildAvalancheUsdcPayUri(to: string, amountUsdc: string | number): string {
  return `ethereum:${AVALANCHE_USDC_CONTRACT}@${AVALANCHE_CHAIN_ID}/transfer?address=${to}&uint256=${usdtAmountToMicroUnits(amountUsdc)}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
