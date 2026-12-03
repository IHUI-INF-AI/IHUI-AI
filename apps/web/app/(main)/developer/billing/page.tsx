// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { Receipt, Loader2, Download, CreditCard, Plus } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Card, CardContent, Button } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { BackButton, AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AiAlert } from '@/components/ai/ai-assist'

const BILL_STATUS_KEYS: Record<'paid' | 'pending' | 'failed', string> = {
  paid: 'status.paid',
  pending: 'status.pending',
  failed: 'status.failed',
}

interface BillItem {
  id: string
  invoiceNo: string
  amount: number
  period: string
  status: 'paid' | 'pending' | 'failed'
  createdAt: string
  invoiceUrl?: string
}

interface PaymentMethod {
  id: string
  type: 'alipay' | 'wechat' | 'card'
  label: string
  isDefault?: boolean
  last4?: string
}

interface BillingData {
  bills: BillItem[]
  paymentMethods: PaymentMethod[]
}

const STATUS_CLASS: Record<BillItem['status'], string> = {
  paid: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  failed: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
}

const PAY_TYPE_KEY: Record<string, string> = {
  alipay: 'payType.alipay',
  wechat: 'payType.wechat',
  card: 'payType.card',
}

export default function BillingPage() {
  const t = useTranslations('developerBillingPage')
  const locale = useLocale()
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const currencyFmt = new Intl.NumberFormat(locale, { style: 'currency', currency: 'CNY' })

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['developer', 'billing'],
    queryFn: () =>
      apiOrThrow<BillingData>('/api/developer/billing').catch(
        () => ({ bills: [], paymentMethods: [] }) as BillingData,
      ),
    enabled: allow,
  })

  const bills = data?.bills ?? []
  const paymentMethods = data?.paymentMethods ?? []

  function downloadInvoice(b: BillItem) {
    if (b.invoiceUrl) {
      window.open(b.invoiceUrl, '_blank')
    } else {
      toast.info(t('toastInvoiceGenerating'))
    }
  }

  return (
    <div className="px-4 py-4 space-y-4">
      <BackButton />
      <div>
        <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
          <Receipt className="h-5 w-5 text-primary" />
          {t('title')}
        </h1>
        <p className="mt-0.5 text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.developer.billing.error' }}
          variant="danger"
          description={(error as Error).message}
        />
      )}

      {!allow ? (
        <AuthGatePrompt message="请先登录后查看账单与支付方式" />
      ) : (
        <>
          <Card>
            <CardContent className="min-[640px]:p-3 space-y-3 p-3">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-2 text-body font-semibold">
                  <CreditCard className="h-4 w-4" />
                  {t('paymentMethods')}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => toast.info(t('toastContactSupport'))}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('add')}
                </Button>
              </div>
              {paymentMethods.length === 0 ? (
                <p className="py-3 text-center text-label text-muted-foreground">
                  {t('noPaymentMethods')}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {paymentMethods.map((p) => (
                    <div
                      key={p.id}
                      className={cn(
                        'flex items-center gap-2 rounded-md border px-3 py-1.5 text-label',
                        p.isDefault && 'border-brand-accent-deep bg-primary/5',
                      )}
                    >
                      <span className="font-medium">
                        {t(PAY_TYPE_KEY[p.type] ?? `payType.${p.type}`)}
                      </span>
                      {p.last4 && <span className="text-muted-foreground">**** {p.last4}</span>}
                      {p.isDefault && (
                        <span className="rounded bg-primary/10 px-1 py-0.5 text-label text-primary">
                          {t('default')}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <div className="px-4 py-2.5 text-body font-semibold">{t('billRecords')}</div>
              {isLoading ? (
                <div className="flex items-center justify-center py-8 text-muted-foreground">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('loading')}
                </div>
              ) : bills.length === 0 ? (
                <p className="py-8 text-center text-body text-muted-foreground">{t('noBills')}</p>
              ) : (
                <div className="space-y-2">
                  {bills.map((b) => {
                    const cls = STATUS_CLASS[b.status]
                    return (
                      <div key={b.id} className="flex items-center gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-body font-medium">{b.invoiceNo}</p>
                            <span
                              className={cn('rounded px-1.5 py-0.5 text-label font-medium', cls)}
                            >
                              {t(BILL_STATUS_KEYS[b.status]!)}
                            </span>
                          </div>
                          <p className="text-label text-muted-foreground">
                            {b.period} · {dateFmt.format(new Date(b.createdAt))}
                          </p>
                        </div>
                        <span className="shrink-0 text-body font-medium">
                          {currencyFmt.format(b.amount)}
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => downloadInvoice(b)}
                          disabled={b.status !== 'paid'}
                        >
                          <Download className="h-3.5 w-3.5" />
                          {t('invoice')}
                        </Button>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
