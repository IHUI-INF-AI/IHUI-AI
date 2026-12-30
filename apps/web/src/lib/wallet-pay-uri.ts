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
  USDC_CONTRACT_ADDRESSES,
  USDT_CONTRACT_ADDRESSES,
  XLAYER_CHAIN_ID,
  XLAYER_CONTRACT_ADDRESSES,
} from '@ihui/shared/constants/payment'

/** 以太坊主网 USDT（ERC20）合约地址（单一真相源 @ihui/shared/constants/payment）。 */
export const ETHEREUM_USDT_CONTRACT = USDT_CONTRACT_ADDRESSES.ERC20

/** Polygon PoS 网络 USDC 合约地址（单一真相源 @ihui/shared/constants/payment）。 */
export const POLYGON_USDC_CONTRACT = USDC_CONTRACT_ADDRESSES.POLYGON

/** X Layer（chainId 196）上的 USDT（USDT0）与 USDC 合约地址。 */
export const XLAYER_USDT_CONTRACT = XLAYER_CONTRACT_ADDRESSES.USDT0
export const XLAYER_USDC_CONTRACT = XLAYER_CONTRACT_ADDRESSES.USDC

/**
 * USDT（6 位小数）→ 最小单位整数字符串。
 * 纯字符串换算，不走 `amount * 1e6` 的浮点乘法，避免 1.23 这类值出现尾差。
 */
export function usdtAmountToMicroUnits(amount: string | number): string {
  const raw = typeof amount === 'number' ? amount.toFixed(6) : amount.trim()
  const negative = raw.startsWith('-')
  const body = negative ? raw.slice(1) : raw
  const [wholeRaw = '0', fracRaw = ''] = body.split('.')
  const whole = wholeRaw.replace(/\D/g, '').replace(/^0+(?=\d)/, '') || '0'
  const frac = (fracRaw.replace(/\D/g, '') + '000000').slice(0, 6)
  const micro = BigInt(whole) * 1_000_000n + BigInt(frac)
  return (negative ? '-' : '') + micro.toString()
}

/**
 * EIP-681 的 ERC20 `transfer` 链接：
 * `ethereum:<USDT合约>@1/transfer?address=<收款地址>&uint256=<金额最小单位>`
 */
export function buildErc20UsdtPayUri(to: string, amountUsdt: string | number): string {
  return `ethereum:${ETHEREUM_USDT_CONTRACT}@1/transfer?address=${to}&uint256=${usdtAmountToMicroUnits(amountUsdt)}`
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
