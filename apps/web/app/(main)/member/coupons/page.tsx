// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { formatShortDateWithYear } from '@/lib/date-utils'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Ticket } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'

import { cn } from '@/lib/utils'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Tooltip } from '@/components/feedback'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { Button, Loading } from '@ihui/ui-react'
import { createNumberFormatter } from '@/lib/format'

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
  unused: 'bg-success-tint dark:bg-success-tint',
  used: 'border-line-container bg-muted-soft opacity-70',
  expired: 'border-line-container bg-muted-soft opacity-70',
}

const TAB_KEY: Record<string, string> = {
  unused: 'tab.unused',
  used: 'tab.used',
  expired: 'tab.expired',
}

export default function MemberCouponsPage() {
  const locale = useLocale()
  const t = useTranslations('memberCouponsPage')
  const tc = useTranslations('common')
  const [tab, setTab] = React.useState<CouponStatus>('unused')

  // 登录态门：确认中先显加载，确未登录显登录引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['member', 'coupons', tab],
    queryFn: () =>
      apiOrThrow<{ list: Coupon[] }>(`/api/coupons?status=${tab}`).then((d) => d.list ?? []),
    enabled: allow,
  })

  const coupons = data ?? []
  const currencyFmt = createNumberFormatter(locale, {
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

      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          <span className="whitespace-nowrap">{t('checkingAuth')}</span>
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : (
        <>
          <div className="flex flex-nowrap gap-1 rounded-lg bg-muted-soft p-1">
            {TAB_VALUES.map((v) => (
              <Button variant="ghost" size="auto" padX="3" padY="1.5"
                key={v}
                onClick={() => setTab(v)}
                className={cn(
                  'flex-1 text-body font-medium shadow-none hover:bg-transparent',
                  tab === v
                    ? 'bg-background text-foreground shadow-elevation-sm hover:bg-background'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span className="whitespace-nowrap">{t(TAB_KEY[v] ?? `tab.${v}`)}</span>
              </Button>
            ))}
          </div>

          {isLoading ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
              <span className="whitespace-nowrap">{t('loading')}</span>
            </div>
          ) : error ? (
            <ErrorState
              message={t('loadFailed')}
              hint={toUserFriendlyMessage(error)}
              onRetry={() => void refetch()}
              retryLabel={tc('retry')}
            />
          ) : coupons.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8 text-center">
              <Ticket className="h-8 w-8 text-muted-foreground opacity-40" />
              <p className="text-body text-muted-foreground">{t('empty')}</p>
              <AiAssistButton ctx={{ channel: 'list', errorCode: 'coupons.empty' }} />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
              {coupons.map((c) => (
                <div
                  key={c.id}
                  className={cn('flex items-center gap-3 rounded-lg p-3', STATUS_CLS[c.status])}
                >
                  <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-md bg-muted-soft text-primary">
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
                      {t('validUntil', { date: formatShortDateWithYear(c.expiresAt, locale) })}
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
        </>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
