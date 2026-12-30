// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  fiatPaymentMethodLabel,
  fiatRechargeStatusLabel,
  fiatTxSourceLabel,
  fiatTxTypeLabel,
  fiatWithdrawChannelLabel,
  fiatWithdrawStatusLabel,
  usdtPaymentStatusHint,
  usdtPaymentStatusLabel,
} from '../src/lib/fiat-labels'
import {
  pickAvailableFiatPayMethod,
  recommendFiatPayMethod,
} from '@ihui/shared/utils/fiat-recharge-channel'

const root = join(__dirname, '..')
const read = (rel: string) => readFileSync(join(root, rel), 'utf8')

describe('真钱账户界面业务中文标签', () => {
  it('流水来源与类型都有中文，未知值不暴露英文键', () => {
    expect(fiatTxSourceLabel('recharge')).toBe('充值本金到账')
    expect(fiatTxSourceLabel('exchange_zhihui')).toBe('兑换智汇值')
    expect(fiatTxSourceLabel('withdrawal_principal')).toBe('本金原路退回申请')
    expect(fiatTxTypeLabel('exchange')).toBe('兑换智汇值')
    expect(fiatTxTypeLabel('unknown_code')).toBe('账户变动')
    expect(fiatTxSourceLabel('unknown_code')).toBe('账户变动')
  })

  it('充值/提现状态与支付方式全部中文化', () => {
    expect(fiatWithdrawStatusLabel('approved')).toBe('审核通过，待打款')
    expect(fiatWithdrawStatusLabel('failed')).toBe('失败')
    expect(fiatWithdrawStatusLabel('unknown')).toBe('状态处理中')
    expect(fiatRechargeStatusLabel('paid')).toBe('已支付')
    expect(fiatRechargeStatusLabel('pending')).toBe('待支付')
    expect(fiatPaymentMethodLabel('wechat_native')).toBe('微信支付')
    expect(fiatPaymentMethodLabel('usdt_trc20')).toBe('USDT（TRC20）')
    expect(fiatPaymentMethodLabel('unknown')).toBe('原支付渠道')
    expect(fiatWithdrawChannelLabel('original')).toBe('原路退回')
    expect(fiatWithdrawChannelLabel('bank_card')).toBe('银行卡')
    expect(fiatWithdrawChannelLabel('unknown')).toBe('收款渠道')
    expect(usdtPaymentStatusLabel('pending')).toBe('待支付')
    expect(usdtPaymentStatusLabel('confirmed')).toBe('已到账')
    expect(usdtPaymentStatusLabel('expired')).toBe('已过期')
    expect(usdtPaymentStatusLabel('unknown')).toBe('处理中')
  })

  it('用户页与后台运营台复用同一标签来源，不再保留第二份映射', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    const adminPage = read('app/(main)/admin/fiat-account/page.tsx')
    const withdrawTab = read('app/(main)/admin/orders/FiatWithdrawalsTab.tsx')
    for (const src of [userPage, adminPage, withdrawTab]) {
      expect(src).toContain("@/lib/fiat-labels")
    }
    expect(userPage).not.toContain('const SOURCE_LABELS')
    expect(userPage).not.toContain('const STATUS_LABELS')
    expect(adminPage).not.toContain('{o.status}')
    expect(adminPage).not.toContain('{t.source}')
    expect(adminPage).not.toContain('UUID')
    expect(withdrawTab).not.toContain('const STATUS_LABELS')
  })

  it('后台真钱账户页提供 USDT 链上渠道开关，走管理端配置接口', () => {
    const adminPage = read('app/(main)/admin/fiat-account/page.tsx')
    expect(adminPage).toContain('/api/admin/payment/usdt/config')
    expect(adminPage).toContain('toggleUsdtNetwork')
    expect(adminPage).toContain('tabUsdtChannels')
  })

  it('后台 USDT 渠道页展示链上充值订单并支持人工提交哈希核对入账', () => {
    const adminPage = read('app/(main)/admin/fiat-account/page.tsx')
    expect(adminPage).toContain('/api/admin/payment/usdt/orders?page=1&pageSize=20')
    expect(adminPage).toContain('/verify-tx')
    expect(adminPage).toContain('verifyUsdtOrder')
    expect(adminPage).toContain('usdtPaymentStatusLabel')
    expect(adminPage).toContain('usdtTxExplorerUrl')
    expect(adminPage).toContain('/api/admin/payment/usdt/chain-health')
    expect(adminPage).toContain('checkUsdtHealth')
    expect(adminPage).toContain('usdtOrderStatus')
    expect(adminPage).toContain('usdtOrdersFilterAll')
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      expect(read(`../../packages/i18n/messages/web/${lang}.json`)).toContain('usdtVerifyBtn')
    }
  })

  it('默认微信不可用时自动切到已开通渠道，无可用渠道时不伪装成微信支付', () => {
    const channels = [
      { code: 'wechat', name: '微信支付', available: false },
      { code: 'alipay', name: '支付宝', available: true },
      { code: 'usdt_trc20', name: 'USDT（TRC20）', available: true },
    ]
    expect(pickAvailableFiatPayMethod(channels, 'wechat')).toBe('alipay')
    expect(pickAvailableFiatPayMethod(channels, 'alipay')).toBe('alipay')
    expect(pickAvailableFiatPayMethod(channels, 'usdt_trc20')).toBe('usdt_trc20')
    expect(
      pickAvailableFiatPayMethod(
        channels.map((c) => ({ ...c, available: false })),
        'wechat',
      ),
    ).toBeNull()

    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    expect(userPage).toContain('pickAvailableFiatPayMethod')
    expect(userPage).not.toContain("?? '微信支付'")
    expect(userPage).toContain('当前充值渠道暂未开通')
    expect(userPage).toContain('暂无可用充值渠道')
  })

  it('支付方式标签/合约地址统一走 @ihui/shared/constants/payment，两端不留副本', () => {
    const webLabels = read('src/lib/fiat-labels.ts')
    const apiService = read('../../apps/api/src/services/fiat-account-service.ts')
    const sharedPayment = read('../../packages/shared/src/constants/payment.ts')
    expect(webLabels).toContain('@ihui/shared/constants/payment')
    expect(webLabels).not.toContain('const FIAT_PAYMENT_METHOD_LABELS')
    expect(apiService).toContain('@ihui/shared/constants/payment')
    expect(apiService).not.toContain('const PAYMENT_METHOD_LABELS')
    expect(sharedPayment).toContain('USDT_CONTRACT_ADDRESSES')
  })

  it('渠道推荐逻辑沉淀到 shared，API 推荐端点同源可被智能体调用', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    const apiRoute = read('../../apps/api/src/routes/fiat-account.ts')
    const sharedRecommend = read('../../packages/shared/src/utils/fiat-recharge-channel.ts')
    expect(userPage).toContain('@ihui/shared/utils/fiat-recharge-channel')
    expect(apiRoute).toContain('/recharge-recommendation')
    expect(apiRoute).toContain('@ihui/shared/utils/fiat-recharge-channel')
    expect(apiRoute).toContain('recommendFiatPayMethod')
    expect(sharedRecommend).toContain('recommendFiatPayMethod')
  })

  it('智能推荐：法币优先 → TRC20 → ERC20 → 全未开通返回空，绝不推荐不可用渠道', () => {
    expect(
      recommendFiatPayMethod([
        { code: 'wechat', name: '微信支付', available: false },
        { code: 'alipay', name: '支付宝', available: true },
        { code: 'usdt_trc20', name: 'USDT（TRC20）', available: true },
      ])?.code,
    ).toBe('alipay')
    expect(
      recommendFiatPayMethod([
        { code: 'wechat', name: '微信支付', available: false },
        { code: 'alipay', name: '支付宝', available: false },
        { code: 'usdt_trc20', name: 'USDT（TRC20）', available: true },
        { code: 'usdt_erc20', name: 'USDT（ERC20）', available: true },
      ])?.code,
    ).toBe('usdt_trc20')
    expect(
      recommendFiatPayMethod([
        { code: 'alipay', name: '支付宝', available: false },
        { code: 'usdt_trc20', name: 'USDT（TRC20）', available: false },
        { code: 'usdt_erc20', name: 'USDT（ERC20）', available: true },
      ])?.code,
    ).toBe('usdt_erc20')
    expect(recommendFiatPayMethod([{ code: 'alipay', name: '支付宝', available: false }])).toBeNull()

    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    expect(userPage).toContain('recommendFiatPayMethod')
    expect(userPage).toContain('智能推荐')
  })

  it('USDT 订单状态带白话解释，用户不用猜英文状态含义', () => {
    expect(usdtPaymentStatusHint('pending')).toContain('等待链上到账')
    expect(usdtPaymentStatusHint('confirmed')).toContain('已记入真钱账户本金')
    expect(usdtPaymentStatusHint('expired')).toContain('交易哈希')
    expect(usdtPaymentStatusHint('unknown')).toBe('状态确认中，稍后刷新查看')

    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    expect(userPage).toContain('usdtPaymentStatusHint')
    expect(userPage).not.toContain('（txHash）')
    expect(userPage).toContain('placeholder="粘贴链上交易哈希"')
    expect(userPage).toContain('复制全部支付信息')
  })

  it('充值渠道分「常用支付 / 链上支付（自选）」两组，由服务端 kind 字段决定', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    expect(userPage).toContain("c.kind === 'crypto'")
    expect(userPage).toContain('链上支付（自选）')
    expect(userPage).toContain('USDT 网络')
    expect(userPage).toContain('USDC 网络')
    expect(userPage).toContain('常用支付')
    expect(userPage).toContain('交易所直付')
  })

  it('ERC20 订单提供非托管钱包拉起链接（EIP-681），不碰用户私钥', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    expect(userPage).toContain('buildErc20UsdtPayUri')
    expect(userPage).toContain("usdtOrder.network === 'ERC20'")
    expect(userPage).toContain('平台不保管你的私钥')
  })

  it('USDT 订单带币安/欧易提币指引，不依赖交易所商户号也能充值', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    expect(userPage).toContain('从币安 / 欧易提币到这里')
    expect(userPage).toContain('TRC20（波场）')
    expect(userPage).toContain('ERC20（以太坊）')
  })

  it('刷新/重进页面自动恢复未过期待支付 USDT 订单', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    expect(userPage).toContain('findResumableUsdtOrder')
    expect(userPage).toContain('@/lib/usdt-pending-order')
    expect(userPage).toContain('自动恢复未过期的待支付 USDT 订单')
  })

  it('公开收款地址：API 端点只回合法地址，充值说明页展示可核验地址', () => {    const apiRoute = read('../../apps/api/src/routes/payment-usdt.ts')
    const billing = read('app/(main)/docs/manual/billing/page.tsx')
    const comp = read('app/(main)/docs/manual/billing/PublicUsdtAddresses.tsx')
    expect(apiRoute).toContain('/payment/usdt/public-addresses')
    expect(apiRoute).toContain('isTronAddress(config.trc20Address)')
    expect(billing).toContain('PublicUsdtAddresses')
    expect(comp).toContain('/api/payment/usdt/public-addresses')
  })

  it('多币种扩充：USDC（Polygon）渠道接入下单、钱包直付链接与记录展示', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    const walletUri = read('src/lib/wallet-pay-uri.ts')
    expect(userPage).toContain('POLYGON_USDC')
    expect(userPage).toContain('usdc_polygon')
    expect(userPage).toContain('buildPolygonUsdcPayUri')
    expect(walletUri).toContain('USDC_CONTRACT_ADDRESSES.POLYGON')
  })

  it('X Layer 扩充：USDT/USDC（X Layer）接入下单、提币指引与 EIP-681 钱包直付', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    const walletUri = read('src/lib/wallet-pay-uri.ts')
    expect(userPage).toContain('XLAYER_USDT')
    expect(userPage).toContain('XLAYER_USDC')
    expect(userPage).toContain('usdt_xlayer')
    expect(userPage).toContain('usdc_xlayer')
    expect(userPage).toContain('buildXLayerUsdtPayUri')
    expect(userPage).toContain('X Layer（OKX）')
    expect(walletUri).toContain('XLAYER_CONTRACT_ADDRESSES')
  })

  it('BNB Chain 扩充：USDT/USDC（BEP20，18 位小数）接入下单、提币指引与 EIP-681 钱包直付', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    const walletUri = read('src/lib/wallet-pay-uri.ts')
    const billing = read('app/(main)/docs/manual/billing/page.tsx')
    expect(userPage).toContain('BSC_USDT')
    expect(userPage).toContain('BSC_USDC')
    expect(userPage).toContain('usdt_bsc')
    expect(userPage).toContain('usdc_bsc')
    expect(userPage).toContain('buildBscUsdtPayUri')
    expect(userPage).toContain('BNB Smart Chain（币安链）')
    expect(walletUri).toContain('BSC_CONTRACT_ADDRESSES')
    expect(walletUri).toContain('usdtAmountToUnits(amountUsdt, 18)')
    expect(billing).toContain('BNB Chain')
  })

  it('以太坊 USDC 扩充：ERC20_USDC 接入下单与 EIP-681 直付', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    const walletUri = read('src/lib/wallet-pay-uri.ts')
    expect(userPage).toContain('ERC20_USDC')
    expect(userPage).toContain('usdc_erc20')
    expect(userPage).toContain('buildErc20UsdcPayUri')
    expect(walletUri).toContain('USDC_CONTRACT_ADDRESSES.ERC20')
  })

  it('后台链上渠道页提示各渠道所需环境变量名（只展示变量名）', () => {
    const adminPage = read('app/(main)/admin/fiat-account/page.tsx')
    for (const key of [
      'USDT_TRC20_ADDRESS',
      'USDT_ERC20_ADDRESS',
      'ERC20_RPC_URL',
      'USDC_ERC20_ADDRESS',
      'USDC_POLYGON_ADDRESS',
      'POLYGON_RPC_URL',
      'USDT_XLAYER_ADDRESS',
      'USDC_XLAYER_ADDRESS',
      'XLAYER_RPC_URL',
      'USDT_BSC_ADDRESS',
      'USDC_BSC_ADDRESS',
      'BSC_RPC_URL',
    ]) {
      expect(adminPage).toContain(key)
    }
  })

  it('付款面板提供交易哈希补交核对入口（自动漏单/过期已付款补救）', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    expect(userPage).toContain('/submit-tx')
    expect(userPage).toContain('onSubmitUsdtTx')
    expect(userPage).toContain('已转账但未自动到账？粘贴交易哈希核对入账')
    expect(userPage).toContain('不会仅凭哈希直接入账')
  })

  it('USDT 充值记录等附加面板接口异常不拖垮真钱账户主数据加载', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    expect(userPage).toContain("'/api/payment/usdt/orders?page=1&pageSize=10'")
    expect(userPage).toContain('.catch(() => null)')
    expect(userPage).toContain('不拖垮真钱账户主数据加载')
  })

  it('USDT 付款面板显示订单号并支持复制', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    expect(userPage).toContain('订单号 {usdtOrder.orderId}')
    expect(userPage).toContain("copyText(usdtOrder.orderId, '订单号')")
  })

  it('USDT 订单过期后可一键重新生成订单', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    expect(userPage).toContain('重新生成订单')
    expect(userPage).toContain('正在重新创建订单…')
  })

  it('USDT 付款面板显示剩余有效期倒计时，记录展示实付金额', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    expect(userPage).toContain('usdtOrderRemainingSeconds')
    expect(userPage).toContain('formatCountdown')
    expect(userPage).toContain('等待链上到账 · 剩余')
    expect(userPage).toContain('实付 ')
  })

  it('USDT 已到账记录展示到账时间并支持复制交易哈希', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    expect(userPage).toContain('到账 ')
    expect(userPage).toContain('复制哈希')
    expect(userPage).toContain("copyText(o.txHash ?? '', '交易哈希')")
  })

  it('USDT 充值记录可导出 CSV（含链上交易哈希与区块浏览器链接）', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    expect(userPage).toContain('buildUsdtOrdersCsv')
    expect(userPage).toContain('导出记录')
    expect(userPage).toContain('链上充值记录-')
    // 页面只展示最近 10 条，导出时按 100 条重新拉全量，不能只导出屏上这 10 条
    expect(userPage).toContain('onExportUsdt')
    expect(userPage).toContain('pageSize=100')
  })

  it('USDT 充值记录用链上交易哈希挂区块浏览器凭证，不再只有一串待支付文字', () => {
    const userPage = read('src/features/assets/views/fiat-account/index.tsx')
    const sharedExplorer = read('../../packages/shared/src/utils/usdt-explorer.ts')
    expect(userPage).toContain('/api/payment/usdt/orders')
    expect(userPage).toContain('usdtTxExplorerUrl')
    expect(userPage).toContain('@ihui/shared/utils/usdt-explorer')
    expect(sharedExplorer).toContain('tronscan.org/#/transaction/')
    expect(sharedExplorer).toContain('etherscan.io/tx/')
    expect(userPage).toContain('查看链上凭证')
    expect(userPage).toContain('usdtPaymentStatusLabel')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
