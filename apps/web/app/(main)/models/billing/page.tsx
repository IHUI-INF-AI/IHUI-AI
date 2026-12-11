// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { getTranslations } from 'next-intl/server'
import { ArrowUpRight, Check, DollarSign, Wallet } from 'lucide-react'

import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { jsonLdHtml } from '@/lib/seo/json-ld'
import { generateProductSchema, type ProductSchema } from '@/lib/seo/schema-product'
import { BackButton } from '@/components/common'
import { formatCny } from '@/lib/display-currency'
import { seedServerCurrency } from '@/lib/server-currency'

/** i18n 静态映射表 — 用于消除 `t(`billing.transactions.types.${var}`)` 动态拼接 */
const BILLING_TX_TYPE_KEY: Record<string, string> = {
  recharge: 'billing.transactions.types.recharge',
  consume: 'billing.transactions.types.consume',
}

/** i18n 静态映射表 — 用于消除 `t(`billing.transactions.statusLabels.${var}`)` 动态拼接 */
const BILLING_TX_STATUS_KEY: Record<string, string> = {
  success: 'billing.transactions.statusLabels.success',
}

export default async function BillingPage() {
  // SSR 首帧按 cookie 口径 + 汇率快照直出(layout 与 page 模块实例隔离,必须逐页播种)
  await seedServerCurrency()
  const t = await getTranslations('models')
  const tp = await getTranslations('modelsBillingPage')

  // 2026-07-26 GEO 强化:Product schema(适配 AI 引擎对"充值套餐"页面的结构化抓取)
  let productJsonLd: ProductSchema | null = null
  try {
    const productT = await getTranslations('modelsBillingPage.productSchema')
    const offerNames = ['starter', 'pro', 'enterprise'] as const
    type OfferKey = (typeof offerNames)[number]
    const offers: Array<{
      name: string
      price: number
      priceCurrency: string
      description: string
    }> = offerNames.map((k: OfferKey) => ({
      name: productT(`offers.${k}.name`),
      price: Number(productT(`offers.${k}.price`)),
      priceCurrency: productT('currency'),
      description: productT(`offers.${k}.description`),
    }))
    productJsonLd = generateProductSchema({
      name: productT('name'),
      description: productT('description'),
      url: 'https://www.aizhs.top/models/billing',
      brand: productT('brand'),
      category: productT('category'),
      offers,
      inLanguage: 'zh-CN',
    })
  } catch {
    productJsonLd = null
  }

  const packages = [
    {
      name: t('billing.packages.starter'),
      price: 9.9,
      bonus: t('billing.packages.starterBonus'),
      features: tp.raw('packages.starter.features') as string[],
      cta: t('billing.packages.cta'),
      highlighted: false,
    },
    {
      name: t('billing.packages.pro'),
      price: 99,
      bonus: t('billing.packages.proBonus'),
      features: tp.raw('packages.pro.features') as string[],
      cta: t('billing.packages.cta'),
      highlighted: true,
    },
    {
      name: t('billing.packages.enterprise'),
      price: 999,
      bonus: t('billing.packages.enterpriseBonus'),
      features: tp.raw('packages.enterprise.features') as string[],
      cta: t('billing.packages.cta'),
      highlighted: false,
    },
  ]

  const transactions = [
    {
      id: 'TX20260718001',
      type: 'recharge',
      amount: 99,
      balance: 128.5,
      time: '2026-07-18 14:32',
      status: 'success',
    },
    {
      id: 'TX20260715008',
      type: 'consume',
      amount: -3.42,
      balance: 29.5,
      time: '2026-07-15 23:59',
      status: 'success',
    },
    {
      id: 'TX20260715007',
      type: 'consume',
      amount: -2.18,
      balance: 32.92,
      time: '2026-07-15 16:24',
      status: 'success',
    },
    {
      id: 'TX20260710003',
      type: 'recharge',
      amount: 50,
      balance: 35.1,
      time: '2026-07-10 09:12',
      status: 'success',
    },
    {
      id: 'TX20260705002',
      type: 'consume',
      amount: -8.65,
      balance: -14.9,
      time: '2026-07-05 11:08',
      status: 'success',
    },
    {
      id: 'TX20260701001',
      type: 'recharge',
      amount: 9.9,
      balance: -6.25,
      time: '2026-07-01 10:00',
      status: 'success',
    },
  ]

  return (
    <>
      {productJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdHtml(productJsonLd) }}
        />
      ) : null}
      <div className="px-4 py-4 space-y-4">
        <BackButton />
        <header className="space-y-1">
          <h1 className="text-display font-bold tracking-tight">{t('billing.title')}</h1>
          <p className="text-label text-muted-foreground">{t('billing.subtitle')}</p>
        </header>

        {/* 余额卡片 */}
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-3">
          <Card className="min-[640px]:col-span-1">
            <CardContent className="min-[640px]:p-3 p-3">
              <div className="flex items-center gap-2 text-label text-muted-foreground">
                <Wallet className="h-3.5 w-3.5" />
                {t('billing.currentBalance')}
              </div>
              <div className="mt-2 text-heading font-bold tracking-tight min-[768px]:text-display">
                {formatCny(128.5, { digits: 2 })}
              </div>
              <Button size="sm" className="mt-3 w-full gap-1.5 text-label px-4">
                <DollarSign className="h-3.5 w-3.5" />
                {t('billing.recharge')}
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="min-[640px]:p-3 p-3">
              <div className="text-label text-muted-foreground">{t('billing.monthConsume')}</div>
              <div className="mt-2 text-display font-bold">{formatCny(285.4, { digits: 2 })}</div>
              <div className="mt-1 flex items-center gap-1 text-label text-rose-600 dark:text-rose-400">
                <ArrowUpRight className="h-3 w-3" />
                {tp('consumeTrend', { n: 8.7 })}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="min-[640px]:p-3 p-3">
              <div className="text-label text-muted-foreground">{t('billing.totalRecharge')}</div>
              <div className="mt-2 text-display font-bold">{formatCny(1500, { digits: 2 })}</div>
              <div className="mt-1 text-label text-muted-foreground">
                {tp('rechargeCount', { n: 6 })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 充值套餐 */}
        <div>
          <h2 className="mb-3 text-base font-semibold">{t('billing.packages.title')}</h2>
          <div className="grid grid-cols-1 gap-3 min-[768px]:grid-cols-3">
            {packages.map((p) => (
              <Card
                key={p.name}
                className={
                  p.highlighted
                    ? 'relative border-brand-accent-deep shadow-elevation-md'
                    : 'relative'
                }
              >
                {p.highlighted && (
                  <span className="absolute -top-2 left-4 inline-flex items-center rounded bg-cta px-2 py-0.5 text-size-badge font-semibold text-cta-foreground">
                    {t('billing.packages.recommended')}
                  </span>
                )}
                <CardContent className="min-[640px]:p-3 p-3">
                  <div className="text-body font-semibold">{p.name}</div>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="text-heading font-bold tracking-tight min-[768px]:text-display">
                      {formatCny(p.price)}
                    </span>
                    <span className="text-label text-muted-foreground">
                      {t('billing.packages.once')}
                    </span>
                  </div>
                  <div className="mt-1 text-label text-primary">{p.bonus}</div>
                  <ul className="mt-4 space-y-1.5">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-1.5 text-label">
                        <Check className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                        <span className="text-muted-foreground">{f}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    size="sm"
                    className="mt-4 w-full text-label px-4"
                    variant={p.highlighted ? 'default' : 'outline'}
                  >
                    {p.cta}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* 交易记录 */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t('billing.transactions.title')}</CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead>
                  <tr className="text-left text-label text-muted-foreground">
                    <th className="px-4 py-2 font-medium">{t('billing.transactions.id')}</th>
                    <th className="px-4 py-2 font-medium">{t('billing.transactions.type')}</th>
                    <th className="px-4 py-2 font-medium">{t('billing.transactions.amount')}</th>
                    <th className="px-4 py-2 font-medium">{t('billing.transactions.balance')}</th>
                    <th className="px-4 py-2 font-medium">{t('billing.transactions.time')}</th>
                    <th className="px-4 py-2 font-medium">{t('billing.transactions.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="text-label hover:bg-muted/30">
                      <td className="px-4 py-2.5 font-mono text-muted-foreground">{tx.id}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={
                            tx.type === 'recharge'
                              ? 'inline-flex items-center rounded bg-emerald-500/10 px-2 py-0.5 text-size-badge font-medium text-emerald-600 dark:text-emerald-400'
                              : 'inline-flex items-center rounded bg-muted px-2 py-0.5 text-size-badge font-medium text-muted-foreground'
                          }
                        >
                          {t(BILLING_TX_TYPE_KEY[tx.type] ?? 'billing.transactions.types.unknown')}
                        </span>
                      </td>
                      <td
                        className={
                          tx.amount > 0
                            ? 'px-4 py-2.5 font-medium text-emerald-600 dark:text-emerald-400'
                            : 'px-4 py-2.5 font-medium text-foreground'
                        }
                      >
                        {tx.amount > 0 ? '+' : ''}
                        {formatCny(Math.abs(tx.amount), { digits: 2 })}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {formatCny(tx.balance, { digits: 2 })}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">{tx.time}</td>
                      <td className="px-4 py-2.5">
                        <span className="inline-flex items-center rounded bg-emerald-500/10 px-2 py-0.5 text-size-badge font-medium text-emerald-600 dark:text-emerald-400">
                          {t(
                            BILLING_TX_STATUS_KEY[tx.status] ??
                              'billing.transactions.statusLabels.unknown',
                          )}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
