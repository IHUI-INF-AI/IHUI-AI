// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 支付渠道统一清单：kind 分组与 fail-closed 可用性。
 *
 * 判的是什么：渠道清单单一真相源 listFiatRechargeChannels 给每个渠道带 kind
 * （常用法币 fiat / 链上自选 crypto），且可用性只由配置探针决定；未配置的渠道
 * available=false（页面显示「待开通」并禁用），不会伪装成可用。
 */
import { describe, it, expect, vi } from 'vitest'

vi.mock('../src/services/alipay.js', () => ({ isAlipayConfigured: () => true }))

vi.mock('../src/services/wechat-pay.js', () => ({
  isWechatPayConfigured: () => false,
  isCallbackSignatureVerificationReady: () => false,
}))

vi.mock('../src/services/payment-usdt-service.js', () => ({
  getUsdtPaymentConfig: async () => ({
    supportedNetworks: [
      'TRC20',
      'ERC20',
      'ERC20_USDC',
      'POLYGON_USDC',
      'XLAYER_USDT',
      'XLAYER_USDC',
      'BSC_USDT',
      'BSC_USDC',
      'BASE_USDC',
      'ARBITRUM_USDC',
      'OPTIMISM_USDC',
      'AVALANCHE_USDC',
    ],
    trc20Address: 'TMtTpPEMduWurHLi6Fe8XjfcP5Y5AMMnbG',
    erc20Address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    erc20UsdcAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    polygonUsdcAddress: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359',
    xlayerUsdtAddress: '0x26e359a5c69cf903d8709a286f5fd2d7554579dd',
    xlayerUsdcAddress: '0x26e359a5c69cf903d8709a286f5fd2d7554579dd',
    bscUsdtAddress: '0x26e359a5c69cf903d8709a286f5fd2d7554579dd',
    bscUsdcAddress: '0x26e359a5c69cf903d8709a286f5fd2d7554579dd',
    baseUsdcAddress: '0x26e359a5c69cf903d8709a286f5fd2d7554579dd',
    arbitrumUsdcAddress: '0x26e359a5c69cf903d8709a286f5fd2d7554579dd',
    optimismUsdcAddress: '0x26e359a5c69cf903d8709a286f5fd2d7554579dd',
    avalancheUsdcAddress: '0x26e359a5c69cf903d8709a286f5fd2d7554579dd',
    rate: 7,
  }),
  isTronAddress: (a: string) => /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(a),
  isErc20Address: (a: string) => /^0x[0-9a-fA-F]{40}$/.test(a),
  isErc20ChainQueryConfigured: () => true,
  isErc20UsdcChainQueryConfigured: () => true,
  isPolygonChainQueryConfigured: () => true,
  isXLayerChainQueryConfigured: () => true,
  isBscChainQueryConfigured: () => true,
  isBaseChainQueryConfigured: () => true,
  isArbitrumChainQueryConfigured: () => true,
  isOptimismChainQueryConfigured: () => true,
  isAvalancheChainQueryConfigured: () => true,
}))

const { listFiatRechargeChannels } = await import('../src/services/payment-channels.js')

describe('支付渠道统一清单 listFiatRechargeChannels', () => {
  it('渠道按 kind 分组：法币=常用支付，USDT=链上自选，可用性严格按探针', async () => {
    const channels = await listFiatRechargeChannels()
    const byCode = Object.fromEntries(channels.map((c) => [c.code, c]))

    expect(byCode.alipay).toMatchObject({ kind: 'fiat', available: true })
    expect(byCode.wechat).toMatchObject({ kind: 'fiat', available: false })
    expect(byCode.usdt_trc20).toMatchObject({ kind: 'crypto', available: true })
    expect(byCode.usdt_erc20).toMatchObject({ kind: 'crypto', available: true })
    expect(byCode.usdc_erc20).toMatchObject({
      kind: 'crypto',
      available: true,
      name: 'USDC（ERC20）',
    })
    expect(byCode.usdc_erc20.note).toContain('1 USDC = 7.00 元')
    expect(byCode.usdc_polygon).toMatchObject({
      kind: 'crypto',
      available: true,
      name: 'USDC（Polygon）',
    })
    expect(byCode.usdc_polygon.note).toContain('1 USDC = 7.00 元')
    expect(byCode.usdt_xlayer).toMatchObject({
      kind: 'crypto',
      available: true,
      name: 'USDT（X Layer）',
    })
    expect(byCode.usdc_xlayer).toMatchObject({
      kind: 'crypto',
      available: true,
      name: 'USDC（X Layer）',
    })
    expect(byCode.usdt_bsc).toMatchObject({
      kind: 'crypto',
      available: true,
      name: 'USDT（BNB Chain）',
    })
    expect(byCode.usdc_bsc).toMatchObject({
      kind: 'crypto',
      available: true,
      name: 'USDC（BNB Chain）',
    })
    expect(byCode.usdc_bsc.note).toContain('1 USDC = 7.00 元')
    expect(byCode.usdc_base).toMatchObject({
      kind: 'crypto',
      available: true,
      name: 'USDC（Base）',
    })
    expect(byCode.usdc_base.note).toContain('1 USDC = 7.00 元')
    expect(byCode.usdc_arbitrum).toMatchObject({
      kind: 'crypto',
      available: true,
      name: 'USDC（Arbitrum）',
    })
    expect(byCode.usdc_optimism).toMatchObject({
      kind: 'crypto',
      available: true,
      name: 'USDC（Optimism）',
    })
    expect(byCode.usdc_avalanche).toMatchObject({
      kind: 'crypto',
      available: true,
      name: 'USDC（Avalanche）',
    })

    // 每条渠道都有可读中文说明，未开通渠道说明原因
    for (const c of channels) expect(c.note.length).toBeGreaterThan(0)
    expect(byCode.wechat.note).toContain('未就绪')
    // 交易所渠道未配置/未接通 ⇒ 自动隐藏，不出现在清单里
    expect(channels.some((c) => c.kind === 'exchange')).toBe(false)
  })

  it('渠道清单是唯一来源：fiat-account-service 不再保留第二份渠道实现', async () => {
    const { readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const root = join(__dirname, '..')
    const service = readFileSync(join(root, 'src/services/fiat-account-service.ts'), 'utf8')
    expect(service).toContain("from './payment-channels.js'")
    expect(service).toContain('listFiatRechargeChannels()')
    expect(service).not.toContain('async function getFiatRechargeChannels')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
