// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { CreditCard, Loader2, CheckCircle, XCircle } from 'lucide-react'

import {
  cancelSubscriptionRenewal,
  getMembershipSubscription,
  renewSubscription,
} from '@ihui/api-client'
import { Card, CardContent, Button } from '@ihui/ui-react'
import { AuthGatePrompt, BackButton } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'

import { cn } from '@/lib/utils'
import { AiAlert } from '@/components/ai/ai-assist'

const SUBSCRIPTION_STATUS_KEYS: Record<'active' | 'cancelled' | 'expired', string> = {
  active: 'status.active',
  cancelled: 'status.cancelled',
  expired: 'status.expired',
}

interface Subscription {
  id: string
  planName: string
  status: 'active' | 'cancelled' | 'expired'
  startTime: string
  endTime: string
  amount: string
  autoRenew: boolean
}

const STATUS_CLS: Record<Subscription['status'], string> = {
  active: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  cancelled: 'bg-muted text-muted-foreground',
  expired: 'bg-muted text-muted-foreground',
}

export default function MemberSubscriptionPage() {
  const locale = useLocale()
  const t = useTranslations('memberSubscriptionPage')
  const router = useRouter()
  const qc = useQueryClient()

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['member', 'subscription'],
    queryFn: () =>
      getMembershipSubscription<{ subscription: Subscription | null }>()
        .then((r) => {
          if (!r.success) throw new Error(r.error)
          return r.data.subscription
        })
        .catch(() => null),
    enabled: allow,
  })

  const cancelMut = useMutation({
    mutationFn: async () => {
      const r = await cancelSubscriptionRenewal()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['member', 'subscription'] }),
  })
  const renewMut = useMutation({
    mutationFn: async () => {
      const r = await renewSubscription()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['member', 'subscription'] }),
  })

  const sub = data
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const currencyFmt = new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
  })

  return (
    <div className="px-4 space-y-4">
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
          ctx={{ channel: 'list', errorCode: 'page.member.subscription.error' }}
          variant="danger"
          description={(error as Error).message}
        />
      )}

      {!allow ? (
        <AuthGatePrompt message="请先登录后查看我的订阅" />
      ) : isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      ) : !sub ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed py-8 text-center">
          <CreditCard className="h-8 w-8 text-muted-foreground opacity-40" />
          <p className="text-body text-muted-foreground">{t('noSubscription')}</p>
          <Button onClick={() => router.push('/vip')}>{t('subscribeNow')}</Button>
        </div>
      ) : (
        <>
          <Card>
            <CardContent className="min-[640px]:p-3 space-y-3 p-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-base font-semibold">{sub.planName}</p>
                  <p className="text-label text-muted-foreground">
                    {dateFmt.format(new Date(sub.startTime))} ~{' '}
                    {dateFmt.format(new Date(sub.endTime))}
                  </p>
                </div>
                <span
                  className={cn(
                    'rounded-md px-2 py-0.5 text-label font-medium',
                    STATUS_CLS[sub.status],
                  )}
                >
                  {t(SUBSCRIPTION_STATUS_KEYS[sub.status]!)}
                </span>
              </div>

              <div className="flex items-center justify-between mt-3 pt-3 text-body">
                <span className="text-muted-foreground">{t('subscriptionAmount')}</span>
                <span className="font-semibold">{currencyFmt.format(Number(sub.amount))}</span>
              </div>
              <div className="flex items-center justify-between text-body">
                <span className="text-muted-foreground">{t('autoRenew')}</span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1',
                    sub.autoRenew
                      ? 'text-emerald-600 dark:text-emerald-500'
                      : 'text-muted-foreground',
                  )}
                >
                  {sub.autoRenew ? (
                    <CheckCircle className="h-3.5 w-3.5" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  {sub.autoRenew ? t('autoRenewOn') : t('autoRenewOff')}
                </span>
              </div>
            </CardContent>
          </Card>

          {sub.status === 'active' && (
            <div className="flex gap-3">
              <Button onClick={() => renewMut.mutate()} disabled={renewMut.isPending}>
                {renewMut.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                {t('renewNow')}
              </Button>
              <Button
                variant="outline"
                onClick={() => cancelMut.mutate()}
                disabled={cancelMut.isPending}
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                {cancelMut.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                {t('cancelSubscription')}
              </Button>
            </div>
          )}

          {cancelMut.isError && (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.member.subscription.error' }}
              variant="danger"
              description={(cancelMut.error as Error).message}
            />
          )}
          {renewMut.isError && (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.member.subscription.error' }}
              variant="danger"
              description={(renewMut.error as Error).message}
            />
          )}
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
