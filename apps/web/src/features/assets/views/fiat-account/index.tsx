// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { QRCodeSVG } from 'qrcode.react'
import { Loader2, RefreshCw, Wallet } from 'lucide-react'
import { Button, Card, CardContent, Input, Label } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { copyTextToClipboard } from '@/lib/clipboard'
import { saveRechargeQr } from '@/lib/recharge-qr-session'
import { useToast } from '@/hooks/use-toast'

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
  channels: Array<{ code: string; name: string; available: boolean; note: string }>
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
  createdAt: string
}

interface BankCard {
  id: string
  number: string
  bankName: string
  holder: string
  isDefault: boolean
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
  network: 'TRC20' | 'ERC20'
  amount: number
  expiresAt: string
  rate: number
  amountCents: number
}

type FiatPayMethod = 'wechat' | 'alipay' | 'usdt_trc20' | 'usdt_erc20'

const SOURCE_LABELS: Record<string, string> = {
  recharge: '充值本金到账',
  exchange_zhihui: '兑换智汇值',
  withdrawal_principal: '本金原路退回申请',
  withdrawal_profit: '收益提现申请',
  withdrawal_refund: '提现驳回退回',
  withdrawal_complete: '提现完成',
  recharge_reversal: '充值撤销',
  commission: '收益入账',
  gift: '赠金入账',
  admin_adjust: '后台调整',
}

const STATUS_LABELS: Record<string, string> = {
  pending: '待审核',
  approved: '审核通过，待打款',
  rejected: '已驳回',
  completed: '已完成',
  failed: '失败',
}

const fmt = (cents: number) => `¥${(cents / 100).toFixed(2)}`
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
  const [orders, setOrders] = React.useState<RechargeOrder[]>([])
  const [withdrawals, setWithdrawals] = React.useState<FiatWithdrawal[]>([])
  const [cards, setCards] = React.useState<BankCard[]>([])
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState('')
  const [rechargeYuan, setRechargeYuan] = React.useState('100')
  const [payMethod, setPayMethod] = React.useState<FiatPayMethod>('wechat')
  const [usdtOrder, setUsdtOrder] = React.useState<UsdtCreateData | null>(null)
  const [usdtOrderStatus, setUsdtOrderStatus] = React.useState<'pending' | 'expired'>('pending')
  const [exchangeYuan, setExchangeYuan] = React.useState('')
  const [withdrawSource, setWithdrawSource] = React.useState<'principal' | 'profit'>('principal')
  const [withdrawYuan, setWithdrawYuan] = React.useState('')
  const [rechargeOrderNo, setRechargeOrderNo] = React.useState('')
  const [bankCardId, setBankCardId] = React.useState('')

  const load = React.useCallback(async () => {
    const [sumRes, txRes, orderRes, wdRes, cardRes] = await Promise.all([
      fetchApi<FiatSummary>('/api/fiat-account/summary'),
      fetchApi<{ items: FiatTx[] }>('/api/fiat-account/transactions?page=1&pageSize=10'),
      fetchApi<RechargeOrder[]>('/api/fiat-account/recharge-orders'),
      fetchApi<FiatWithdrawal[]>('/api/fiat-account/withdrawals'),
      fetchApi<BankCard[] | { items?: BankCard[] }>('/api/zhihui-value/bank-cards'),
    ])
    if (!sumRes.success) throw new Error(errorText(sumRes, '加载真钱账户失败'))
    setSummary(sumRes.data)
    setTxs(txRes.success ? txRes.data.items : [])
    const nextOrders = orderRes.success ? orderRes.data : []
    setOrders(nextOrders)
    setRechargeOrderNo(
      (prev) => prev || nextOrders.find((item) => item.refundableCents > 0)?.orderNo || '',
    )
    setWithdrawals(wdRes.success ? wdRes.data : [])
    const rawCards = cardRes.success ? cardRes.data : []
    const nextCards = Array.isArray(rawCards) ? rawCards : rawCards.items || []
    setCards(nextCards)
    setBankCardId(
      (prev) => prev || nextCards.find((c) => c.isDefault)?.id || nextCards[0]?.id || '',
    )
  }, [])

  React.useEffect(() => {
    setLoading(true)
    load()
      .catch((e) => toast.error(e instanceof Error ? e.message : '加载真钱账户失败'))
      .finally(() => setLoading(false))
  }, [load])

  const refresh = async () => {
    try {
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '刷新失败')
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
  React.useEffect(() => {
    if (!usdtOrderId) return
    let cancelled = false
    let timer: number | undefined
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
    timer = window.setInterval(() => void check(), 5000)
    return () => {
      cancelled = true
      if (timer) window.clearInterval(timer)
    }
  }, [usdtOrderId])

  const onRecharge = async () => {
    const yuan = Number(rechargeYuan)
    if (!Number.isInteger(yuan) || yuan < 1) {
      toast.error('请输入整数金额，至少 1 元')
      return
    }
    const amountCents = yuan * 100
    setBusy('recharge')
    try {
      if (payMethod === 'usdt_trc20' || payMethod === 'usdt_erc20') {
        const network = payMethod === 'usdt_trc20' ? 'TRC20' : 'ERC20'
        const r = await fetchApi<UsdtCreateData>('/api/fiat-account/usdt/create', {
          method: 'POST',
          body: JSON.stringify({ amountCents, network }),
        })
        if (!r.success) {
          toast.error(errorText(r, '创建 USDT 充值订单失败'))
          return
        }
        setUsdtOrderStatus('pending')
        setUsdtOrder(r.data)
        toast.success('USDT 充值订单已创建，请按页面显示的金额转账')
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
      toast.error(e instanceof Error ? e.message : '创建充值订单失败')
    } finally {
      setBusy('')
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
      toast.success(`已按 1:1 兑换 ${fmt(r.data.amountCents)} 智汇值`)
      setExchangeYuan('')
      await refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '兑换失败')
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
      toast.error(e instanceof Error ? e.message : '提交提现申请失败')
    } finally {
      setBusy('')
    }
  }

  if (loading && !summary) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>正在加载真钱账户…</span>
      </div>
    )
  }
  if (!summary) return null
  const acc = summary.account
  const selectedOrder = orders.find((o) => o.orderNo === rechargeOrderNo)
  const availableOrders = orders.filter((o) => o.refundableCents > 0)
  const selectedMethodName = summary.channels.find((c) => c.code === payMethod)?.name ?? '微信支付'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-heading font-semibold">真钱账户</h2>
          <p className="text-body text-muted-foreground mt-1">
            先储值真钱，再按 1:1 自己手动兑换成智汇值；充值本金可按原路退回，赠送金额不可提现。
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void refresh()}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          刷新
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          ['可用真钱', acc.availableCents],
          ['充值本金（可原路退回）', acc.principalCents],
          ['收益（可提现）', acc.profitCents],
          ['赠金（不可提现）', acc.giftCents],
          ['提现冻结', acc.frozenCents],
          ['智汇值余额', summary.zhihuiValue.balanceCents],
        ].map(([label, cents]) => (
          <Card key={String(label)}>
            <CardContent className="p-4">
              <div className="text-label text-muted-foreground">{label}</div>
              <div className="mt-1.5 text-display font-semibold tabular-nums">
                {fmt(Number(cents))}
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
            <div className="flex flex-wrap gap-2">
              {summary.channels.map((c) => (
                <Button
                  key={c.code}
                  type="button"
                  size="sm"
                  variant={c.available && payMethod === c.code ? 'default' : 'outline'}
                  disabled={!c.available}
                  onClick={() => c.available && setPayMethod(c.code as FiatPayMethod)}
                  title={c.note}
                >
                  {c.name}
                  {!c.available ? '（待开通）' : ''}
                </Button>
              ))}
            </div>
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
              disabled={busy === 'recharge'}
              onClick={() => void onRecharge()}
            >
              {busy === 'recharge' ? '正在创建支付订单…' : `用${selectedMethodName}充值`}
            </Button>
            <p className="text-label text-muted-foreground">
              支持微信、支付宝及 USDT
              链上转账；银行卡、信用卡可在微信或支付宝收银台选择付款。到账后先进入真钱账户本金，再由你手动兑换智汇值。
            </p>
            {usdtOrder ? (
              <div className="space-y-2.5 rounded-lg border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold">支付 USDT（{usdtOrder.network}）</div>
                  <span className="text-label text-muted-foreground">
                    {usdtOrderStatus === 'expired' ? '已过期' : '等待链上到账'}
                  </span>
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
                </div>
                <div className="space-y-1">
                  <div className="text-label text-muted-foreground">
                    应付金额（请精确到 6 位小数）
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums">
                      {Number(usdtOrder.amount).toFixed(6)} USDT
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
                <p className="text-label text-muted-foreground">
                  请在 30 分钟内通过 {usdtOrder.network}{' '}
                  网络转入；金额尾差用于自动匹配订单，切勿少付或多付。确认到账后自动记入真钱账户本金。
                </p>
                {usdtOrderStatus === 'expired' ? (
                  <p className="text-label text-destructive">
                    订单已过期。如您已完成转账，请保留交易哈希并联系客服人工核对。
                  </p>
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
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="font-semibold">手动兑换智汇值（1 元 = 1 智汇值）</div>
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
                onClick={() => setExchangeYuan((acc.availableCents / 100).toFixed(2))}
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
                <select
                  className="w-full rounded-md border border-line-container bg-background px-3 py-2 text-body"
                  value={rechargeOrderNo}
                  onChange={(e) => setRechargeOrderNo(e.target.value)}
                >
                  {availableOrders.map((o) => (
                    <option key={o.orderNo} value={o.orderNo}>
                      {o.orderNo} · {o.paymentMethodLabel} · 可退 {fmt(o.refundableCents)}
                    </option>
                  ))}
                </select>
              )}
              {selectedOrder ? (
                <p className="text-label text-muted-foreground">
                  本金余额 {fmt(acc.principalCents)}；该笔订单最多可退{' '}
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
                <select
                  className="w-full rounded-md border border-line-container bg-background px-3 py-2 text-body"
                  value={bankCardId}
                  onChange={(e) => setBankCardId(e.target.value)}
                >
                  {cards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.bankName} {c.number}
                    </option>
                  ))}
                </select>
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
              {withdrawals.slice(0, 8).map((w) => (
                <div
                  key={w.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 px-3 py-2 text-label"
                >
                  <span>
                    {w.withdrawalNo} · {w.source === 'principal' ? '本金原路退回' : '收益提现'} ·{' '}
                    {fmt(w.amountCents)}
                  </span>
                  <span className="text-muted-foreground">
                    {STATUS_LABELS[w.status] || w.status}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 p-4">
          <div className="font-semibold">最近真钱流水</div>
          {txs.length === 0 ? (
            <p className="text-label text-muted-foreground">暂无流水。</p>
          ) : (
            txs.map((tx) => (
              <div
                key={tx.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-line-divider py-2 text-label last:border-b-0"
              >
                <div>
                  <div>{SOURCE_LABELS[tx.source] || tx.type}</div>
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
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
