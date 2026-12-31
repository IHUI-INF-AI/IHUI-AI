// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 充值失败页（Web 原生版，2026-12-20 收口）。
 *
 * 页面骨架、失败卡片与按钮全部使用 Web 端设计系统渲染，不再经
 * react-native-web 转出 RN 共享屏；Web 只保留 ① useSearchParams 取订单号拼进原因；
 * ② 路由跳转；③ 文案取词。
 */

import { Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { LifeBuoy, RotateCcw, XCircle } from 'lucide-react'

import { PageShell } from '@/components/common'
import { Button, Card, CardContent } from '@ihui/ui-react'

function FailContent() {
  const t = useTranslations('wallet')
  const router = useRouter()
  const searchParams = useSearchParams()
  const orderNo = searchParams.get('orderNo') ?? ''
  const reason = orderNo ? `充值未完成，订单号 ${orderNo}，请稍后重试` : t('rechargeFailDesc')

  return (
    <PageShell back backFallbackHref="/purchase?tab=topup" className="mx-auto w-full max-w-2xl">
      <Card>
        <CardContent className="flex flex-col items-center gap-5 px-6 py-10 text-center">
          <XCircle className="h-14 w-14 text-destructive" aria-hidden="true" />
          <h1 className="text-heading font-bold tracking-tight">{t('rechargeFail')}</h1>
          <div className="w-full rounded-lg bg-destructive-soft px-4 py-3 text-body text-destructive">
            {reason}
          </div>
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              className="flex-1"
              onClick={() => router.push('/purchase?tab=topup')}
            >
              <RotateCcw className="h-4 w-4" />
              {t('retryRecharge')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => router.push('/help')}
            >
              <LifeBuoy className="h-4 w-4" />
              {t('contactSupport')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </PageShell>
  )
}

export default function RechargeFailPage() {
  return (
    <Suspense fallback={null}>
      <FailContent />
    </Suspense>
  )
}
