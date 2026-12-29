// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'

import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowLeft, ShoppingCart, Tag, Check } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { navigateBackOr } from '@/lib/browser-back'
import { Loading, Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { Input } from '@/components/form'
import { cn } from '@/lib/utils'
import { ErrorState } from '@/components/common/ErrorState'

interface CourseDetail {
  id: string
  title: string
  description?: string
  coverImage?: string | null
  price?: number | string
  originalPrice?: number | string | null
  teacherName?: string
  duration?: number
  lessonCount?: number
}

interface OrderCreateResp {
  orderNo: string
  payAmount: number
}

type PayMethod = 'wechat' | 'alipay'

function BuyConfirmContent() {
  const t = useTranslations('learnBuyConfirmPage')
  const tLearn = useTranslations('learn')
  const tc = useTranslations('common')
  const router = useRouter()
  const sp = useSearchParams()
  const courseId = sp.get('courseId') ?? ''
  const courseType = sp.get('type') ?? 'lesson'
  const [couponCode, setCouponCode] = React.useState('')
  const [payMethod, setPayMethod] = React.useState<PayMethod>('wechat')
  const [formError, setFormError] = React.useState<string | null>(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['learn', 'course', 'buy', courseId],
    queryFn: () =>
      apiOrThrow<{ course: CourseDetail } | CourseDetail>(`/api/learn/lessons/${courseId}`),
    enabled: !!courseId,
  })

  const course: CourseDetail | null = (() => {
    if (!data) return null
    if ('course' in data && data.course) return data.course as CourseDetail
    return data as CourseDetail
  })()

  const price = Number(course?.price ?? 0)
  const originalPrice = course?.originalPrice ? Number(course.originalPrice) : null
  const discount = originalPrice && originalPrice > price ? originalPrice - price : 0

  const createMut = useMutation({
    mutationFn: async () => {
      setFormError(null)
      if (!courseId) {
        setFormError(t('missingCourse'))
        throw new Error('missing courseId')
      }
      if (price <= 0) {
        setFormError(t('freeCourseNoNeed'))
        throw new Error('free course')
      }
      const body: Record<string, unknown> = {
        // 后端 createOrderSchema 的必填键是 orderType(z.string().min(1).max(32)),
        // 原实现发 `type` ⇒ orderType 缺失直接 400,一张课都买不出去。
        orderType: courseType === 'vip' ? 'vip' : 'course',
        targetId: courseId,
        targetTitle: course?.title ?? null,
        payAmount: String(price),
        originalPrice: String(originalPrice ?? price),
        discountAmount: String(Math.max(0, (originalPrice ?? price) - price)),
        payType: payMethod,
      }
      // 后端不消费 couponId 键(zod 静默剥掉) ⇒ 原先填了优惠码等于没填。
      // 先把用户输入落到 remark 保留下来,不再假装它生效。
      if (couponCode.trim()) body.remark = `优惠码: ${couponCode.trim()}`
      return apiOrThrow<OrderCreateResp>('/api/orders', {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    onSuccess: (d) =>
      router.push(`/learn/payment/confirm?orderNo=${encodeURIComponent(d.orderNo)}`),
    onError: (e: Error) => setFormError(toFriendlyOr(e, t('submitFailed'))),
  })

  if (!courseId)
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <Button
          variant="bare"
          size="auto"
          type="button"
          onClick={() => navigateBackOr(router, courseId ? `/learn/${courseId}` : '/learn')}
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {tc('back')}
        </Button>
        <ErrorState message={t('missingCourseParam')} />
      </div>
    )

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-3xl space-y-5">
      <Button
        variant="bare"
        size="auto"
        type="button"
        onClick={() => navigateBackOr(router, courseId ? `/learn/${courseId}` : '/learn')}
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {tc('back')}
      </Button>
      <h1 className="flex items-center gap-2 page-title">
        <ShoppingCart className="h-6 w-6 text-primary" />
        {t('title')}
      </h1>

      {isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {tLearn('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={t('loadFailed')}
          hint={toFriendlyOr(error, undefined)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : !course ? (
        <div className="rounded-lg py-10 text-center text-body text-muted-foreground">
          {t('courseNotFound')}
        </div>
      ) : (
        <>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{t('productInfo')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="break-words text-body font-medium">{course.title}</p>
              {course.description && (
                <p className="line-clamp-2 text-label text-muted-foreground">
                  {course.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
                {course.teacherName && <span>{t('instructor', { name: course.teacherName })}</span>}
                {typeof course.lessonCount === 'number' && (
                  <span>{t('lessonCount', { n: course.lessonCount })}</span>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{t('couponCode')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="relative flex-1">
                <Tag className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder={t('couponPlaceholder')}
                  className="pl-8"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{t('payMethod')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {(['wechat', 'alipay'] as PayMethod[]).map((m) => (
                <Button
                  variant="bare"
                  key={m}
                  type="button"
                  onClick={() => setPayMethod(m)}
                  className={cn(
                    'h-auto',
                    'flex w-full items-center justify-between rounded-md border border-line-container px-3 py-2 text-body transition-colors',
                    payMethod === m
                      ? 'border-line-selected bg-primary/5 text-foreground'
                      : 'border-line-container text-muted-foreground hover:text-foreground',
                  )}
                >
                  <span>{m === 'wechat' ? t('wechatPay') : t('alipay')}</span>
                  {payMethod === m && <Check className="h-4 w-4 text-primary" />}
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="min-[640px]:p-3 space-y-2 p-3 text-body">
              {originalPrice && originalPrice > price && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">{t('originalPrice')}</span>
                  <span className="text-muted-foreground line-through">¥{originalPrice}</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">{t('discount')}</span>
                  <span className="text-emerald-600">-¥{discount}</span>
                </div>
              )}
              <div className="flex items-center justify-between mt-2 pt-2">
                <span className="font-medium">{t('actualPay')}</span>
                <span className="section-title text-primary">¥{price}</span>
              </div>
            </CardContent>
          </Card>

          {formError && <p className="text-body text-destructive">{formError}</p>}
          <div className="flex items-center gap-3">
            <Button onClick={() => createMut.mutate()} disabled={createMut.isPending || price <= 0}>
              {createMut.isPending && <Loading iconOnly size="md" className="mr-1.5 h-4 w-4" />}
              {t('confirmPurchase')}
            </Button>
            <Button
              variant="tertiary"
              onClick={() => navigateBackOr(router, courseId ? `/learn/${courseId}` : '/learn')}
            >
              {tc('cancel')}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

export default function BuyConfirmPage() {
  return (
    <React.Suspense
      fallback={
        <div className="py-10 text-center text-muted-foreground">
          <Loading iconOnly size="md" className="inline h-4 w-4" />
        </div>
      }
    >
      <BuyConfirmContent />
    </React.Suspense>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
