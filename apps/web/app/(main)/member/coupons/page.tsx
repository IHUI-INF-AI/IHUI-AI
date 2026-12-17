// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Ticket, Loader2 } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'

import { cn } from '@/lib/utils'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Tooltip } from '@/components/feedback'
import { AiAlert, AiAssistButton } from '@/components/ai/ai-assist'
import { TapTarget } from '@ihui/ui-react'

type CouponStatus = 'unused' | 'used' | 'expired'

interface Coupon {
  id: string
  code: string
  name: string
  amount: number
  minSpend: number
  status: CouponStatus
  expiresAt: string
}

const TAB_VALUES: CouponStatus[] = ['unused', 'used', 'expired']

const STATUS_CLS: Record<CouponStatus, string> = {
  unused: 'border-stroke-success-soft bg-emerald-50/40 dark:bg-emerald-950/10',
  used: 'border-stroke-default bg-muted/20 opacity-70',
  expired: 'border-stroke-default bg-muted/20 opacity-70',
}

const TAB_KEY: Record<string, string> = {
  unused: 'tab.unused',
  used: 'tab.used',
  expired: 'tab.expired',
}

export default function MemberCouponsPage() {
  const locale = useLocale()
  const t = useTranslations('memberCouponsPage')
  const [tab, setTab] = React.useState<CouponStatus>('unused')

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['member', 'coupons', tab],
    queryFn: () =>
      apiOrThrow<{ list: Coupon[] }>(`/api/coupons?status=${tab}`)
        .then((d) => d.list ?? [])
        .catch(() => [] as Coupon[]),
    enabled: allow,
  })

  const coupons = data ?? []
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
    <PageShell className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
          <Ticket className="h-5 w-5 text-primary" />
          {t('title')}
        </h1>
        <p className="mt-0.5 text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      <div className="flex flex-nowrap gap-1 rounded-lg border border-stroke-default bg-muted/30 p-1">
        {TAB_VALUES.map((v) => (
          <TapTarget
            key={v}
            onClick={() => setTab(v)}
            className={cn(
              'flex-1 rounded-md px-3 py-1.5 text-body font-medium transition-colors',
              tab === v
                ? 'bg-background text-foreground shadow-elevation-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <span className="whitespace-nowrap">{t(TAB_KEY[v] ?? `tab.${v}`)}</span>
          </TapTarget>
        ))}
      </div>

      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.member.coupons.error' }}
          variant="danger"
          description={(error as Error).message}
        />
      )}

      {!allow ? (
        <AuthGatePrompt message="请先登录后查看我的优惠券" />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          <span className="whitespace-nowrap">{t('loading')}</span>
        </div>
      ) : coupons.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-stroke-default border-dashed py-8 text-center">
          <Ticket className="h-8 w-8 text-muted-foreground opacity-40" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
          <AiAssistButton ctx={{ channel: 'list', errorCode: 'coupons.empty' }} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
          {coupons.map((c) => (
            <div
              key={c.id}
              className={cn(
                'flex items-center gap-3 rounded-lg border border-stroke-default p-3',
                STATUS_CLS[c.status],
              )}
            >
              <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-md bg-primary/10 text-primary">
                <span className="text-lg font-bold">
                  {c.amount > 0 ? currencyFmt.format(c.amount) : t('discount')}
                </span>
                <span className="text-label">{t('yuan')}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-body font-medium">{c.name}</p>
                <p className="truncate text-label text-muted-foreground">
                  {t('minSpend', { amount: currencyFmt.format(c.minSpend) })}
                </p>
                <p className="mt-1 whitespace-nowrap tabular-nums text-label text-muted-foreground">
                  {t('validUntil', { date: dateFmt.format(new Date(c.expiresAt)) })}
                </p>
                <Tooltip content={c.code}>
                  <p className="truncate font-mono text-label text-muted-foreground">
                    CODE: {c.code}
                  </p>
                </Tooltip>
              </div>
            </div>
          ))}
        </div>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
