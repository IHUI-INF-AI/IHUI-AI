// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { Check, Sparkles } from 'lucide-react'
import { Button, Card } from '@ihui/ui-react'
import { MONETIZATION_PRODUCTS } from '@ihui/shared'
import { RevealOnView } from '@/components/common/RevealOnView'
import { formatCny } from '@/lib/display-currency'

/**
 * 2026-12-14：首页价格卡改为直接读货架单源（MONETIZATION_PRODUCTS）。
 * 此前这里硬编码 588 / 1990 / 3888 / 4990 四档旧价，与线上在售五档
 * （19.9 / 69 / 199 / 699 / 1699）完全对不上 —— 用户从首页看到的价格
 * 进定价页就变脸，属于售卖链路的价格打架。现在只认 catalog，改价只改一处。
 */
const HOME_PLANS = MONETIZATION_PRODUCTS.filter(
  (p) => p.kind === 'subscription' && p.status === 'active' && p.purchaseMode === 'self_serve' && p.priceCents > 0,
).sort((a, b) => a.priceCents - b.priceCents)

export function HomePage4Pricing() {
  const t = useTranslations('marketing.pricing')
  const locale = useLocale()

  return (
    // 2026-07-20 改:去掉 max-w-7xl mx-auto,容器改 w-full 撑满营销区域
    <section className="w-full px-4 py-4 min-[640px]:py-6">
      <RevealOnView as="div" className="mb-4 text-center min-[640px]:mb-5">
        <h2 className="text-heading font-bold tracking-tight min-[640px]:text-display">
          {t('title')}
        </h2>
        <h3 className="font-edix mt-0.5 text-size-badge uppercase tracking-wider text-muted-foreground">
          {t('titleEn')}
        </h3>
        <p className="mt-1 text-label text-muted-foreground min-[640px]:text-body">
          {t('subtitle')}
        </p>
      </RevealOnView>

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 tablet-lg:grid-cols-3 min-[1200px]:grid-cols-5 min-[1024px]:gap-3">
        {HOME_PLANS.map((plan, i) => {
          const isRecommended = plan.id === 'creator_monthly'
          return (
            <RevealOnView key={plan.id} delay={0.05 * (i + 1)} className="group h-full">
              <Card
                className={
                  isRecommended
                    ? 'relative flex h-full flex-col overflow-hidden rounded-lg border-2 border-brand-accent-deep bg-card p-3 shadow-elevation-lg shadow-primary/20 transition-all duration-300 animate-pulse-glow-light group-hover:border-brand-accent-deep group-hover:bg-primary/5'
                    : 'relative flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card p-3 shadow-elevation-sm transition-all duration-300 group-hover:bg-primary/5'
                }
              >
                {isRecommended && (
                  <div className="absolute right-2 top-2 z-10">
                    {/* 推荐角标是双色系装饰渐变,其前景与 from-primary 同步反转、两态 ≥15:1 无缺陷;
                        换成 from-cta 会把黑→翠绿改成蓝→翠绿,属营销观感决策,不在同源迁移范围内。 */}
                    {/* r5-cta-exempt: 装饰性双色渐变角标,非"品牌实底 + 其上文字"档(判据只认同行或紧邻上行) */}
                    <span className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-primary to-emerald-500 px-2 py-0.5 text-size-badge font-semibold text-primary-foreground shadow-elevation-md shadow-primary/30">
                      <Sparkles className="h-3 w-3" />
                      {t('recommended')}
                    </span>
                  </div>
                )}

                <div className="mb-2">
                  <h3 className="text-base font-bold leading-tight tracking-tight">
                    {plan.name}
                  </h3>
                  <p className="mt-0.5 text-size-caption text-muted-foreground">{plan.promise}</p>
                </div>

                <div className="mb-3 flex items-baseline gap-1">
                  <span
                    className={
                      isRecommended
                        ? 'bg-gradient-to-r from-primary to-emerald-500 bg-clip-text text-display font-bold leading-none tracking-tight text-transparent'
                        : 'text-display font-bold leading-none tracking-tight'
                    }
                  >
                    {formatCny(plan.priceCents / 100, {
                      digits: plan.priceCents % 100 === 0 ? 0 : plan.priceCents % 10 === 0 ? 1 : 2,
                    })}
                  </span>
                  <span className="text-label text-muted-foreground">
                    {plan.billingPeriod === 'year' ? '/年' : '/月'}
                  </span>
                </div>

                <ul className="mb-3 flex-1 min-w-0 space-y-1.5">
                  {plan.deliverables.slice(0, 3).map((line) => (
                    <li key={line} className="flex items-start gap-1.5 text-label">
                      <Check className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-primary" />
                      <span className="text-muted-foreground">{line}</span>
                    </li>
                  ))}
                </ul>

                <Button asChild className="w-full rounded-md" size="sm">
                  <Link href="/pricing">{t('cta')}</Link>
                </Button>
              </Card>
            </RevealOnView>
          )
        })}
      </div>
      {locale.startsWith('zh') && (
        <p className="mt-3 text-center text-label text-muted-foreground">
          价格与权益以{' '}
          <Link href="/pricing" className="underline underline-offset-2">
            定价页
          </Link>{' '}
          为准；要结果可直接看{' '}
          <Link href="/vip/enterprise?intent=content" className="underline underline-offset-2">
            内容代做包
          </Link>
          （先看结果，再付款，每月限 5 席）。
        </p>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
