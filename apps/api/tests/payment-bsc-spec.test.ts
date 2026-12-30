// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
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
} from '@ihui/shared/constants/payment'
import { usdtPaymentChannelCode } from '../src/services/payment-usdt-service.js'

const root = join(__dirname, '..')
const service = readFileSync(join(root, 'src/services/payment-usdt-service.ts'), 'utf8')

/** 取出 EVM_NETWORK_SPECS 中某个网络的配置片段文本 */
function specBlock(network: string): string {
  const start = service.indexOf(`  ${network}: {`)
  if (start < 0) throw new Error(`missing spec ${network}`)
  const end = service.indexOf('\n  },', start)
  return service.slice(start, end)
}

describe('BNB Chain 链上支付规格锁', () => {
  it('合约地址与 chainId 单一真相源与主网实测一致', () => {
    expect(BSC_CONTRACT_ADDRESSES.USDT).toBe('0x55d398326f99059fF775485246999027B3197955')
    expect(BSC_CONTRACT_ADDRESSES.USDC).toBe('0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d')
    expect(BSC_CHAIN_ID).toBe(56)
  })

  it('BSC_USDT / BSC_USDC 必须为 18 位精度且用 BSC_RPC_URL（防被误改成 6 位或复用错节点）', () => {
    for (const network of ['BSC_USDT', 'BSC_USDC']) {
      const block = specBlock(network)
      expect(block, network).toContain('decimals: 18')
      expect(block, network).toContain("rpcEnv: 'BSC_RPC_URL'")
      expect(block, network).toContain('logBlockSpan: 2_000')
      expect(block, network).toContain('maxLogChunks: 40')
    }
  })

  it('链上渠道统一支付渠道代码并接入支付监控指标（监控大屏按渠道分账可见）', () => {
    expect(usdtPaymentChannelCode('TRC20')).toBe('usdt_trc20')
    expect(usdtPaymentChannelCode('ERC20')).toBe('usdt_erc20')
    expect(usdtPaymentChannelCode('ERC20_USDC')).toBe('usdc_erc20')
    expect(usdtPaymentChannelCode('POLYGON_USDC')).toBe('usdc_polygon')
    expect(usdtPaymentChannelCode('XLAYER_USDT')).toBe('usdt_xlayer')
    expect(usdtPaymentChannelCode('XLAYER_USDC')).toBe('usdc_xlayer')
    expect(usdtPaymentChannelCode('BSC_USDT')).toBe('usdt_bsc')
    expect(usdtPaymentChannelCode('BSC_USDC')).toBe('usdc_bsc')
    expect(usdtPaymentChannelCode('BASE_USDC')).toBe('usdc_base')
    expect(usdtPaymentChannelCode('ARBITRUM_USDC')).toBe('usdc_arbitrum')
    expect(usdtPaymentChannelCode('OPTIMISM_USDC')).toBe('usdc_optimism')
    expect(usdtPaymentChannelCode('AVALANCHE_USDC')).toBe('usdc_avalanche')
    expect(service).toContain('recordPaymentAttempt(channelCode)')
    expect(service).toContain('recordPaymentSuccess(channelCode)')
    expect(service).toContain('recordPaymentAmount(channelCode, amountMinorUnits)')
    expect(service).toContain("recordPaymentSample(channelCode, 'attempt')")
    expect(service).toContain("recordPaymentSample(channelCode, 'success')")
  })

  it('Base / Arbitrum One 原生 USDC 合约与 chainId 单一真相源且为 6 位精度', () => {
    expect(BASE_CONTRACT_ADDRESSES.USDC).toBe('0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913')
    expect(ARBITRUM_CONTRACT_ADDRESSES.USDC).toBe('0xaf88d065e77c8cC2239327C5EDb3A432268e5831')
    expect(BASE_CHAIN_ID).toBe(8453)
    expect(ARBITRUM_CHAIN_ID).toBe(42161)
    const base = specBlock('BASE_USDC')
    expect(base).toContain('decimals: 6')
    expect(base).toContain("rpcEnv: 'BASE_RPC_URL'")
    expect(base).toContain('logBlockSpan: 2_000')
    expect(base).toContain('maxLogChunks: 40')
    const arb = specBlock('ARBITRUM_USDC')
    expect(arb).toContain('decimals: 6')
    expect(arb).toContain("rpcEnv: 'ARBITRUM_RPC_URL'")
    expect(arb).toContain('logBlockSpan: 2_000')
    expect(arb).toContain('maxLogChunks: 40')
  })

  it('Optimism / Avalanche 原生 USDC 合约与 chainId 单一真相源且为 6 位精度', () => {
    expect(OPTIMISM_CONTRACT_ADDRESSES.USDC).toBe('0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85')
    expect(AVALANCHE_CONTRACT_ADDRESSES.USDC).toBe('0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E')
    expect(OPTIMISM_CHAIN_ID).toBe(10)
    expect(AVALANCHE_CHAIN_ID).toBe(43114)
    for (const [network, env] of [
      ['OPTIMISM_USDC', 'OPTIMISM_RPC_URL'],
      ['AVALANCHE_USDC', 'AVALANCHE_RPC_URL'],
    ] as const) {
      const block = specBlock(network)
      expect(block, network).toContain('decimals: 6')
      expect(block, network).toContain(`rpcEnv: '${env}'`)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
