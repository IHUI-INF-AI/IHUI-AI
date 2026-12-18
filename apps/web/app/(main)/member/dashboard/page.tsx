// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { getCoupons, getOrders, getUserStatistics, type Order } from '@ihui/api-client'
import { formatPrice } from '@ihui/shared/utils/format'
import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import {
  MemberDashboardScreen,
  type MemberCardKey,
  type MemberOrderRow,
} from '@ihui/rn-app/pilot'

interface MemberSummary {
  levelName?: string
  points?: number
  couponCount?: number
  orderCount?: number
  expireAt?: string | null
}

const CARD_HREF: Record<MemberCardKey, string> = {
  level: '/member/benefits',
  points: '/assets?tab=zhihui-value',
  coupons: '/member/coupons',
  orders: '/orders',
}

/**
 * 会员中心首页承载器。
 *
 * 数据面照共享屏注释里的 recon(2026-10-29):`GET /api/members/me` 只回
 * `{member:{user, vipLevel}}`,**不返回** points / couponCount / orderCount ——
 * 旧页对三个字段做 `?? 0` 静默回退,于是三个数字长期显示 0。
 * 本承载器改为组合取数:积分 `getUserStatistics().points`、券数 `getCoupons().total`、
 * 订单数 `getOrders().total`、最近订单 `getOrders({pageSize:5})`;金额统一走
 * shared 的 `formatPrice`(按分入参)。
 */
export default function MemberDashboardPage() {
  const router = useRouter()
  const t = useTranslations()
  const locale = useLocale()
  const { resolvedTheme } = useTheme()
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

  const dateFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    [locale],
  )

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
    allow &&
    (summaryQ.isLoading || statsQ.isLoading || couponsQ.isLoading || ordersQ.isLoading)
  const err = summaryQ.error || statsQ.error || couponsQ.error || ordersQ.error

  return (
    <MemberDashboardScreen
      t={t}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      levelName={summary.levelName ?? t('memberDashboardPage.defaultLevel')}
      expireAtText={expireAtText}
      points={statsQ.data?.points ?? summary.points ?? 0}
      couponCount={couponsQ.data ?? summary.couponCount ?? 0}
      orderCount={ordersData.total || (summary.orderCount ?? 0)}
      recentOrders={recentOrders}
      loading={loading}
      error={err ? (err as Error).message : ''}
      onRetry={() => {
        void summaryQ.refetch()
        void statsQ.refetch()
        void couponsQ.refetch()
        void ordersQ.refetch()
      }}
      onBack={() => router.back()}
      onPressCard={(key) => router.push(CARD_HREF[key])}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
