// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  ARBITRUM_USDC_CONTRACT,
  AVALANCHE_USDC_CONTRACT,
  BASE_USDC_CONTRACT,
  BSC_USDC_CONTRACT,
  BSC_USDT_CONTRACT,
  ERC20_USDC_CONTRACT,
  ETHEREUM_USDT_CONTRACT,
  OPTIMISM_USDC_CONTRACT,
  POLYGON_USDC_CONTRACT,
  XLAYER_USDC_CONTRACT,
  XLAYER_USDT_CONTRACT,
  buildArbitrumUsdcPayUri,
  buildAvalancheUsdcPayUri,
  buildBaseUsdcPayUri,
  buildBscUsdcPayUri,
  buildBscUsdtPayUri,
  buildErc20UsdcPayUri,
  buildErc20UsdtPayUri,
  buildOptimismUsdcPayUri,
  buildPolygonUsdcPayUri,
  buildXLayerUsdcPayUri,
  buildXLayerUsdtPayUri,
  usdtAmountToMicroUnits,
  usdtAmountToUnits,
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

describe('以太坊主网 USDC（ERC20）非托管钱包直付链接（EIP-681）', () => {
  it('链接带 USDC ERC20 合约、主网 chainId 1 与精确金额(6 位小数)', () => {
    const uri = buildErc20UsdcPayUri('0x26e359a5c69cf903d8709a286f5fd2d7554579dd', '12.34')
    expect(ERC20_USDC_CONTRACT).toBe('0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48')
    expect(uri).toBe(
      `ethereum:${ERC20_USDC_CONTRACT}@1/transfer?address=0x26e359a5c69cf903d8709a286f5fd2d7554579dd&uint256=12340000`,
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

describe('BNB Chain USDT / USDC 非托管钱包直付链接（EIP-681，18 位小数）', () => {
  it('18 位小数金额换算精确，不走浮点尾差', () => {
    expect(usdtAmountToUnits('12.34', 18)).toBe('12340000000000000000')
    expect(usdtAmountToUnits(1, 18)).toBe('1000000000000000000')
    expect(usdtAmountToUnits('0.000000000000000001', 18)).toBe('1')
  })

  it('USDT 链接带 BEP20 合约与 chainId 56', () => {
    const uri = buildBscUsdtPayUri('0x26e359a5c69cf903d8709a286f5fd2d7554579dd', '12.34')
    expect(BSC_USDT_CONTRACT).toBe('0x55d398326f99059fF775485246999027B3197955')
    expect(uri).toBe(
      `ethereum:${BSC_USDT_CONTRACT}@56/transfer?address=0x26e359a5c69cf903d8709a286f5fd2d7554579dd&uint256=12340000000000000000`,
    )
  })

  it('USDC 链接带 BEP20 合约与 chainId 56', () => {
    const uri = buildBscUsdcPayUri('0x26e359a5c69cf903d8709a286f5fd2d7554579dd', 1)
    expect(BSC_USDC_CONTRACT).toBe('0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d')
    expect(uri).toBe(
      `ethereum:${BSC_USDC_CONTRACT}@56/transfer?address=0x26e359a5c69cf903d8709a286f5fd2d7554579dd&uint256=1000000000000000000`,
    )
  })
})

describe('Base / Arbitrum One 原生 USDC 非托管钱包直付链接（EIP-681，6 位小数）', () => {
  it('Base USDC 链接带 chainId 8453 与精确金额', () => {
    const uri = buildBaseUsdcPayUri('0x26e359a5c69cf903d8709a286f5fd2d7554579dd', '12.34')
    expect(BASE_USDC_CONTRACT).toBe('0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913')
    expect(uri).toBe(
      `ethereum:${BASE_USDC_CONTRACT}@8453/transfer?address=0x26e359a5c69cf903d8709a286f5fd2d7554579dd&uint256=12340000`,
    )
  })

  it('Arbitrum One USDC 链接带 chainId 42161 与精确金额', () => {
    const uri = buildArbitrumUsdcPayUri('0x26e359a5c69cf903d8709a286f5fd2d7554579dd', 1)
    expect(ARBITRUM_USDC_CONTRACT).toBe('0xaf88d065e77c8cC2239327C5EDb3A432268e5831')
    expect(uri).toBe(
      `ethereum:${ARBITRUM_USDC_CONTRACT}@42161/transfer?address=0x26e359a5c69cf903d8709a286f5fd2d7554579dd&uint256=1000000`,
    )
  })

  it('Optimism / Avalanche USDC 链接带各自 chainId 与 6 位精度', () => {
    const op = buildOptimismUsdcPayUri('0x26e359a5c69cf903d8709a286f5fd2d7554579dd', 1)
    expect(OPTIMISM_USDC_CONTRACT).toBe('0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85')
    expect(op).toContain('@10/transfer?')
    expect(op).toContain('uint256=1000000')
    const avax = buildAvalancheUsdcPayUri('0x26e359a5c69cf903d8709a286f5fd2d7554579dd', '12.34')
    expect(AVALANCHE_USDC_CONTRACT).toBe('0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E')
    expect(avax).toContain('@43114/transfer?')
    expect(avax).toContain('uint256=12340000')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
