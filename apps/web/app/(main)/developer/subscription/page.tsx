// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { CreditCard, Loader2, ArrowUp, RefreshCw, Check } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Card, CardContent, Button } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { BackButton, AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AiAlert } from '@/components/ai/ai-assist'

interface PlanInfo {
  id: string
  name: string
  price: number
  period: string
  features: string[]
  isCurrent?: boolean
}

interface SubscriptionData {
  planName?: string
  planId?: string
  price?: number
  period?: string
  features?: string[]
  expireAt?: string
  quotaUsed?: number
  quotaTotal?: number
  availablePlans?: PlanInfo[]
}

export default function SubscriptionPage() {
  const locale = useLocale()
  const t = useTranslations('developerSubscriptionPage')
  const qc = useQueryClient()
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const currencyFmt = new Intl.NumberFormat(locale, { style: 'currency', currency: 'CNY' })

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['developer', 'subscription'],
    queryFn: () =>
      apiOrThrow<SubscriptionData>('/api/developer/subscription').catch(
        () => ({}) as SubscriptionData,
      ),
    enabled: allow,
  })

  const renewMut = useMutation({
    mutationFn: () => apiOrThrow('/api/developer/subscription/renew', { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'subscription'] })
      toast.success(t('renewSuccess'))
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const upgradeMut = useMutation({
    mutationFn: (planId: string) =>
      apiOrThrow('/api/developer/subscription/upgrade', {
        method: 'POST',
        body: JSON.stringify({ planId }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'subscription'] })
      toast.success(t('upgradeSuccess'))
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const plans = data?.availablePlans ?? []
  const quotaPct =
    data?.quotaTotal && data.quotaTotal > 0
      ? Math.min(100, ((data.quotaUsed ?? 0) / data.quotaTotal) * 100)
      : 0

  return (
    <div className="px-4 py-4 space-y-4">
      <BackButton />
      <div>
        <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
          <CreditCard className="h-5 w-5 text-primary" />
          {t('title')}
        </h1>
        <p className="mt-0.5 text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.developer.subscription.error' }}
          variant="danger"
          description={(error as Error).message}
        />
      )}

      {/* 2026-09-30 登录态门:未登录时用登录引导替换数据区 */}
      {!allow ? (
        <AuthGatePrompt message="请先登录后查看开发者订阅" />
      ) : isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          {t('loading')}
        </div>
      ) : (
        <>
          {data?.planName && (
            <Card>
              <CardContent className="min-[640px]:p-3 space-y-3 p-3">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-label text-muted-foreground">{t('currentPlan')}</p>
                    <p className="mt-0.5 text-lg font-semibold">{data.planName}</p>
                    {data.price !== undefined && (
                      <p className="text-body text-muted-foreground">
                        {currencyFmt.format(data.price)} / {data.period ?? t('month')}
                      </p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => renewMut.mutate()}
                    disabled={renewMut.isPending}
                  >
                    {renewMut.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    {t('renew')}
                  </Button>
                </div>

                {data.expireAt && (
                  <p className="text-label text-muted-foreground">
                    {t('expireTime')} {dateFmt.format(new Date(data.expireAt))}
                  </p>
                )}

                {data.quotaTotal !== undefined && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-label">
                      <span className="text-muted-foreground">{t('quotaUsage')}</span>
                      <span className="font-medium">
                        {data.quotaUsed ?? 0} / {data.quotaTotal}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-xs bg-muted">
                      <div
                        className="h-full bg-primary transition-all"
                        style={{ width: `${quotaPct}%` }}
                      />
                    </div>
                  </div>
                )}

                {data.features && data.features.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 pt-2">
                    {data.features.map((f) => (
                      <span
                        key={f}
                        className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground"
                      >
                        <Check className="h-3 w-3" />
                        {f}
                      </span>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {plans.length > 0 && (
            <div>
              <p className="mb-2 text-body font-semibold">{t('upgradePlans')}</p>
              <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
                {plans.map((p) => (
                  <Card
                    key={p.id}
                    className={cn(p.isCurrent && 'border-brand-accent-deep bg-primary/5')}
                  >
                    <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                      <div className="flex items-center justify-between">
                        <p className="text-body font-semibold">{p.name}</p>
                        {p.isCurrent && (
                          <span className="rounded bg-primary/10 px-1.5 py-0.5 text-label text-primary">
                            {t('current')}
                          </span>
                        )}
                      </div>
                      <p className="text-lg font-bold">
                        {currencyFmt.format(p.price)}
                        <span className="text-label font-normal text-muted-foreground">
                          {' '}
                          / {p.period}
                        </span>
                      </p>
                      <ul className="space-y-1 text-label text-muted-foreground">
                        {p.features.map((f) => (
                          <li key={f} className="flex items-center gap-1">
                            <Check className="h-3 w-3 shrink-0" />
                            {f}
                          </li>
                        ))}
                      </ul>
                      {!p.isCurrent && (
                        <Button
                          size="sm"
                          className="w-full"
                          variant="outline"
                          onClick={() => upgradeMut.mutate(p.id)}
                          disabled={upgradeMut.isPending}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                          {t('upgrade')}
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
