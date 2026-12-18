// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, type CSSProperties } from 'react'
import { getNavVisibilityTier } from '@/components/sidebar/nav-data'
import { useNavVisibilityStore } from '@/stores/nav-visibility'

/**
 * 同族页面横向切换条(2026-12-10 立)
 *
 * 立因:全站有若干「一个功能被拆成四到六个页面、彼此完全不互通」的族 ——
 * 记忆/上下文、工具/MCP、工作流/自动化、能力/功能中心。用户从侧栏进其中一个,
 * 就再也看不到同族其余页面,只能退回侧栏重新找;而侧栏这些项又分散在不同分组。
 *
 * 做法:在 MainShell 的内容区顶部按路径自动挂一条族内切换条。
 *  - 只在命中族表的页面出现,其他页面零影响(不占高度);
 *  - 每个族只有一份清单,页面顺序固定,不随入口变化;
 *  - 只做导航,不改任何页面的数据与能力。
 *
 * 与页面内已有的二级导航(知识/社区/资讯/应用/技能/定价/内容)不重叠:
 * 本表刻意不收录那些族,避免同一条导航出现两遍。
 */
interface FamilyItem {
  href: string
  /** i18n 键（nav 命名空间） */
  labelKey: string
}

interface Family {
  /** 无障碍标签 i18n 键（nav 命名空间） */
  ariaLabelKey: string
  items: FamilyItem[]
  /** 额外的前缀(如 /member 这类多入口前缀),参与「是否属于本族」判定,不出现在导航里 */
  extraPrefixes?: string[]
}

// 2026-12-18 页面治理:以下三块区域已由各自的页面级布局提供区块导航
// (app/(main)/models/layout.tsx、publish/layout.tsx、user/layout.tsx 的 CategoryShell),
// 二级标签条里再挂一份「模型中心导航 / 发布工作台导航 / 个人主页导航」= 同一屏两条二级导航,
// 故从本表移除;缺失的 /models/contact 与 /user/qr-code 已补进对应布局导航。
const FAMILIES: Family[] = [
  {
    ariaLabelKey: 'knowledgeNavAria',
    items: [
      { href: '/knowledge-base', labelKey: 'knowledgeBaseManage' },
      { href: '/knowledge-rag', labelKey: 'ragKnowledge' },
      { href: '/knowledge-cards', labelKey: 'knowledgeCards' },
      { href: '/knowledge-graph', labelKey: 'knowledgeGraph' },
      { href: '/knowledge-planet', labelKey: 'knowledgePlanetNav' },
    ],
  },
  {
    ariaLabelKey: 'memoryNavAria',
    items: [
      { href: '/memory', labelKey: 'memoryLibrary' },
      { href: '/context', labelKey: 'contextNav' },
    ],
  },
  {
    ariaLabelKey: 'toolsNavAria',
    items: [
      { href: '/tools', labelKey: 'toolsCenter' },
      { href: '/web-tools', labelKey: 'webTools' },
      { href: '/connectors', labelKey: 'connectorsNav' },
      { href: '/plugins', labelKey: 'pluginMarket' },
      { href: '/mcp-store', labelKey: 'mcpStore' },
      { href: '/mcp-projects', labelKey: 'mcpProjects' },
    ],
  },
  {
    ariaLabelKey: 'automationNavAria',
    items: [
      { href: '/workflows', labelKey: 'workflowsNav' },
      { href: '/automations', labelKey: 'automationsNav' },
      { href: '/orchestration', labelKey: 'orchestrationNav' },
      { href: '/hooks', labelKey: 'hooksNav' },
    ],
  },
  {
    ariaLabelKey: 'capabilityNavAria',
    items: [
      { href: '/capability-market', labelKey: 'capabilityMarket' },
      { href: '/feature-center', labelKey: 'featureCenter' },
    ],
  },
  {
    ariaLabelKey: 'agentsNavAria',
    items: [
      { href: '/agents', labelKey: 'agentsNav' },
      { href: '/subagents', labelKey: 'subagentsNav' },
      { href: '/cloud-run', labelKey: 'cloudRunAgents' },
      { href: '/super-agent', labelKey: 'superAgent' },
      { href: '/agent-workbench', labelKey: 'agentWorkbench' },
      { href: '/agent-canvas', labelKey: 'agentCanvas' },
      { href: '/agent-runtime', labelKey: 'agentRuntime' },
      { href: '/agent-plan', labelKey: 'agentPlan' },
      { href: '/agent-kanban', labelKey: 'agentKanban' },
      { href: '/agent-timeline', labelKey: 'agentTimeline' },
    ],
  },
  {
    ariaLabelKey: 'teamNavAria',
    items: [
      { href: '/teams', labelKey: 'teamsNav' },
      { href: '/team-memory', labelKey: 'teamMemory' },
      { href: '/team-knowledge', labelKey: 'teamKnowledge' },
    ],
  },
  {
    ariaLabelKey: 'appsNavAria',
    items: [
      { href: '/apps', labelKey: 'myApps' },
      { href: '/app-square', labelKey: 'appSquare' },
    ],
  },
  {
    ariaLabelKey: 'skillsNavAria',
    items: [
      { href: '/ai-skills', labelKey: 'aiSkillLibrary' },
      { href: '/skills/market', labelKey: 'skillMarket' },
    ],
  },
  // 2026-12-18 社区频道收口：/community 布局已挂统一频道页签条(社区/广场/社区问答/学习圈)，
  // 社区导航这条旧二级标签条不再重复渲染。
  // 2026-12-18 资讯频道收口：/news 布局已挂统一频道页签条(行业资讯/AI 情报台/技术文章/
  // 技术博客/AI 世界/公告)，资讯导航与内容导航两族不再重复渲染第二层标签条。
  {
    ariaLabelKey: 'studentNavAria',
    items: [
      { href: '/student', labelKey: 'studentCenter' },
      { href: '/student/my-lessons', labelKey: 'myLessons' },
      { href: '/student/notes', labelKey: 'studyNotes' },
      { href: '/student/papers', labelKey: 'examPapers' },
      { href: '/student/certificates', labelKey: 'certificates' },
      { href: '/student/my-articles', labelKey: 'myArticlesNav' },
      { href: '/student/my-asks', labelKey: 'myQa' },
      { href: '/student/my-circles', labelKey: 'myCircles' },
      { href: '/comments', labelKey: 'myComments' },
      { href: '/student/my-resources', labelKey: 'myResources' },
      { href: '/student/offline-records', labelKey: 'offlineRecords' },
    ],
  },
  {
    ariaLabelKey: 'distributionNavAria',
    items: [
      { href: '/distribution', labelKey: 'distributionOverview' },
      { href: '/distribution/orders', labelKey: 'distributionOrders' },
      { href: '/distribution/commission', labelKey: 'commissionNav' },
      // 2026-12-17:/wallet/withdraw 与 /wallet/withdraw/records 归钱包族单主
      // (同 href 挂两族会让两族同时点亮,也违反族表单主约束),分销族不再重复登记。
      { href: '/distribution/referrer', labelKey: 'referrerNav' },
      { href: '/distribution/team', labelKey: 'distributionTeam' },
      { href: '/distribution/company', labelKey: 'companyEntity' },
    ],
  },
  // 2026-12-18 页面治理：原「会员服务导航」与「会员与定价导航」两条并列会员标签条
  // 在 /member 与 /vip、/pricing 之间互不可见、各叫各的「会员」，现合并为一条
  // 「会员与订阅导航」：从任一会员/定价页都能直达概览、权益、订阅、优惠券与定价。
  {
    ariaLabelKey: 'membershipNavAria',
    items: [
      { href: '/vip', labelKey: 'membershipCenter' },
      { href: '/pricing', labelKey: 'membershipPricing' },
      { href: '/models-pricing', labelKey: 'modelPricingNav' },
      { href: '/member/dashboard', labelKey: 'memberDashboard' },
      { href: '/member/benefits', labelKey: 'memberBenefits' },
      // /user/subscription 已收进 user/layout 的 CategoryShell 导航(该布局自身已挂二级导航)
      { href: '/member/coupons', labelKey: 'couponsNav' },
      { href: '/vip/referral', labelKey: 'referralCenter' },
      { href: '/favorites', labelKey: 'myFavorites' },
      { href: '/member/history', labelKey: 'browseHistory' },
      { href: '/member/addresses', labelKey: 'shippingAddresses' },
      { href: '/member/exam/sign-up', labelKey: 'examSignup' },
      { href: '/member/exam/record', labelKey: 'examRecords' },
    ],
    extraPrefixes: ['/member'],
  },
  {
    ariaLabelKey: 'walletNavAria',
    items: [
      { href: '/assets?tab=zhihui-value', labelKey: 'walletNav' },
      { href: '/purchase?tab=topup', labelKey: 'rechargeNav' },
      { href: '/wallet/withdraw', labelKey: 'withdrawNav' },
      { href: '/wallet/withdraw/records', labelKey: 'withdrawRecordsNav' },
      { href: '/wallet/bank-cards', labelKey: 'bankCards' },
    ],
  },
]

/** 语言前缀(app/(main)/en、/ja、/ko、/zh-TW、/zh-CN 是独立目录),匹配前先剥掉 */
const LOCALE_PREFIXES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']

function stripLocale(pathname: string): string {
  const segments = pathname.split('/').filter(Boolean)
  const first = segments[0]
  if (first && LOCALE_PREFIXES.includes(first)) {
    return `/${segments.slice(1).join('/')}`
  }
  return pathname || '/'
}

function matches(pathname: string, href: string): boolean {
  const baseHref = href.split('?')[0] ?? href
  return pathname === baseHref || pathname.startsWith(`${baseHref}/`)
}

function isActive(pathname: string, item: FamilyItem): boolean {
  return matches(pathname, item.href)
}

function familyOwns(pathname: string, family: Family): boolean {
  const prefixes = [...family.items.map((item) => item.href), ...(family.extraPrefixes ?? [])]
  return prefixes.some((prefix) => matches(pathname, prefix))
}

function findFamily(pathname: string): Family | null {
  for (const family of FAMILIES) {
    if (familyOwns(pathname, family)) return family
  }
  return null
}

/**
 * 2026-12-13 二次定档：族导航从「分段控件」改为「下划线标签页」。
 *
 * 上一版是单容器分段控件(容器 lg 圆角+描边、选中段铺品牌底)。实测在 34px 高的条上，
 * 8px 容器圆角 + 整条同色底仍被读成「一枚胶囊」，用户再次判为缺陷。
 * 现改为业界最不容易读成胶囊的形态：一排纯文字标签，选中项只靠底部指示线 + 加粗区分，
 * 没有底色、没有描边、没有圆角容器；指示线用内阴影画（不用单边 border，
 * 避开「单边边框当分隔线」判据），hover 只改文字色。
 *
 * 字号/字重走项目档名：13 号 = text-body-sm；字重交回 font-semibold / font-medium
 * （inline 裸写 fontSize + fontWeight 判红门 332）。
 */
const TAB_BASE: CSSProperties = {
  padding: '7px 12px',
  textDecoration: 'none',
  whiteSpace: 'nowrap',
  transition: 'color 120ms ease',
}

const TAB_ACTIVE: CSSProperties = {
  ...TAB_BASE,
  color: 'var(--color-text-primary, #0d1117)',
  boxShadow: 'inset 0 -2px 0 0 var(--color-brand-accent-deep, #4A7A96)',
}

const TAB_IDLE: CSSProperties = {
  ...TAB_BASE,
  color: 'var(--color-text-secondary, #66727d)',
}

export function FamilyNavBar() {
  const pathname = stripLocale(usePathname() ?? '/')
  const tn = useTranslations('nav')
  const hiddenTiers = useNavVisibilityStore((s) => s.hiddenTiers)
  const navRef = useRef<HTMLElement | null>(null)
  const activeTabRef = useRef<HTMLSpanElement | null>(null)

  // 2026-12-18:长标签条(会员/学员等)在窄屏可横向滚动;直接打开靠后的子页时,
  // 把当前选中标签自动滚到可视区中间,避免用户看不到自己所在的位置。
  useEffect(() => {
    const scroller = navRef.current
    const active = activeTabRef.current
    if (!scroller || !active) return
    const target = active.offsetLeft - scroller.clientWidth / 2 + active.clientWidth / 2
    if (typeof scroller.scrollTo === 'function') {
      scroller.scrollTo({ left: Math.max(0, target), behavior: 'smooth' })
    } else {
      scroller.scrollLeft = Math.max(0, target)
    }
  }, [pathname, hiddenTiers])

  const family = findFamily(pathname)
  if (!family) return null
  // 2026-12-18 页面治理:简单模式下侧栏已隐藏的档位入口(如知识卡片、Agent 工作台/画布、
  // 网页工具等),不能又从同族页面的二级标签条里露出来;只剩一个可见标签时整条不渲染。
  const visibleItems = family.items.filter((item) => {
    const tier = getNavVisibilityTier(item.href)
    return !tier || !hiddenTiers.includes(tier)
  })
  if (visibleItems.length <= 1) return null
  /**
   * 2026-12-13：一族里同一时刻只许点亮一个标签。
   * 病灶：`/vip/referral` 既命中 `/vip`（前缀匹配）又命中 `/vip/referral`，
   * 旧写法按「每项各自判 active」⇒ 「会员中心」和「推广中心」同时带下划线，
   * 用户看不出自己在哪一页（实测子页两项同时高亮）。
   * 改为整族先选出**最长匹配前缀**那一项，其余一律按未选中渲染。
   */
  const activeHref = visibleItems
    .filter((item) => isActive(pathname, item))
    .reduce<string | null>(
      (best, item) => (best === null || item.href.length > best.length ? item.href : best),
      null,
    )

  return (
    <nav
      ref={navRef}
      aria-label={tn(family.ariaLabelKey)}
      className="flex shrink-0 overflow-x-auto border-b border-stroke-subtle bg-shell-panel px-4 py-2"
    >
      {/* 2026-12-13 二次定档：去掉「一层描边容器 + 段内圆角底」的分段控件形态，
          （那版在 34px 条上仍被读成胶囊）；改成一排纯文字标签，选中项只留底部指示线。
          容器只保留整条导航的下边界（结构性收口，不是分隔线）。 */}
      <div className="inline-flex items-center gap-1">
        {visibleItems.map((item) => {
          const active = item.href === activeHref
          const text = tn(item.labelKey)
          return active ? (
            <span
              key={item.href}
              ref={activeTabRef}
              aria-current="page"
              className="text-body-sm font-semibold"
              style={TAB_ACTIVE}
            >
              {text}
            </span>
          ) : (
            <Link
              key={item.href}
              href={item.href}
              className="text-body-sm font-medium hover:text-foreground"
              style={TAB_IDLE}
            >
              {text}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
