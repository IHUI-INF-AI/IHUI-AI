// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 链上交易哈希 → 区块浏览器链接（单一真相源，Web 凭证展示与 CSV 导出共用）。
 * TRC20 用 tronscan，ERC20 / ERC20_USDC 用 etherscan，POLYGON_USDC 用 polygonscan，X Layer 用 OKLink，BSC 用 BscScan；
 * 平台只拼链接，不改写哈希原文。
 */
export function usdtTxExplorerUrl(network: string, txHash: string): string {
  if (network === 'TRC20') return `https://tronscan.org/#/transaction/${txHash}`
  if (network === 'POLYGON_USDC') return `https://polygonscan.com/tx/${txHash}`
  if (network === 'XLAYER_USDT' || network === 'XLAYER_USDC') {
    return `https://www.oklink.com/x-layer/tx/${txHash}`
  }
  if (network === 'BSC_USDT' || network === 'BSC_USDC') {
    return `https://bscscan.com/tx/${txHash}`
  }
  if (network === 'BASE_USDC') return `https://basescan.org/tx/${txHash}`
  if (network === 'ARBITRUM_USDC') return `https://arbiscan.io/tx/${txHash}`
  if (network === 'OPTIMISM_USDC') return `https://optimistic.etherscan.io/tx/${txHash}`
  if (network === 'AVALANCHE_USDC') return `https://snowtrace.io/tx/${txHash}`
  return `https://etherscan.io/tx/${txHash}`
}

/** 平台收款地址 → 区块浏览器地址页链接（付款面板核验用，单一真相源）。 */
export function usdtAddressExplorerUrl(network: string, address: string): string {
  if (network === 'TRC20') return `https://tronscan.org/#/address/${address}`
  if (network === 'POLYGON_USDC') return `https://polygonscan.com/address/${address}`
  if (network === 'XLAYER_USDT' || network === 'XLAYER_USDC') {
    return `https://www.oklink.com/x-layer/address/${address}`
  }
  if (network === 'BSC_USDT' || network === 'BSC_USDC') {
    return `https://bscscan.com/address/${address}`
  }
  if (network === 'BASE_USDC') return `https://basescan.org/address/${address}`
  if (network === 'ARBITRUM_USDC') return `https://arbiscan.io/address/${address}`
  if (network === 'OPTIMISM_USDC') return `https://optimistic.etherscan.io/address/${address}`
  if (network === 'AVALANCHE_USDC') return `https://snowtrace.io/address/${address}`
  return `https://etherscan.io/address/${address}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
