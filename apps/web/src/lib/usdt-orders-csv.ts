// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { usdtTxExplorerUrl } from '@ihui/shared/utils/usdt-explorer'
import { usdtPaymentStatusLabel } from './fiat-labels'

/** USDT 充值记录导出字段（与 /api/payment/usdt/orders 返回的订单行对齐）。 */
export interface UsdtOrderCsvInput {
  orderId: string
  network: string
  amount: string
  amountPaid: string
  txHash: string | null
  status: string
  createdAt: string
  confirmedAt: string | null
}

function csvEscape(value: string): string {
  return `"${value.replace(/"/g, '""')}"`
}

function formatTime(iso: string | null): string {
  if (!iso) return ''
  return iso.slice(0, 19).replace('T', ' ')
}

/**
 * 生成 USDT 充值记录 CSV（带 BOM，Excel 直接打开不乱码）。
 * 已到账订单带链上交易哈希与区块浏览器链接，用户可离线留档、逐笔核验。
 */
export function buildUsdtOrdersCsv(records: ReadonlyArray<UsdtOrderCsvInput>): string {
  const header = [
    '订单号',
    '币种',
    '网络',
    '应付金额',
    '实付金额',
    '状态',
    '创建时间',
    '确认时间',
    '链上交易哈希',
    '区块浏览器链接',
  ]
  const lines = records.map((order) => {
    const paid = Number(order.amountPaid)
    const coin = [
      'POLYGON_USDC',
      'ERC20_USDC',
      'XLAYER_USDC',
      'BSC_USDC',
      'BASE_USDC',
      'ARBITRUM_USDC',
      'OPTIMISM_USDC',
      'AVALANCHE_USDC',
    ].includes(order.network)
      ? 'USDC'
      : 'USDT'
    return [
      order.orderId,
      coin,
      order.network,
      Number(order.amount).toFixed(6),
      Number.isFinite(paid) && paid > 0 ? paid.toFixed(6) : '',
      usdtPaymentStatusLabel(order.status),
      formatTime(order.createdAt),
      formatTime(order.confirmedAt),
      order.txHash ?? '',
      order.txHash ? usdtTxExplorerUrl(order.network, order.txHash) : '',
    ]
      .map((v) => csvEscape(String(v)))
      .join(',')
  })
  return `\uFEFF${[header.map(csvEscape).join(','), ...lines].join('\n')}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
