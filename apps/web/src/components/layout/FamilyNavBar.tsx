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
  label: string
  /** i18n 键（nav 命名空间）；缺省用中文 label 原样渲染，逐族迁移不回归 */
  labelKey?: string
}

interface Family {
  /** 无障碍标签 */
  ariaLabel: string
  /** i18n 键（nav 命名空间）；缺省用中文 ariaLabel */
  ariaLabelKey?: string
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
    ariaLabel: '知识导航',
    ariaLabelKey: 'knowledgeNavAria',
    items: [
      { href: '/knowledge-base', label: '知识库管理', labelKey: 'knowledgeBaseManage' },
      { href: '/knowledge-rag', label: '智能检索知识库', labelKey: 'ragKnowledge' },
      { href: '/knowledge-cards', label: '知识卡片', labelKey: 'knowledgeCards' },
      { href: '/knowledge-graph', label: '知识图谱', labelKey: 'knowledgeGraph' },
      { href: '/knowledge-planet', label: '知识星球', labelKey: 'knowledgePlanetNav' },
    ],
  },
  {
    ariaLabel: '记忆与上下文导航',
    ariaLabelKey: 'memoryNavAria',
    items: [
      { href: '/memory', label: '记忆库', labelKey: 'memoryLibrary' },
      { href: '/context', label: '上下文', labelKey: 'contextNav' },
    ],
  },
  {
    ariaLabel: '工具与连接导航',
    ariaLabelKey: 'toolsNavAria',
    items: [
      { href: '/tools', label: '工具中心', labelKey: 'toolsCenter' },
      { href: '/web-tools', label: '网页工具', labelKey: 'webTools' },
      { href: '/connectors', label: '连接器', labelKey: 'connectorsNav' },
      { href: '/plugins', label: '插件市场', labelKey: 'pluginMarket' },
      { href: '/mcp-store', label: '工具扩展', labelKey: 'mcpStore' },
      { href: '/mcp-projects', label: '扩展工作台', labelKey: 'mcpProjects' },
    ],
  },
  {
    ariaLabel: '自动化导航',
    ariaLabelKey: 'automationNavAria',
    items: [
      { href: '/workflows', label: '工作流', labelKey: 'workflowsNav' },
      { href: '/automations', label: '自动化', labelKey: 'automationsNav' },
      { href: '/orchestration', label: '编排', labelKey: 'orchestrationNav' },
      { href: '/hooks', label: '事件触发器', labelKey: 'hooksNav' },
    ],
  },
  {
    ariaLabel: '能力导航',
    ariaLabelKey: 'capabilityNavAria',
    items: [
      { href: '/capability-market', label: '能力管理', labelKey: 'capabilityMarket' },
      { href: '/feature-center', label: '功能中心', labelKey: 'featureCenter' },
    ],
  },
  {
    ariaLabel: '智能体导航',
    ariaLabelKey: 'agentsNavAria',
    items: [
      { href: '/agents', label: '智能体', labelKey: 'agentsNav' },
      { href: '/subagents', label: '子智能体', labelKey: 'subagentsNav' },
      { href: '/cloud-run', label: '云端智能体', labelKey: 'cloudRunAgents' },
      { href: '/super-agent', label: '超级智能体', labelKey: 'superAgent' },
      { href: '/agent-workbench', label: '工作台', labelKey: 'agentWorkbench' },
      { href: '/agent-canvas', label: '画布', labelKey: 'agentCanvas' },
      { href: '/agent-runtime', label: '运行时', labelKey: 'agentRuntime' },
      { href: '/agent-plan', label: '计划', labelKey: 'agentPlan' },
      { href: '/agent-kanban', label: '看板', labelKey: 'agentKanban' },
      { href: '/agent-timeline', label: '活动时间线', labelKey: 'agentTimeline' },
    ],
  },
  {
    ariaLabel: '团队导航',
    ariaLabelKey: 'teamNavAria',
    items: [
      { href: '/teams', label: '团队', labelKey: 'teamsNav' },
      { href: '/team-memory', label: '团队记忆', labelKey: 'teamMemory' },
      { href: '/team-knowledge', label: '团队知识库', labelKey: 'teamKnowledge' },
    ],
  },
  {
    ariaLabel: '应用导航',
    ariaLabelKey: 'appsNavAria',
    items: [
      { href: '/apps', label: '我的应用', labelKey: 'myApps' },
      { href: '/app-square', label: '生成应用广场', labelKey: 'appSquare' },
    ],
  },
  {
    ariaLabel: '技能导航',
    ariaLabelKey: 'skillsNavAria',
    items: [
      { href: '/ai-skills', label: 'AI 技能库', labelKey: 'aiSkillLibrary' },
      { href: '/skills/market', label: '技能市场', labelKey: 'skillMarket' },
    ],
  },
  // 2026-12-18 社区频道收口：/community 布局已挂统一频道页签条(社区/广场/社区问答/学习圈)，
  // 社区导航这条旧二级标签条不再重复渲染。
  // 2026-12-18 资讯频道收口：/news 布局已挂统一频道页签条(行业资讯/AI 情报台/技术文章/
  // 技术博客/AI 世界/公告)，资讯导航与内容导航两族不再重复渲染第二层标签条。
  {
    ariaLabel: '学员中心导航',
    ariaLabelKey: 'studentNavAria',
    items: [
      { href: '/student', label: '学员中心', labelKey: 'studentCenter' },
      { href: '/student/my-lessons', label: '我的课程', labelKey: 'myLessons' },
      { href: '/student/notes', label: '学习笔记', labelKey: 'studyNotes' },
      { href: '/student/papers', label: '试卷', labelKey: 'examPapers' },
      { href: '/student/certificates', label: '证书', labelKey: 'certificates' },
      { href: '/student/my-articles', label: '我的文章', labelKey: 'myArticlesNav' },
      { href: '/student/my-asks', label: '我的问答', labelKey: 'myQa' },
      { href: '/student/my-circles', label: '我的圈子', labelKey: 'myCircles' },
      { href: '/comments', label: '我的评论', labelKey: 'myComments' },
      { href: '/student/my-resources', label: '我的资源', labelKey: 'myResources' },
      { href: '/student/offline-records', label: '线下记录', labelKey: 'offlineRecords' },
    ],
  },
  {
    ariaLabel: '分销导航',
    ariaLabelKey: 'distributionNavAria',
    items: [
      { href: '/distribution', label: '分销总览', labelKey: 'distributionOverview' },
      { href: '/distribution/orders', label: '分销订单', labelKey: 'distributionOrders' },
      { href: '/distribution/commission', label: '佣金', labelKey: 'commissionNav' },
      // 2026-12-17:/wallet/withdraw 与 /wallet/withdraw/records 归钱包族单主
      // (同 href 挂两族会让两族同时点亮,也违反族表单主约束),分销族不再重复登记。
      { href: '/distribution/referrer', label: '推荐人', labelKey: 'referrerNav' },
      { href: '/distribution/team', label: '分销团队', labelKey: 'distributionTeam' },
      { href: '/distribution/token', label: '推广码', labelKey: 'promoCode' },
      { href: '/distribution/company', label: '公司主体', labelKey: 'companyEntity' },
    ],
  },
  // 2026-12-18 页面治理：原「会员服务导航」与「会员与定价导航」两条并列会员标签条
  // 在 /member 与 /vip、/pricing 之间互不可见、各叫各的「会员」，现合并为一条
  // 「会员与订阅导航」：从任一会员/定价页都能直达概览、权益、订阅、优惠券与定价。
  {
    ariaLabel: '会员与订阅导航',
    ariaLabelKey: 'membershipNavAria',
    items: [
      { href: '/vip', label: '会员中心', labelKey: 'membershipCenter' },
      { href: '/pricing', label: '会员定价', labelKey: 'membershipPricing' },
      { href: '/models-pricing', label: '模型定价', labelKey: 'modelPricingNav' },
      { href: '/member/dashboard', label: '会员概览', labelKey: 'memberDashboard' },
      { href: '/member/benefits', label: '会员权益', labelKey: 'memberBenefits' },
      // /user/subscription 已收进 user/layout 的 CategoryShell 导航(该布局自身已挂二级导航)
      { href: '/member/coupons', label: '优惠券', labelKey: 'couponsNav' },
      { href: '/vip/referral', label: '推广中心', labelKey: 'referralCenter' },
      { href: '/favorites', label: '我的收藏', labelKey: 'myFavorites' },
      { href: '/member/history', label: '浏览历史', labelKey: 'browseHistory' },
      { href: '/member/addresses', label: '收货地址', labelKey: 'shippingAddresses' },
      { href: '/member/exam/sign-up', label: '考试报名', labelKey: 'examSignup' },
      { href: '/member/exam/record', labelKey: 'examRecords', label: '考试记录' },
    ],
    extraPrefixes: ['/member'],
  },
  {
    ariaLabel: '钱包导航',
    ariaLabelKey: 'walletNavAria',
    items: [
      { href: '/assets?tab=wallet', label: '钱包', labelKey: 'walletNav' },
      { href: '/purchase?tab=topup', label: '充值', labelKey: 'rechargeNav' },
      { href: '/wallet/withdraw', label: '提现', labelKey: 'withdrawNav' },
      { href: '/wallet/withdraw/records', label: '提现记录', labelKey: 'withdrawRecordsNav' },
      { href: '/wallet/bank-cards', label: '银行卡', labelKey: 'bankCards' },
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
  /** 有 i18n 键且键存在才翻译，否则原样中文（逐族迁移的安全网） */
  const tr = (key: string | undefined, fallback: string) =>
    key && tn.has(key) ? tn(key) : fallback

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
      aria-label={tr(family.ariaLabelKey, family.ariaLabel)}
      className="flex shrink-0 overflow-x-auto border-b border-stroke-subtle bg-shell-panel px-4 py-2"
    >
      {/* 2026-12-13 二次定档：去掉「一层描边容器 + 段内圆角底」的分段控件形态，
          （那版在 34px 条上仍被读成胶囊）；改成一排纯文字标签，选中项只留底部指示线。
          容器只保留整条导航的下边界（结构性收口，不是分隔线）。 */}
      <div className="inline-flex items-center gap-1">
        {visibleItems.map((item) => {
          const active = item.href === activeHref
          const text = tr(item.labelKey, item.label)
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
