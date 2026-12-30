// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  ETHEREUM_USDT_CONTRACT,
  POLYGON_USDC_CONTRACT,
  XLAYER_USDC_CONTRACT,
  XLAYER_USDT_CONTRACT,
  buildErc20UsdtPayUri,
  buildPolygonUsdcPayUri,
  buildXLayerUsdcPayUri,
  buildXLayerUsdtPayUri,
  usdtAmountToMicroUnits,
} from '../wallet-pay-uri'

describe('USDT 金额转最小单位（6 位小数）', () => {
  it('整数 / 普通小数 / 6 位小数都精确换算，不走浮点尾差', () => {
    expect(usdtAmountToMicroUnits(1)).toBe('1000000')
    expect(usdtAmountToMicroUnits('12.34')).toBe('12340000')
    expect(usdtAmountToMicroUnits('0.000001')).toBe('1')
    expect(usdtAmountToMicroUnits('1.23')).toBe('1230000')
    expect(usdtAmountToMicroUnits('100.000000')).toBe('100000000')
  })

  it('超过 6 位小数按截断处理，不四舍五入多收用户钱', () => {
    expect(usdtAmountToMicroUnits('0.0000019')).toBe('1')
  })
})

describe('ERC20 非托管钱包直付链接（EIP-681）', () => {
  it('链接带 USDT 合约、主网与收款地址、精确金额', () => {
    const uri = buildErc20UsdtPayUri('0x26e359a5c69cf903d8709a286f5fd2d7554579dd', '12.34')
    expect(uri).toBe(
      `ethereum:${ETHEREUM_USDT_CONTRACT}@1/transfer?address=0x26e359a5c69cf903d8709a286f5fd2d7554579dd&uint256=12340000`,
    )
  })

  it('金额为数字时与字符串一致', () => {
    expect(buildErc20UsdtPayUri('0xabc', 1.5)).toBe(
      `ethereum:${ETHEREUM_USDT_CONTRACT}@1/transfer?address=0xabc&uint256=1500000`,
    )
  })
})

describe('Polygon USDC 非托管钱包直付链接（EIP-681）', () => {
  it('链接带 USDC 合约、Polygon 链 ID(137)与精确金额(6 位小数)', () => {
    const uri = buildPolygonUsdcPayUri('0x26e359a5c69cf903d8709a286f5fd2d7554579dd', '12.34')
    expect(POLYGON_USDC_CONTRACT).toBe('0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359')
    expect(uri).toBe(
      `ethereum:${POLYGON_USDC_CONTRACT}@137/transfer?address=0x26e359a5c69cf903d8709a286f5fd2d7554579dd&uint256=12340000`,
    )
  })
})

describe('X Layer USDT / USDC 非托管钱包直付链接（EIP-681）', () => {
  it('USDT(USDT0) 链接带 chainId 196 与精确金额', () => {
    const uri = buildXLayerUsdtPayUri('0x26e359a5c69cf903d8709a286f5fd2d7554579dd', '12.34')
    expect(XLAYER_USDT_CONTRACT).toBe('0x779Ded0c9e1022225f8E0630b35a9b54bE713736')
    expect(uri).toBe(
      `ethereum:${XLAYER_USDT_CONTRACT}@196/transfer?address=0x26e359a5c69cf903d8709a286f5fd2d7554579dd&uint256=12340000`,
    )
  })

  it('USDC 链接带 X Layer USDC 合约与 chainId 196', () => {
    const uri = buildXLayerUsdcPayUri('0x26e359a5c69cf903d8709a286f5fd2d7554579dd', 1)
    expect(XLAYER_USDC_CONTRACT).toBe('0x74b7F16337b8972027F6196A17a631aC6dE26d22')
    expect(uri).toBe(
      `ethereum:${XLAYER_USDC_CONTRACT}@196/transfer?address=0x26e359a5c69cf903d8709a286f5fd2d7554579dd&uint256=1000000`,
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
