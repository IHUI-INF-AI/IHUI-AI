// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  Wallet,
  TrendingUp,
  Clock,
  CalendarPlus,
  ArrowRight,
  ShoppingCart,
  Receipt,
  Settings2,
  Banknote,
} from 'lucide-react'

import { fetchApiOrFallback as safeFetch } from '@/lib/api'
import { Loading, Card, CardContent } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { AdminPageContainer } from '@/components/common'
import { MoneyNumberText } from '@/components/common/MoneyNumberText'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { moneyNumberFormatMoney, moneyNumberFormatMoneyCount } from '@ihui/shared/ui'

interface Overview {
  totalCommission?: number
  settledCommission?: number
  pendingCommission?: number
  monthNew?: number
  availableCommission?: number
  withdrawnCommission?: number
  frozenCommission?: number
}


export default function AdminDistributionPage() {
  const t = useTranslations('admin.distributionPage')
  const ovQ = useQuery({
    queryKey: ['admin', 'distribution', 'overview'],
    queryFn: () => safeFetch<Overview>('/distribution/overview', {}),
  })

  const ov = ovQ.data ?? {}
  // 统计失败时不能再把 0 当成真实佣金展示;统一显示占位符,和下方警告保持同一口径。
  const unavailable = ovQ.isError
  const loading = ovQ.isLoading && !ovQ.data
  const hideValue = loading || unavailable

  const stats = [
    {
      label: t('totalCommission'),
      value: hideValue ? '—' : undefined,
      valueCents: hideValue ? undefined : (ov.totalCommission ?? ov.availableCommission ?? 0),
      icon: Wallet,
      tone: 'text-primary',
    },
    {
      label: t('settled'),
      value: hideValue ? '—' : undefined,
      valueCents: hideValue ? undefined : (ov.settledCommission ?? ov.withdrawnCommission ?? 0),
      icon: TrendingUp,
      tone: 'text-emerald-600 dark:text-emerald-500',
    },
    {
      label: t('pending'),
      value: hideValue ? '—' : undefined,
      valueCents: hideValue ? undefined : (ov.pendingCommission ?? ov.frozenCommission ?? 0),
      icon: Clock,
      tone: 'text-amber-600 dark:text-amber-500',
    },
    {
      label: t('monthNew'),
      value: hideValue ? '—' : undefined,
      valueCents: hideValue ? undefined : (ov.monthNew ?? 0),
      icon: CalendarPlus,
      tone: 'text-purple-600 dark:text-purple-500',
    },
  ]

  const entries = [
    {
      href: '/admin/distribution/orders',
      label: t('orders'),
      desc: t('ordersDesc'),
      icon: ShoppingCart,
    },
    {
      href: '/admin/distribution/settlements',
      label: t('settlements'),
      desc: t('settlementsDesc'),
      icon: Receipt,
    },
    {
      href: '/admin/distribution/rules',
      label: t('rules'),
      desc: t('rulesDesc'),
      icon: Settings2,
    },
    {
      href: '/admin/shop/withdrawals',
      label: t('withdrawals'),
      desc: t('withdrawalsDesc'),
      icon: Banknote,
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />

      {ovQ.isError && (
        <Alert variant="warning" description={t('warn')} />
      )}

      <div className="grid grid-cols-2 gap-3 min-[768px]:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon
          return (
            <Card key={s.label}>
              <CardContent className="min-[640px]:p-3 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-body text-muted-foreground">{s.label}</span>
                  <Icon className={`h-4 w-4 ${s.tone}`} />
                </div>
                <div className="mt-2 page-title">
                  {loading ? (
                    <Loading iconOnly size="md" className="h-6 w-6 text-muted-foreground" />
                  ) : s.valueCents !== undefined ? (
                    <MoneyNumberText
                      value={s.valueCents}
                      format={moneyNumberFormatMoney}
                      formatCount={(value) => moneyNumberFormatMoneyCount(value)}
                      tone="money"
                    />
                  ) : (
                    s.value
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="space-y-3">
        <h2 className="section-title">{t('quick')}</h2>
        <div className="grid grid-cols-1 gap-3 min-[768px]:grid-cols-2">
          {entries.map((e) => {
            const Icon = e.icon
            return (
              <Link key={e.href} href={e.href}>
                <Card className="transition-colors hover:bg-accent">
                  <CardContent className="min-[640px]:p-3 flex items-center justify-between p-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-medium">{e.label}</div>
                        <div className="mt-0.5 text-label text-muted-foreground">{e.desc}</div>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      </div>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠