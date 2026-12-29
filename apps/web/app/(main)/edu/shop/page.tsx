// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { formatLocalYmdHm } from '@ihui/shared/utils/date-utils'

import * as React from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ShoppingCart, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react'

import { fetchApi, apiOrThrow } from '@/lib/api'
import {
  Loading,
  Button,
  Card,
  CardContent,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  StatusPill,
} from '@ihui/ui-react'

import { ConfirmDialog } from '@/components/feedback'
import { AuthGatePrompt, toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { FeaturePageShell } from '@/components/layout'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { cn } from '@/lib/utils'
import { formatCny } from '@/lib/display-currency'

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
  updatedAt?: string | null
}

interface OrderListData {
  list: EduOrder[]
  total: number
  page: number
  pageSize: number
}

const COURSES_PAGE_SIZE = 12
const ORDERS_PAGE_SIZE = 10

// 订单状态徽章配色:paid 绿 / pending 黄 / cancelled 灰
const STATUS_STYLE: Record<string, string> = {
  paid: 'bg-emerald-500/10 text-emerald-600',
  pending: 'bg-amber-500/10 text-amber-600',
  cancelled: 'bg-slate-400/10 text-slate-500',
}

function formatPrice(price: string | null | undefined, isFree?: boolean): string {
  if (isFree) return formatCny(0, { digits: 2 })
  const n = Number(price ?? '0')
  return formatCny(Number.isFinite(n) ? n : 0, { digits: 2 })
}

function formatTime(value: string | null | undefined): string {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '-'
  return formatLocalYmdHm(d)
}

export default function EduShopPage() {
  const t = useTranslations('eduAi.shop')
  const tc = useTranslations('common')
  const queryClient = useQueryClient()

  const [coursesPage, setCoursesPage] = React.useState(1)
  const [ordersPage, setOrdersPage] = React.useState(1)
  const [cancelId, setCancelId] = React.useState<string | null>(null)

  // 登录态门：课程列表为公开查询不门；订单查询等确认登录态后再发，未登录显登录引导
  const { ready, allow } = useAuthGate()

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
    mutationFn: async (course: Course) => {
      const r = await fetchApi<{ order: EduOrder }>('/api/edu/orders', {
        method: 'POST',
        body: JSON.stringify({
          orderType: 'course',
          targetId: course.id,
          targetTitle: course.title,
        }),
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success(t('orderSuccess'))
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
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success(t('cancelSuccess'))
      setCancelId(null)
      queryClient.invalidateQueries({ queryKey: ['edu-shop', 'orders'] })
    },
    onError: () => {
      toast.error(t('cancelFailed'))
    },
  })

  const courses = coursesQuery.data
  const orders = ordersQuery.data
  const coursesTotalPages = Math.max(1, Math.ceil((courses?.total ?? 0) / COURSES_PAGE_SIZE))
  const ordersTotalPages = Math.max(1, Math.ceil((orders?.total ?? 0) / ORDERS_PAGE_SIZE))

  const handleCancelConfirm = () => {
    if (cancelId) cancelMutation.mutate(cancelId)
  }

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 自动带上「教育」返回 chip(取 eduHub.title,与域入口页大标题恒等)。
    <FeaturePageShell
      title={t('title')}
      description={t('subtitle')}
      icon={ShoppingCart}
      domain="edu"
    >
      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">{t('tabAll')}</TabsTrigger>
          <TabsTrigger value="orders">{t('tabOrders')}</TabsTrigger>
        </TabsList>

        {/* ===== 全部课程 ===== */}
        <TabsContent value="all" className="space-y-4">
          {coursesQuery.isLoading ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
              {t('loading')}
            </div>
          ) : coursesQuery.isError ? (
            <ErrorState
              message={t('loadFailed')}
              hint={toUserFriendlyMessage(coursesQuery.error)}
              onRetry={() => void coursesQuery.refetch()}
              retryLabel={tc('retry')}
            />
          ) : (courses?.list ?? []).length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
              <Sparkles className="h-8 w-8 text-muted-foreground" />
              <p className="text-body text-muted-foreground">{t('empty')}</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
                {(courses?.list ?? []).map((course) => (
                  <Card key={course.id} className="flex flex-col">
                    <CardContent className="min-[640px]:p-3 flex min-w-0 flex-1 flex-col gap-2 p-3">
                      {course.coverImage && (
                        <div className="aspect-video w-full overflow-hidden rounded-md bg-muted">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={course.coverImage}
                            alt={course.title}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}
                      <p className="line-clamp-1 font-medium">{course.title}</p>
                      {course.intro && (
                        <p className="line-clamp-2 flex-1 text-body text-muted-foreground">
                          {course.intro}
                        </p>
                      )}
                      <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                        <span className="section-title-sm text-primary">
                          {formatPrice(course.price, course.isFree)}
                        </span>
                        <Button
                          size="sm"
                          disabled={buyMutation.isPending}
                          onClick={() => buyMutation.mutate(course)}
                        >
                          {buyMutation.isPending ? t('buying') : t('buy')}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {(courses?.total ?? 0) > COURSES_PAGE_SIZE && (
                <div className="flex items-center justify-between">
                  <span className="text-body text-muted-foreground">
                    {t('page', { page: coursesPage, total: coursesTotalPages })}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon-sm"
                      aria-label={t('prev')}
                      disabled={coursesPage <= 1}
                      onClick={() => setCoursesPage((p) => p - 1)}
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon-sm"
                      aria-label={t('next')}
                      disabled={coursesPage >= coursesTotalPages}
                      onClick={() => setCoursesPage((p) => p + 1)}
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </TabsContent>

        {/* ===== 我的订单 ===== */}
        <TabsContent value="orders" className="space-y-4">
          {!ready ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
              {t('checkingAuth')}
            </div>
          ) : !allow ? (
            <AuthGatePrompt message={t('loginRequired')} />
          ) : ordersQuery.isLoading ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
              {t('loading')}
            </div>
          ) : ordersQuery.isError ? (
            <ErrorState
              message={t('loadFailed')}
              hint={toUserFriendlyMessage(ordersQuery.error)}
              onRetry={() => void ordersQuery.refetch()}
              retryLabel={tc('retry')}
            />
          ) : (orders?.list ?? []).length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
              <Sparkles className="h-8 w-8 text-muted-foreground" />
              <p className="text-body text-muted-foreground">{t('ordersEmpty')}</p>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {(orders?.list ?? []).map((order) => (
                  <Card key={order.id}>
                    <CardContent className="min-[640px]:p-3 flex flex-wrap items-center justify-between gap-3 p-3">
                      <div className="min-w-0 space-y-1">
                        <p className="line-clamp-1 font-medium">{order.targetTitle ?? '-'}</p>
                        <p className="truncate text-label text-muted-foreground">
                          {t('orderNo')}: {order.orderNo}
                        </p>
                        <p className="text-label text-muted-foreground">
                          {t('createTime')}: {formatTime(order.createdAt)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="section-title-sm text-primary">
                          {formatPrice(order.payAmount)}
                        </span>
                        <StatusPill
                          className={cn(
                            'rounded-md px-2 py-0.5 text-label',
                            STATUS_STYLE[order.status] ?? 'bg-muted text-muted-foreground',
                          )}
                        >
                          {t(order.status) ?? order.status}
                        </StatusPill>
                        {/* pending 订单此前只能取消不能支付(订单堆积无法闭环,G-978073);
                            edu 订单经 createOrder 双写通用 orders 表,orderNo 可直连支付确认页 */}
                        {order.status === 'pending' && (
                          <>
                            <Button size="sm" asChild>
                              <Link
                                href={`/learn/payment/confirm?orderNo=${encodeURIComponent(order.orderNo)}`}
                              >
                                {t('payNow')}
                              </Link>
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={cancelMutation.isPending}
                              onClick={() => setCancelId(order.id)}
                            >
                              {t('cancelOrder')}
                            </Button>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {(orders?.total ?? 0) > ORDERS_PAGE_SIZE && (
                <div className="flex items-center justify-between">
                  <span className="text-body text-muted-foreground">
                    {t('page', { page: ordersPage, total: ordersTotalPages })}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon-sm"
                      aria-label={t('prev')}
                      disabled={ordersPage <= 1}
                      onClick={() => setOrdersPage((p) => p - 1)}
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon-sm"
                      aria-label={t('next')}
                      disabled={ordersPage >= ordersTotalPages}
                      onClick={() => setOrdersPage((p) => p + 1)}
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={cancelId !== null}
        title={t('cancelOrder')}
        content={t('confirmCancel')}
        confirmText={t('confirm')}
        cancelText={t('cancel')}
        loading={cancelMutation.isPending}
        onConfirm={handleCancelConfirm}
        onCancel={() => setCancelId(null)}
      />
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
