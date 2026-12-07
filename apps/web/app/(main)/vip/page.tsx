// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Crown, Check, Loader2, Sparkles } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { useAnalytics } from '@/hooks/use-analytics'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { isPermanentVipDuration } from '@ihui/shared'
import { Badge } from '@/components/data'
import { BackButton, AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { cn } from '@/lib/utils'
import { formatCnyCents } from '@/lib/display-currency'

interface VipLevel {
  id: string
  levelName: string
  levelValue: number
  price: number
  durationDays: number
  benefits: string[]
  status: number
  sortOrder: number
  aiBudgetDefaults?: { includedPoints?: number } | null
}

interface MyVip {
  levelName?: string
  levelValue: number
  startTime: string
  endTime: string
  status: number
}

interface BillingPlan {
  id: string
  name: string
  price: number
  isRecurring?: boolean
  billingPeriod?: string
  trialDays?: number
}

const formatCNY = (cents: number) => formatCnyCents(cents, { digits: 2 })

/** 读取档位随赠点数；脏值一律按 0 处理，不在端上猜。 */
function includedPointsOf(level: VipLevel): number {
  const raw = level.aiBudgetDefaults?.includedPoints
  const value = typeof raw === 'number' ? Math.floor(raw) : Number(raw)
  return Number.isFinite(value) && value > 0 ? value : 0
}

/** 3 年创始会员：一次购买、按年计，不是永久档。 */
function isFounderThreeYear(level: VipLevel): boolean {
  return level.durationDays >= 1000 && level.durationDays < 36500
}

export default function VipPage() {
  const t = useTranslations('vip')
  const tc = useTranslations('common')
  const locale = useLocale()
  const { track } = useAnalytics()

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const {
    data: levelsData,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['vip-levels'],
    queryFn: () => apiOrThrow<{ items: VipLevel[] }>('/api/vip/levels'),
  })
  const { data: myData } = useQuery({
    queryKey: ['vip-my'],
    queryFn: () => apiOrThrow<{ vip: MyVip | null }>('/api/vip/my'),
    enabled: allow, // 2026-09-30 登录态门
  })
  const { data: plansData } = useQuery({
    queryKey: ['billing-plans'],
    queryFn: () => apiOrThrow<{ plans: BillingPlan[] }>('/api/plans'),
  })

  const levels = levelsData?.items ?? []
  const myVip = myData?.vip ?? null
  const billingPlans = plansData?.plans ?? []
  const hasRecurring = billingPlans.some((p) => p.isRecurring === true)
  const maxTrialDays = billingPlans
    .filter((p) => p.isRecurring === true)
    .reduce((m, p) => Math.max(m, p.trialDays ?? 0), 0)
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  // 主打档位 = 创作者版年付（365 天且价格低于操盘手），不再用“列表正中间”的几何算法。
  const popularIdx = levels.findIndex(
    (level) => level.durationDays === 365 && level.price <= 100000,
  )

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-6xl space-y-4">
      <BackButton />
      <header className="space-y-1 text-center">
        <h1 className="flex items-center justify-center gap-2 text-heading font-bold tracking-tight min-[768px]:text-display">
          <Crown className="h-7 w-7 text-amber-500" />
          {t('title')}
        </h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      {/* 立即购买 VIP — 跳转收款落地页(支付宝支付) */}
      {!myVip && (
        <div className="flex flex-col items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-50/40 p-3 min-[640px]:flex-row">
          <div className="flex items-center gap-2 text-body">
            <Sparkles className="h-4 w-4 shrink-0 text-amber-500" />
            <span className="font-medium text-amber-700">{t('limitedOffer')}</span>
            <span className="text-muted-foreground">{t('buyPrompt')}</span>
          </div>
          <Button asChild className="shrink-0">
            <a
              href="https://api.aizhs.top/landing"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                track({
                  name: 'vip_buy_landing_click',
                  props: { location: 'vip_page', target: 'landing' },
                })
              }
            >
              <Crown className="h-4 w-4" />
              {t('buyButton')}
            </a>
          </Button>
        </div>
      )}

      {!allow ? (
        // 2026-09-30 登录态门
        <AuthGatePrompt message="请先登录后查看我的会员" />
      ) : myVip ? (
        <Card className="border-amber-500/40 bg-amber-50/40">
          <CardContent className="min-[640px]:p-3 flex flex-col gap-2 p-3 min-[640px]:flex-row min-[640px]:items-center min-[640px]:justify-between">
            <div className="space-y-1">
              <p className="text-label text-muted-foreground">{t('currentLevel')}</p>
              <p className="flex items-center gap-2 text-base font-semibold">
                {myVip.levelName ?? t('title')}
                <span
                  className={cn(
                    'rounded-md px-2 py-0.5 text-label',
                    myVip.status === 1
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  {myVip.status === 1 ? t('active') : t('expired')}
                </span>
              </p>
              <p className="text-label text-muted-foreground">
                {t('expireAt')}: {dateFmt.format(new Date(myVip.endTime))}
              </p>
            </div>
            <Button asChild variant="outline">
              <Link href="/vip/details">{t('renewNow')}</Link>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      ) : error ? (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-body text-destructive">
          {(error as Error).message}
        </div>
      ) : levels.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
          <Crown className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3 min-[1024px]:items-stretch">
          {levels.map((level, idx) => {
            const isPopular = idx === popularIdx
            const isPermanent = isPermanentVipDuration(level.durationDays)
            const isFounder = isFounderThreeYear(level)
            const oneTimePurchase = isPermanent || isFounder
            const includedPoints = includedPointsOf(level)
            const benefits = Array.isArray(level.benefits) ? level.benefits : []
            return (
              <Card
                key={level.id}
                className={cn(
                  'relative flex flex-col transition-shadow',
                  isPopular && 'border-amber-500/50 shadow-elevation-lg',
                )}
              >
                {isPopular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-md bg-amber-500 px-3 py-1 text-label font-medium text-white shadow-elevation-md">
                    <Sparkles className="mr-1 inline h-3 w-3" />
                    {t('popular')}
                  </span>
                )}
                <CardHeader className="p-3 pb-3">
                  <CardTitle className="text-heading">{level.levelName}</CardTitle>
                </CardHeader>
                <CardContent className="min-[640px]:p-3 flex flex-1 flex-col p-3 pt-0">
                  <div className="mb-4 flex flex-wrap items-baseline gap-1">
                    <span className="text-display min-[768px]:text-3xl font-bold">
                      {formatCNY(level.price)}
                    </span>
                    <span className="text-body text-muted-foreground">
                      {isPermanent
                        ? t('permanentOnce')
                        : isFounder
                          ? t('durationYears', { years: Math.round(level.durationDays / 365) })
                          : t('durationDays', { days: level.durationDays })}
                    </span>
                    {!oneTimePurchase && hasRecurring && (
                      <Badge variant="primary" className="ml-1">
                        连续包月
                      </Badge>
                    )}
                    {!oneTimePurchase && maxTrialDays > 0 && (
                      <span className="text-label text-primary">前 {maxTrialDays} 天试用</span>
                    )}
                  </div>

                  {includedPoints > 0 && (
                    <div className="mb-4 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-body text-amber-700">
                      <Sparkles className="mr-1 inline h-4 w-4" />
                      {t('includedPoints', {
                        points: new Intl.NumberFormat(locale).format(includedPoints),
                      })}
                    </div>
                  )}

                  {benefits.length > 0 && (
                    <ul className="mb-6 space-y-2 text-body">
                      {benefits.map((b, i) => (
                        <li key={`benefit-${i}`} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                          <span>{t(`benefitList.${b}`)}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-auto pt-4">
                    <Button asChild className="w-full" variant={isPopular ? 'default' : 'outline'}>
                      <Link href={`/vip/details?levelId=${level.id}`}>
                        {oneTimePurchase ? t('purchaseOnce') : t('subscribe')}
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <section className="space-y-3 rounded-lg border bg-muted/20 p-4">
        <div className="space-y-1">
          <h2 className="text-heading font-semibold">{t('servicePackTitle')}</h2>
          <p className="text-label text-muted-foreground">{t('servicePackHint')}</p>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
          <Card>
            <CardHeader className="p-3 pb-2">
              <div className="flex items-baseline justify-between gap-2">
                <CardTitle className="text-base">{t('contentPackName')}</CardTitle>
                <span className="text-body font-semibold text-amber-700">
                  {t('contentPackPrice')}
                </span>
              </div>
            </CardHeader>
            <CardContent className="min-[640px]:p-3 flex flex-col gap-3 p-3 pt-0">
              <p className="text-body text-muted-foreground">{t('contentPackDesc')}</p>
              <Button asChild variant="outline" className="w-full">
                <Link href="/enterprise/inquiry?service=other&package=content_pack">
                  {t('contentPackCta')}
                </Link>
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="p-3 pb-2">
              <CardTitle className="text-base">{t('enterpriseName')}</CardTitle>
            </CardHeader>
            <CardContent className="min-[640px]:p-3 flex flex-col gap-3 p-3 pt-0">
              <p className="text-body text-muted-foreground">{t('enterpriseDesc')}</p>
              <Button asChild variant="outline" className="w-full">
                <Link href="/enterprise/inquiry?service=consulting&package=enterprise_annual">
                  {t('enterpriseCta')}
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="flex flex-col items-start justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 min-[640px]:flex-row min-[640px]:items-center">
        <div className="space-y-1">
          <p className="text-body font-semibold">{t('creditTopUpTitle')}</p>
          <p className="text-label text-muted-foreground">{t('creditTopUpDesc')}</p>
        </div>
        <Button asChild variant="outline" className="shrink-0">
          <Link href="/vip/credits">{t('creditTopUpCta')}</Link>
        </Button>
      </section>

      <div className="rounded-lg border bg-muted/30 p-3 text-center text-label text-muted-foreground">
        {t('faqHint')}
      </div>
      <div className="text-center">
        <Link
          href="/"
          className="text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          {tc('backHome')}
        </Link>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
