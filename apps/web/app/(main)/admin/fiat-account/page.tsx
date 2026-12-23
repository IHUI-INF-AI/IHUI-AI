// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { Button, Card, CardContent, Input, Label } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { fetchApi } from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { useConfirm } from '@/hooks/use-confirm'
import { formatIsoMinuteText } from '@ihui/shared/utils/date-utils'
import {
  fiatPaymentMethodLabel,
  fiatRechargeStatusLabel,
  fiatTxSourceLabel,
  fiatTxTypeLabel,
} from '@/lib/fiat-labels'
import { FiatWithdrawalsTab } from '../orders/FiatWithdrawalsTab'

type TabKey = 'overview' | 'accounts' | 'recharges' | 'transactions' | 'withdrawals' | 'adjust'

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'overview', label: '资金概览' },
  { key: 'withdrawals', label: '提现审核' },
  { key: 'accounts', label: '用户账户' },
  { key: 'recharges', label: '充值订单' },
  { key: 'transactions', label: '账户流水' },
  { key: 'adjust', label: '人工调账' },
]

const fmt = (cents: number | undefined) => `¥${((cents ?? 0) / 100).toFixed(2)}`
const timeText = (v?: string | null) => formatIsoMinuteText(v)
const bucketLabel = (b: string) => (b === 'principal' ? '本金' : b === 'profit' ? '收益' : '赠金')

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

export default function AdminFiatAccountPage() {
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

  React.useEffect(() => {
    const timer = window.setTimeout(() => setAppliedKeyword(keyword), 300)
    return () => window.clearTimeout(timer)
  }, [keyword])

  const loadOverview = React.useCallback(async () => {
    const r = await fetchApi<Overview>('/api/admin/fiat-account/overview')
    if (!r.success) throw new Error(r.error || '加载资金概览失败')
    setOverview(r.data)
  }, [])

  React.useEffect(() => {
    setLoading(true)
    const run = async () => {
      if (tab === 'overview') return loadOverview()
      const qs = new URLSearchParams({ page: '1', pageSize: '50' })
      if (appliedKeyword.trim()) qs.set('keyword', appliedKeyword.trim())
      if (tab === 'accounts') {
        const r = await fetchApi<{ items: AccountRow[] }>(`/api/admin/fiat-account/accounts?${qs}`)
        if (!r.success) throw new Error(r.error || '加载用户账户失败')
        setAccounts(r.data.items)
      } else if (tab === 'recharges') {
        const r = await fetchApi<{ items: RechargeRow[] }>(
          `/api/admin/fiat-account/recharge-orders?${qs}`,
        )
        if (!r.success) throw new Error(r.error || '加载充值订单失败')
        setRecharges(r.data.items)
      } else if (tab === 'transactions') {
        const r = await fetchApi<{ items: TxRow[] }>(`/api/admin/fiat-account/transactions?${qs}`)
        if (!r.success) throw new Error(r.error || '加载账户流水失败')
        setTransactions(r.data.items)
      }
    }
    run()
      .catch((e) => toast.error(toFriendlyOr(e, '加载失败')))
      .finally(() => setLoading(false))
  }, [tab, appliedKeyword, refreshToken, loadOverview, toast])

  const onAdjust = async () => {
    const yuan = Number(adjustYuan)
    const amountCents = Number.isFinite(yuan) ? Math.round(yuan * 100) : 0
    if (!adjustUserId.trim()) return toast.error('请填写用户编号')
    if (!Number.isInteger(amountCents) || amountCents === 0)
      return toast.error('请输入非零调整金额')
    if (adjustReason.trim().length < 2) return toast.error('请填写至少 2 个字的调整原因')
    const verb = amountCents > 0 ? '增加' : '扣减'
    const ok = await confirm({
      title: `确认给用户 ${adjustUserId.trim()} 的${bucketLabel(adjustBucket)}${verb} ${fmt(Math.abs(amountCents))}？`,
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
        toast.error(r.error || '调账失败')
        return
      }
      toast.success('调账成功，已写入账户流水')
      setAdjustYuan('')
      setAdjustReason('')
      await loadOverview().catch(() => undefined)
    } catch (e) {
      toast.error(toFriendlyOr(e, '调账失败'))
    } finally {
      setAdjustBusy(false)
    }
  }

  const cards: Array<[string, string]> = overview
    ? [
        ['真钱账户数', String(overview.accounts.count)],
        ['可用真钱合计', fmt(overview.accounts.availableCents)],
        ['冻结金额', fmt(overview.accounts.frozenCents)],
        ['本金余额', fmt(overview.accounts.principalCents)],
        ['收益余额', fmt(overview.accounts.profitCents)],
        ['赠金余额', fmt(overview.accounts.giftCents)],
        ['累计充值本金', fmt(overview.accounts.totalRechargedCents)],
        ['累计已提现', fmt(overview.accounts.totalWithdrawnCents)],
        ['累计已兑换智汇值', fmt(overview.accounts.totalExchangedCents)],
        [
          '待审核提现',
          `${overview.pendingWithdrawals.count} 笔 / ${fmt(overview.pendingWithdrawals.amountCents)}`,
        ],
        ['今日充值', `${overview.today.rechargeCount} 笔 / ${fmt(overview.today.rechargeCents)}`],
        [
          '待处理 USDT 订单',
          `${overview.usdtPending.count} 笔 / ${fmt(overview.usdtPending.amountCents)}`,
        ],
      ]
    : []

  return (
    <>
      <AdminPageContainer>
        <AdminPageTitle>真钱账户运营台</AdminPageTitle>
        <p className="text-label text-muted-foreground">
          查看真钱账户总览、充值订单、账户流水，审核提现并支持人工调整收益/赠金/本金。
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {TABS.map((t) => (
            <Button
              key={t.key}
              size="sm"
              variant={tab === t.key ? 'default' : 'outline'}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </Button>
          ))}
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            onClick={() => setRefreshToken((v) => v + 1)}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            刷新当前页
          </Button>
        </div>

        {tab === 'withdrawals' ? (
          <FiatWithdrawalsTab />
        ) : (
          <Card>
            <CardContent className="space-y-3 p-4">
              {tab !== 'overview' && tab !== 'adjust' ? (
                <SearchInput
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="搜索用户 / 邮箱 / 手机号 / 单号"
                  aria-label="搜索"
                  wrapperClassName="w-full max-w-sm"
                />
              ) : null}

              {loading ? (
                <div className="flex items-center gap-2 py-6 text-label text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  正在加载…
                </div>
              ) : null}

              {tab === 'overview' && overview ? (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                  {cards.map(([label, value]) => (
                    <div key={label} className="rounded-md bg-muted/40 p-3">
                      <div className="text-label text-muted-foreground">{label}</div>
                      <div className="mt-1 text-title font-semibold tabular-nums">{value}</div>
                    </div>
                  ))}
                </div>
              ) : null}

              {tab === 'accounts' ? (
                accounts.length === 0 ? (
                  <p className="py-4 text-label text-muted-foreground">暂无匹配的真钱账户。</p>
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
                            可用 {fmt(a.availableCents)} · 冻结 {fmt(a.frozenCents)}
                          </div>
                          <div className="text-muted-foreground">
                            本金 {fmt(a.principalCents)} · 收益 {fmt(a.profitCents)} · 赠金{' '}
                            {fmt(a.giftCents)}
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
                          调账
                        </Button>
                      </div>
                    ))}
                  </div>
                )
              ) : null}

              {tab === 'recharges' ? (
                recharges.length === 0 ? (
                  <p className="py-4 text-label text-muted-foreground">暂无匹配的充值订单。</p>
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
                          {fiatPaymentMethodLabel(o.paymentMethod)} · 支付 {timeText(o.paidAt)}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : null}

              {tab === 'transactions' ? (
                transactions.length === 0 ? (
                  <p className="py-4 text-label text-muted-foreground">暂无匹配的账户流水。</p>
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
                            余额 {fmt(t.balanceAfterCents)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : null}

              {tab === 'adjust' ? (
                <div className="grid max-w-2xl gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="fiat-adjust-user">用户编号</Label>
                    <Input
                      id="fiat-adjust-user"
                      value={adjustUserId}
                      onChange={(e) => setAdjustUserId(e.target.value)}
                      placeholder="从用户账户点「调账」自动带入"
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
                    <Label htmlFor="fiat-adjust-amount">调整金额（元，正数增加、负数扣减）</Label>
                    <Input
                      id="fiat-adjust-amount"
                      inputMode="decimal"
                      value={adjustYuan}
                      onChange={(e) => setAdjustYuan(e.target.value)}
                      placeholder="例如 100 或 -20"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="fiat-adjust-reason">调整原因</Label>
                    <Input
                      id="fiat-adjust-reason"
                      value={adjustReason}
                      onChange={(e) => setAdjustReason(e.target.value)}
                      placeholder="活动赠金 / 佣金补发 / 差错更正"
                    />
                  </div>
                  <Button disabled={adjustBusy} onClick={() => void onAdjust()} className="w-fit">
                    {adjustBusy ? '正在调账…' : '确认调账'}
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
