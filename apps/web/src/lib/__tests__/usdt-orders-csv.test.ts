// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { buildUsdtOrdersCsv, type UsdtOrderCsvInput } from '../usdt-orders-csv'
import { usdtAddressExplorerUrl, usdtTxExplorerUrl } from '@ihui/shared/utils/usdt-explorer'

const confirmed: UsdtOrderCsvInput = {
  orderId: 'USDT20261230A1',
  network: 'TRC20',
  amount: '100.000123',
  amountPaid: '100.000123',
  txHash: 'abc123hash',
  status: 'confirmed',
  createdAt: '2026-12-30T01:02:03.000Z',
  confirmedAt: '2026-12-30T01:05:00.000Z',
}

const pending: UsdtOrderCsvInput = {
  orderId: 'USDT20261230B2',
  network: 'ERC20',
  amount: '50.000456',
  amountPaid: '0',
  txHash: null,
  status: 'pending',
  createdAt: '2026-12-30T02:00:00.000Z',
  confirmedAt: null,
}

describe('USDT 充值记录 CSV 导出', () => {
  it('带 BOM、表头含链上交易哈希，已到账行带哈希与区块浏览器链接', () => {
    const csv = buildUsdtOrdersCsv([confirmed])
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('链上交易哈希')
    expect(csv).toContain('"已到账"')
    expect(csv).toContain('"100.000123"')
    expect(csv).toContain('"abc123hash"')
    expect(csv).toContain('https://tronscan.org/#/transaction/abc123hash')
  })

  it('待支付行不编造哈希与链接，实付金额留空', () => {
    const csv = buildUsdtOrdersCsv([pending])
    expect(csv).toContain('"待支付"')
    expect(csv).toContain('"50.000456"')
    expect(csv).not.toContain('tronscan')
    expect(csv).not.toContain('etherscan')
  })

  it('ERC20 哈希走 etherscan 链接；字段内引号按 CSV 规则转义', () => {
    const csv = buildUsdtOrdersCsv([
      {
        ...confirmed,
        network: 'ERC20',
        txHash: '0xdeadbeef',
        orderId: 'USDT"quote"',
      },
    ])
    expect(csv).toContain('https://etherscan.io/tx/0xdeadbeef')
    expect(csv).toContain('"USDT""quote"""')
  })

  it('区块浏览器链接函数按网络分流', () => {
    expect(usdtTxExplorerUrl('TRC20', 't1')).toBe('https://tronscan.org/#/transaction/t1')
    expect(usdtTxExplorerUrl('ERC20', 'e1')).toBe('https://etherscan.io/tx/e1')
    expect(usdtTxExplorerUrl('POLYGON_USDC', 'p1')).toBe('https://polygonscan.com/tx/p1')
    expect(usdtTxExplorerUrl('XLAYER_USDT', 'x1')).toBe('https://www.oklink.com/x-layer/tx/x1')
    expect(usdtTxExplorerUrl('XLAYER_USDC', 'x2')).toBe('https://www.oklink.com/x-layer/tx/x2')
    expect(usdtTxExplorerUrl('BSC_USDT', 'b1')).toBe('https://bscscan.com/tx/b1')
    expect(usdtTxExplorerUrl('BSC_USDC', 'b2')).toBe('https://bscscan.com/tx/b2')
    expect(usdtTxExplorerUrl('ERC20_USDC', 'e2')).toBe('https://etherscan.io/tx/e2')
  })

  it('收款地址浏览器链接按网络分流', () => {
    expect(usdtAddressExplorerUrl('TRC20', 'Taddr')).toBe('https://tronscan.org/#/address/Taddr')
    expect(usdtAddressExplorerUrl('ERC20', '0xeth')).toBe('https://etherscan.io/address/0xeth')
    expect(usdtAddressExplorerUrl('ERC20_USDC', '0xusdc')).toBe(
      'https://etherscan.io/address/0xusdc',
    )
    expect(usdtAddressExplorerUrl('POLYGON_USDC', '0xpoly')).toBe(
      'https://polygonscan.com/address/0xpoly',
    )
    expect(usdtAddressExplorerUrl('XLAYER_USDT', '0xxl')).toBe(
      'https://www.oklink.com/x-layer/address/0xxl',
    )
    expect(usdtAddressExplorerUrl('BSC_USDC', '0xbsc')).toBe('https://bscscan.com/address/0xbsc')
  })

  it('USDC 订单行标注 USDC 币种并走对应浏览器链接', () => {
    const csv = buildUsdtOrdersCsv([
      {
        ...confirmed,
        network: 'POLYGON_USDC',
        txHash: '0xpoly',
      },
      {
        ...confirmed,
        network: 'XLAYER_USDT',
        txHash: '0xlayer',
      },
      {
        ...confirmed,
        network: 'XLAYER_USDC',
        txHash: '0xlayerusdc',
      },
      {
        ...confirmed,
        network: 'BSC_USDC',
        txHash: '0xbscusdc',
      },
      {
        ...confirmed,
        network: 'ERC20_USDC',
        txHash: '0xerc20usdc',
      },
    ])
    expect(csv).toContain('"币种"')
    expect(csv).toContain('"USDC"')
    expect(csv).toContain('https://polygonscan.com/tx/0xpoly')
    expect(csv).toContain('https://www.oklink.com/x-layer/tx/0xlayer')
    expect(csv).toContain('https://www.oklink.com/x-layer/tx/0xlayerusdc')
    expect(csv).toContain('https://bscscan.com/tx/0xbscusdc')
    expect(csv).toContain('"USDC","BSC_USDC","100.000123"')
    expect(csv).toContain('"USDC","ERC20_USDC","100.000123"')
    expect(csv).toContain('https://etherscan.io/tx/0xerc20usdc')
    expect(csv).not.toContain('"USDT","BSC_USDC"')
    expect(csv).not.toContain('"USDT","XLAYER_USDC"')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
