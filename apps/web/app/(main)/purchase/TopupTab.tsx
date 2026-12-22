// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 统一购买页 — 充值 Tab(2026-09-16 立)。
 *
 * 与既有充值资金链路保持同一实现(不新增支付通道、不改变记账):
 *   POST /api/payments/{wechat|alipay}/create?amount=N → 跳转支付结果页轮询。
 * 本 Tab 的价值在于把"快捷金额档位 + 金额校验 + 支付方式 + 到账说明"
 * 集中到购买中枢,用户不必在充值页/订阅页之间来回找。
 */
import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import {
  TOPUP_QUICK_AMOUNTS as QUICK_AMOUNTS,
  TOPUP_MIN_YUAN as MIN_YUAN,
  TOPUP_MAX_YUAN as MAX_YUAN,
  TOPUP_DEFAULT_YUAN as DEFAULT_YUAN,
} from '@ihui/shared/constants/topup'
import {
  buildTopupOrderPath,
  isTopupPaymentReady,
  isValidTopupAmount,
  parseTopupAmount,
  sanitizeTopupAmountInput,
} from '@ihui/shared/utils/topup'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Loader2, Wallet } from 'lucide-react'

import {
  Button,
  Card,
  CardContent,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { AuthGatePrompt } from '@/components/common'
import { fetchApi } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { saveRechargeQr } from '@/lib/recharge-qr-session'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

interface PaymentCreateData {
  outTradeNo: string
  codeUrl?: string
  payUrl?: string
  mock?: boolean
}

export function TopupTab() {
  const t = useTranslations('purchase')
  const tGate = useTranslations('chatHistory')
  const router = useRouter()
  const toast = useToast()
  // 登录态门：充值下单需要登录，未就绪/未登录时直接给登录引导，避免填完金额才报 401
  const { ready, allow } = useAuthGate()
  const [amount, setAmount] = React.useState<number>(DEFAULT_YUAN)
  const [amountText, setAmountText] = React.useState<string>(String(DEFAULT_YUAN))
  const [method, setMethod] = React.useState<'wechat' | 'alipay'>('wechat')
  const [submitting, setSubmitting] = React.useState(false)

  const pickQuick = (v: number) => {
    setAmount(v)
    setAmountText(String(v))
  }

  const onAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // 只允许整数元,避免小数触发后端 int 校验失败(净化/解析与 RN 共用同一份实现)
    const raw = sanitizeTopupAmountInput(e.target.value)
    setAmountText(raw)
    setAmount(parseTopupAmount(raw))
  }

  const invalid = !isValidTopupAmount(amount)

  if (!ready) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
        <span>{t('checkingAuth')}</span>
      </div>
    )
  }

  if (!allow) {
    return <AuthGatePrompt message={tGate('loginRequired')} />
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (invalid) {
      toast.error(t('amountRange', { min: MIN_YUAN, max: MAX_YUAN }))
      return
    }
    setSubmitting(true)
    try {
      // 2026-09-18 修复(与既有充值链路同源):微信金额单位为分、带 orderType=2 才入账、
      // 微信走 native 扫码下单;支付凭据透传到结果页展示,不再"下单即成功"。
      // 下单地址拼装走 @ihui/shared/utils/topup,与 RN 统一购买屏共用同一份口径。
      const r = await fetchApi<PaymentCreateData>(
        buildTopupOrderPath(method, amount, t('rechargeDescription')),
        { method: 'POST' },
      )
      if (!r.success) {
        toast.error(r.error)
        return
      }
      if (!isTopupPaymentReady(r.data)) {
        toast.error(t('paymentChannelUnavailable'))
        return
      }
      // W-07:二维码凭据只留在本标签页 sessionStorage,URL 只带 orderNo
      saveRechargeQr(r.data.outTradeNo, { codeUrl: r.data.codeUrl, payUrl: r.data.payUrl })
      router.push(`/assets/recharge/success?orderNo=${encodeURIComponent(r.data.outTradeNo)}`)
    } catch (err) {
      toast.error(errorMessageOr(err, t('submitFailed')))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card>
      <CardContent className="space-y-5 p-4">
        <form onSubmit={onSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="purchase-amount">{t('amount')}</Label>
            <Input
              id="purchase-amount"
              inputMode="numeric"
              value={amountText}
              onChange={onAmountChange}
              placeholder={String(DEFAULT_YUAN)}
            />
            <div className="flex flex-wrap gap-2">
              {QUICK_AMOUNTS.map((v) => (
                <Button
                  key={v}
                  type="button"
                  size="xs"
                  variant={amount === v ? 'default' : 'outline'}
                  onClick={() => pickQuick(v)}
                >
                  <span>¥{v}</span>
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="purchase-method">{t('payMethod')}</Label>
            <Select
              value={method}
              onValueChange={(v) => setMethod(v === 'alipay' ? 'alipay' : 'wechat')}
            >
              <SelectTrigger id="purchase-method">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="wechat">{t('wechat')}</SelectItem>
                <SelectItem value="alipay">{t('alipay')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div
            className={cn(
              'flex items-start gap-2 rounded-md bg-muted/40 p-3',
              'text-label text-muted-foreground',
            )}
          >
            <Wallet className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <div className="space-y-1">
              <p>{t('topupNote')}</p>
              <p>
                {t('redeemHint')}{' '}
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => router.push('/assets?tab=zhihui-value&view=redeem')}
                >
                  <span>{t('goRedeem')}</span>
                </Button>
              </p>
            </div>
          </div>

          <Button type="submit" size="default" className="w-full" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                <span>{t('creating')}</span>
              </>
            ) : (
              <span>{t('payNow')}</span>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
