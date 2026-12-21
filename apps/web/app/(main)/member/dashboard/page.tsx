// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { getCoupons, getOrders, getUserStatistics, type Order } from '@ihui/api-client'
import { Button, Card } from '@ihui/ui-react'
import { formatPrice, formatZhihui } from '@ihui/shared/utils/format'
import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { createDateFormatter } from '@/lib/date-format'

interface MemberSummary {
  levelName?: string
  points?: number
  couponCount?: number
  orderCount?: number
  expireAt?: string | null
}

interface MemberOrderRow {
  orderNo: string
  title: string
  amountText: string
  statusText: string
  createdAt: string
}

const CARD_HREFS = {
  level: '/member/benefits',
  points: '/assets?tab=zhihui-value',
  coupons: '/member/coupons',
  orders: '/orders',
} as const

/**
 * 会员中心首页（Web 原生渲染）。
 *
 * 数据面照共享屏注释里的 recon(2026-10-29)：`GET /api/members/me` 只回
 * `{member:{user, vipLevel}}`，不返回 points / couponCount / orderCount；
 * 本页组合取数：积分 `getUserStatistics().points`、券数 `getCoupons().total`、
 * 订单数 `getOrders().total`、最近订单 `getOrders({pageSize:5})`；订单金额是人民币走 shared 的
 * `formatPrice`（按分入参），智汇值统一走 `formatZhihui`（1 元 = 100 智汇值，账内单位直出）。
 */
export default function MemberDashboardPage() {
  const router = useRouter()
  const t = useTranslations()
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
      if (!r.success) throw new Error(r.error)
      return r.data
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

  const recentOrders: MemberOrderRow[] = React.useMemo(
    () =>
      ordersData.list.map((o) => {
        const d = new Date(o.createdAt)
        return {
          orderNo: o.orderNo,
          title: o.targetTitle ?? o.orderNo,
          amountText: formatPrice(o.payAmount),
          statusText: o.status,
          createdAt: Number.isNaN(d.getTime()) ? '-' : dateFmt.format(d),
        }
      }),
    [ordersData.list, dateFmt],
  )

  const expireAtText = React.useMemo(() => {
    if (!summary.expireAt) return null
    const d = new Date(summary.expireAt)
    return Number.isNaN(d.getTime()) ? null : dateFmt.format(d)
  }, [summary.expireAt, dateFmt])

  const loading =
    allow && (summaryQ.isLoading || statsQ.isLoading || couponsQ.isLoading || ordersQ.isLoading)
  const err = summaryQ.error || statsQ.error || couponsQ.error || ordersQ.error
  const errorText = err ? errorMessageOr(err, String(err)) : ''

  const cards = [
    { label: t('memberDashboard.level'), value: summary.levelName ?? '-', href: CARD_HREFS.level },
    {
      label: t('memberDashboard.points'),
      value: formatZhihui(statsQ.data?.points ?? summary.points ?? 0),
      href: CARD_HREFS.points,
    },
    {
      label: t('memberDashboard.coupons'),
      value: String(couponsQ.data ?? summary.couponCount ?? 0),
      href: CARD_HREFS.coupons,
    },
    {
      label: t('memberDashboard.orders'),
      value: String(ordersData.total || (summary.orderCount ?? 0)),
      href: CARD_HREFS.orders,
    },
  ]

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6" aria-busy={loading}>
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.back()}>
          {t('common.back')}
        </Button>
        <h1 className="text-heading font-semibold">{t('memberDashboard.title')}</h1>
      </div>

      {errorText ? (
        <div className="font-[weight:inherit] flex flex-wrap items-center justify-between gap-3 rounded-xl bg-danger/10 px-4 py-3 text-body text-danger">
          <span>{errorText}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void summaryQ.refetch()
              void statsQ.refetch()
              void couponsQ.refetch()
              void ordersQ.refetch()
            }}
          >
            {t('common.retry')}
          </Button>
        </div>
      ) : null}

      <Card className="flex flex-wrap items-center justify-between gap-3 bg-muted/40 p-4">
        <div>
          <p className="font-[weight:inherit] text-label text-muted-foreground">
            {t('memberDashboard.level')}
          </p>
          <p className="text-lg font-semibold">{summary.levelName ?? '-'}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-[weight:inherit] text-body text-muted-foreground">
            {expireAtText
              ? t('memberDashboard.expireAt', { date: expireAtText })
              : t('memberDashboard.noExpire')}
          </span>
          <Link
            href={CARD_HREFS.level}
            className="text-body font-medium underline-offset-4 hover:underline"
          >
            {t('memberDashboard.renew')}
          </Link>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {cards.map((card) => (
          <Link key={card.href} href={card.href} className="block">
            <Card className="h-full p-4 transition-colors hover:bg-muted/40">
              <p className="font-[weight:inherit] text-label text-muted-foreground">{card.label}</p>
              <p className="mt-2 truncate text-heading font-semibold">
                {loading ? '…' : card.value}
              </p>
            </Card>
          </Link>
        ))}
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">{t('memberDashboard.recentOrders')}</h2>
          <Link
            href={CARD_HREFS.orders}
            className="font-[weight:inherit] text-body text-muted-foreground hover:underline"
          >
            {t('memberDashboard.viewAll')}
          </Link>
        </div>
        {recentOrders.length ? (
          <ul className="space-y-2">
            {recentOrders.map((o) => (
              <li
                key={o.orderNo}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-card px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-body font-medium">{o.title}</p>
                  <p className="font-[weight:inherit] text-label text-muted-foreground">
                    {o.orderNo} · {o.createdAt}
                  </p>
                </div>
                <div className="font-[weight:inherit] flex items-center gap-3 text-body">
                  <span className="text-muted-foreground">{o.statusText}</span>
                  <span className="font-medium">{o.amountText}</span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="font-[weight:inherit] rounded-xl bg-muted/40 px-4 py-6 text-center text-body text-muted-foreground">
            {loading ? '…' : t('memberDashboard.noOrders')}
          </p>
        )}
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
