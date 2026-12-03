// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Crown, Coins, Ticket, ShoppingBag, Loader2, ArrowRight } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Card, CardContent } from '@ihui/ui-react'
import { AuthGatePrompt, BackButton } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'

import { cn } from '@/lib/utils'
import { AiAlert } from '@/components/ai/ai-assist'

interface MemberSummary {
  levelName?: string
  levelValue?: number
  points?: number
  couponCount?: number
  orderCount?: number
  expireAt?: string | null
}

interface OrderRow {
  id: string
  orderNo: string
  targetTitle?: string | null
  payAmount: string
  status: string
  createdAt: string
}

const STAT_KEY: Record<string, string> = {
  level: 'stats.level',
  points: 'stats.points',
  coupon: 'stats.coupon',
  orders: 'stats.orders',
}

export default function MemberDashboardPage() {
  const t = useTranslations('memberDashboardPage')
  const locale = useLocale()
  // 2026-09-30 登录态门
  const { allow } = useAuthGate()
  const summaryQ = useQuery({
    queryKey: ['member', 'summary'],
    queryFn: () => apiOrThrow<MemberSummary>('/api/members/me').catch(() => ({}) as MemberSummary),
    enabled: allow,
  })
  const ordersQ = useQuery({
    queryKey: ['member', 'recent-orders'],
    queryFn: () =>
      apiOrThrow<{ list: OrderRow[] }>('/api/orders/me?pageSize=5').then((d) => d.list ?? []),
    enabled: allow,
  })

  if (!allow) {
    return (
      <div className="px-4 space-y-4">
        <BackButton />
        <AuthGatePrompt message="请先登录后查看会员中心" />
      </div>
    )
  }

  const summary = summaryQ.data ?? {}
  const orders = ordersQ.data ?? []
  const dateFmt = new Intl.DateTimeFormat(locale, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  const currencyFmt = new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
  })

  const stats = [
    {
      labelKey: 'level' as const,
      value: summary.levelName ?? t('defaultLevel'),
      icon: Crown,
      href: '/member/benefits',
      cls: 'text-amber-600 dark:text-amber-400',
    },
    {
      labelKey: 'points' as const,
      value: summary.points ?? 0,
      icon: Coins,
      href: '/points',
      cls: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      labelKey: 'coupon' as const,
      value: summary.couponCount ?? 0,
      icon: Ticket,
      href: '/member/coupons',
      cls: 'text-primary',
    },
    {
      labelKey: 'orders' as const,
      value: summary.orderCount ?? 0,
      icon: ShoppingBag,
      href: '/orders',
      cls: 'text-teal-600 dark:text-teal-400',
    },
  ]

  return (
    <div className="px-4 space-y-4">
      <BackButton />
      <div>
        <h1 className="text-heading font-bold tracking-tight">{t('title')}</h1>
        <p className="mt-0.5 text-body text-muted-foreground">{t('description')}</p>
      </div>

      {summaryQ.error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.member.dashboard.error' }}
          variant="danger"
          description={(summaryQ.error as Error).message}
        />
      )}

      <div className="grid grid-cols-2 gap-3 min-[1024px]:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon
          return (
            <Link
              key={s.labelKey}
              href={s.href}
              className="group rounded-lg border bg-card p-3 transition-colors hover:bg-accent"
            >
              <div className="flex items-center justify-between">
                <Icon className={cn('h-5 w-5', s.cls)} />
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
              </div>
              <p className="mt-2 truncate text-lg font-semibold">{s.value}</p>
              <p className="text-label text-muted-foreground">
                {t(STAT_KEY[s.labelKey] ?? `stats.${s.labelKey}`)}
              </p>
            </Link>
          )
        })}
      </div>

      {summary.expireAt && (
        <Card className="border-amber-500/30 bg-amber-50/40 dark:bg-amber-950/10">
          <CardContent className="min-[640px]:p-3 flex items-center justify-between p-3 text-body">
            <span className="text-muted-foreground">
              {t('expireAt')}{' '}
              <span className="font-medium text-foreground">
                {dateFmt.format(new Date(summary.expireAt))}
              </span>
            </span>
            <Link href="/vip" className="text-amber-600 hover:underline dark:text-amber-400">
              {t('renew')}
            </Link>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <div className="flex items-center justify-between px-4 py-2.5">
            <h2 className="text-body font-semibold">{t('recentOrders')}</h2>
            <Link
              href="/orders"
              className="inline-flex items-center text-label text-muted-foreground hover:text-foreground"
            >
              {t('viewAll')}
              <ArrowRight className="ml-0.5 h-3 w-3" />
            </Link>
          </div>
          {ordersQ.isLoading ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {t('loading')}
            </div>
          ) : orders.length === 0 ? (
            <p className="py-8 text-center text-body text-muted-foreground">{t('empty')}</p>
          ) : (
            <ul className="space-y-2">
              {orders.map((o) => (
                <li key={o.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-medium">{o.targetTitle ?? o.orderNo}</p>
                    <p className="text-label text-muted-foreground">
                      {dateFmt.format(new Date(o.createdAt))}
                    </p>
                  </div>
                  <span className="shrink-0 text-body font-medium">
                    {currencyFmt.format(Number(o.payAmount))}
                  </span>
                  <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-label text-muted-foreground">
                    {o.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
