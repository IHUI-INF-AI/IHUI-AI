// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useTheme } from 'next-themes'
import { ChevronLeft, ChevronRight, ShoppingCart } from 'lucide-react'

import {
  EduShopScreen,
  type EduShopCourseView,
  type EduShopOrderView,
} from '@ihui/rn-app/features/edu-shop/EduShopScreen'
import { fetchApi, apiOrThrow } from '@/lib/api'
import { Button } from '@ihui/ui-react'
import { FeaturePageShell } from '@/components/layout'
import { AuthGatePrompt, toast } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { formatCny } from '@/lib/display-currency'

const COURSES_PAGE_SIZE = 12
const ORDERS_PAGE_SIZE = 10

interface Course {
  id: string
  title: string
  coverImage?: string | null
  intro?: string | null
  price?: string | null
  originalPrice?: string | null
  isFree?: boolean
  lecturerName?: string | null
  lessonCount?: number | null
}

interface CourseListData {
  list: Course[]
  total: number
  page: number
  pageSize: number
}

interface EduOrder {
  id: string
  orderNo: string
  targetTitle?: string | null
  quantity: number
  payAmount?: string | null
  status: string
  createdAt?: string | null
}

interface OrderListData {
  list: EduOrder[]
  total: number
  page: number
  pageSize: number
}

function formatPrice(price: string | null | undefined, isFree?: boolean): string {
  if (isFree) return formatCny(0, { digits: 2 })
  const n = Number(price ?? '0')
  return formatCny(Number.isFinite(n) ? n : 0, { digits: 2 })
}

/** 共享屏承载器:取数/翻页状态/mutation 与确认留在端内,渲染走 EduShopScreen。 */
export default function EduShopPage() {
  // 屏用全路径键(eduShop.* / common.*),词条在 packages/i18n/messages/shared 内
  const tShop = useTranslations()
  // 统一子功能页外壳的标题/描述仍取端内命名空间
  const t = useTranslations('eduAi.shop')
  const queryClient = useQueryClient()
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()
  const [coursesPage, setCoursesPage] = React.useState(1)
  const [ordersPage, setOrdersPage] = React.useState(1)

  const coursesQuery = useQuery({
    queryKey: ['edu-shop', 'courses', coursesPage],
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(coursesPage),
        pageSize: String(COURSES_PAGE_SIZE),
      })
      return apiOrThrow<CourseListData>(`/api/edu/courses?${qs.toString()}`)
    },
  })

  const ordersQuery = useQuery({
    queryKey: ['edu-shop', 'orders', ordersPage],
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(ordersPage),
        pageSize: String(ORDERS_PAGE_SIZE),
      })
      return apiOrThrow<OrderListData>(`/api/edu/orders/my?${qs.toString()}`)
    },
    enabled: allow,
  })

  const buyMutation = useMutation({
    mutationFn: async (course: EduShopCourseView) => {
      const r = await fetchApi<{ order: EduOrder }>('/api/edu/orders', {
        method: 'POST',
        body: JSON.stringify({
          orderType: 'course',
          targetId: course.id,
          targetTitle: course.title,
        }),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(tShop('eduShop.orderCreated'))
      queryClient.invalidateQueries({ queryKey: ['edu-shop', 'orders'] })
    },
    onError: () => {
      toast.error(t('orderFailed'))
    },
  })

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<{ order: EduOrder }>(`/api/edu/orders/${id}/cancel`, {
        method: 'POST',
        body: '{}',
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(t('cancelSuccess'))
      queryClient.invalidateQueries({ queryKey: ['edu-shop', 'orders'] })
    },
    onError: () => {
      toast.error(t('cancelFailed'))
    },
  })

  const rawCourses = coursesQuery.data?.list ?? []
  const orders = (ordersQuery.data?.list ?? []) as EduShopOrderView[]
  const courseViews: EduShopCourseView[] = rawCourses.map((c) => ({
    ...c,
    // 屏按字符串直出价格,这里先按端内口径格式化,保持与页面原样一致
    price: formatPrice(c.price, c.isFree),
  }))

  const coursesTotal = coursesQuery.data?.total ?? 0
  const ordersTotal = ordersQuery.data?.total ?? 0
  const coursesTotalPages = Math.max(1, Math.ceil(coursesTotal / COURSES_PAGE_SIZE))
  const ordersTotalPages = Math.max(1, Math.ceil(ordersTotal / ORDERS_PAGE_SIZE))

  const renderPager = (tab: 'courses' | 'orders') => {
    const cfg =
      tab === 'courses'
        ? {
            page: coursesPage,
            totalPages: coursesTotalPages,
            hasMore: coursesTotal > COURSES_PAGE_SIZE,
            setPage: setCoursesPage,
          }
        : {
            page: ordersPage,
            totalPages: ordersTotalPages,
            hasMore: ordersTotal > ORDERS_PAGE_SIZE,
            setPage: setOrdersPage,
          }
    if (!cfg.hasMore) return null
    return (
      <div className="mt-3 flex items-center justify-between">
        <span className="text-body text-muted-foreground">
          {t('page', { page: cfg.page, total: cfg.totalPages })}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={cfg.page <= 1}
            onClick={() => cfg.setPage(cfg.page - 1)}
            aria-label={t('prev')}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={cfg.page >= cfg.totalPages}
            onClick={() => cfg.setPage(cfg.page + 1)}
            aria-label={t('next')}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
    )
  }

  return (
    <FeaturePageShell
      title={t('title')}
      description={t('subtitle')}
      icon={ShoppingCart}
      domain="edu"
    >
      <EduShopScreen
        t={tShop}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
        hideHeader
        numColumns={3}
        // 屏内页头已隐藏(统一外壳自带返回 chip),此回调不会触发
        onBack={() => {}}
        courses={courseViews}
        coursesLoading={coursesQuery.isLoading}
        coursesError={coursesQuery.isError ? (coursesQuery.error as Error).message : null}
        hasMoreCourses={false}
        onLoadMoreCourses={() => {}}
        onRetryCourses={() => void coursesQuery.refetch()}
        orders={orders}
        ordersLoading={ordersQuery.isLoading}
        ordersError={ordersQuery.isError ? (ordersQuery.error as Error).message : null}
        hasMoreOrders={false}
        onLoadMoreOrders={() => {}}
        onRetryOrders={() => void ordersQuery.refetch()}
        onBuy={(course) => buyMutation.mutate(course)}
        onCancelOrder={(id) => cancelMutation.mutate(id)}
        actionPending={buyMutation.isPending || cancelMutation.isPending}
        orderStatusLabel={(status) => tShop(`eduShop.status.${status}`)}
        renderPager={renderPager}
        renderTabGate={(tab) =>
          tab === 'orders' && !allow ? <AuthGatePrompt message="请先登录后查看我的订单" /> : null
        }
        renderOrderExtra={(o) =>
          o.status === 'pending' ? (
            <Button size="sm" asChild>
              <Link href={`/learn/payment/confirm?orderNo=${encodeURIComponent(o.orderNo)}`}>
                {t('payNow')}
              </Link>
            </Button>
          ) : null
        }
      />
    </FeaturePageShell>
  )
}
