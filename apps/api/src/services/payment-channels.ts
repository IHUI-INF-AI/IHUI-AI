// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 支付渠道统一清单（单一真相源）。
 *
 * 真钱账户充值页的渠道按钮、可用性 fail-closed 与「常用支付 / 链上支付（自选）」分组
 * 都从这里读取。后续新增渠道（自托管钱包直付、Binance Pay、OKX Pay 等）一律在
 * 本文件登记并给出自己的可用性探针，不在页面或路由里另写第二份渠道清单。
 *
 * kind 含义：
 * - fiat     ：法币第三方支付（微信 / 支付宝等，由持牌机构结算）
 * - crypto   ：链上/加密支付（用户自选，USDT 链上转账）
 * - exchange ：交易所钱包直付（币安支付 / 欧易支付，官方商户接口，未配置自动隐藏）
 */
import type { PaymentChannelKind } from '@ihui/shared/constants/payment'
import { listAvailableExchangeChannels } from './payment-exchange-adapters.js'

export type { PaymentChannelKind }

export interface PaymentChannelDescriptor {
  code: string
  name: string
  kind: PaymentChannelKind
  available: boolean
  note: string
}

/**
 * 真钱充值渠道：微信/支付宝复用已配置商户；USDT 复用项目已配置的链上收款地址与汇率配置。
 * USDT 是否可用以既有 fail-closed 配置检查为准；ERC20 需要配置免费公共节点 ERC20_RPC_URL 或 Etherscan 查询密钥。
 */
export async function listFiatRechargeChannels(): Promise<PaymentChannelDescriptor[]> {
  let alipayAvailable = false
  let wechatAvailable = false
  try {
    const [
      { isAlipayConfigured },
      { isWechatPayConfigured, isCallbackSignatureVerificationReady },
    ] = await Promise.all([import('./alipay.js'), import('./wechat-pay.js')])
    alipayAvailable = isAlipayConfigured()
    wechatAvailable = isWechatPayConfigured() && isCallbackSignatureVerificationReady()
  } catch {
    alipayAvailable = false
    wechatAvailable = false
  }
  const enabledNote = '支持支付宝及已绑定的银行卡、信用卡付款，支付成功后进入真钱账户本金'
  const channels: PaymentChannelDescriptor[] = [
    {
      code: 'alipay',
      name: '支付宝',
      kind: 'fiat',
      available: alipayAvailable,
      note: alipayAvailable ? enabledNote : '支付宝商户配置或证书未就绪，请检查商户密钥文件',
    },
    {
      code: 'wechat',
      name: '微信支付',
      kind: 'fiat',
      available: wechatAvailable,
      note: wechatAvailable
        ? '支持微信及已绑定的银行卡、信用卡付款，支付成功后进入真钱账户本金'
        : '微信支付商户配置或证书未就绪，请检查商户密钥文件',
    },
  ]
  try {
    const {
      getUsdtPaymentConfig,
      isTronAddress,
      isErc20Address,
      isErc20ChainQueryConfigured,
      isErc20UsdcChainQueryConfigured,
      isPolygonChainQueryConfigured,
      isXLayerChainQueryConfigured,
      isBscChainQueryConfigured,
      isBaseChainQueryConfigured,
      isArbitrumChainQueryConfigured,
      isOptimismChainQueryConfigured,
      isAvalancheChainQueryConfigured,
    } = await import('./payment-usdt-service.js')
    const cfg = await getUsdtPaymentConfig()
    const trcAvailable =
      cfg.supportedNetworks.includes('TRC20') &&
      Boolean(cfg.trc20Address) &&
      isTronAddress(cfg.trc20Address as string)
    const ercAvailable =
      cfg.supportedNetworks.includes('ERC20') &&
      Boolean(cfg.erc20Address) &&
      isErc20Address(cfg.erc20Address as string) &&
      isErc20ChainQueryConfigured()
    const erc20UsdcAvailable =
      cfg.supportedNetworks.includes('ERC20_USDC') &&
      Boolean(cfg.erc20UsdcAddress) &&
      isErc20Address(cfg.erc20UsdcAddress as string) &&
      isErc20UsdcChainQueryConfigured()
    const polygonUsdcAvailable =
      cfg.supportedNetworks.includes('POLYGON_USDC') &&
      Boolean(cfg.polygonUsdcAddress) &&
      isErc20Address(cfg.polygonUsdcAddress as string) &&
      isPolygonChainQueryConfigured()
    const xlayerUsdtAvailable =
      cfg.supportedNetworks.includes('XLAYER_USDT') &&
      Boolean(cfg.xlayerUsdtAddress) &&
      isErc20Address(cfg.xlayerUsdtAddress as string) &&
      isXLayerChainQueryConfigured()
    const xlayerUsdcAvailable =
      cfg.supportedNetworks.includes('XLAYER_USDC') &&
      Boolean(cfg.xlayerUsdcAddress) &&
      isErc20Address(cfg.xlayerUsdcAddress as string) &&
      isXLayerChainQueryConfigured()
    const bscUsdtAvailable =
      cfg.supportedNetworks.includes('BSC_USDT') &&
      Boolean(cfg.bscUsdtAddress) &&
      isErc20Address(cfg.bscUsdtAddress as string) &&
      isBscChainQueryConfigured()
    const bscUsdcAvailable =
      cfg.supportedNetworks.includes('BSC_USDC') &&
      Boolean(cfg.bscUsdcAddress) &&
      isErc20Address(cfg.bscUsdcAddress as string) &&
      isBscChainQueryConfigured()
    const baseUsdcAvailable =
      cfg.supportedNetworks.includes('BASE_USDC') &&
      Boolean(cfg.baseUsdcAddress) &&
      isErc20Address(cfg.baseUsdcAddress as string) &&
      isBaseChainQueryConfigured()
    const arbitrumUsdcAvailable =
      cfg.supportedNetworks.includes('ARBITRUM_USDC') &&
      Boolean(cfg.arbitrumUsdcAddress) &&
      isErc20Address(cfg.arbitrumUsdcAddress as string) &&
      isArbitrumChainQueryConfigured()
    const optimismUsdcAvailable =
      cfg.supportedNetworks.includes('OPTIMISM_USDC') &&
      Boolean(cfg.optimismUsdcAddress) &&
      isErc20Address(cfg.optimismUsdcAddress as string) &&
      isOptimismChainQueryConfigured()
    const avalancheUsdcAvailable =
      cfg.supportedNetworks.includes('AVALANCHE_USDC') &&
      Boolean(cfg.avalancheUsdcAddress) &&
      isErc20Address(cfg.avalancheUsdcAddress as string) &&
      isAvalancheChainQueryConfigured()
    const rate = Number.isFinite(cfg.rate) ? cfg.rate.toFixed(2) : String(cfg.rate)
    const note = `按当前 1 USDT = ${rate} 元折算，链上确认到账后进入真钱账户本金`
    const usdcNote = `按当前 1 USDC = ${rate} 元折算（与美元 1:1 锚定），链上确认到账后进入真钱账户本金`
    channels.push({
      code: 'usdt_trc20',
      name: 'USDT（TRC20）',
      kind: 'crypto',
      available: trcAvailable,
      note: trcAvailable ? note : 'USDT（TRC20）收款地址未配置或格式不正确',
    })
    channels.push({
      code: 'usdt_erc20',
      name: 'USDT（ERC20）',
      kind: 'crypto',
      available: ercAvailable,
      note: ercAvailable ? note : 'USDT（ERC20）链上确认服务暂不可用，可先使用 TRC20',
    })
    channels.push({
      code: 'usdc_erc20',
      name: 'USDC（ERC20）',
      kind: 'crypto',
      available: erc20UsdcAvailable,
      note: erc20UsdcAvailable
        ? usdcNote
        : 'USDC（ERC20）收款地址或公共节点未配置',
    })
    channels.push({
      code: 'usdc_polygon',
      name: 'USDC（Polygon）',
      kind: 'crypto',
      available: polygonUsdcAvailable,
      note: polygonUsdcAvailable
        ? usdcNote
        : 'USDC（Polygon）收款地址或公共节点未配置',
    })
    channels.push({
      code: 'usdt_xlayer',
      name: 'USDT（X Layer）',
      kind: 'crypto',
      available: xlayerUsdtAvailable,
      note: xlayerUsdtAvailable ? note : 'USDT（X Layer）收款地址或公共节点未配置',
    })
    channels.push({
      code: 'usdc_xlayer',
      name: 'USDC（X Layer）',
      kind: 'crypto',
      available: xlayerUsdcAvailable,
      note: xlayerUsdcAvailable ? usdcNote : 'USDC（X Layer）收款地址或公共节点未配置',
    })
    channels.push({
      code: 'usdt_bsc',
      name: 'USDT（BNB Chain）',
      kind: 'crypto',
      available: bscUsdtAvailable,
      note: bscUsdtAvailable ? note : 'USDT（BNB Chain）收款地址或公共节点未配置',
    })
    channels.push({
      code: 'usdc_bsc',
      name: 'USDC（BNB Chain）',
      kind: 'crypto',
      available: bscUsdcAvailable,
      note: bscUsdcAvailable ? usdcNote : 'USDC（BNB Chain）收款地址或公共节点未配置',
    })
    channels.push({
      code: 'usdc_base',
      name: 'USDC（Base）',
      kind: 'crypto',
      available: baseUsdcAvailable,
      note: baseUsdcAvailable ? usdcNote : 'USDC（Base）收款地址或公共节点未配置',
    })
    channels.push({
      code: 'usdc_arbitrum',
      name: 'USDC（Arbitrum）',
      kind: 'crypto',
      available: arbitrumUsdcAvailable,
      note: arbitrumUsdcAvailable ? usdcNote : 'USDC（Arbitrum）收款地址或公共节点未配置',
    })
    channels.push({
      code: 'usdc_optimism',
      name: 'USDC（Optimism）',
      kind: 'crypto',
      available: optimismUsdcAvailable,
      note: optimismUsdcAvailable ? usdcNote : 'USDC（Optimism）收款地址或公共节点未配置',
    })
    channels.push({
      code: 'usdc_avalanche',
      name: 'USDC（Avalanche）',
      kind: 'crypto',
      available: avalancheUsdcAvailable,
      note: avalancheUsdcAvailable ? usdcNote : 'USDC（Avalanche）收款地址或公共节点未配置',
    })
  } catch {
    channels.push({
      code: 'usdt_trc20',
      name: 'USDT（TRC20）',
      kind: 'crypto',
      available: false,
      note: 'USDT 收款配置读取失败，请稍后重试',
    })
    channels.push({
      code: 'usdt_erc20',
      name: 'USDT（ERC20）',
      kind: 'crypto',
      available: false,
      note: 'USDT 收款配置读取失败，请稍后重试',
    })
    channels.push({
      code: 'usdc_erc20',
      name: 'USDC（ERC20）',
      kind: 'crypto',
      available: false,
      note: 'USDC 收款配置读取失败，请稍后重试',
    })
    channels.push({
      code: 'usdc_polygon',
      name: 'USDC（Polygon）',
      kind: 'crypto',
      available: false,
      note: 'USDC 收款配置读取失败，请稍后重试',
    })
    channels.push({
      code: 'usdt_xlayer',
      name: 'USDT（X Layer）',
      kind: 'crypto',
      available: false,
      note: 'USDT 收款配置读取失败，请稍后重试',
    })
    channels.push({
      code: 'usdc_xlayer',
      name: 'USDC（X Layer）',
      kind: 'crypto',
      available: false,
      note: 'USDC 收款配置读取失败，请稍后重试',
    })
    channels.push({
      code: 'usdt_bsc',
      name: 'USDT（BNB Chain）',
      kind: 'crypto',
      available: false,
      note: 'USDT 收款配置读取失败，请稍后重试',
    })
    channels.push({
      code: 'usdc_bsc',
      name: 'USDC（BNB Chain）',
      kind: 'crypto',
      available: false,
      note: 'USDC 收款配置读取失败，请稍后重试',
    })
    channels.push({
      code: 'usdc_base',
      name: 'USDC（Base）',
      kind: 'crypto',
      available: false,
      note: 'USDC 收款配置读取失败，请稍后重试',
    })
    channels.push({
      code: 'usdc_arbitrum',
      name: 'USDC（Arbitrum）',
      kind: 'crypto',
      available: false,
      note: 'USDC 收款配置读取失败，请稍后重试',
    })
    channels.push({
      code: 'usdc_optimism',
      name: 'USDC（Optimism）',
      kind: 'crypto',
      available: false,
      note: 'USDC 收款配置读取失败，请稍后重试',
    })
    channels.push({
      code: 'usdc_avalanche',
      name: 'USDC（Avalanche）',
      kind: 'crypto',
      available: false,
      note: 'USDC 收款配置读取失败，请稍后重试',
    })
  }
  // 交易所直付（币安支付/欧易支付）：未配置或协议未接通时此函数返回空数组，渠道自动隐藏。
  return [...channels, ...listAvailableExchangeChannels()]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
