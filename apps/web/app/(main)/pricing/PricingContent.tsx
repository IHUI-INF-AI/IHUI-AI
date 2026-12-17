// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { Check, Crown, Loader2, Server, Sparkles } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { isRetiredCatalogOffer, MONETIZATION_PRODUCTS } from '@ihui/shared'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import { formatCnyCents, getActiveCurrency } from '@/lib/display-currency'
import { CurrencySwitcher } from '@/components/common/CurrencySwitcher'
import { inferVipTier, vipLevelLabel } from '@/lib/vip-level-label'
import { ComparisonTable } from './ComparisonTable'
import { Guarantee } from './Guarantee'
import { PageShell } from '@/components/common'
// 2026-12-11 停用：SocialProof（12,847 注册 / 3,294 月活 / 87 家企业客户等硬编码数字）与
// Testimonials（6 条编造的「真实用户反馈」）属于未经验证的宣传内容，与「不伪造案例」原则和
// 广告法冲突，页面不再渲染；等接入真实运营统计与真实授权评价后再恢复。

interface VipBenefits {
  dailyTokenLimit?: number | null
  monthlyTokenLimit?: number | null
  dailyCostLimit?: number | null
  monthlyCostLimit?: number | null
  apiQps?: number | null
  concurrency?: number | null
  modelWhitelist?: string[] | null
}

interface VipLevel {
  id: string
  levelName: string
  levelValue: number
  price: number
  durationDays: number
  benefits: VipBenefits
  status: number
  sortOrder: number
}

interface VipLevelsResponse {
  items: VipLevel[]
}

async function fetchVipLevels(): Promise<VipLevel[]> {
  const r = await fetchApi<VipLevelsResponse>(`/api/vip/levels`)
  if (!r.success || !r.data?.items) {
    throw new Error('PRICING_LOAD_FAILED')
  }
  return r.data.items
}

const formatCNY = (cents: number) => formatCnyCents(cents, { digits: 2 })

/** 档位短名：中文沿用旧名称，其余语言走 pricing.tierN */
const TIER_BADGE: Record<number, string> = {
  0: '免费',
  1: '个人',
  2: '团队',
  3: '企业',
}

/**
 * 非中文语言的档位短名键。写成字面量数组而不是 `t(`tier${v}`)` 模板拼接——
 * 拼接键在 i18n 占位符一致性门里属于"渲染处就是裸键、静态判不到可达性"，新增即挡提交。
 */
const TIER_LABEL_KEYS = ['tier0', 'tier1', 'tier2', 'tier3'] as const

export function PricingContent(): React.JSX.Element {
  const t = useTranslations('pricing')
  const tc = useTranslations('common')
  const locale = useLocale()
  const isZh = locale.startsWith('zh')
  /** 短档位名：中文沿用旧短名，其余语言走 pricing.tierN；越界档位（如内部测试 SKU）回退数据库名，绝不渲染空标题 */
  const tierLabel = (level: VipLevel) => {
    const v = inferVipTier(level)
    if (isZh) return TIER_BADGE[v] ?? level.levelName
    const key = Number.isFinite(v) && v >= 0 && v <= 3 ? TIER_LABEL_KEYS[v] : undefined
    return key ? t(key) : level.levelName
  }

  const BENEFIT_ROWS: Array<{ key: keyof VipBenefits; label: string; suffix?: string }> = [
    { key: 'dailyTokenLimit', label: t('benefitDailyToken'), suffix: t('perDay') },
    { key: 'monthlyTokenLimit', label: t('benefitMonthlyToken'), suffix: t('perMonthSuffix') },
    { key: 'dailyCostLimit', label: t('benefitDailyCost'), suffix: t('yuanSuffix') },
    { key: 'monthlyCostLimit', label: t('benefitMonthlyCost'), suffix: t('yuanSuffix') },
    { key: 'apiQps', label: 'API QPS' },
    { key: 'concurrency', label: t('benefitConcurrency') },
  ]

  // 2026-12-11：同 /vip 售卖页——useQuery 在生产实测里请求一次都不发出，价格区永久「加载中」。
  // 改成组件自己 fetch + setState，数据一到就渲染；15 秒未返回给「重试」出口，不让用户干等。
  const [data, setData] = React.useState<VipLevel[] | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState<Error | null>(null)
  const [slow, setSlow] = React.useState(false)
  const loadLevels = React.useCallback(async () => {
    setIsLoading(true)
    setError(null)
    setSlow(false)
    try {
      setData(await fetchVipLevels())
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)))
    } finally {
      setIsLoading(false)
    }
  }, [])
  React.useEffect(() => {
    void loadLevels()
  }, [loadLevels])
  React.useEffect(() => {
    if (!isLoading) return
    const timer = setTimeout(() => setSlow(true), 15000)
    return () => clearTimeout(timer)
  }, [isLoading])

  // 2026-12-12：与 /vip 售卖页同款兜底 —— 生产实测组件内 fetch 会永久挂起（api-client
  // 在 dev 模式下的模块工厂问题），没有兜底时价格区永久「加载中」。SSR 与首次水合直接
  // 用 catalog（货架单源）渲染，接口一到就用 DB 档位覆盖；兜底卡没有 DB id，点击只会
  // 触发重新加载，不会把用户带到注定失败的下单路径。
  const fallbackLevels = React.useMemo<VipLevel[]>(() => {
    return MONETIZATION_PRODUCTS.filter(
      (p) => (p.status === 'active' || p.status === 'founding') && p.kind === 'subscription',
    ).map((p, i) => ({
      id: p.id,
      levelName: p.name,
      levelValue: 1,
      price: p.priceCents,
      durationDays: p.durationDays ?? 30,
      benefits: {} as VipBenefits,
      status: 1,
      sortOrder: i,
    }))
  }, [])
  // 2026-12-14 布局稳定（实测修 CLS）：SSR/首帧用 catalog 兜底渲染，接口一到换成 DB 档位。
  // 若沿用「按 levelValue 排序」，DB 档位号与兜底不同，卡片会在数据到达那一刻互换位置 ——
  // 线上实测 2976ms 两张卡分别上移 703px / 下移 679px，单条 layout-shift 占全页 CLS 0.384。
  // 改成按 catalog 货架顺序（价格单源）定位：兜底与 DB 数据都落回同一序，卡片不再换位。
  const catalogRank = React.useMemo(() => {
    const rank = new Map<number, number>()
    MONETIZATION_PRODUCTS.forEach((p, i) => {
      if (p.kind === 'subscription' && !rank.has(p.priceCents)) rank.set(p.priceCents, i)
    })
    return rank
  }, [])
  const levels = React.useMemo(() => {
    const source = data ?? fallbackLevels
    // 只展示合法档位（tier 0-3）。线上存在内部测试 SKU（level_value=99、0.01 元），
    // 它在公开定价页只会渲染成一张无标题的 $0.00 卡，必须挡在外。
    // 同时按 catalog 单源剔除已下架档位（与 /vip 同一判据），两个售卖页口径必须一致。
    return [...source]
      .filter((l) => l.status === 1 && inferVipTier(l) >= 0)
      .filter((l) => !isRetiredCatalogOffer({ price: l.price, durationDays: l.durationDays }))
      .sort((a, b) => {
        const ra = catalogRank.get(a.price) ?? Number.MAX_SAFE_INTEGER
        const rb = catalogRank.get(b.price) ?? Number.MAX_SAFE_INTEGER
        if (ra !== rb) return ra - rb
        return a.levelValue - b.levelValue || a.price - b.price
      })
  }, [data, fallbackLevels, catalogRank])

  // 推荐档:非免费档中的第一档(通常是创作者档)。档位号走 inferVipTier ——
  // 线上 level_value 历史数据全为 1,不能直接用。
  // 推荐档 = 年付档（长期性价比最高）。2026-12-12 改：原先取 tier=1 第一档 = 创作者月付 ¥69，
  // 把"年付 ¥699 比月付省 15.6%"的价值埋在后面；无年付档时回退第一个付费档。
  const popularIdx = React.useMemo(() => {
    const annual = levels.findIndex((l) => l.durationDays >= 365 && l.price > 0)
    if (annual >= 0) return annual
    return levels.findIndex((l) => l.price > 0)
  }, [levels])

  return (
    <PageShell as="main" className="@container mx-auto w-full max-w-7xl">
      <section className="space-y-3 text-center">
        <div className="inline-flex items-center gap-2 ui-card rounded-lg border border-stroke-default bg-card px-3 py-1 text-label font-medium text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          {t('badge')}
        </div>
        <h1 className="text-display min-[768px]:text-3xl min-[1024px]:text-4xl font-bold tracking-tight">
          {t('title')}
        </h1>
        <p className="mx-auto max-w-2xl text-body text-muted-foreground min-[768px]:text-base">
          {t('subtitle')}
        </p>
        {/* 展示币种切换：价格由 formatCnyCents 统一换算，扣费仍以人民币结算 */}
        <div className="flex flex-col items-center gap-1">
          <CurrencySwitcher />
          {getActiveCurrency() !== 'CNY' && (
            <p className="text-label text-muted-foreground">
              金额按参考汇率折算为 {getActiveCurrency()}，实际扣费以人民币结算
            </p>
          )}
        </div>
      </section>

      {/* 2026-12-11 停用 SocialProof：硬编码的注册/月活/企业客户数字属虚假宣传，不得再渲染 */}

      {/* 2026-09-18:移除月付/年付切换——后端无年付商品,年价展示与实付金额不符 */}

      {/* 4 档对比卡片
          2026-12-13：断点从视口(min-[1024px])改为**容器查询**。桌面工作区右栏只有约 760px 宽，
          视口仍是 1360 ⇒ 旧写法强制排 4 列、每卡 ~160px，档位名与权益值全被挤成两行。
          现在按主容器实际宽度分档：<600px 一列、600-1000px 两列、≥1000px 四列。 */}
      <section className="mt-8 grid grid-cols-1 gap-4 @md:grid-cols-2 @4xl:grid-cols-4 @4xl:items-start">
        {isLoading && levels.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center gap-2 py-8 text-muted-foreground">
            <span className="flex items-center">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              {tc('loading')}
            </span>
            {slow && (
              <Button size="sm" variant="outline" onClick={() => void loadLevels()}>
                {tc('retry')}
              </Button>
            )}
          </div>
        ) : error ? (
          <div className="col-span-full rounded-md border border-stroke-danger-soft bg-destructive/10 p-3 text-body text-destructive">
            <p>{error.message === 'PRICING_LOAD_FAILED' ? t('loadError') : error.message}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => void loadLevels()}>
                {tc('retry')}
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link href="/vip">{tc('back')}</Link>
              </Button>
            </div>
          </div>
        ) : levels.length === 0 ? (
          <div className="col-span-full flex flex-col items-center gap-3 rounded-md border border-stroke-default border-dashed py-8 text-center text-body text-muted-foreground">
            <span>{t('empty')}</span>
            <AiAssistButton ctx={{ channel: 'list', errorCode: 'pricing.empty' }} />
          </div>
        ) : (
          levels.map((level, idx) => {
            const isPopular = idx === popularIdx
            const isFree = inferVipTier(level) === 0
            const monthlyPrice = level.price
            const displayPrice = isFree ? 0 : monthlyPrice
            const benefits = level.benefits ?? {}
            const whitelistCount = benefits.modelWhitelist?.length ?? 0
            // 2026-12-12：权益行从 catalog（货架单源）补全 —— DB benefits 常年为空，
            // 卡片此前只显示「模型白名单」一条，用户看不出档位差异。
            const catalogProduct = MONETIZATION_PRODUCTS.find(
              (p) =>
                p.kind === 'subscription' &&
                p.priceCents === level.price &&
                p.durationDays === level.durationDays,
            )
            const lim = (catalogProduct?.limits ?? {}) as Record<
              string,
              string | number | boolean | undefined
            >
            const pointsTotal =
              catalogProduct?.pointsIncluded ??
              (typeof lim.monthlyPoints === 'number' ? lim.monthlyPoints : undefined) ??
              (typeof lim.annualPoints === 'number' ? lim.annualPoints : undefined)
            const catalogRows: Array<{ key: string; label: string; value: string }> = []
            if (pointsTotal) {
              catalogRows.push({
                key: 'points',
                label: level.durationDays >= 365 ? t('benefitPointsYear') : t('benefitPointsMonth'),
                value: t('benefitPointsValue', { count: pointsTotal.toLocaleString() }),
              })
            }
            if (typeof lim.concurrency === 'number') {
              catalogRows.push({
                key: 'concurrency',
                label: t('benefitConcurrency'),
                value: String(lim.concurrency),
              })
            }
            if (typeof lim.customAgents === 'number') {
              catalogRows.push({
                key: 'agents',
                label: t('benefitAgents'),
                value: String(lim.customAgents),
              })
            }
            if (typeof lim.dailyPoints === 'number') {
              catalogRows.push({
                key: 'daily',
                label: t('benefitDailyPoints'),
                value: t('benefitPointsValue', { count: lim.dailyPoints.toLocaleString() }),
              })
            }
            // 年付对照同 tier 月付（catalog id 命名 _annual ↔ _monthly），算省多少
            const monthlyTwin =
              catalogProduct && level.durationDays >= 365
                ? MONETIZATION_PRODUCTS.find(
                    (p) =>
                      p.kind === 'subscription' &&
                      p.durationDays === 30 &&
                      p.id === catalogProduct.id.replace(/_annual$/, '_monthly'),
                  )
                : undefined
            const savePercent =
              monthlyTwin && monthlyTwin.priceCents > 0 && level.price > 0
                ? Math.round((1 - level.price / (monthlyTwin.priceCents * 12)) * 100)
                : 0

            return (
              <Card
                key={level.id}
                className={cn(
                  'relative flex flex-col',
                  // 2026-12-14 实测修：原 min-[1024px]:scale-[1.02] 让「推荐」卡比同排邻卡
                  // 宽 +7px、高 +7px、位置左偏 3px（1360 视口两列卡片实测 336×341 vs 329×334），
                  // 视觉上就是「两列参差」。改成不改几何的 ring 强调，卡片严格等高对齐。
                  isPopular &&
                    'border-stroke-selected shadow-elevation-md ring-1 ring-stroke-selected-soft',
                )}
              >
                {isPopular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-md bg-cta px-3 py-1 text-label font-medium text-cta-foreground">
                    <Sparkles className="mr-1 inline h-3 w-3" />
                    {t('recommended')}
                  </span>
                )}
                <CardContent className="min-[640px]:p-3 flex flex-1 flex-col p-3">
                  <div className="flex items-center justify-between">
                    <h2 className="section-title">{vipLevelLabel(level, isZh, t)}</h2>
                    <span className="rounded-md bg-muted px-2 py-0.5 text-label text-muted-foreground">
                      {tierLabel(level)}
                    </span>
                  </div>

                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="page-heading text-primary">
                      {isFree ? t('free') : formatCNY(displayPrice)}
                    </span>
                    {!isFree && (
                      <span className="text-body text-muted-foreground">
                        {level.durationDays >= 365
                          ? t('perYear')
                          : level.durationDays === 30
                            ? t('perMonth')
                            : ` / ${level.durationDays} ${t('perDay').trim()}`}
                      </span>
                    )}
                  </div>

                  {savePercent > 0 && (
                    <span className="mt-1 inline-flex w-fit rounded bg-emerald-500/10 px-1.5 py-0.5 text-label font-medium text-emerald-600">
                      {t('savePercent', { percent: savePercent })}
                    </span>
                  )}

                  {/* 2026-12-14：结果承诺置顶（与 /vip 详情页同一口径）。用户先要知道
                      这一档「能交付什么」，再看点数/并发这些过程指标。 */}
                  {catalogProduct?.promise && (
                    <p className="mt-3 text-body font-medium text-foreground">
                      {catalogProduct.promise}
                    </p>
                  )}

                  <ul className="mt-4 flex-1 min-w-0 space-y-2 text-body">
                    {catalogRows.map((row) => (
                      <li key={row.key} className="flex flex-wrap items-start gap-x-1.5 gap-y-0.5">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        <span className="whitespace-nowrap text-muted-foreground">{row.label}</span>
                        <span className="whitespace-nowrap font-medium">{row.value}</span>
                      </li>
                    ))}
                    {BENEFIT_ROWS.map(({ key, label, suffix }) => {
                      const val = benefits[key]
                      if (val === null || val === undefined) return null
                      return (
                        <li key={key} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          <span className="text-muted-foreground">{label}:</span>
                          <span className="font-medium">
                            {val}
                            {suffix ?? ''}
                          </span>
                        </li>
                      )
                    })}
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      <span className="text-muted-foreground">{t('modelWhitelist')}</span>
                      <span className="font-medium">
                        {whitelistCount === 0
                          ? t('allModels')
                          : t('modelsCount', { count: whitelistCount })}
                      </span>
                    </li>
                  </ul>

                  <Button
                    asChild
                    variant={isPopular ? 'default' : 'outline'}
                    className="mt-5 w-full"
                  >
                    <Link
                      href={
                        isFree
                          ? '/sso/register'
                          : `/vip/details?levelId=${encodeURIComponent(level.id)}`
                      }
                    >
                      <Crown className="mr-1 h-4 w-4" />
                      {isFree ? t('freeStart') : t('subscribeNow')}
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            )
          })
        )}
      </section>

      <section className="mt-10 rounded-md border border-stroke-default bg-muted/30 p-3 text-center text-body text-muted-foreground">
        {t('apiNote')}
      </section>

      <ComparisonTable />

      {/* 2026-12-11 停用 Testimonials：编造的署名用户评价属虚假宣传，不得再渲染 */}

      <Guarantee />

      {/* 2026-12-14：授权口径落成文字。此前「商用授权」只出现在权益文案里，
          没有任何条款页可点；用户付费后无处可查，出纠纷双方都没依据。 */}
      <p className="mt-6 text-center text-label text-muted-foreground">
        想知道产出的内容能不能商用？
        <Link href="/vip/license" className="mx-1 text-brand underline underline-offset-2">
          查看授权与使用范围说明
        </Link>
      </p>

      <section className="mt-14 rounded-lg border border-stroke-selected bg-cta/5 p-3 text-center">
        <h2 className="text-heading font-bold tracking-tight text-foreground min-[768px]:text-display">
          {t('trialTitle')}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-body text-muted-foreground">{t('trialDesc')}</p>
        <Button asChild className="mt-5">
          <Link href="/sso/register">
            <Sparkles className="mr-1 h-4 w-4" />
            {t('trialCta')}
          </Link>
        </Button>
      </section>

      {/* 2026-12-14：结果型入口（李总要求"按结果卖"）。内容代做包不开放自助付款：
          人工排期、每月限 5 席，先沟通档期与交付清单，确认后再付款。 */}
      <section className="mt-6 rounded-lg border border-stroke-default p-4 text-center">
        <p className="text-body text-muted-foreground">
          不想自己动手写，只想每月拿到 30 条口播稿、50 张封面、10 条切片？
        </p>
        <Button asChild variant="outline" className="mt-3">
          <Link href="/vip/enterprise?intent=content">
            <Sparkles className="mr-1 h-4 w-4" />
            了解内容代做包（先看结果，再付款）
          </Link>
        </Button>
      </section>

      {/* 2026-12-12：私有化部署授权入口（李总拍板上架）。卖点不是更多点数，是整套系统归客户、
          数据不出门；走 /vip/enterprise 询价人工对接，不做自助下单。 */}
      <section className="mt-6 rounded-lg border border-stroke-default p-4 text-center">
        <p className="text-body text-muted-foreground">
          数据不能出门、要整套系统自己掌控？可以部署到您自己的服务器。
        </p>
        <Button asChild variant="outline" className="mt-3">
          <Link href="/vip/enterprise">
            <Server className="mr-1 h-4 w-4" />
            了解私有化部署授权
          </Link>
        </Button>
      </section>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
