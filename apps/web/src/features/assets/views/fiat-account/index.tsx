// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { formatZhihui } from '@ihui/shared/utils/format'
import {
  moneyNumberFormatMoney,
  moneyNumberFormatMoneyCount,
  moneyNumberFormatPoints,
  moneyNumberFormatPointsCount,
  moneyNumberFormatYuan,
} from '@ihui/shared/ui'
import * as React from 'react'
import { useRouter } from 'next/navigation'
import { QRCodeSVG } from 'qrcode.react'
import { RefreshCw, Wallet } from 'lucide-react'
import { Loading, Button, Card, CardContent, Input, Label, NativeSelect } from '@ihui/ui-react'
import { availableZhihuiCents } from '@ihui/api-client'
import { Tooltip } from '@/components/feedback/Tooltip'
import { MoneyNumberText } from '@/components/common/MoneyNumberText'
import { fetchApi } from '@/lib/api'
import { copyTextToClipboard } from '@/lib/clipboard'
import { downloadBlob } from '@/lib/download'
import { saveRechargeQr } from '@/lib/recharge-qr-session'
import { useToast } from '@/hooks/use-toast'
import {
  fiatTxSourceLabel,
  fiatTxTypeLabel,
  fiatWithdrawStatusLabel,
  usdtPaymentStatusHint,
  usdtPaymentStatusLabel,
} from '@/lib/fiat-labels'
import {
  pickAvailableFiatPayMethod,
  recommendFiatPayMethod,
  type FiatPayMethod,
} from '@ihui/shared/utils/fiat-recharge-channel'
import {
  buildErc20UsdtPayUri,
  buildBscUsdcPayUri,
  buildBscUsdtPayUri,
  buildErc20UsdcPayUri,
  buildArbitrumUsdcPayUri,
  buildAvalancheUsdcPayUri,
  buildBaseUsdcPayUri,
  buildOptimismUsdcPayUri,
  buildPolygonUsdcPayUri,
  buildXLayerUsdcPayUri,
  buildXLayerUsdtPayUri,
} from '@/lib/wallet-pay-uri'
import { usdtAddressExplorerUrl, usdtTxExplorerUrl } from '@ihui/shared/utils/usdt-explorer'
import type { PaymentChannelKind } from '@ihui/shared/constants/payment'
import { buildUsdtOrdersCsv } from '@/lib/usdt-orders-csv'
import {
  findResumableUsdtOrder,
  formatCountdown,
  usdtOrderRemainingSeconds,
} from '@/lib/usdt-pending-order'

interface FiatSummary {
  account: {
    availableCents: number
    frozenCents: number
    principalCents: number
    profitCents: number
    giftCents: number
    totalRechargedCents: number
    totalWithdrawnCents: number
    totalExchangedCents: number
  }
  zhihuiValue: { balanceCents: number; availableCents: number }
  exchangeRate: number
  minExchangeCents: number
  minWithdrawCents: number
  channels: Array<{
    code: string
    name: string
    kind?: PaymentChannelKind
    available: boolean
    note: string
  }>
}

interface FiatTx {
  id: string
  type: string
  source: string
  amountCents: number
  balanceAfterCents: number
  description: string | null
  createdAt: string
}

interface RechargeOrder {
  orderNo: string
  amountCents: number
  refundableCents: number
  exchangedPrincipalCents?: number
  paymentMethodLabel: string
  paidAt: string | null
}

interface FiatWithdrawal {
  id: string
  withdrawalNo: string
  amountCents: number
  actualAmountCents: number
  source: 'principal' | 'profit'
  status: string
  payoutAccount: string | null
  rejectReason?: string | null
  receiptNo?: string | null
  receiptVoucherUrl?: string | null
  createdAt: string
}

interface BankCard {
  id: string
  number: string
  bankName: string
  holder: string
  isDefault: boolean
  readOnly?: boolean
}

interface PaymentCreateData {
  outTradeNo: string
  codeUrl?: string
  payUrl?: string
  mock?: boolean
}

interface UsdtCreateData {
  orderId: string
  address: string
  network:
    | 'TRC20'
    | 'ERC20'
    | 'ERC20_USDC'
    | 'POLYGON_USDC'
    | 'XLAYER_USDT'
    | 'XLAYER_USDC'
    | 'BSC_USDT'
    | 'BSC_USDC'
    | 'BASE_USDC'
    | 'ARBITRUM_USDC'
    | 'OPTIMISM_USDC'
    | 'AVALANCHE_USDC'
  amount: number
  expiresAt: string
  rate?: number
  amountCents?: number
}

interface UsdtPaymentRecord {
  orderId: string
  address: string
  network:
    | 'TRC20'
    | 'ERC20'
    | 'ERC20_USDC'
    | 'POLYGON_USDC'
    | 'XLAYER_USDT'
    | 'XLAYER_USDC'
    | 'BSC_USDT'
    | 'BSC_USDC'
    | 'BASE_USDC'
    | 'ARBITRUM_USDC'
    | 'OPTIMISM_USDC'
    | 'AVALANCHE_USDC'
  amount: string
  amountPaid: string
  txHash: string | null
  status: 'pending' | 'confirmed' | 'expired'
  expiresAt: string
  createdAt: string
  confirmedAt: string | null
}

interface UsdtSubmitTxResult {
  orderId: string
  status: string
  txHash?: string | null
  tokensCredited?: number
  fiatCreditedCents?: number
  pendingReason?: string
}

/** 链上凭证跳转：与赞助页 CryptoDonation 同源浏览器（tronscan / etherscan / polygonscan / oklink），实现见 @ihui/shared/utils/usdt-explorer。 */

/** 该网络是否收 USDC 币种（其余链上渠道收 USDT）。 */
function isUsdcNetwork(network: string): boolean {
  return (
    network === 'POLYGON_USDC' ||
    network === 'ERC20_USDC' ||
    network === 'XLAYER_USDC' ||
    network === 'BSC_USDC' ||
    network === 'BASE_USDC' ||
    network === 'ARBITRUM_USDC' ||
    network === 'OPTIMISM_USDC' ||
    network === 'AVALANCHE_USDC'
  )
}

/** 链上网络的中文展示名（付款标题/提示用）。 */
function onchainNetworkLabel(network: string): string {
  if (network === 'POLYGON_USDC') return 'Polygon'
  if (network === 'ERC20_USDC') return 'ERC20'
  if (network === 'XLAYER_USDT' || network === 'XLAYER_USDC') return 'X Layer'
  if (network === 'BSC_USDT' || network === 'BSC_USDC') return 'BNB Chain'
  if (network === 'BASE_USDC') return 'Base'
  if (network === 'ARBITRUM_USDC') return 'Arbitrum'
  if (network === 'OPTIMISM_USDC') return 'Optimism'
  if (network === 'AVALANCHE_USDC') return 'Avalanche'
  return network
}

/** 提币步骤里交易所网络选项名称。 */
function onchainNetworkStepLabel(network: string): string {
  if (network === 'TRC20') return 'TRC20（波场）'
  if (network === 'ERC20') return 'ERC20（以太坊）'
  if (network === 'ERC20_USDC') return 'ERC20（以太坊）'
  if (network === 'POLYGON_USDC') return 'Polygon（Polygon PoS）'
  if (network === 'XLAYER_USDT' || network === 'XLAYER_USDC') return 'X Layer（OKX）'
  if (network === 'BSC_USDT' || network === 'BSC_USDC') return 'BNB Smart Chain（币安链）'
  if (network === 'BASE_USDC') return 'Base'
  if (network === 'ARBITRUM_USDC') return 'Arbitrum One'
  if (network === 'OPTIMISM_USDC') return 'Optimism（OP Mainnet）'
  if (network === 'AVALANCHE_USDC') return 'Avalanche C-Chain'
  return network
}

const formatYuanPlain = moneyNumberFormatYuan
const fmt = moneyNumberFormatMoney
const fmtMoneyValue = moneyNumberFormatMoney
const fmtMoneyCount = moneyNumberFormatMoneyCount
const fmtPointsValue = moneyNumberFormatPoints
const fmtPointsCount = moneyNumberFormatPointsCount
const toCents = (raw: string) => {
  const value = Number(raw)
  return Number.isFinite(value) ? Math.round(value * 100) : 0
}

function errorText(result: { error?: string }, fallback: string) {
  return result.error || fallback
}

export default function FiatAccountView() {
  const router = useRouter()
  const toast = useToast()
  const [summary, setSummary] = React.useState<FiatSummary | null>(null)
  const [txs, setTxs] = React.useState<FiatTx[]>([])
  const [txTotal, setTxTotal] = React.useState(0)
  const [txPage, setTxPage] = React.useState(1)
  const [txType, setTxType] = React.useState('')
  const [exportBusy, setExportBusy] = React.useState(false)
  const [orders, setOrders] = React.useState<RechargeOrder[]>([])
  const [withdrawals, setWithdrawals] = React.useState<FiatWithdrawal[]>([])
  const [cards, setCards] = React.useState<BankCard[]>([])
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState('')
  const [rechargeYuan, setRechargeYuan] = React.useState('100')
  const [payMethod, setPayMethod] = React.useState<FiatPayMethod>('wechat')
  const [usdtOrder, setUsdtOrder] = React.useState<UsdtCreateData | null>(null)
  const [usdtOrderStatus, setUsdtOrderStatus] = React.useState<'pending' | 'expired'>('pending')
  const [usdtTxHash, setUsdtTxHash] = React.useState('')
  const [usdtTxBusy, setUsdtTxBusy] = React.useState(false)
  const [usdtTxFeedback, setUsdtTxFeedback] = React.useState<string | null>(null)
  const [usdtRecords, setUsdtRecords] = React.useState<UsdtPaymentRecord[]>([])
  const [exchangeYuan, setExchangeYuan] = React.useState('')
  const [withdrawSource, setWithdrawSource] = React.useState<'principal' | 'profit'>('principal')
  const [withdrawYuan, setWithdrawYuan] = React.useState('')
  const [rechargeOrderNo, setRechargeOrderNo] = React.useState('')
  const [bankCardId, setBankCardId] = React.useState('')

  const load = React.useCallback(async () => {
    const txQs = new URLSearchParams({ page: String(txPage), pageSize: '20' })
    if (txType) txQs.set('source', txType)
    const [sumRes, txRes, orderRes, wdRes, cardRes, usdtRes] = await Promise.all([
      fetchApi<FiatSummary>('/api/fiat-account/summary'),
      // 除账户汇总外均为附加面板数据：单路失败记 null，不拖垮真钱账户主数据加载
      fetchApi<{ items: FiatTx[]; total: number }>(
        `/api/fiat-account/transactions?${txQs.toString()}`,
      ).catch(() => null),
      fetchApi<RechargeOrder[]>('/api/fiat-account/recharge-orders').catch(() => null),
      fetchApi<FiatWithdrawal[]>('/api/fiat-account/withdrawals').catch(() => null),
      fetchApi<BankCard[] | { items?: BankCard[] }>('/api/zhihui-value/bank-cards').catch(
        () => null,
      ),
      // USDT 充值记录属附加信息：单路失败记 null，不拖垮真钱账户主数据加载
      fetchApi<{ records: UsdtPaymentRecord[] }>(
        '/api/payment/usdt/orders?page=1&pageSize=10',
      ).catch(() => null),
    ])
    if (!sumRes.success) throw new Error(errorText(sumRes, '加载真钱账户失败'))
    setSummary(sumRes.data)
    setPayMethod((prev) => pickAvailableFiatPayMethod(sumRes.data.channels, prev) ?? prev)
    setTxs(txRes && txRes.success ? txRes.data.items : [])
    setTxTotal(txRes && txRes.success ? txRes.data.total : 0)
    const records = usdtRes && usdtRes.success ? usdtRes.data.records : []
    setUsdtRecords(records)
    // 刷新/重进页面时自动恢复未过期的待支付 USDT 订单，不用重新下单
    const resumable = findResumableUsdtOrder(records)
    if (resumable) {
      setUsdtOrder((prev) =>
        prev
          ? prev
          : {
              orderId: resumable.orderId,
              address: resumable.address,
              network: resumable.network,
              amount: Number(resumable.amount),
              expiresAt: resumable.expiresAt,
            },
      )
    }
    const nextOrders = orderRes && orderRes.success ? orderRes.data : []
    setOrders(nextOrders)
    setRechargeOrderNo(
      (prev) => prev || nextOrders.find((item) => item.refundableCents > 0)?.orderNo || '',
    )
    setWithdrawals(wdRes && wdRes.success ? wdRes.data : [])
    const rawCards = cardRes && cardRes.success ? cardRes.data : []
    const nextCards = (Array.isArray(rawCards) ? rawCards : rawCards.items || []).filter(
      (c) => !c.readOnly,
    )
    setCards(nextCards)
    setBankCardId(
      (prev) => prev || nextCards.find((c) => c.isDefault)?.id || nextCards[0]?.id || '',
    )
  }, [txPage, txType])

  React.useEffect(() => {
    setLoading(true)
    load()
      .catch((e) => toast.error(toFriendlyOr(e, '加载真钱账户失败')))
      .finally(() => setLoading(false))
  }, [load])

  const refresh = async () => {
    try {
      await load()
    } catch (e) {
      toast.error(toFriendlyOr(e, '刷新失败'))
    }
  }

  const onExport = async () => {
    setExportBusy(true)
    try {
      const qs = new URLSearchParams()
      if (txType) qs.set('source', txType)
      const r = await fetchApi<{ list: FiatTx[] }>(
        `/api/fiat-account/transactions/export${qs.toString() ? `?${qs.toString()}` : ''}`,
      )
      if (!r.success) {
        toast.error(errorText(r, '导出账单失败'))
        return
      }
      const header = ['时间', '类型', '来源', '金额(元)', '变动后余额(元)', '说明']
      const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
      const lines = r.data.list.map((tx) =>
        [
          tx.createdAt.slice(0, 19).replace('T', ' '),
          fiatTxTypeLabel(tx.type),
          fiatTxSourceLabel(tx.source),
          formatYuanPlain(tx.amountCents / 100),
          formatYuanPlain(tx.balanceAfterCents / 100),
          tx.description || '',
        ]
          .map((v) => esc(String(v)))
          .join(','),
      )
      const csv = `\uFEFF${header.map(esc).join(',')}\n${lines.join('\n')}`
      downloadBlob(
        new Blob([csv], { type: 'text/csv;charset=utf-8' }),
        `真钱账户流水-${new Date().toISOString().slice(0, 10)}.csv`,
      )
      toast.success(`已导出 ${r.data.list.length} 条流水`)
    } catch (e) {
      toast.error(toFriendlyOr(e, '导出账单失败'))
    } finally {
      setExportBusy(false)
    }
  }

  /** 导出 USDT 充值记录：页面只展示最近 10 条，导出时重新拉一次全量（最多 100 条）。 */
  const onExportUsdt = async () => {
    try {
      const r = await fetchApi<{ records: UsdtPaymentRecord[]; total: number }>(
        '/api/payment/usdt/orders?page=1&pageSize=100',
      )
      const all = r.success ? r.data.records : usdtRecords
      if (all.length === 0) return
      downloadBlob(
        new Blob([buildUsdtOrdersCsv(all)], { type: 'text/csv;charset=utf-8' }),
        `链上充值记录-${new Date().toISOString().slice(0, 10)}.csv`,
      )
      toast.success(`已导出 ${all.length} 条链上充值记录`)
    } catch (e) {
      toast.error(toFriendlyOr(e, '导出链上充值记录失败'))
    }
  }

  const copyText = async (text: string, label: string) => {
    if (await copyTextToClipboard(text)) {
      toast.success(`${label}已复制`)
    } else {
      toast.error('复制失败，请手动选择复制')
    }
  }

  const usdtOrderId = usdtOrder?.orderId
  const [usdtNowMs, setUsdtNowMs] = React.useState(() => Date.now())
  React.useEffect(() => {
    if (!usdtOrder || usdtOrderStatus === 'expired') return
    setUsdtNowMs(Date.now())
    const tick = window.setInterval(() => setUsdtNowMs(Date.now()), 1000)
    return () => window.clearInterval(tick)
  }, [usdtOrder, usdtOrderStatus])
  const usdtRemainingSec = usdtOrder
    ? usdtOrderRemainingSeconds(usdtOrder.expiresAt, usdtNowMs)
    : 0
  React.useEffect(() => {
    if (usdtOrder && usdtOrderStatus !== 'expired' && usdtRemainingSec <= 0) {
      setUsdtOrderStatus('expired')
    }
  }, [usdtOrder, usdtOrderStatus, usdtRemainingSec])
  React.useEffect(() => {
    if (!usdtOrderId) return
    let cancelled = false
    const check = async () => {
      try {
        const r = await fetchApi<{ status: string }>(
          `/api/payment/usdt/order/${encodeURIComponent(usdtOrderId)}`,
        )
        if (cancelled || !r.success) return
        if (r.data.status === 'confirmed') {
          if (timer) window.clearInterval(timer)
          setUsdtOrder(null)
          setUsdtOrderStatus('pending')
          toast.success('USDT 已到账，已计入真钱账户本金')
          await refresh()
        } else if (r.data.status === 'expired') {
          setUsdtOrderStatus('expired')
          if (timer) window.clearInterval(timer)
        }
      } catch {
        // 网络波动时保持轮询，下一次自动重试
      }
    }
    void check()
    const timer = window.setInterval(() => void check(), 5000)
    return () => {
      cancelled = true
      if (timer) window.clearInterval(timer)
    }
  }, [usdtOrderId])

  const onRecharge = async () => {
    if (!summary?.channels.some((c) => c.code === payMethod && c.available)) {
      toast.error('当前充值渠道暂未开通，请选择其他可用渠道')
      return
    }
    const yuan = Number(rechargeYuan)
    if (!Number.isInteger(yuan) || yuan < 1) {
      toast.error('请输入整数金额，至少 1 元')
      return
    }
    const amountCents = yuan * 100
    setBusy('recharge')
    try {
      if (
        payMethod === 'usdt_trc20' ||
        payMethod === 'usdt_erc20' ||
        payMethod === 'usdc_erc20' ||
        payMethod === 'usdc_polygon' ||
        payMethod === 'usdt_xlayer' ||
        payMethod === 'usdc_xlayer' ||
        payMethod === 'usdt_bsc' ||
        payMethod === 'usdc_bsc' ||
        payMethod === 'usdc_base' ||
        payMethod === 'usdc_arbitrum' ||
        payMethod === 'usdc_optimism' ||
        payMethod === 'usdc_avalanche'
      ) {
        const network =
          payMethod === 'usdt_trc20'
            ? 'TRC20'
            : payMethod === 'usdt_erc20'
              ? 'ERC20'
              : payMethod === 'usdc_erc20'
                ? 'ERC20_USDC'
                : payMethod === 'usdc_polygon'
                ? 'POLYGON_USDC'
                : payMethod === 'usdt_xlayer'
                  ? 'XLAYER_USDT'
                  : payMethod === 'usdc_xlayer'
                    ? 'XLAYER_USDC'
                    : payMethod === 'usdt_bsc'
                      ? 'BSC_USDT'
                      : payMethod === 'usdc_bsc'
                        ? 'BSC_USDC'
                        : payMethod === 'usdc_base'
                          ? 'BASE_USDC'
                          : payMethod === 'usdc_arbitrum'
                            ? 'ARBITRUM_USDC'
                            : payMethod === 'usdc_optimism'
                              ? 'OPTIMISM_USDC'
                              : 'AVALANCHE_USDC'
        const r = await fetchApi<UsdtCreateData>('/api/fiat-account/usdt/create', {
          method: 'POST',
          body: JSON.stringify({ amountCents, network }),
        })
        if (!r.success) {
          toast.error(errorText(r, '创建链上充值订单失败'))
          return
        }
        setUsdtOrderStatus('pending')
        setUsdtOrder(r.data)
        setUsdtTxHash('')
        setUsdtTxFeedback(null)
        toast.success('链上充值订单已创建，请按页面显示的金额转账')
        return
      }
      const subject = encodeURIComponent('真钱账户充值')
      const r =
        payMethod === 'wechat'
          ? await fetchApi<PaymentCreateData>(
              `/api/payments/wechat/native?amount=${amountCents}&orderType=11&description=${subject}`,
              { method: 'POST' },
            )
          : await fetchApi<PaymentCreateData>(
              `/api/payments/alipay/create?amount=${yuan}&orderType=11&subject=${subject}`,
              { method: 'POST' },
            )
      if (!r.success) {
        toast.error(errorText(r, '创建充值订单失败'))
        return
      }
      if (r.data.mock || (!r.data.codeUrl && !r.data.payUrl)) {
        toast.error('当前支付通道暂不可用，请稍后再试')
        return
      }
      saveRechargeQr(r.data.outTradeNo, { codeUrl: r.data.codeUrl, payUrl: r.data.payUrl })
      router.push(
        `/assets/recharge/success?orderNo=${encodeURIComponent(r.data.outTradeNo)}&scene=fiat`,
      )
    } catch (e) {
      toast.error(toFriendlyOr(e, '创建充值订单失败'))
    } finally {
      setBusy('')
    }
  }

  const onSubmitUsdtTx = async () => {
    const orderId = usdtOrder?.orderId
    const txHash = usdtTxHash.trim()
    if (!orderId || !txHash) {
      toast.error('请粘贴交易哈希')
      return
    }
    setUsdtTxBusy(true)
    setUsdtTxFeedback(null)
    try {
      const r = await fetchApi<UsdtSubmitTxResult>(
        `/api/payment/usdt/order/${encodeURIComponent(orderId)}/submit-tx`,
        { method: 'POST', body: JSON.stringify({ txHash }) },
      )
      if (!r.success) {
        const msg = errorText(r, '核对交易哈希失败')
        setUsdtTxFeedback(msg)
        toast.error(msg)
        return
      }
      if (r.data.status === 'confirmed') {
        setUsdtOrder(null)
        setUsdtOrderStatus('pending')
        setUsdtTxHash('')
        setUsdtTxFeedback(null)
        toast.success('链上核对通过，已记入真钱账户本金')
        await refresh()
        return
      }
      setUsdtTxFeedback(
        r.data.pendingReason || '暂未通过链上核对，请确认交易成功并等待确认数满足后重试',
      )
    } catch (e) {
      const msg = toFriendlyOr(e, '核对交易哈希失败')
      setUsdtTxFeedback(msg)
      toast.error(msg)
    } finally {
      setUsdtTxBusy(false)
    }
  }

  const onExchange = async () => {
    const amountCents = toCents(exchangeYuan)
    if (amountCents < 100) {
      toast.error('兑换金额至少 1 元')
      return
    }
    setBusy('exchange')
    try {
      const r = await fetchApi<{ amountCents: number; zhihuiBalanceAfterCents: number }>(
        '/api/fiat-account/exchange',
        { method: 'POST', body: JSON.stringify({ amountCents }) },
      )
      if (!r.success) {
        toast.error(errorText(r, '兑换失败'))
        return
      }
      toast.success(`已按 1 元 = 100 智汇值兑换 ${formatZhihui(r.data.amountCents)} 智汇值`)
      setExchangeYuan('')
      await refresh()
    } catch (e) {
      toast.error(toFriendlyOr(e, '兑换失败'))
    } finally {
      setBusy('')
    }
  }

  const onWithdraw = async () => {
    const amountCents = toCents(withdrawYuan)
    if (amountCents < 100) {
      toast.error('提现金额至少 1 元')
      return
    }
    if (withdrawSource === 'principal' && !rechargeOrderNo) {
      toast.error('请选择一笔可原路退回的充值订单')
      return
    }
    if (withdrawSource === 'profit' && !bankCardId) {
      toast.error('请先绑定一张收款银行卡')
      return
    }
    setBusy('withdraw')
    try {
      const r = await fetchApi<FiatWithdrawal>('/api/fiat-account/withdrawals', {
        method: 'POST',
        body: JSON.stringify({
          amountCents,
          source: withdrawSource,
          channel: withdrawSource === 'principal' ? 'original' : 'bank_card',
          ...(withdrawSource === 'principal' ? { rechargeOrderNo } : { bankCardId }),
        }),
      })
      if (!r.success) {
        toast.error(errorText(r, '提交提现申请失败'))
        return
      }
      toast.success('提现申请已提交，等待后台审核')
      setWithdrawYuan('')
      await refresh()
    } catch (e) {
      toast.error(toFriendlyOr(e, '提交提现申请失败'))
    } finally {
      setBusy('')
    }
  }

  if (loading && !summary) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
        <Loading iconOnly size="md" className="h-4 w-4" />
        <span>正在加载真钱账户…</span>
      </div>
    )
  }
  if (!summary) return null
  const acc = summary.account
  const selectedOrder = orders.find((o) => o.orderNo === rechargeOrderNo)
  const availableOrders = orders.filter((o) => o.refundableCents > 0)
  const selectedChannel = summary.channels.find((c) => c.code === payMethod)
  const selectedChannelAvailable = Boolean(selectedChannel?.available)
  const hasAvailableChannel = summary.channels.some((c) => c.available)
  const selectedMethodName = selectedChannel?.name ?? '可用渠道'
  const fiatChannels = summary.channels.filter((c) => c.kind !== 'crypto' && c.kind !== 'exchange')
  const cryptoChannels = summary.channels.filter((c) => c.kind === 'crypto')
  const usdtCryptoChannels = cryptoChannels.filter((c) => c.code.startsWith('usdt_'))
  const usdcCryptoChannels = cryptoChannels.filter((c) => c.code.startsWith('usdc_'))
  const exchangeChannels = summary.channels.filter((c) => c.kind === 'exchange')
  const recommendation = recommendFiatPayMethod(summary.channels)
  const renderChannelButton = (c: FiatSummary['channels'][number]) => (
    <Tooltip key={c.code} content={c.note}>
      <span className="inline-flex">
        <Button
          type="button"
          size="sm"
          variant={c.available && payMethod === c.code ? 'default' : 'outline'}
          disabled={!c.available}
          onClick={() => c.available && setPayMethod(c.code as FiatPayMethod)}
        >
          {c.name}
          {!c.available ? '（待开通）' : ''}
        </Button>
      </span>
    </Tooltip>
  )
  const summaryCards: Array<{ label: string; cents?: number; points?: number; text?: string }> = [
    { label: '可用真钱', cents: acc.availableCents },
    { label: '充值本金（可原路退回）', cents: acc.principalCents },
    { label: '收益（可提现）', cents: acc.profitCents },
    { label: '赠金（不可提现）', cents: acc.giftCents },
    { label: '提现冻结', cents: acc.frozenCents },
    { label: '可用智汇值', points: availableZhihuiCents(summary.zhihuiValue) },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-heading font-semibold">真钱账户</h2>
          <p className="text-body text-muted-foreground mt-1">
            先储值真钱，再按 1 元 = 100 智汇值自己手动兑换；充值本金可按原路退回，赠送金额不可提现。
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void refresh()}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          刷新
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {summaryCards.map((item) => (
          <Card key={item.label}>
            <CardContent className="p-4">
              <div className="text-label text-muted-foreground">{item.label}</div>
              <div className="mt-1.5 text-display font-semibold tabular-nums">
                {item.cents !== undefined ? (
                  <MoneyNumberText
                    value={item.cents}
                    format={fmtMoneyValue}
                    formatCount={(value) => fmtMoneyCount(value)}
                    tone="money"
                  />
                ) : item.points !== undefined ? (
                  <MoneyNumberText
                    value={item.points}
                    format={fmtPointsValue}
                    formatCount={(value) => fmtPointsCount(value)}
                    tone="neutral"
                  />
                ) : (
                  item.text
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center gap-2 font-semibold">
              <Wallet className="h-4 w-4" />
              充值到真钱账户
            </div>
            <div className="space-y-2">
              {fiatChannels.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-label text-muted-foreground">常用支付</div>
                  <div className="flex flex-wrap gap-2">{fiatChannels.map(renderChannelButton)}</div>
                </div>
              ) : null}
              {cryptoChannels.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-label text-muted-foreground">链上支付（自选）</div>
                  <div className="space-y-1.5">
                    {usdtCryptoChannels.length > 0 ? (
                      <div className="space-y-1">
                        <div className="text-label text-muted-foreground">USDT 网络</div>
                        <div className="flex flex-wrap gap-2">
                          {usdtCryptoChannels.map(renderChannelButton)}
                        </div>
                      </div>
                    ) : null}
                    {usdcCryptoChannels.length > 0 ? (
                      <div className="space-y-1">
                        <div className="text-label text-muted-foreground">USDC 网络</div>
                        <div className="flex flex-wrap gap-2">
                          {usdcCryptoChannels.map(renderChannelButton)}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
              {exchangeChannels.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-label text-muted-foreground">交易所直付</div>
                  <div className="flex flex-wrap gap-2">{exchangeChannels.map(renderChannelButton)}</div>
                </div>
              ) : null}
            </div>
            {recommendation ? (
              <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
                <span>
                  智能推荐：{recommendation.name}（{recommendation.reason}）
                </span>
                {payMethod !== recommendation.code ? (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => setPayMethod(recommendation.code)}
                  >
                    采用
                  </Button>
                ) : null}
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="fiat-recharge">充值金额（元）</Label>
              <Input
                id="fiat-recharge"
                inputMode="numeric"
                value={rechargeYuan}
                onChange={(e) => setRechargeYuan(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="100"
              />
            </div>
            <Button
              className="w-full"
              disabled={busy === 'recharge' || !selectedChannelAvailable}
              onClick={() => void onRecharge()}
            >
              {busy === 'recharge'
                ? '正在创建支付订单…'
                : !hasAvailableChannel
                  ? '暂无可用充值渠道'
                  : !selectedChannelAvailable
                    ? '请选择已开通的充值渠道'
                    : `用${selectedMethodName}充值`}
            </Button>
            <p className="text-label text-muted-foreground">
              支持微信、支付宝及 USDT / USDC（TRC20、ERC20、Polygon、X Layer、BNB Chain）
              链上转账；银行卡、信用卡可在微信或支付宝收银台选择付款。到账后先进入真钱账户本金，再由你手动兑换智汇值。每笔
              链上到账均可在下方充值记录中按交易哈希在链上核验。
            </p>
            {usdtOrder ? (
              <div className="space-y-2.5 rounded-lg border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold">
                    支付 {isUsdcNetwork(usdtOrder.network) ? 'USDC' : 'USDT'}（
                    {onchainNetworkLabel(usdtOrder.network)}）
                  </div>
                  <span className="text-label text-muted-foreground">
                    {usdtOrderStatus === 'expired'
                      ? '已过期'
                      : usdtRemainingSec > 0
                        ? `等待链上到账 · 剩余 ${formatCountdown(usdtRemainingSec)}`
                        : '等待链上到账'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-label text-muted-foreground">
                  <span className="min-w-0 flex-1 break-all">订单号 {usdtOrder.orderId}</span>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => void copyText(usdtOrder.orderId, '订单号')}
                  >
                    复制
                  </Button>
                </div>
                <div className="flex justify-center rounded-md bg-white p-2">
                  <QRCodeSVG value={usdtOrder.address} size={124} />
                </div>
                <div className="space-y-1">
                  <div className="text-label text-muted-foreground">收款地址</div>
                  <div className="flex items-start gap-2">
                    <code className="flex-1 break-all text-label">{usdtOrder.address}</code>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => void copyText(usdtOrder.address, '收款地址')}
                    >
                      复制
                    </Button>
                  </div>
                  <a
                    className="inline-block text-label text-primary underline-offset-2 hover:underline"
                    href={usdtAddressExplorerUrl(usdtOrder.network, usdtOrder.address)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    在区块浏览器核验收款地址 ↗
                  </a>
                </div>
                <div className="space-y-1">
                  <div className="text-label text-muted-foreground">
                    应付金额（请精确到 6 位小数）
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums">
                      {Number(usdtOrder.amount).toFixed(6)}{' '}
                      {isUsdcNetwork(usdtOrder.network) ? 'USDC' : 'USDT'}
                    </span>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => void copyText(Number(usdtOrder.amount).toFixed(6), '应付金额')}
                    >
                      复制
                    </Button>
                  </div>
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    void copyText(
                      [
                        `网络：${onchainNetworkLabel(usdtOrder.network)}`,
                        `币种：${isUsdcNetwork(usdtOrder.network) ? 'USDC' : 'USDT'}`,
                        `金额：${Number(usdtOrder.amount).toFixed(6)} ${
                          isUsdcNetwork(usdtOrder.network) ? 'USDC' : 'USDT'
                        }`,
                        `收款地址：${usdtOrder.address}`,
                        `订单号：${usdtOrder.orderId}`,
                      ].join('\n'),
                      '支付信息',
                    )
                  }
                >
                  复制全部支付信息
                </Button>
                {usdtOrder.network === 'ERC20' ||
                usdtOrder.network === 'ERC20_USDC' ||
                usdtOrder.network === 'POLYGON_USDC' ||
                usdtOrder.network === 'XLAYER_USDT' ||
                usdtOrder.network === 'XLAYER_USDC' ||
                usdtOrder.network === 'BSC_USDT' ||
                usdtOrder.network === 'BSC_USDC' ||
                usdtOrder.network === 'BASE_USDC' ||
                usdtOrder.network === 'ARBITRUM_USDC' ||
                usdtOrder.network === 'OPTIMISM_USDC' ||
                usdtOrder.network === 'AVALANCHE_USDC' ? (
                  <div className="space-y-1">
                    <a
                      className="text-label text-primary underline-offset-2 hover:underline"
                      href={
                        usdtOrder.network === 'ERC20_USDC'
                          ? buildErc20UsdcPayUri(
                              usdtOrder.address,
                              Number(usdtOrder.amount).toFixed(6),
                            )
                          : usdtOrder.network === 'POLYGON_USDC'
                          ? buildPolygonUsdcPayUri(
                              usdtOrder.address,
                              Number(usdtOrder.amount).toFixed(6),
                            )
                          : usdtOrder.network === 'XLAYER_USDT'
                            ? buildXLayerUsdtPayUri(
                                usdtOrder.address,
                                Number(usdtOrder.amount).toFixed(6),
                              )
                            : usdtOrder.network === 'XLAYER_USDC'
                              ? buildXLayerUsdcPayUri(
                                  usdtOrder.address,
                                  Number(usdtOrder.amount).toFixed(6),
                                )
                              : usdtOrder.network === 'BSC_USDT'
                                ? buildBscUsdtPayUri(
                                    usdtOrder.address,
                                    Number(usdtOrder.amount).toFixed(6),
                                  )
                                : usdtOrder.network === 'BSC_USDC'
                                  ? buildBscUsdcPayUri(
                                      usdtOrder.address,
                                      Number(usdtOrder.amount).toFixed(6),
                                    )
                                  : usdtOrder.network === 'BASE_USDC'
                                    ? buildBaseUsdcPayUri(
                                        usdtOrder.address,
                                        Number(usdtOrder.amount).toFixed(6),
                                      )
                                    : usdtOrder.network === 'ARBITRUM_USDC'
                                      ? buildArbitrumUsdcPayUri(
                                          usdtOrder.address,
                                          Number(usdtOrder.amount).toFixed(6),
                                        )
                                      : usdtOrder.network === 'OPTIMISM_USDC'
                                        ? buildOptimismUsdcPayUri(
                                            usdtOrder.address,
                                            Number(usdtOrder.amount).toFixed(6),
                                          )
                                        : usdtOrder.network === 'AVALANCHE_USDC'
                                          ? buildAvalancheUsdcPayUri(
                                              usdtOrder.address,
                                              Number(usdtOrder.amount).toFixed(6),
                                            )
                                          : buildErc20UsdtPayUri(
                                              usdtOrder.address,
                                              Number(usdtOrder.amount).toFixed(6),
                                            )
                      }
                    >
                      在 EVM 钱包中打开付款（自动带入金额）
                    </a>
                    <p className="text-label text-muted-foreground">
                      使用 MetaMask 等自托管钱包时会自动带入收款地址与金额；未识别请手动复制地址和金额。平台不保管你的私钥。
                    </p>
                  </div>
                ) : null}
                <p className="text-label text-muted-foreground">
                  请在 30 分钟内通过{' '}
                  {onchainNetworkLabel(usdtOrder.network)}{' '}
                  网络转入；金额尾差用于自动匹配订单，切勿少付或多付。确认到账后自动记入真钱账户本金。
                </p>
                <details className="rounded-md bg-muted-soft px-3 py-2 text-label">
                  <summary className="cursor-pointer text-muted-foreground">
                    从币安 / 欧易提币到这里？点开看步骤
                  </summary>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-muted-foreground">
                    <li>
                      打开币安或欧易 App → 资产 → 提币 → 选择{' '}
                      {isUsdcNetwork(usdtOrder.network) ? 'USDC' : 'USDT'}
                    </li>
                    <li>
                      网络选择{' '}
                      <span className="font-medium">
                        {onchainNetworkStepLabel(usdtOrder.network)}
                      </span>
                      ，粘贴上方收款地址
                    </li>
                    <li>提币数量填上方应付金额（精确到 6 位小数），提交并完成安全验证</li>
                    <li>提币一般几分钟内上链，到账后本页自动识别并记入真钱账户本金</li>
                  </ol>
                </details>
                {usdtOrderStatus === 'expired' ? (
                  <div className="space-y-2">
                    <p className="text-label text-destructive">
                      订单已过期。如您已完成转账，请保留交易哈希并联系客服人工核对。
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      disabled={busy === 'recharge'}
                      onClick={() => void onRecharge()}
                    >
                      {busy === 'recharge' ? '正在重新创建订单…' : '重新生成订单'}
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => void refresh()}
                  >
                    我已完成支付，刷新到账状态
                  </Button>
                )}
                <div className="space-y-1.5 rounded-md bg-muted-soft p-2.5">
                  <div className="text-label text-muted-foreground">
                    已转账但未自动到账？粘贴交易哈希核对入账
                  </div>
                  <div className="flex gap-2">
                    <Input
                      id="usdt-tx-hash"
                      value={usdtTxHash}
                      onChange={(e) => setUsdtTxHash(e.target.value)}
                      placeholder="粘贴链上交易哈希"
                      aria-label="链上交易哈希"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={usdtTxBusy || !usdtTxHash.trim()}
                      onClick={() => void onSubmitUsdtTx()}
                    >
                      {usdtTxBusy ? '核对中…' : '核对入账'}
                    </Button>
                  </div>
                  {usdtTxFeedback ? (
                    <p className="text-label text-destructive">{usdtTxFeedback}</p>
                  ) : null}
                  <p className="text-label text-muted-foreground">
                    系统会链上校验收款地址、金额与确认数，不会仅凭哈希直接入账。
                  </p>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="font-semibold">手动兑换智汇值（1 元 = 100 智汇值）</div>
            <div className="text-label text-muted-foreground">
              可用真钱 {fmt(acc.availableCents)}；兑换后不可撤回，按「赠金 → 收益 → 本金」扣减。
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fiat-exchange">兑换金额（元）</Label>
              <Input
                id="fiat-exchange"
                inputMode="decimal"
                value={exchangeYuan}
                onChange={(e) => setExchangeYuan(e.target.value)}
                placeholder="例如 50"
              />
            </div>
            <div className="flex gap-2">
              {[50, 100, 500].map((v) => (
                <Button
                  key={v}
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setExchangeYuan(String(v))}
                >
                  ¥{v}
                </Button>
              ))}
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => setExchangeYuan(formatYuanPlain(acc.availableCents / 100))}
              >
                全部
              </Button>
            </div>
            <Button
              className="w-full"
              disabled={busy === 'exchange'}
              onClick={() => void onExchange()}
            >
              {busy === 'exchange' ? '正在兑换…' : '确认兑换成智汇值'}
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold">链上充值记录（USDT / USDC，链上可核验）</div>
            <div className="flex items-center gap-2">
              <span className="text-label text-muted-foreground">
                已到账订单可查看链上交易凭证
              </span>
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={usdtRecords.length === 0}
                onClick={() => void onExportUsdt()}
              >
                导出记录
              </Button>
            </div>
          </div>
          {usdtRecords.length === 0 ? (
            <p className="text-label text-muted-foreground">暂无链上充值记录。</p>
          ) : (
            <div className="space-y-1.5">
              {usdtRecords.map((o) => (
                <div
                  key={o.orderId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted-soft px-3 py-2 text-label"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-medium">
                      {Number(o.amount).toFixed(6)}{' '}
                      {isUsdcNetwork(o.network) ? 'USDC' : 'USDT'}（
                      {onchainNetworkLabel(o.network)}）
                      {Number(o.amountPaid) > 0
                        ? ` · 实付 ${Number(o.amountPaid).toFixed(6)}`
                        : ''}
                    </div>
                    <div className="text-muted-foreground">
                      {o.createdAt.slice(0, 19).replace('T', ' ')} · 订单 {o.orderId}
                      {o.confirmedAt
                        ? ` · 到账 ${o.confirmedAt.slice(0, 19).replace('T', ' ')}`
                        : ''}
                    </div>
                    <div className="text-muted-foreground">
                      {usdtPaymentStatusHint(o.status)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={
                        o.status === 'confirmed' ? undefined : 'text-muted-foreground'
                      }
                    >
                      {usdtPaymentStatusLabel(o.status)}
                    </span>
                    {o.status === 'confirmed' && o.txHash ? (
                      <>
                        <a
                          className="text-primary underline-offset-2 hover:underline"
                          href={usdtTxExplorerUrl(o.network, o.txHash)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          查看链上凭证
                        </a>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => void copyText(o.txHash ?? '', '交易哈希')}
                        >
                          复制哈希
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="font-semibold">提现申请（分来源管理）</div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={withdrawSource === 'principal' ? 'default' : 'outline'}
              onClick={() => setWithdrawSource('principal')}
            >
              充值本金原路退回
            </Button>
            <Button
              size="sm"
              variant={withdrawSource === 'profit' ? 'default' : 'outline'}
              onClick={() => setWithdrawSource('profit')}
            >
              收益提现到银行卡
            </Button>
          </div>
          {withdrawSource === 'principal' ? (
            <div className="space-y-2">
              {availableOrders.length === 0 ? (
                <p className="text-label text-muted-foreground">暂无可原路退回的已支付充值订单。</p>
              ) : (
                <NativeSelect
                  className="w-full rounded-md border border-line-container bg-background px-3 py-2 text-body"
                  value={rechargeOrderNo}
                  onChange={(e) => setRechargeOrderNo(e.target.value)}
                >
                  {availableOrders.map((o) => (
                    <option key={o.orderNo} value={o.orderNo}>
                      {o.orderNo} · {o.paymentMethodLabel} · 可退 {fmt(o.refundableCents)}
                      {o.exchangedPrincipalCents
                        ? ` · 已兑换本金 ${fmt(o.exchangedPrincipalCents)}`
                        : ''}
                    </option>
                  ))}
                </NativeSelect>
              )}
              {selectedOrder ? (
                <p className="text-label text-muted-foreground">
                  本金余额 {fmt(acc.principalCents)}；该笔充值 {fmt(selectedOrder.amountCents)}
                  ，已兑换本金 {fmt(selectedOrder.exchangedPrincipalCents ?? 0)}，最多可退{' '}
                  {fmt(selectedOrder.refundableCents)}。
                </p>
              ) : null}
            </div>
          ) : (
            <div className="space-y-2">
              {cards.length === 0 ? (
                <p className="text-label text-muted-foreground">
                  还没有绑定收款银行卡，请先到「银行卡管理」添加。
                </p>
              ) : (
                <NativeSelect
                  className="w-full rounded-md border border-line-container bg-background px-3 py-2 text-body"
                  value={bankCardId}
                  onChange={(e) => setBankCardId(e.target.value)}
                >
                  {cards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.bankName} {c.number}
                    </option>
                  ))}
                </NativeSelect>
              )}
              <p className="text-label text-muted-foreground">
                可提现收益 {fmt(acc.profitCents)}。
              </p>
            </div>
          )}
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[160px] flex-1 space-y-1.5">
              <Label htmlFor="fiat-withdraw">提现金额（元）</Label>
              <Input
                id="fiat-withdraw"
                inputMode="decimal"
                value={withdrawYuan}
                onChange={(e) => setWithdrawYuan(e.target.value)}
              />
            </div>
            <Button disabled={busy === 'withdraw'} onClick={() => void onWithdraw()}>
              {busy === 'withdraw' ? '正在提交…' : '提交提现申请'}
            </Button>
          </div>
          <p className="text-label text-muted-foreground">
            提交后先冻结对应金额，后台审核通过并登记打款/退款回单后完成；驳回会自动退回余额。
          </p>
          {withdrawals.length > 0 ? (
            <div className="space-y-1.5 pt-1">
              {withdrawals.slice(0, 20).map((w) => (
                <div
                  key={w.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted-soft px-3 py-2 text-label"
                >
                  <div>
                    <div>
                      {w.withdrawalNo} · {w.source === 'principal' ? '本金原路退回' : '收益提现'} ·{' '}
                      {fmt(w.amountCents)}
                    </div>
                    {w.rejectReason ? (
                      <div className="text-muted-foreground">驳回原因：{w.rejectReason}</div>
                    ) : null}
                    {w.receiptNo ? (
                      <div className="text-muted-foreground">
                        回单号：{w.receiptNo}
                        {w.receiptVoucherUrl ? (
                          <a
                            href={w.receiptVoucherUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="ml-2 text-primary hover:underline"
                          >
                            查看凭证
                          </a>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                  <span className="text-muted-foreground">{fiatWithdrawStatusLabel(w.status)}</span>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-semibold">真钱流水（共 {txTotal} 条）</div>
              <div className="text-label text-muted-foreground">支持按类型筛选与导出完整账单</div>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={exportBusy}
              onClick={() => void onExport()}
            >
              {exportBusy ? '正在导出…' : '导出账单'}
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              ['', '全部'],
              ['recharge', '充值'],
              ['exchange_zhihui', '兑换'],
              ['withdrawal_principal', '本金退回'],
              ['withdrawal_profit', '收益提现'],
              ['commission', '收益入账'],
              ['gift', '赠金'],
              ['admin_adjust', '后台调整'],
            ].map(([value, label]) => (
              <Button
                key={value}
                size="xs"
                variant={txType === value ? 'default' : 'outline'}
                onClick={() => {
                  setTxType(value ?? '')
                  setTxPage(1)
                }}
              >
                {label}
              </Button>
            ))}
          </div>
          {txs.length === 0 ? (
            <p className="text-label text-muted-foreground">暂无流水。</p>
          ) : (
            txs.map((tx) => (
              <div
                key={tx.id}
                className="flex flex-wrap items-center justify-between gap-2 border-line-divider py-2 text-label last:border-b-0"
              >
                <div>
                  <div>{fiatTxSourceLabel(tx.source)}</div>
                  <div className="text-muted-foreground">
                    {tx.description || tx.createdAt.slice(0, 16).replace('T', ' ')}
                  </div>
                </div>
                <div
                  className={tx.amountCents >= 0 ? 'font-medium text-emerald-600' : 'font-medium'}
                >
                  {tx.amountCents >= 0 ? '+' : ''}
                  {fmt(tx.amountCents)}
                </div>
              </div>
            ))
          )}
          {txTotal > 20 ? (
            <div className="flex items-center justify-between gap-2 pt-1 text-label">
              <Button
                size="xs"
                variant="outline"
                disabled={txPage <= 1}
                onClick={() => setTxPage((p) => Math.max(1, p - 1))}
              >
                上一页
              </Button>
              <span className="text-muted-foreground">
                第 {txPage} / {Math.max(1, Math.ceil(txTotal / 20))} 页
              </span>
              <Button
                size="xs"
                variant="outline"
                disabled={txPage >= Math.ceil(txTotal / 20)}
                onClick={() => setTxPage((p) => p + 1)}
              >
                下一页
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
