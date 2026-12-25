// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { Check, Sparkles } from 'lucide-react'
import { Button, Card } from '@ihui/ui-react'
import { formatCny } from '@/lib/display-currency'
import { HOME_PLANS } from '@/lib/home-pricing'

/**
 * 2026-12-14：首页价格卡改为直接读货架单源（MONETIZATION_PRODUCTS）。
 * 此前这里硬编码 588 / 1990 / 3888 / 4990 四档旧价，与线上在售五档
 * （19.9 / 69 / 199 / 699 / 1699）完全对不上 —— 用户从首页看到的价格
 * 进定价页就变脸，属于售卖链路的价格打架。现在只认 catalog，改价只改一处。
 * 2026-12-20：过滤逻辑抽到 @/lib/home-pricing，首页体验月提示与定价卡共用。
 * 2026-12-21：统一版式去掉入场观察器与彩色渐变/光晕，改用黑白语义令牌；
 * 五张价格卡按可用宽度 2/3/5 列自适应并居中排布，避免落单。
 */

export function HomePage4Pricing() {
  const t = useTranslations('marketing.pricing')
  const locale = useLocale()

  return (
    <section aria-label={t('title')} className="mx-auto w-full max-w-6xl px-4 py-4">
      <div className="mb-4 text-center min-[640px]:mb-5">
        <p className="font-edix text-size-badge font-semibold uppercase tracking-[0.25em] text-muted-foreground">
          {t('titleEn')}
        </p>
        <h2 className="page-title mt-1 justify-center min-[640px]:text-3xl">{t('title')}</h2>
        <p className="mx-auto mt-2 max-w-2xl text-label text-muted-foreground min-[768px]:text-body">
          {t('subtitle')}
        </p>
      </div>

      <div className="flex flex-wrap items-stretch justify-center gap-3">
        {HOME_PLANS.map((plan) => {
          const isRecommended = plan.id === 'creator_monthly'
          return (
            <div
              key={plan.id}
              className="flex w-full min-[560px]:w-[calc(50%-6px)] min-[860px]:w-[calc(33.333%-8px)] min-[1320px]:w-[calc(20%-9.6px)]"
            >
              <Card
                className={
                  isRecommended
                    ? 'relative flex h-full w-full flex-col rounded-lg border-2 border-line-focus bg-card p-4'
                    : 'relative flex h-full w-full flex-col rounded-lg border border-line-container bg-card p-4'
                }
              >
                <div className="mb-2 flex min-h-5 justify-end">
                  {isRecommended && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-foreground px-2 py-0.5 text-size-badge font-semibold text-background">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      {t('recommended')}
                    </span>
                  )}
                </div>

                <div className="mb-3">
                  <h3 className="text-base font-bold leading-tight tracking-tight text-foreground">
                    {plan.name}
                  </h3>
                  <p className="mt-1 text-size-caption leading-relaxed text-muted-foreground">
                    {plan.promise}
                  </p>
                </div>

                <div className="mb-3 flex items-baseline gap-1">
                  <span className="text-display font-bold leading-none tracking-tight text-foreground">
                    {formatCny(plan.priceCents / 100, {
                      digits: plan.priceCents % 100 === 0 ? 0 : plan.priceCents % 10 === 0 ? 1 : 2,
                    })}
                  </span>
                  <span className="text-label text-muted-foreground">
                    {plan.billingPeriod === 'year' ? t('period') : t('periodMonth')}
                  </span>
                </div>

                <ul className="mb-3 flex-1 min-w-0 space-y-1.5">
                  {plan.deliverables.slice(0, 3).map((line) => (
                    <li key={line} className="flex items-start gap-1.5 text-label">
                      <Check className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-foreground" />
                      <span className="text-muted-foreground">{line}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  asChild
                  variant={isRecommended ? 'default' : 'outline'}
                  className="w-full rounded-md"
                  size="sm"
                >
                  <Link href="/pricing" prefetch={false}>
                    {t('cta')}
                  </Link>
                </Button>
              </Card>
            </div>
          )
        })}
      </div>
      {locale.startsWith('zh') && (
        <p className="mt-3 text-center text-label text-muted-foreground">
          {t('priceNotePrefix')}{' '}
          <Link href="/pricing" prefetch={false} className="underline underline-offset-2">
            {t('priceNotePricingLink')}
          </Link>{' '}
          {t('priceNoteMiddle')}{' '}
          <Link
            href="/vip/enterprise?intent=content"
            prefetch={false}
            className="underline underline-offset-2"
          >
            {t('priceNoteContentLink')}
          </Link>
          {t('priceNoteSuffix')}
        </p>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
