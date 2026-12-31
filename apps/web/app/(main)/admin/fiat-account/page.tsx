// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { RefreshCw } from 'lucide-react'
import { Loading, Button, Card, CardContent, Input, Label } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { fetchApi } from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { useConfirm } from '@/hooks/use-confirm'
import { formatIsoMinuteText } from '@ihui/shared/utils/date-utils'
import { usdtTxExplorerUrl } from '@ihui/shared/utils/usdt-explorer'
import {
  fiatPaymentMethodLabel,
  fiatRechargeStatusLabel,
  fiatTxSourceLabel,
  fiatTxTypeLabel,
  usdtPaymentStatusLabel,
} from '@/lib/fiat-labels'
import { FiatWithdrawalsTab } from '../orders/FiatWithdrawalsTab'

type TabKey = 'overview' | 'accounts' | 'recharges' | 'transactions' | 'withdrawals' | 'adjust' | 'usdt'

const TABS: Array<{ key: TabKey; labelKey: string }> = [
  { key: 'overview', labelKey: 'tabOverview' },
  { key: 'withdrawals', labelKey: 'tabWithdrawals' },
  { key: 'accounts', labelKey: 'tabAccounts' },
  { key: 'recharges', labelKey: 'tabRecharges' },
  { key: 'transactions', labelKey: 'tabTransactions' },
  { key: 'adjust', labelKey: 'tabAdjust' },
  { key: 'usdt', labelKey: 'tabUsdtChannels' },
]

const fmt = (cents: number | undefined) => `¥${((cents ?? 0) / 100).toFixed(2)}`
const timeText = (v?: string | null) => formatIsoMinuteText(v)
const BUCKET_LABEL_KEY: Record<string, string> = {
  principal: 'bucketPrincipal',
  profit: 'bucketProfit',
  gift: 'bucketGift',
}

interface Overview {
  accounts: {
    count: number
    availableCents: number
    frozenCents: number
    principalCents: number
    profitCents: number
    giftCents: number
    totalRechargedCents: number
    totalWithdrawnCents: number
    totalExchangedCents: number
  }
  pendingWithdrawals: { count: number; amountCents: number }
  rechargeTotal: { paidCount: number; paidTotalCents: number }
  today: {
    rechargeCount: number
    rechargeCents: number
    withdrawCount: number
    withdrawCents: number
  }
  usdtPending: { count: number; amountCents: number }
}

interface AccountRow {
  userId: string
  userLabel: string
  userEmail: string | null
  availableCents: number
  frozenCents: number
  principalCents: number
  profitCents: number
  giftCents: number
  updatedAt: string
}

interface RechargeRow {
  orderNo: string
  userLabel: string
  userEmail: string | null
  amountCents: number
  status: string
  paymentMethod: string | null
  paidAt: string | null
  createdAt: string
}

interface TxRow {
  id: string
  userLabel: string
  type: string
  source: string
  amountCents: number
  balanceAfterCents: number
  description: string | null
  createdAt: string
}

interface UsdtConfig {
  rate: number
  supportedNetworks: string[]
  trc20Address: string | null
  erc20Address: string | null
  erc20UsdcAddress: string | null
  polygonUsdcAddress: string | null
  xlayerUsdtAddress: string | null
  xlayerUsdcAddress: string | null
  bscUsdtAddress: string | null
  bscUsdcAddress: string | null
  baseUsdcAddress: string | null
  arbitrumUsdcAddress: string | null
  optimismUsdcAddress: string | null
  avalancheUsdcAddress: string | null
  chainQueryReady?: {
    trc20: boolean
    erc20: boolean
    erc20Usdc: boolean
    polygonUsdc: boolean
    xlayer: boolean
    bsc: boolean
    base: boolean
    arbitrum: boolean
    optimism: boolean
    avalanche: boolean
  }
}

/** 各链上渠道对应的环境变量提示（仅展示变量名，不展示任何密钥/地址值） */
const CHANNEL_ENV_HINT: Record<string, { addressEnv: string; rpcEnv?: string }> = {
  TRC20: { addressEnv: 'USDT_TRC20_ADDRESS' },
  ERC20: { addressEnv: 'USDT_ERC20_ADDRESS', rpcEnv: 'ERC20_RPC_URL' },
  ERC20_USDC: { addressEnv: 'USDC_ERC20_ADDRESS', rpcEnv: 'ERC20_RPC_URL' },
  POLYGON_USDC: { addressEnv: 'USDC_POLYGON_ADDRESS', rpcEnv: 'POLYGON_RPC_URL' },
  XLAYER_USDT: { addressEnv: 'USDT_XLAYER_ADDRESS', rpcEnv: 'XLAYER_RPC_URL' },
  XLAYER_USDC: { addressEnv: 'USDC_XLAYER_ADDRESS', rpcEnv: 'XLAYER_RPC_URL' },
  BSC_USDT: { addressEnv: 'USDT_BSC_ADDRESS', rpcEnv: 'BSC_RPC_URL' },
  BSC_USDC: { addressEnv: 'USDC_BSC_ADDRESS', rpcEnv: 'BSC_RPC_URL' },
  BASE_USDC: { addressEnv: 'USDC_BASE_ADDRESS', rpcEnv: 'BASE_RPC_URL' },
  ARBITRUM_USDC: { addressEnv: 'USDC_ARBITRUM_ADDRESS', rpcEnv: 'ARBITRUM_RPC_URL' },
  OPTIMISM_USDC: { addressEnv: 'USDC_OPTIMISM_ADDRESS', rpcEnv: 'OPTIMISM_RPC_URL' },
  AVALANCHE_USDC: { addressEnv: 'USDC_AVALANCHE_ADDRESS', rpcEnv: 'AVALANCHE_RPC_URL' },
}

const USDT_NETWORK_LABEL: Record<string, string> = {
  TRC20: 'USDT（TRC20）',
  ERC20: 'USDT（ERC20）',
  ERC20_USDC: 'USDC（ERC20）',
  POLYGON_USDC: 'USDC（Polygon）',
  XLAYER_USDT: 'USDT（X Layer）',
  XLAYER_USDC: 'USDC（X Layer）',
  BSC_USDT: 'USDT（BNB Chain）',
  BSC_USDC: 'USDC（BNB Chain）',
  BASE_USDC: 'USDC（Base）',
  ARBITRUM_USDC: 'USDC（Arbitrum）',
  OPTIMISM_USDC: 'USDC（Optimism）',
  AVALANCHE_USDC: 'USDC（Avalanche）',
}
const usdtNetworkLabel = (network: string) => USDT_NETWORK_LABEL[network] ?? network

interface UsdtOrderRow {
  orderId: string
  userId: string
  network: string
  amount: string
  amountPaid: string
  status: string
  txHash: string | null
  createdAt: string
  confirmedAt: string | null
}

export default function AdminFiatAccountPage() {
  const translate = useTranslations('admin.fiatAccount')
  const bucketLabel = (b: string) => translate(BUCKET_LABEL_KEY[b] ?? 'bucketGift')
  const toast = useToast()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [tab, setTab] = React.useState<TabKey>('overview')
  const [overview, setOverview] = React.useState<Overview | null>(null)
  const [accounts, setAccounts] = React.useState<AccountRow[]>([])
  const [recharges, setRecharges] = React.useState<RechargeRow[]>([])
  const [transactions, setTransactions] = React.useState<TxRow[]>([])
  const [keyword, setKeyword] = React.useState('')
  const [appliedKeyword, setAppliedKeyword] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [refreshToken, setRefreshToken] = React.useState(0)
  const [adjustUserId, setAdjustUserId] = React.useState('')
  const [adjustBucket, setAdjustBucket] = React.useState<'principal' | 'profit' | 'gift'>('gift')
  const [adjustYuan, setAdjustYuan] = React.useState('')
  const [adjustReason, setAdjustReason] = React.useState('')
  const [adjustBusy, setAdjustBusy] = React.useState(false)
  const [usdtConfig, setUsdtConfig] = React.useState<UsdtConfig | null>(null)
  const [usdtBusy, setUsdtBusy] = React.useState<
    '' | 'TRC20' | 'ERC20' | 'ERC20_USDC' | 'POLYGON_USDC' | 'XLAYER_USDT' | 'XLAYER_USDC' | 'BSC_USDT' | 'BSC_USDC' | 'BASE_USDC' | 'ARBITRUM_USDC' | 'OPTIMISM_USDC' | 'AVALANCHE_USDC'
  >('')
  const [usdtRateInput, setUsdtRateInput] = React.useState('')
  const [usdtRateBusy, setUsdtRateBusy] = React.useState(false)
  const [usdtOrders, setUsdtOrders] = React.useState<UsdtOrderRow[]>([])
  const [usdtVerifyHashes, setUsdtVerifyHashes] = React.useState<Record<string, string>>({})
  const [usdtVerifyBusyId, setUsdtVerifyBusyId] = React.useState('')
  const [usdtHealth, setUsdtHealth] = React.useState<
    Record<
      string,
      { configured: boolean; reachable: boolean; blockNumber: number | null; latencyMs: number | null }
    >
  >({})
  const [usdtHealthBusy, setUsdtHealthBusy] = React.useState(false)

  React.useEffect(() => {
    if (usdtConfig) setUsdtRateInput(String(usdtConfig.rate))
  }, [usdtConfig])

  React.useEffect(() => {
    const timer = window.setTimeout(() => setAppliedKeyword(keyword), 300)
    return () => window.clearTimeout(timer)
  }, [keyword])

  const loadOverview = React.useCallback(async () => {
    const r = await fetchApi<Overview>('/api/admin/fiat-account/overview')
    if (!r.success) throw new Error(r.error || translate('loadOverviewFailed'))
    setOverview(r.data)
  }, [translate])

  React.useEffect(() => {
    setLoading(true)
    const run = async () => {
      if (tab === 'overview') return loadOverview()
      if (tab === 'usdt') {
        const r = await fetchApi<UsdtConfig>('/api/admin/payment/usdt/config')
        if (!r.success) throw new Error(r.error || translate('usdtLoadFailed'))
        setUsdtConfig(r.data)
        const orders = await fetchApi<{ records: UsdtOrderRow[] }>(
          '/api/admin/payment/usdt/orders?page=1&pageSize=20',
        ).catch(() => null)
        setUsdtOrders(orders && orders.success ? (orders.data.records ?? []) : [])
        return
      }
      const qs = new URLSearchParams({ page: '1', pageSize: '50' })
      if (appliedKeyword.trim()) qs.set('keyword', appliedKeyword.trim())
      if (tab === 'accounts') {
        const r = await fetchApi<{ items: AccountRow[] }>(`/api/admin/fiat-account/accounts?${qs}`)
        if (!r.success) throw new Error(r.error || translate('loadAccountsFailed'))
        setAccounts(r.data.items)
      } else if (tab === 'recharges') {
        const r = await fetchApi<{ items: RechargeRow[] }>(
          `/api/admin/fiat-account/recharge-orders?${qs}`,
        )
        if (!r.success) throw new Error(r.error || translate('loadRechargesFailed'))
        setRecharges(r.data.items)
      } else if (tab === 'transactions') {
        const r = await fetchApi<{ items: TxRow[] }>(`/api/admin/fiat-account/transactions?${qs}`)
        if (!r.success) throw new Error(r.error || translate('loadTransactionsFailed'))
        setTransactions(r.data.items)
      }
    }
    run()
      .catch((e) => toast.error(toFriendlyOr(e, translate('loadFailed'))))
      .finally(() => setLoading(false))
  }, [tab, appliedKeyword, refreshToken, loadOverview, toast, translate])

  const toggleUsdtNetwork = async (
    network: 'TRC20' | 'ERC20' | 'ERC20_USDC' | 'POLYGON_USDC' | 'XLAYER_USDT' | 'XLAYER_USDC' | 'BSC_USDT' | 'BSC_USDC' | 'BASE_USDC' | 'ARBITRUM_USDC' | 'OPTIMISM_USDC' | 'AVALANCHE_USDC',
  ) => {
    if (!usdtConfig || usdtBusy) return
    const enabled = usdtConfig.supportedNetworks.includes(network)
    const supportedNetworks = enabled
      ? usdtConfig.supportedNetworks.filter((n) => n !== network)
      : [...usdtConfig.supportedNetworks, network]
    setUsdtBusy(network)
    try {
      const r = await fetchApi<UsdtConfig>('/api/admin/payment/usdt/config', {
        method: 'PATCH',
        body: JSON.stringify({ supportedNetworks }),
      })
      if (!r.success) {
        toast.error(r.error || translate('usdtSaveFailed'))
        return
      }
      setUsdtConfig(r.data)
      toast.success(translate('usdtSaveSuccess'))
    } catch (e) {
      toast.error(toFriendlyOr(e, translate('usdtSaveFailed')))
    } finally {
      setUsdtBusy('')
    }
  }

  const saveUsdtRate = async () => {
    if (usdtRateBusy) return
    const rate = Number(usdtRateInput)
    if (!Number.isFinite(rate) || rate <= 0) {
      toast.error(translate('usdtRateInvalid'))
      return
    }
    setUsdtRateBusy(true)
    try {
      const r = await fetchApi<UsdtConfig>('/api/admin/payment/usdt/config', {
        method: 'PATCH',
        body: JSON.stringify({ rate }),
      })
      if (!r.success) {
        toast.error(r.error || translate('usdtSaveFailed'))
        return
      }
      setUsdtConfig(r.data)
      toast.success(translate('usdtRateSaved'))
    } catch (e) {
      toast.error(toFriendlyOr(e, translate('usdtSaveFailed')))
    } finally {
      setUsdtRateBusy(false)
    }
  }

  const checkUsdtHealth = async () => {
    if (usdtHealthBusy) return
    setUsdtHealthBusy(true)
    try {
      const r = await fetchApi<{
        chains: Array<{
          network: string
          configured: boolean
          reachable: boolean
          blockNumber: number | null
          latencyMs: number | null
        }>
      }>('/api/admin/payment/usdt/chain-health')
      if (!r.success) {
        toast.error(r.error || translate('usdtHealthFailed'))
        return
      }
      setUsdtHealth(Object.fromEntries(r.data.chains.map((c) => [c.network, c])))
      toast.success(translate('usdtHealthDone'))
    } catch (e) {
      toast.error(toFriendlyOr(e, translate('usdtHealthFailed')))
    } finally {
      setUsdtHealthBusy(false)
    }
  }

  const verifyUsdtOrder = async (orderId: string) => {
    if (usdtVerifyBusyId) return
    const txHash = (usdtVerifyHashes[orderId] ?? '').trim()
    if (!txHash) {
      toast.error(translate('usdtVerifyMissing'))
      return
    }
    const ok = await confirm({ title: translate('usdtVerifyConfirm', { orderId }) })
    if (!ok) return
    setUsdtVerifyBusyId(orderId)
    try {
      const r = await fetchApi<{ status: string; pendingReason?: string }>(
        `/api/admin/payment/usdt/orders/${encodeURIComponent(orderId)}/verify-tx`,
        { method: 'POST', body: JSON.stringify({ txHash }) },
      )
      if (!r.success) {
        toast.error(r.error || translate('usdtVerifyFailed'))
        return
      }
      toast.success(r.data.pendingReason || translate('usdtVerifyDone'))
      setUsdtVerifyHashes((prev) => ({ ...prev, [orderId]: '' }))
      setRefreshToken((x) => x + 1)
    } catch (e) {
      toast.error(toFriendlyOr(e, translate('usdtVerifyFailed')))
    } finally {
      setUsdtVerifyBusyId('')
    }
  }

  const onAdjust = async () => {
    const yuan = Number(adjustYuan)
    const amountCents = Number.isFinite(yuan) ? Math.round(yuan * 100) : 0
    if (!adjustUserId.trim()) return toast.error(translate('fillUser'))
    if (!Number.isInteger(amountCents) || amountCents === 0)
      return toast.error(translate('nonzeroAmount'))
    if (adjustReason.trim().length < 2) return toast.error(translate('minReason'))
    const verb = amountCents > 0 ? translate('verbAdd') : translate('verbRemove')
    const ok = await confirm({
      title: translate('confirmAdjust', { user: adjustUserId.trim(), bucket: bucketLabel(adjustBucket), verb, amount: fmt(Math.abs(amountCents)) }),
    })
    if (!ok) return
    setAdjustBusy(true)
    try {
      const r = await fetchApi('/api/admin/fiat-account/adjust', {
        method: 'POST',
        body: JSON.stringify({
          userId: adjustUserId.trim(),
          bucket: adjustBucket,
          amountCents,
          reason: adjustReason.trim(),
        }),
      })
      if (!r.success) {
        toast.error(r.error || translate('adjustFailed'))
        return
      }
      toast.success(translate('adjustSuccess'))
      setAdjustYuan('')
      setAdjustReason('')
      await loadOverview().catch(() => undefined)
    } catch (e) {
      toast.error(toFriendlyOr(e, translate('adjustFailed')))
    } finally {
      setAdjustBusy(false)
    }
  }

  const cards: Array<[string, string]> = overview
    ? [
        [translate('cardAccounts'), String(overview.accounts.count)],
        [translate('cardAvailable'), fmt(overview.accounts.availableCents)],
        [translate('cardFrozen'), fmt(overview.accounts.frozenCents)],
        [translate('cardPrincipal'), fmt(overview.accounts.principalCents)],
        [translate('cardProfit'), fmt(overview.accounts.profitCents)],
        [translate('cardGift'), fmt(overview.accounts.giftCents)],
        [translate('cardTotalRecharged'), fmt(overview.accounts.totalRechargedCents)],
        [translate('cardTotalWithdrawn'), fmt(overview.accounts.totalWithdrawnCents)],
        [translate('cardTotalExchanged'), fmt(overview.accounts.totalExchangedCents)],
        [
          translate('cardPendingWithdrawals'),
          translate('summaryValue', { count: overview.pendingWithdrawals.count, amount: fmt(overview.pendingWithdrawals.amountCents) }),
        ],
        [translate('cardTodayRecharge'), translate('summaryValue', { count: overview.today.rechargeCount, amount: fmt(overview.today.rechargeCents) })],
        [
          translate('cardUsdtPending'),
          translate('summaryValue', { count: overview.usdtPending.count, amount: fmt(overview.usdtPending.amountCents) }),
        ],
      ]
    : []

  return (
    <>
      <AdminPageContainer>
        <AdminPageTitle>{translate('title')}</AdminPageTitle>
        <p className="text-label text-muted-foreground">
          {translate('subtitle')}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {TABS.map((t) => (
            <Button
              key={t.key}
              size="sm"
              variant={tab === t.key ? 'default' : 'outline'}
              onClick={() => setTab(t.key)}
            >
              {translate(t.labelKey)}
            </Button>
          ))}
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            onClick={() => setRefreshToken((v) => v + 1)}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            {translate('refreshCurrent')}
          </Button>
        </div>

        {tab === 'withdrawals' ? (
          <FiatWithdrawalsTab />
        ) : (
          <Card>
            <CardContent className="space-y-3 p-4">
              {tab !== 'overview' && tab !== 'adjust' && tab !== 'usdt' ? (
                <SearchInput
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder={translate('searchPlaceholder')}
                  aria-label={translate('search')}
                  wrapperClassName="w-full max-w-sm"
                />
              ) : null}

              {loading ? (
                <div className="flex items-center gap-2 py-6 text-label text-muted-foreground">
                  <Loading iconOnly size="md" className="h-4 w-4" />
                  {translate('loading')}
                </div>
              ) : null}

              {tab === 'overview' && overview ? (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                  {cards.map(([label, value]) => (
                    <div key={label} className="rounded-md bg-muted-soft p-3">
                      <div className="text-label text-muted-foreground">{label}</div>
                      <div className="mt-1 text-title font-semibold tabular-nums">{value}</div>
                    </div>
                  ))}
                </div>
              ) : null}

              {tab === 'accounts' ? (
                accounts.length === 0 ? (
                  <p className="py-4 text-label text-muted-foreground">{translate('noAccounts')}</p>
                ) : (
                  <div className="space-y-2">
                    {accounts.map((a) => (
                      <div
                        key={a.userId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line-divider px-3 py-2 text-label"
                      >
                        <div>
                          <div className="font-medium">
                            {a.userLabel} · {a.userEmail || a.userId}
                          </div>
                          <div className="text-muted-foreground font-mono">{a.userId}</div>
                        </div>
                        <div className="text-right tabular-nums">
                          <div>
                            {translate('availFrozen', { available: fmt(a.availableCents), frozen: fmt(a.frozenCents) })}
                          </div>
                          <div className="text-muted-foreground">
                            {translate('inputBuckets', { principal: fmt(a.principalCents), profit: fmt(a.profitCents), gift: fmt(a.giftCents) })}
                          </div>
                        </div>
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setAdjustUserId(a.userId)
                            setTab('adjust')
                          }}
                        >
                          {translate('adjust')}
                        </Button>
                      </div>
                    ))}
                  </div>
                )
              ) : null}

              {tab === 'recharges' ? (
                recharges.length === 0 ? (
                  <p className="py-4 text-label text-muted-foreground">{translate('noRecharges')}</p>
                ) : (
                  <div className="space-y-2">
                    {recharges.map((o) => (
                      <div
                        key={o.orderNo}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line-divider px-3 py-2 text-label"
                      >
                        <div>
                          <div className="font-medium">
                            {o.orderNo} · {fmt(o.amountCents)} · {fiatRechargeStatusLabel(o.status)}
                          </div>
                          <div className="text-muted-foreground">
                            {o.userLabel} · {o.userEmail || '-'} · {timeText(o.createdAt)}
                          </div>
                        </div>
                        <div className="text-muted-foreground">
                          {fiatPaymentMethodLabel(o.paymentMethod)} · {translate('paidAt', { time: timeText(o.paidAt) })}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : null}

              {tab === 'transactions' ? (
                transactions.length === 0 ? (
                  <p className="py-4 text-label text-muted-foreground">{translate('noTransactions')}</p>
                ) : (
                  <div className="space-y-2">
                    {transactions.map((t) => (
                      <div
                        key={t.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line-divider px-3 py-2 text-label"
                      >
                        <div>
                          <div className="font-medium">
                            {t.userLabel} · {t.description || fiatTxTypeLabel(t.type)}
                          </div>
                          <div className="text-muted-foreground">
                            {fiatTxTypeLabel(t.type)} / {fiatTxSourceLabel(t.source)} ·{' '}
                            {timeText(t.createdAt)}
                          </div>
                        </div>
                        <div
                          className={
                            t.amountCents >= 0 ? 'tabular-nums text-emerald-600' : 'tabular-nums'
                          }
                        >
                          {t.amountCents >= 0 ? '+' : ''}
                          {fmt(t.amountCents)}
                          <span className="ml-2 text-muted-foreground">
                            {translate('balance', { amount: fmt(t.balanceAfterCents) })}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : null}

              {tab === 'usdt' && usdtConfig ? (
                <div className="grid max-w-2xl gap-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold">{translate('usdtChannelsTitle')}</div>
                      <p className="text-label text-muted-foreground">
                        {translate('usdtChannelsDesc')}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={usdtHealthBusy}
                      onClick={() => void checkUsdtHealth()}
                    >
                      {usdtHealthBusy
                        ? translate('usdtHealthChecking')
                        : translate('usdtHealthCheck')}
                    </Button>
                  </div>
                  {(['TRC20', 'ERC20', 'ERC20_USDC', 'POLYGON_USDC', 'XLAYER_USDT', 'XLAYER_USDC', 'BSC_USDT', 'BSC_USDC', 'BASE_USDC', 'ARBITRUM_USDC', 'OPTIMISM_USDC', 'AVALANCHE_USDC'] as const).map((network) => {
                    const enabled = usdtConfig.supportedNetworks.includes(network)
                    const address =
                      network === 'TRC20'
                        ? usdtConfig.trc20Address
                        : network === 'ERC20'
                          ? usdtConfig.erc20Address
                          : network === 'ERC20_USDC'
                            ? usdtConfig.erc20UsdcAddress
                            : network === 'POLYGON_USDC'
                              ? usdtConfig.polygonUsdcAddress
                              : network === 'XLAYER_USDT'
                                ? usdtConfig.xlayerUsdtAddress
                                : network === 'XLAYER_USDC'
                                  ? usdtConfig.xlayerUsdcAddress
                                  : network === 'BSC_USDT'
                                    ? usdtConfig.bscUsdtAddress
                                    : network === 'BSC_USDC'
                                      ? usdtConfig.bscUsdcAddress
                                      : network === 'BASE_USDC'
                                        ? usdtConfig.baseUsdcAddress
                                        : network === 'ARBITRUM_USDC'
                                          ? usdtConfig.arbitrumUsdcAddress
                                          : network === 'OPTIMISM_USDC'
                                            ? usdtConfig.optimismUsdcAddress
                                            : usdtConfig.avalancheUsdcAddress
                    const networkLabel = usdtNetworkLabel(network)
                    const nodeReady = usdtConfig.chainQueryReady
                      ? network === 'ERC20'
                        ? usdtConfig.chainQueryReady.erc20
                        : network === 'ERC20_USDC'
                          ? usdtConfig.chainQueryReady.erc20Usdc
                          : network === 'POLYGON_USDC'
                            ? usdtConfig.chainQueryReady.polygonUsdc
                            : network === 'XLAYER_USDT' || network === 'XLAYER_USDC'
                              ? usdtConfig.chainQueryReady.xlayer
                              : network === 'BSC_USDT' || network === 'BSC_USDC'
                                ? usdtConfig.chainQueryReady.bsc
                                : network === 'BASE_USDC'
                                  ? usdtConfig.chainQueryReady.base
                                  : network === 'ARBITRUM_USDC'
                                    ? usdtConfig.chainQueryReady.arbitrum
                                    : network === 'OPTIMISM_USDC'
                                      ? usdtConfig.chainQueryReady.optimism
                                      : network === 'AVALANCHE_USDC'
                                        ? usdtConfig.chainQueryReady.avalanche
                                        : true
                      : true
                    const envHint = CHANNEL_ENV_HINT[network]
                    return (
                      <div
                        key={network}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line-divider px-3 py-2 text-label"
                      >
                        <div>
                          <div className="font-medium">
                            {networkLabel} ·{' '}
                            {enabled ? translate('usdtChannelOn') : translate('usdtChannelOff')}
                          </div>
                          <div className="text-muted-foreground">
                            {address
                              ? translate('usdtAddressReady')
                              : `${translate('usdtAddressMissing')}${
                                  envHint ? ` · 需配置环境变量 ${envHint.addressEnv}` : ''
                                }`}
                            {enabled && address && !nodeReady
                              ? ` · 链上确认节点未配置${
                                  envHint?.rpcEnv ? `（需配置环境变量 ${envHint.rpcEnv}）` : ''
                                }，节点配置前该渠道不会对用户显示`
                              : ''}
                          </div>
                          {usdtHealth[network] ? (
                            <div
                              className={
                                usdtHealth[network].reachable
                                  ? 'text-success-text'
                                  : 'text-destructive'
                              }
                            >
                              {!usdtHealth[network].configured
                                ? translate('usdtHealthMissing')
                                : usdtHealth[network].reachable
                                  ? translate('usdtHealthOk', {
                                      height: String(usdtHealth[network].blockNumber ?? '-'),
                                      ms: String(usdtHealth[network].latencyMs ?? '-'),
                                    })
                                  : translate('usdtHealthFail')}
                            </div>
                          ) : null}
                        </div>
                        <Button
                          size="sm"
                          variant={enabled ? 'outline' : 'default'}
                          disabled={usdtBusy === network}
                          onClick={() => void toggleUsdtNetwork(network)}
                        >
                          {enabled ? translate('usdtChannelOff') : translate('usdtChannelOn')}
                        </Button>
                      </div>
                    )
                  })}
                  <p className="text-label text-muted-foreground">
                    {translate('usdtRateLine', { rate: usdtConfig.rate })}
                  </p>
                  <div className="flex flex-wrap items-end gap-2 rounded-md border border-line-divider p-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <Label htmlFor="usdt-rate-input">
                        {translate('usdtRateEditorLabel')}
                      </Label>
                      <Input
                        id="usdt-rate-input"
                        inputMode="decimal"
                        value={usdtRateInput}
                        onChange={(e) => setUsdtRateInput(e.target.value)}
                        placeholder="1"
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={usdtRateBusy}
                      onClick={() => void saveUsdtRate()}
                    >
                      {usdtRateBusy ? '…' : translate('usdtRateSave')}
                    </Button>
                  </div>

                  <div className="mt-2 space-y-2 border-t border-line-divider pt-3">
                    <div>
                      <div className="font-semibold">{translate('usdtOrdersTitle')}</div>
                      <p className="text-label text-muted-foreground">
                        {translate('usdtOrdersDesc')}
                      </p>
                    </div>
                    {usdtOrders.length === 0 ? (
                      <p className="text-label text-muted-foreground">
                        {translate('usdtOrdersEmpty')}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {usdtOrders.map((o) => {
                          const canVerify = o.status === 'pending' || o.status === 'expired'
                          return (
                            <div
                              key={o.orderId}
                              className="space-y-1.5 rounded-md border border-line-divider px-3 py-2 text-label"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="font-medium">
                                  {usdtNetworkLabel(o.network)} · {o.amount} ·{' '}
                                  {usdtPaymentStatusLabel(o.status)}
                                </div>
                                <div className="text-muted-foreground">
                                  {timeText(o.createdAt)}
                                </div>
                              </div>
                              <div className="break-all text-muted-foreground">
                                订单号：{o.orderId}
                                {o.txHash ? (
                                  <>
                                    {' · 哈希：'}
                                    <a
                                      className="text-primary underline-offset-2 hover:underline"
                                      href={usdtTxExplorerUrl(o.network, o.txHash)}
                                      target="_blank"
                                      rel="noreferrer"
                                    >
                                      {o.txHash} ↗
                                    </a>
                                  </>
                                ) : null}
                              </div>
                              {canVerify ? (
                                <div className="flex flex-wrap items-center gap-2">
                                  <Input
                                    className="min-w-0 flex-1"
                                    value={usdtVerifyHashes[o.orderId] ?? ''}
                                    onChange={(e) =>
                                      setUsdtVerifyHashes((prev) => ({
                                        ...prev,
                                        [o.orderId]: e.target.value,
                                      }))
                                    }
                                    placeholder={translate('usdtVerifyPlaceholder')}
                                  />
                                  <Button
                                    type="button"
                                    size="sm"
                                    disabled={usdtVerifyBusyId === o.orderId}
                                    onClick={() => void verifyUsdtOrder(o.orderId)}
                                  >
                                    {usdtVerifyBusyId === o.orderId
                                      ? translate('usdtVerifyBusy')
                                      : translate('usdtVerifyBtn')}
                                  </Button>
                                </div>
                              ) : null}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}

              {tab === 'adjust' ? (
                <div className="grid max-w-2xl gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="fiat-adjust-user">{translate('userId')}</Label>
                    <Input
                      id="fiat-adjust-user"
                      value={adjustUserId}
                      onChange={(e) => setAdjustUserId(e.target.value)}
                      placeholder={translate('userIdPlaceholder')}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(['principal', 'profit', 'gift'] as const).map((b) => (
                      <Button
                        key={b}
                        size="sm"
                        variant={adjustBucket === b ? 'default' : 'outline'}
                        onClick={() => setAdjustBucket(b)}
                      >
                        {bucketLabel(b)}
                      </Button>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="fiat-adjust-amount">{translate('amountLabel')}</Label>
                    <Input
                      id="fiat-adjust-amount"
                      inputMode="decimal"
                      value={adjustYuan}
                      onChange={(e) => setAdjustYuan(e.target.value)}
                      placeholder={translate('amountPlaceholder')}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="fiat-adjust-reason">{translate('reasonLabel')}</Label>
                    <Input
                      id="fiat-adjust-reason"
                      value={adjustReason}
                      onChange={(e) => setAdjustReason(e.target.value)}
                      placeholder={translate('reasonPlaceholder')}
                    />
                  </div>
                  <Button disabled={adjustBusy} onClick={() => void onAdjust()} className="w-fit">
                    {adjustBusy ? translate('adjusting') : translate('confirmAdjustBtn')}
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        )}
      </AdminPageContainer>
      <ConfirmDialogRenderer />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠