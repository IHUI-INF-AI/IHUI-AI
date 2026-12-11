// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Crown, Check, Loader2, Sparkles, Clock } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { useAnalytics } from '@/hooks/use-analytics'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { isPermanentVipDuration, MONETIZATION_PRODUCTS } from '@ihui/shared'
import { Badge } from '@/components/data'
import { BackButton, AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { cn } from '@/lib/utils'
import { formatCnyCents } from '@/lib/display-currency'
import { trackFunnelStage } from '@/lib/funnel'
import { vipLevelLabel } from '@/lib/vip-level-label'

interface VipLevel {
  id: string
  levelName: string
  levelValue: number
  price: number
  durationDays: number
  benefits: string[]
  status: number
  sortOrder: number
  firstPurchaseDiscountBps?: number
  renewalDiscountBps?: number
  /** 档位预算默认值(每日赠送点数/包含点数),由 /api/vip/levels 直接返回 */
  aiBudgetDefaults?: { dailyPoints?: number | string; includedPoints?: number | string }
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

interface RenewalReminderRow {
  userVipId: string
  vipLevelId: string | null
  levelName: string | null
  endTime: string
  state: 'not_due' | 'due_soon' | 'expired'
  daysLeft: number
  discountBps: number
}

export default function VipPage() {
  const t = useTranslations('vip')
  const tc = useTranslations('common')
  const locale = useLocale()
  const isZh = locale.startsWith('zh')
  const { track } = useAnalytics()

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  // 转化漏斗第一层：进入会员页即记一次曝光（匿名也记，失败静默）
  useEffect(() => {
    trackFunnelStage('exposure')
  }, [])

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
  // 续费提醒:是否该提醒与折扣都由后端按共享层口径判定,这里只管展示
  const { data: renewalData } = useQuery({
    queryKey: ['vip-renewal-reminder'],
    queryFn: () => apiOrThrow<{ reminders: RenewalReminderRow[] }>('/api/vip/renewal-reminder'),
    enabled: allow,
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
  // 价格卡只摆三个主档（创作者月付 / 创作者年付 / 专业年付）。
  // 体验月是首单引流入口，走上面的"新客首月 ¥19.9"横幅；0.01 测试档仅供内部扫码验收。
  const cardLevels = levels.filter(
    (l) => !l.levelName.includes('体验') && !l.levelName.includes('测试'),
  )
  const triallevel = levels.find((l) => l.levelName.includes('体验'))
  const popularIdx = cardLevels.length > 1 ? Math.floor(cardLevels.length / 2) : 0
  const renewalDue = (renewalData?.reminders ?? []).find((row) => row.state === 'due_soon')
  const renewalOff = renewalDue
    ? ((10000 - renewalDue.discountBps) / 1000).toFixed(1).replace('.0', '')
    : '0'

  // 免费 vs 会员额度对比:两侧数额都取 shared 货架单源(与后端 ai_budget_defaults 同口径),
  // 不在页面里硬编码数字,避免与后端发放口径漂移。/api/vip/levels 的同名字段只作兜底 ——
  // 2026-12-10 该字段曾在个别构建里读不到,主源改成 catalog 后对比条不再依赖运行时字段。
  // 体验档是一次性 500 点,不参与"每月送"对比。
  const freeDailyPoints = Number(
    (MONETIZATION_PRODUCTS.find((p) => p.id === 'free')?.limits?.dailyPoints as
      number | undefined) ?? 60,
  )
  const cheapestPaidLevel = levels
    .filter(
      (l) => l.levelValue >= 1 && !l.levelName.includes('体验') && !l.levelName.includes('测试'),
    )
    .sort((a, b) => a.price - b.price)[0]
  const creatorMonthly = MONETIZATION_PRODUCTS.find((p) => p.id === 'creator_monthly')
  const paidDailyPoints = Number(
    (creatorMonthly?.limits?.dailyPoints as number | undefined) ??
      cheapestPaidLevel?.aiBudgetDefaults?.dailyPoints ??
      0,
  )
  const paidMonthlyPoints = Number(
    (creatorMonthly?.limits?.monthlyPoints as number | undefined) ??
      cheapestPaidLevel?.aiBudgetDefaults?.includedPoints ??
      0,
  )
  const quotaMultiple =
    paidDailyPoints > 0 && freeDailyPoints > 0 ? Math.round(paidDailyPoints / freeDailyPoints) : 0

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

      {/* 续费提醒:到期前七天内出现,折扣与天数全部来自后端同一套口径 */}
      {renewalDue && (
        <div className="flex flex-col items-center justify-between gap-3 rounded-lg border border-stroke-strong bg-muted/40 p-3 min-[640px]:flex-row">
          <div className="flex flex-wrap items-center gap-2 text-body">
            <Clock className="h-4 w-4 shrink-0 text-amber-500" />
            <span className="font-medium">
              {t('renewalExpiresIn', {
                level: renewalDue.levelName ?? t('quotaVipLabel'),
                days: renewalDue.daysLeft,
              })}
            </span>
            {renewalDue.discountBps > 0 && (
              <span className="text-muted-foreground">
                {t('renewalDiscountNow', {
                  off: renewalOff,
                  percent: Math.round(renewalDue.discountBps / 100),
                })}
              </span>
            )}
          </div>
          <Button asChild className="shrink-0">
            <Link href="/vip/details">{t('renewNow')}</Link>
          </Button>
        </div>
      )}

      {/* 首单引流：新客首月 ¥19.9（每人限一次）；无体验档时回落原立即开通入口 */}
      {!myVip && (
        <div className="flex flex-col items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-50/40 p-3 min-[640px]:flex-row">
          <div className="flex items-center gap-2 text-body">
            <Sparkles className="h-4 w-4 shrink-0 text-amber-500" />
            {triallevel ? (
              <>
                <span className="font-medium text-amber-700">{t('newUserHeadline')}</span>
                <span className="text-muted-foreground">{t('newUserHint')}</span>
              </>
            ) : (
              <>
                <span className="font-medium text-amber-700">{t('limitedOffer')}</span>
                <span className="text-muted-foreground">{t('buyPrompt')}</span>
              </>
            )}
          </div>
          <Button asChild className="shrink-0">
            {triallevel ? (
              <Link href={`/vip/details?levelId=${triallevel.id}`}>
                <Crown className="h-4 w-4" />
                {t('newUserCta')}
              </Link>
            ) : (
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
            )}
          </Button>
        </div>
      )}

      {/* 免费 vs 会员额度对比:把"付费到底多得到什么"直接摆在用户眼前 */}
      {!myVip && paidDailyPoints > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg border border-stroke-subtle bg-muted/30 p-3 text-body">
          <span className="text-muted-foreground">
            {t('quotaFreeLabel')}{' '}
            <span className="font-semibold text-foreground">
              {t('quotaFreeValue', { points: freeDailyPoints })}
            </span>
          </span>
          <span className="text-muted-foreground">→</span>
          <span>
            {t('quotaVipLabel')}{' '}
            <span className="font-semibold text-emerald-600">
              {t('quotaVipValue', { points: paidDailyPoints })}
              {quotaMultiple > 1 ? t('quotaVipMultiple', { multiple: quotaMultiple }) : ''}
            </span>
            {paidMonthlyPoints > 0 ? (
              <span className="text-muted-foreground">
                {t('quotaMonthlyBonus', { points: paidMonthlyPoints.toLocaleString(locale) })}
              </span>
            ) : null}
          </span>
        </div>
      )}

      {!allow ? (
        // 2026-09-30 登录态门
        <AuthGatePrompt message={tc('loginRequired')} actionLabel={tc('login')} />
      ) : myVip ? (
        <Card className="border-amber-500/40 bg-amber-50/40">
          <CardContent className="min-[640px]:p-3 flex flex-col gap-2 p-3 min-[640px]:flex-row min-[640px]:items-center min-[640px]:justify-between">
            <div className="space-y-1">
              <p className="text-label text-muted-foreground">{t('currentLevel')}</p>
              <p className="flex items-center gap-2 text-base font-semibold">
                {myVip.levelName
                  ? vipLevelLabel(
                      { levelValue: myVip.levelValue, levelName: myVip.levelName },
                      isZh,
                      t,
                    )
                  : t('title')}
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
      ) : cardLevels.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
          <Crown className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3 min-[1024px]:items-stretch">
          {cardLevels.map((level, idx) => {
            const isPopular = idx === popularIdx
            const isPermanent = isPermanentVipDuration(level.durationDays)
            const benefits = Array.isArray(level.benefits) ? level.benefits : []
            const months = !isPermanent ? Math.max(1, Math.round(level.durationDays / 30)) : 0
            const monthlyLevel =
              !isPermanent && months > 1
                ? cardLevels.find(
                    (l) =>
                      l.levelValue === level.levelValue &&
                      l.durationDays <= 31 &&
                      !isPermanentVipDuration(l.durationDays),
                  )
                : undefined
            const monthlyEquivalent = months > 1 ? Math.round(level.price / months) : 0
            const savePercent =
              monthlyLevel && monthlyLevel.price * months > level.price
                ? Math.round(
                    ((monthlyLevel.price * months - level.price) / (monthlyLevel.price * months)) *
                      100,
                  )
                : 0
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
                  <CardTitle className="text-heading">{vipLevelLabel(level, isZh, t)}</CardTitle>
                </CardHeader>
                <CardContent className="min-[640px]:p-3 flex flex-1 flex-col p-3 pt-0">
                  <div className="mb-4 flex flex-wrap items-baseline gap-1">
                    <span className="text-display min-[768px]:text-3xl font-bold">
                      {formatCNY(level.price)}
                    </span>
                    <span className="text-body text-muted-foreground">
                      {isPermanent
                        ? t('permanentOnce')
                        : t('durationDays', { days: level.durationDays })}
                    </span>
                    {!isPermanent && hasRecurring && (
                      <Badge variant="primary" className="ml-1">
                        {t('badgeRecurringMonthly')}
                      </Badge>
                    )}
                    {!isPermanent && maxTrialDays > 0 && (
                      <span className="text-label text-primary">
                        {t('trialDaysHint', { days: maxTrialDays })}
                      </span>
                    )}
                    {monthlyEquivalent > 0 && (
                      <span className="text-label text-emerald-600">
                        {t('cardMonthlyEquivalent', { price: formatCNY(monthlyEquivalent) })}
                        {savePercent > 0 ? t('cardSavePercent', { percent: savePercent }) : ''}
                      </span>
                    )}
                    {level.firstPurchaseDiscountBps ? (
                      <Badge variant="primary" className="ml-1">
                        {t('cardFirstOrderOff', {
                          off: ((10000 - level.firstPurchaseDiscountBps) / 1000)
                            .toFixed(1)
                            .replace('.0', ''),
                          percent: Math.round(level.firstPurchaseDiscountBps / 100),
                        })}
                      </Badge>
                    ) : null}
                    {level.renewalDiscountBps ? (
                      <span className="text-label text-amber-600">
                        {t('cardRenewalOff', {
                          off: ((10000 - level.renewalDiscountBps) / 1000)
                            .toFixed(1)
                            .replace('.0', ''),
                          percent: Math.round(level.renewalDiscountBps / 100),
                        })}
                      </span>
                    ) : null}
                  </div>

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
                      <Link href={`/vip/details?levelId=${level.id}`}>{t('subscribe')}</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <div className="rounded-lg border bg-muted/30 p-3 text-center text-label text-muted-foreground">
        {t('faqHint')}
      </div>
      <div className="text-center">
        <Link
          href="/vip/referral"
          className="text-body text-primary transition-opacity hover:opacity-80"
        >
          {t('referEarn')}
        </Link>
      </div>
      <div className="text-center">
        <Link
          href="/vip/enterprise"
          className="text-body text-primary transition-opacity hover:opacity-80"
        >
          {t('enterpriseQuote')}
        </Link>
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
