// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 会员概览面板(2026-12-19 页面治理)：
 * 原 /member/dashboard「会员中心首页」并入 /purchase?tab=subscribe，保留等级、积分、
 * 优惠券、订单数与最近订单，权益入口指向 /vip 等级权益卡。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Crown, Coins, ShoppingBag, Ticket } from 'lucide-react'
import { getCoupons, getOrders, getUserStatistics, type Order } from '@ihui/api-client'
import { formatPrice, formatZhihui } from '@ihui/shared/utils/format'

import { Loading, Card, CardContent, StatusPill } from '@ihui/ui-react'
import { ErrorState } from '@/components/common/ErrorState'
import { apiOrThrow } from '@/lib/api'
import { formatWithDateFormatter, createDateFormatter } from '@/lib/date-format'
import { useAuthGate } from '@/hooks/use-auth-gate'

interface MemberSummary {
  levelName?: string
  points?: number
  couponCount?: number
  orderCount?: number
  expireAt?: string | null
}

export function MemberOverviewPanel() {
  const t = useTranslations('purchase')
  const locale = useLocale()
  const { allow } = useAuthGate()

  const summaryQ = useQuery({
    queryKey: ['member', 'summary'],
    queryFn: () => apiOrThrow<MemberSummary>('/api/members/me'),
    enabled: allow,
  })
  const statsQ = useQuery({
    queryKey: ['member', 'statistics'],
    queryFn: async () => {
      const r = await getUserStatistics()
      return unwrapApiResult(r)
    },
    enabled: allow,
  })
  const couponsQ = useQuery({
    queryKey: ['member', 'coupons-total'],
    queryFn: async () => {
      const r = await getCoupons({ page: 1, pageSize: 1 })
      if (!r.success) throw new Error(r.error)
      return r.data?.total ?? 0
    },
    enabled: allow,
  })
  const ordersQ = useQuery({
    queryKey: ['member', 'recent-orders'],
    queryFn: async () => {
      const r = await getOrders({ page: 1, pageSize: 5 })
      if (!r.success) throw new Error(r.error)
      return { total: r.data?.total ?? 0, list: (r.data?.list ?? []) as Order[] }
    },
    enabled: allow,
  })

  const dateFmt = React.useMemo(() => createDateFormatter(locale, 'monthDayTime'), [locale])

  const summary = (summaryQ.data ?? {}) as MemberSummary
  const ordersData = ordersQ.data ?? { total: 0, list: [] }
  const loading =
    allow && (summaryQ.isLoading || statsQ.isLoading || couponsQ.isLoading || ordersQ.isLoading)
  const error = summaryQ.error || statsQ.error || couponsQ.error || ordersQ.error
  const retryAll = () => {
    void summaryQ.refetch()
    void statsQ.refetch()
    void couponsQ.refetch()
    void ordersQ.refetch()
  }

  const expireText = React.useMemo(() => {
    if (!summary.expireAt) return null
    return formatWithDateFormatter(summary.expireAt, dateFmt, '') || null
  }, [summary.expireAt, dateFmt])

  const tiles = [
    {
      key: 'points',
      label: t('memberPoints'),
      value: formatZhihui(statsQ.data?.points ?? summary.points ?? 0),
      icon: Coins,
      href: '/assets?tab=zhihui-value',
    },
    {
      key: 'coupons',
      label: t('memberCoupons'),
      value: String(couponsQ.data ?? summary.couponCount ?? 0),
      icon: Ticket,
      href: '/member/coupons',
    },
    {
      key: 'orders',
      label: t('memberOrders'),
      value: String(ordersData.total || (summary.orderCount ?? 0)),
      icon: ShoppingBag,
      href: '/orders',
    },
  ]

  return (
    <Card className="border-line-selected bg-primary/[0.03]">
      <CardContent className="space-y-3 p-3 min-[640px]:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-amber-500" aria-hidden />
            <span className="section-title-sm">{t('memberOverview')}</span>
            <StatusPill className="rounded-md bg-amber-500/10 px-2 py-0.5 text-label font-medium text-amber-600 dark:text-amber-400">
              {summary.levelName ?? t('memberLevel')}
            </StatusPill>
            {expireText && (
              <span className="text-label text-muted-foreground">
                {t('memberExpireAt')} {expireText}
              </span>
            )}
          </div>
          <Link
            href="/vip#benefits"
            className="text-label font-medium text-primary hover:underline"
          >
            {t('memberViewBenefits')}
          </Link>
        </div>

        {error ? (
          <ErrorState
            dense
            message={t('memberLoadFailed')}
            hint={toUserFriendlyMessage(error)}
            onRetry={retryAll}
            retryLabel={t('retry')}
          />
        ) : loading ? (
          <div className="flex items-center py-2 text-label text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {t('loading')}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              {tiles.map(({ key, label, value, icon: Icon, href }) => (
                <Link
                  key={key}
                  href={href}
                  className="flex items-center gap-2 rounded-lg border border-line-container bg-background/60 px-2.5 py-2 transition-colors hover:border-line-container-strong"
                >
                  <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                  <div className="min-w-0">
                    <p className="truncate text-label text-muted-foreground">{label}</p>
                    <p className="text-base font-semibold tabular-nums">{value}</p>
                  </div>
                </Link>
              ))}
            </div>

            {ordersData.list.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-label font-medium text-muted-foreground">
                  {t('memberRecentOrders')}
                </p>
                <ul className="space-y-1">
                  {ordersData.list.map((o) => {
                    return (
                      <li
                        key={o.orderNo}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-background/50 px-2 py-1.5 text-label"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {o.targetTitle ?? o.orderNo}
                        </span>
                        <span className="tabular-nums">{formatPrice(o.payAmount)}</span>
                        <span className="text-muted-foreground">
                          {formatWithDateFormatter(o.createdAt, dateFmt, '-')}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
            {ordersData.list.length === 0 && !loading && (
              <p className="text-label text-muted-foreground">{t('memberNoOrders')}</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
