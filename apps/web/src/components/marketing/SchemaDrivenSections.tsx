// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { ShieldCheck, Zap } from 'lucide-react'
import { Marquee } from '@/components/marketing/Marquee'
import { GithubStarBanner } from '@/components/marketing/GithubStarBanner'
import { TypewriterHeroSection } from '@/components/marketing/TypewriterHero'
import { useTranslations } from 'next-intl'
import { formatCny } from '@/lib/display-currency'
import { getHomeEntryPlan } from '@/lib/home-pricing'
import type { HomeSchema, SectionComponentType } from '@/components/marketing/home-schema'

// 首页非首屏区块全部按需拆包，并延迟到接近视口才挂载/水合：
// ① 首屏 HTML/组件树只保留首屏 Hero，大幅缩减 SSR 负载与水合节点；
// ② 每个区块在自己的动态 chunk 中，首屏路由脚本不再携带 96 项能力数据、定价卡、资讯等代码；
// ③ 后台预加载 chunk，翻页/滚动到该屏时无需等待网络。
const LazyHomeCapabilityAtlas = React.lazy(() =>
  import('@/components/marketing/HomeCapabilityAtlas').then((m) => ({
    default: m.HomeCapabilityAtlas,
  })),
)
const LazyHomePersonas = React.lazy(() =>
  import('@/components/marketing/HomePersonas').then((m) => ({ default: m.HomePersonas })),
)
const LazyHomeFeatureGrid = React.lazy(() =>
  import('@/components/marketing/HomeFeatureGrid').then((m) => ({ default: m.HomeFeatureGrid })),
)
const LazyHomeScenarios = React.lazy(() =>
  import('@/components/marketing/HomeScenarios').then((m) => ({ default: m.HomeScenarios })),
)
const LazyHomeRoi = React.lazy(() =>
  import('@/components/marketing/HomeRoi').then((m) => ({ default: m.HomeRoi })),
)
const LazyHomeComparison = React.lazy(() =>
  import('@/components/marketing/HomeComparison').then((m) => ({ default: m.HomeComparison })),
)
const LazyHomePage4Pricing = React.lazy(() =>
  import('@/components/marketing/HomePage4Pricing').then((m) => ({ default: m.HomePage4Pricing })),
)
const LazyHomePage3Magazine = React.lazy(() =>
  import('@/components/marketing/HomePage3Magazine').then((m) => ({
    default: m.HomePage3Magazine,
  })),
)
const LazySiteFooter = React.lazy(() =>
  import('@/components/marketing/SiteFooter').then((m) => ({ default: m.SiteFooter })),
)

// 只预取当前 schema 真正会用到、且紧邻下一屏的组件;不再在空闲期把 9 个分包
// (含当前默认 schema 未使用的 featureGrid/scenarios)一次性全拉一遍,减少首屏网络与后台长任务。
const SECTION_PRELOADERS: Partial<Record<SectionComponentType, () => Promise<unknown>>> = {
  capabilityAtlas: () => import('@/components/marketing/HomeCapabilityAtlas'),
  personas: () => import('@/components/marketing/HomePersonas'),
  featureGrid: () => import('@/components/marketing/HomeFeatureGrid'),
  scenarios: () => import('@/components/marketing/HomeScenarios'),
  roi: () => import('@/components/marketing/HomeRoi'),
  comparison: () => import('@/components/marketing/HomeComparison'),
  pricing: () => import('@/components/marketing/HomePage4Pricing'),
  magazine: () =>
    Promise.all([
      import('@/components/marketing/HomePage3Magazine'),
      import('@/components/marketing/SiteFooter'),
    ]),
}

/**
 * Server-Driven UI 渲染器(P3-4.3)。
 *
 * 把 HomeSections 的硬编码 7-section 改为 schema 驱动:
 * - 组件注册表 sectionRegistry:component type → React 组件
 * - SchemaDrivenSections 遍历 schema.sections,跳过 enabled=false,按顺序渲染
 * - section 内部布局由组件封装,schema 只控制顺序/显隐
 *
 * 零回归:默认 schema = 现有 7-section,渲染结果与原 HomeSections 完全一致。
 */

/** section 公共 wrapper — 收敛 id/snap-start/minHeight/aria-label(从原 HomeSections 迁移) */
function HomeSectionFrame({
  page,
  ariaLabel,
  height = 'calc(100vh - 58px)',
  className,
  children,
}: {
  page: number
  ariaLabel: string
  height?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <section
      id={`home-page-${page}`}
      className={`relative flex snap-start flex-col overflow-hidden${className ? ` ${className}` : ''}`}
      style={{
        minHeight: height,
        // 性能(2026-12-21 R63): 不再用 content-visibility:auto。
        // 实测跳屏首次揭示时,整段被跳过的子树会在滚动帧内一次性做样式/布局/绘制,
        // 产生秒级长任务,而且未展开时按伪高度占位会让滚动条与内容高度突然跳变。
        // 保持常规布局:首屏加载时一次把几何算稳,滚动全程无需再展开整屏。
      }}
      aria-label={ariaLabel}
    >
      {children}
    </section>
  )
}

/** 所有 section 组件的统一 props(showFooter 仅 magazine 用,pageIndex 用于 id/ariaLabel) */
interface SectionProps {
  showFooter: boolean
  pageIndex: number
}

/** Page 1: Hero（主标 + 副标 + 一句价值句 + 2 CTA）+ 2 枚信任徽章 + 通知跑马灯
 *  2026-12-21 能力速览（10 大领域格子）整体迁出首屏，改由第 2 屏「能力全景」独立成页并完整列出全部 96 项。 */
function HeroSection({ pageIndex }: SectionProps) {
  const t = useTranslations('marketing')
  const entryPlan = getHomeEntryPlan()
  const entryPrice = entryPlan
    ? formatCny(entryPlan.priceCents / 100, {
        digits: entryPlan.priceCents % 100 === 0 ? 0 : entryPlan.priceCents % 10 === 0 ? 1 : 2,
      })
    : null
  const earlyBirdText = entryPrice ? t('welcome.earlyBird', { price: entryPrice }) : null
  return (
    <HomeSectionFrame page={pageIndex} ariaLabel={t('indicator.page1', { fallback: 'Hero' })}>
      <div className="relative z-10 flex w-full flex-col gap-2 px-4 pt-4 min-[768px]:px-8 min-[768px]:pt-6">
        <Marquee />
        <GithubStarBanner />
      </div>
      <div className="relative z-10 flex w-full flex-1 flex-col items-center justify-center gap-4 px-4 py-2 min-[768px]:gap-5 min-[768px]:py-3">
        <TypewriterHeroSection />
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-center gap-x-5 gap-y-2 px-4 text-size-caption text-muted-foreground min-[768px]:text-label">
          <span className="group inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition-all duration-200 hover:bg-primary/5">
            <ShieldCheck className="h-3.5 w-3.5 text-primary transition-transform duration-200 group-hover:scale-110" />
            {t('welcome.benefits.benefit6')}
          </span>
          {earlyBirdText ? (
            <span className="group inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition-all duration-200 hover:bg-primary/5">
              <Zap className="h-3.5 w-3.5 text-primary transition-transform duration-200 group-hover:scale-110" />
              {earlyBirdText}
            </span>
          ) : null}
        </div>
      </div>
    </HomeSectionFrame>
  )
}

/** Page 2-5: 单组件 section 工厂(HomeFeatureGrid / HomeScenarios / HomeRoi / HomeComparison) */
function createSingleComponentSection(
  Component: React.ElementType,
  labelKey: string,
  fallbackLabel: string,
): React.ComponentType<SectionProps> {
  const LazyBody = Component as React.ComponentType<object>
  return function SingleComponentSection({ pageIndex }: SectionProps) {
    const t = useTranslations('marketing')
    return (
      <HomeSectionFrame page={pageIndex} ariaLabel={t(labelKey, { fallback: fallbackLabel })}>
        <div className="relative z-10 flex w-full flex-1 flex-col items-center justify-center px-4 py-4 min-[768px]:px-8 min-[768px]:py-6">
          <div className="w-full">
            <React.Suspense fallback={null}>
              <LazyBody />
            </React.Suspense>
          </div>
        </div>
      </HomeSectionFrame>
    )
  }
}

/**
 * Page 2: 能力速览（2026-12-21 独立成一个整屏分页）。
 * 与其它单屏 section 同构：内容在 calc(100vh - 58px) 内垂直居中，96 项能力一屏列全、页面本身不滚动；
 * 只有窄屏（<840px，5 列速览放不下）才自然撑高交给外层滚动。
 */
function AtlasSection({ pageIndex }: SectionProps) {
  const t = useTranslations('marketing')
  return (
    <HomeSectionFrame page={pageIndex} ariaLabel={t('atlas.title', { fallback: 'Capabilities' })}>
      {/* 无彩氛围背景：顶部柔白聚光 + 极淡点阵网格，边缘渐隐，黑白极简与全站一致 */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-card/70 via-transparent to-transparent" />
        <div
          className="absolute inset-0 opacity-80"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, var(--color-line-container) 1px, transparent 0)',
            backgroundSize: '22px 22px',
            maskImage: 'radial-gradient(ellipse 68% 60% at 50% 45%, #000 25%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 68% 60% at 50% 45%, #000 25%, transparent 100%)',
          }}
        />
      </div>
      <div className="relative z-10 flex w-full flex-1 flex-col items-center justify-center px-4 py-2.5 min-[768px]:px-6">
        <React.Suspense fallback={null}>
          <LazyHomeCapabilityAtlas />
        </React.Suspense>
      </div>
    </HomeSectionFrame>
  )
}

/** Page 6: 定价卡。
 * 2026-12-21 按李总「适度压缩」意见:
 * - 去掉品牌跑马灯(两行共 38 枚 logo,页脚「支持平台/大模型/支付/云服务」已完整列出,重复)
 * - 去掉 4 个实时数据卡(端数/模型数/API 数/智能体数与首屏副标、竞品对比表重复)
 * 只留 5 张价格卡与底部说明,一屏放得下、不重复堆数字。
 */
function PricingSection({ pageIndex }: SectionProps) {
  const t = useTranslations('marketing')
  return (
    <HomeSectionFrame page={pageIndex} ariaLabel={t('pricing.title', { fallback: 'Pricing' })}>
      <div className="relative z-10 flex h-full w-full flex-1 flex-col items-center justify-center overflow-hidden">
        <div className="w-full">
          <React.Suspense fallback={null}>
            <LazyHomePage4Pricing />
          </React.Suspense>
        </div>
      </div>
    </HomeSectionFrame>
  )
}

/** Page 7: Magazine 新闻 + (可选) Footer */
function MagazineSection({ showFooter, pageIndex }: SectionProps) {
  const t = useTranslations('marketing')
  return (
    // 2026-08-12 v2 改(用户三次反馈"section、div 内容总跑到最后一页"根因):
    // 上一版去掉 minHeight 让 page-7 高度 = 内容自然高度 ≈ 472px(< 视口 742px),
    // 导致翻到 page-7 时,scrollIntoView 把 page-7 贴到 scrollTop=maxScrollTop 处,
    // 但因为 page-7 高度 < 视口,snap-proximity 不强制对齐,page-6 底部 320px
    // 残留在 page-7 视口顶部,page-6 的 4 stat 卡 + 品牌跑马灯等"漏"到 page-7 视口
    // 看起来"section、div 内容总跑到最后一页"。本次恢复 minHeight 强制 page-7
    // 高度 = 视口高度,与 page-1~6 走 HomeSectionFrame 的行为完全一致,snap
    // 对齐严格,page-6 不会"漏"到 page-7。
    //
    // 布局策略(minHeight 强制 ≥ 视口,但 footer 不硬贴屏底):
    // - section minHeight = calc(100vh - 58px):保证 snap 对齐严格
    // - section 用 flex flex-col:内容自然流,footer 不强制底部
    // - 内部 div 用 flex-1 撑开剩余空间(让内容在视觉上居中或上对齐,不出现
    //   "内容全在顶部,底部一大片空白"的不雅观;min-h-0 让 flex-1 在父
    //   容器高度固定时不溢出)
    // - 内容(magazine + footer)总高若 > 视口,section 高度自动扩张,内层
    //   overflow-y-auto 让用户在 page-7 内滚动(但 snap 行为由外层 main 控,
    //   仍归属 page-7)
    // - 内容 < 视口时,minHeight 撑到 742px,内容靠上布局,底部空 8px 由外层
    //   layout pb-2 提供(2026-07-31 第十六次微调已保留)
    //
    // 2026-08-12 v1(已废弃):去掉 minHeight → page-7 高度 472px,page-6 底部泄漏
    // 2026-08-12 v1 配套(已废弃):加 relative overflow-hidden min-h-0 → 治标不治本,
    //   page-7 仍 < 视口,snap 行为仍异常
    <section
      id={`home-page-${pageIndex}`}
      className="relative flex snap-start flex-col overflow-hidden min-h-[calc(100vh-58px)]"
      aria-label={t('magazine.title', { fallback: 'News' })}
    >
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-4 pb-2 min-[768px]:px-8 min-[768px]:pt-5 min-[768px]:pb-2">
        <React.Suspense fallback={null}>
          <LazyHomePage3Magazine />
        </React.Suspense>
      </div>
      {showFooter && (
        <React.Suspense fallback={null}>
          <LazySiteFooter className="mt-0" />
        </React.Suspense>
      )}
    </section>
  )
}

/** 组件注册表:component type → React 组件(新增 section 只需在此注册) */
const sectionRegistry: Record<SectionComponentType, React.ComponentType<SectionProps>> = {
  hero: HeroSection,
  capabilityAtlas: AtlasSection,
  personas: createSingleComponentSection(LazyHomePersonas, 'personas.title', 'Personas'),
  featureGrid: createSingleComponentSection(LazyHomeFeatureGrid, 'features.title', 'Features'),
  scenarios: createSingleComponentSection(LazyHomeScenarios, 'scenarios.title', 'Scenarios'),
  roi: createSingleComponentSection(LazyHomeRoi, 'roi.title', 'ROI'),
  comparison: createSingleComponentSection(LazyHomeComparison, 'comparison.title', 'Comparison'),
  pricing: PricingSection,
  magazine: MagazineSection,
}

/** 非首屏区块的 section 标题(占位态 aria-label 用;与各区块自身标题键同源) */
const SECTION_LABEL: Record<SectionComponentType, { labelKey: string; fallback: string }> = {
  hero: { labelKey: 'indicator.page1', fallback: 'Hero' },
  capabilityAtlas: { labelKey: 'atlas.title', fallback: 'Capabilities' },
  personas: { labelKey: 'personas.title', fallback: 'Personas' },
  featureGrid: { labelKey: 'features.title', fallback: 'Features' },
  scenarios: { labelKey: 'scenarios.title', fallback: 'Scenarios' },
  roi: { labelKey: 'roi.title', fallback: 'ROI' },
  comparison: { labelKey: 'comparison.title', fallback: 'Comparison' },
  pricing: { labelKey: 'pricing.title', fallback: 'Pricing' },
  magazine: { labelKey: 'magazine.title', fallback: 'News' },
}

/**
 * 非首屏区块闸门(2026-12-22 性能):
 * 首屏只水合 Hero；其余区块先输出同尺寸占位屏，进入视口附近才渲染并触发 React 树/懒加载 chunk。
 * 占位屏保留 id=home-page-N 与 minHeight，分页指示器/scrollIntoView 的目标位置不受影响。
 */
function DeferredSectionGate({
  pageIndex,
  component,
  onReveal,
  children,
}: {
  pageIndex: number
  component: SectionComponentType
  onReveal?: () => void
  children: React.ReactNode
}) {
  const t = useTranslations('marketing')
  const [visible, setVisible] = React.useState(false)
  const holderRef = React.useRef<HTMLElement>(null)
  const onRevealRef = React.useRef(onReveal)
  onRevealRef.current = onReveal

  React.useEffect(() => {
    if (visible) return
    const el = holderRef.current
    if (!el) return
    let done = false
    let raf = 0
    let observer: IntersectionObserver | undefined
    let timer = 0
    const reveal = () => {
      if (done) return
      done = true
      onRevealRef.current?.()
      setVisible(true)
    }
    const check = () => {
      if (done) return
      const rect = el.getBoundingClientRect()
      const viewport = window.innerHeight || document.documentElement.clientHeight
      if (rect.height > 0 && rect.bottom > viewport * 0.1 && rect.top < viewport * 0.9) reveal()
    }
    const schedule = () => {
      if (done || raf) return
      raf = window.requestAnimationFrame(() => {
        raf = 0
        check()
      })
    }
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) reveal()
        },
        { rootMargin: '10% 0px -10% 0px' },
      )
      observer.observe(el)
    }
    // 兜底：部分内嵌浏览器/后台标签不派发 IntersectionObserver 回调，滚动与布局变化时直接按几何位置判定，
    // 避免占位屏一直空白；正常浏览器仍由上面的观察器即时触发。
    document.addEventListener('scroll', check, { capture: true, passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    timer = window.setTimeout(check, 120)
    schedule()
    return () => {
      done = true
      if (raf) window.cancelAnimationFrame(raf)
      window.clearTimeout(timer)
      observer?.disconnect()
      document.removeEventListener('scroll', check, true)
      window.removeEventListener('resize', schedule)
    }
  }, [visible])

  if (visible) return <>{children}</>

  const { labelKey, fallback } = SECTION_LABEL[component]
  return (
    <section
      ref={holderRef}
      id={`home-page-${pageIndex}`}
      className="relative flex snap-start flex-col overflow-hidden"
      style={{ minHeight: 'calc(100vh - 58px)' }}
      aria-label={t(labelKey, { fallback })}
    />
  )
}

interface SchemaDrivenSectionsProps {
  schema: HomeSchema
  /** 是否渲染 SiteFooter(营销页 true,工作区首页 false) */
  showFooter?: boolean
}

/**
 * Schema 驱动的 section 渲染器:遍历 schema.sections,跳过 disabled,按顺序渲染。
 * 性能(2026-12-21): React.memo 隔离父级分页指示器状态变化 —— 切屏只更新指示器,
 * 不再让 7 屏 / 96 项能力 / 整页页脚跟着重渲染。
 */
export const SchemaDrivenSections = React.memo(function SchemaDrivenSections({
  schema,
  showFooter = true,
}: SchemaDrivenSectionsProps) {
  const orderedComponents = React.useMemo(
    () =>
      schema.sections
        .filter((section) => section.enabled && sectionRegistry[section.component])
        .map((section) => section.component),
    [schema.sections],
  )
  const nextByComponent = React.useMemo(() => {
    const map = new Map<SectionComponentType, SectionComponentType>()
    for (let i = 0; i < orderedComponents.length - 1; i += 1) {
      const current = orderedComponents[i]
      const next = orderedComponents[i + 1]
      if (current && next) map.set(current, next)
    }
    return map
  }, [orderedComponents])

  // 首屏水合提交后只预取「下一屏」(第 2 屏)的分包;后续屏在上一屏真正挂载时再接力预取,
  // 避免空闲期一次性加载全部 9 个分包造成网络与解析长任务。
  React.useEffect(() => {
    const next = orderedComponents.find((component) => component !== 'hero')
    if (!next) return
    let cancelled = false
    const preload = () => {
      if (cancelled) return
      void SECTION_PRELOADERS[next]?.().catch(() => undefined)
    }
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    let idleId: number | undefined
    const timer = window.setTimeout(() => {
      if (cancelled) return
      if (typeof w.requestIdleCallback === 'function') {
        idleId = w.requestIdleCallback(preload, { timeout: 1500 })
      } else {
        preload()
      }
    }, 350)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      if (idleId !== undefined) w.cancelIdleCallback?.(idleId)
    }
  }, [orderedComponents])

  let pageIndex = 0
  return (
    <>
      {schema.sections.map((section) => {
        if (!section.enabled) return null
        pageIndex += 1
        const SectionComponent = sectionRegistry[section.component]
        if (!SectionComponent) return null
        if (section.component === 'hero') {
          return <SectionComponent key={section.id} showFooter={showFooter} pageIndex={pageIndex} />
        }
        return (
          <DeferredSectionGate
            key={section.id}
            pageIndex={pageIndex}
            component={section.component}
            onReveal={() => {
              const next = nextByComponent.get(section.component)
              if (next) void SECTION_PRELOADERS[next]?.().catch(() => undefined)
            }}
          >
            <SectionComponent showFooter={showFooter} pageIndex={pageIndex} />
          </DeferredSectionGate>
        )
      })}
    </>
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
