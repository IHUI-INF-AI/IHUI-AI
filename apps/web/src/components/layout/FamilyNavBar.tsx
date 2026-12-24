// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { UI_LOCALES } from '@ihui/types'
import { CategoryTabBar } from '@/components/layout/CategoryTabBar'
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
  // 2026-12-18 市场类收敛:原分散在工具/能力/应用/技能四条族里的市场入口,
  // 统一挂到一条「市场导航」下;用户在任一市场页都能直达其余市场,不再各叫各的。
  // 2026-12-24 体检整改(G1):「能力管理」(/capability-market,实为 MCP 能力启停管理)
  // 补进市场条 —— 它本身就是市场族的一页,此前只能在 AI 域清单与全部功能目录里找到,
  // 从插件/技能/MCP 商店任一页都跳不过去。词条复用既有 nav.capabilityMarket(五语言齐备)。
  {
    ariaLabelKey: 'marketNavAria',
    items: [
      { href: '/plugins', labelKey: 'pluginMarket' },
      { href: '/ai-skills', labelKey: 'aiSkillLibrary' },
      { href: '/skills/market', labelKey: 'skillMarket' },
      { href: '/mcp-store', labelKey: 'mcpStore' },
      { href: '/capability-market', labelKey: 'capabilityMarket' },
    ],
  },
  // 2026-12-19 页面治理:知识条只留三枚主干(知识库管理 / RAG 知识库 / 知识图谱);
  // 知识卡片、知识星球不在标签条并列,仍由侧栏知识库子清单与全部功能目录可达。
  {
    ariaLabelKey: 'knowledgeNavAria',
    items: [
      { href: '/knowledge-base', labelKey: 'knowledgeBaseManage' },
      { href: '/knowledge-rag', labelKey: 'ragKnowledge' },
      { href: '/knowledge-graph', labelKey: 'knowledgeGraph' },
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
  // 2026-12-19 页面治理:智能体条由 10 枚收至 4 枚主干(智能体 / 子智能体 /
  // 云端智能体 / 超级智能体);工作台、画布、运行时、计划、看板、活动时间线不再并列在
  // 标签条上,仍由 AI 域清单与全部功能目录可达。
  {
    ariaLabelKey: 'agentsNavAria',
    items: [
      { href: '/agents', labelKey: 'agentsNav' },
      { href: '/subagents', labelKey: 'subagentsNav' },
      { href: '/cloud-run', labelKey: 'cloudRunAgents' },
      { href: '/super-agent', labelKey: 'superAgent' },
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
  // 2026-12-18 社区频道收口：/community 布局已挂统一频道页签条(社区/广场/社区问答/学习圈)，
  // 社区导航这条旧二级标签条不再重复渲染。
  // 2026-12-18 资讯频道收口：/news 布局已挂统一频道页签条(行业资讯/AI 情报台/技术文章/
  // 技术博客/AI 世界/公告)，资讯导航与内容导航两族不再重复渲染第二层标签条。
  // 2026-12-24 全站页面体检(G5 第一步：学员线先互通、不搬地址):学习中心 / 学习专题 / 今日复习 /
  // 考试 / 错题本五页此前各走各的，互相之间没有任何顶部导航；单挂一条「学习导航」把学员主线串起来。
  // 词条全部复用既有 nav.*（五语言齐备），不新增 labelKey。
  {
    ariaLabelKey: 'learnNavAria',
    items: [
      { href: '/learn', labelKey: 'learn' },
      { href: '/learn/topic', labelKey: 'learnTopic' },
      { href: '/learn/review', labelKey: 'learnDailyReview' },
      { href: '/exam', labelKey: 'exam' },
      { href: '/exam/wrong-questions', labelKey: 'examWrongQuestions' },
    ],
  },
  // 2026-12-24 全站页面体检(G5 第一步：机构线 AI 教学工具成组):/edu-ai/* 10 个教学工具页此前
  // 只能在侧栏/全部功能里单独找、页间互不相通；挂一条「AI 教学工具导航」页页可达。
  // /edu-ai/tbox 是 adminOnly（IoT 设备），不放进公开族条。
  {
    ariaLabelKey: 'eduAiNavAria',
    items: [
      { href: '/edu-ai/policy', labelKey: 'eduAiPolicy' },
      { href: '/edu-ai/certification', labelKey: 'eduAiCert' },
      { href: '/edu-ai/aigc-tools', labelKey: 'eduAiAigc' },
      { href: '/edu-ai/courses', labelKey: 'eduAiCourses' },
      { href: '/edu-ai/map', labelKey: 'eduAiMap' },
      { href: '/edu-ai/marking', labelKey: 'eduAiMarking' },
      { href: '/edu-ai/video-compose', labelKey: 'eduAiVideo' },
      { href: '/edu-ai/voice', labelKey: 'eduAiVoice' },
      { href: '/edu-ai/outbound', labelKey: 'eduAiOutbound' },
    ],
  },
  // 2026-12-24 全站页面体检(G5 第一步：教育公共服务成组):课程表、我的考勤、学习进度、
  // 教育问答、课程商城、家长端、讲师七页此前各走各的；其中 /edu/edu-management/* 需 edu:manage 权限，
  // 不进公开族条（族条不判权限，放进去普通用户会看到无权页面）；此处只列人人可用的七页。
  {
    ariaLabelKey: 'eduServicesNavAria',
    items: [
      { href: '/edu/schedule', labelKey: 'eduSchedule' },
      { href: '/edu/attendance', labelKey: 'eduMyAttendance' },
      { href: '/edu/progress', labelKey: 'eduProgress' },
      { href: '/edu/qa', labelKey: 'eduQa' },
      { href: '/edu/shop', labelKey: 'eduAiShop' },
      { href: '/edu/parent', labelKey: 'eduParentPortal' },
      { href: '/lecturers', labelKey: 'lecturers' },
    ],
  },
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
      { href: '/commission/plan', labelKey: 'commissionPlan' },
      { href: '/distribution/orders', labelKey: 'distributionOrders' },
      { href: '/distribution/commission', labelKey: 'commissionNav' },
      // 2026-12-17:/assets/withdraw 与 /assets/withdraw/records 归钱包族单主
      // (同 href 挂两族会让两族同时点亮,也违反族表单主约束),分销族不再重复登记。
      { href: '/distribution/referrer', labelKey: 'referrerNav' },
      { href: '/distribution/team', labelKey: 'distributionTeam' },
      { href: '/distribution/company', labelKey: 'companyEntity' },
    ],
  },
  // 2026-12-18 页面治理：原「会员服务导航」与「会员与定价导航」两条并列会员标签条
  // 在 /member 与 /vip、/pricing 之间互不可见、各叫各的「会员」，现合并为一条
  // 「会员与订阅导航」：从任一会员/定价页都能直达概览、权益、订阅、优惠券与定价。
  // 2026-12-24 体检 9.26：/models/pricing 归模型中心 CategoryShell 单主（模型域纵向侧栏已含它），
  // 不再挂进会员族；否则该页会同时出现模型中心侧栏与会员横条两套二级导航，且横条其余模型页不出现。
  {
    ariaLabelKey: 'membershipNavAria',
    items: [
      { href: '/vip', labelKey: 'membershipCenter' },
      { href: '/pricing', labelKey: 'membershipPricing' },
      { href: '/member/coupons', labelKey: 'couponsNav' },
      { href: '/vip/referral', labelKey: 'referralCenter' },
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
      { href: '/assets', labelKey: 'assets' },
      { href: '/purchase?tab=topup', labelKey: 'rechargeNav' },
      { href: '/assets?tab=fiat', labelKey: 'withdrawNav' },
      { href: '/assets/bank-cards', labelKey: 'bankCards' },
    ],
  },
  // 2026-12-24 页面体检 9.21：人力资源六个员工自助页（考勤/请假/工资条/绩效/培训/报销）
  // 此前各自孤立，页内没有任何互跳入口，用户在工资条想查考勤只能退回侧栏重新找。
  // 词条复用既有 nav.hrGroup 与六枚 hrMy*（五语言齐备）；管理端 /admin/hr-* 需 HR 权限，不进公开族条。
  {
    ariaLabelKey: 'hrGroup',
    items: [
      { href: '/hr/my-attendance', labelKey: 'hrMyAttendance' },
      { href: '/hr/my-leave', labelKey: 'hrMyLeave' },
      { href: '/hr/my-payroll', labelKey: 'hrMyPayroll' },
      { href: '/hr/my-perf', labelKey: 'hrMyPerf' },
      { href: '/hr/my-training', labelKey: 'hrMyTraining' },
      { href: '/hr/my-expense', labelKey: 'hrMyExpense' },
    ],
  },
]

/** 语言前缀(app/(main)/en、/ja、/ko、/zh-TW、/zh-CN 是独立目录),匹配前先剥掉 */
const LOCALE_PREFIXES: readonly string[] = UI_LOCALES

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

// 2026-12-24 页面体检 9.19：学习导航（/learn 等）与学员导航（/student/*）是两条独立的族，
// 原先互相没有任何入口，用户从学习中心找不到个人学习记录，从学员中心也回不到选课页。
// 两个入口不进 FAMILIES（防同 href 跨族双主与高亮冲突），作为族条末端的跨族入口渲染。
const FAMILY_CROSS_LINKS: Record<string, { href: string; labelKey: string }> = {
  learnNavAria: { href: '/student', labelKey: 'studentCenter' },
  studentNavAria: { href: '/learn', labelKey: 'learn' },
}

/**
 * 2026-12-20 全站统一：族内顶部切换条复用工作区分类栏基座 CategoryTabBar，
 * 浅灰圆角背景条 + 选中白底小圆角；禁止底部分割线与文字下划线。
 */
export function FamilyNavBar() {
  const pathname = stripLocale(usePathname() ?? '/')
  const tn = useTranslations('nav')
  const hiddenTiers = useNavVisibilityStore((s) => s.hiddenTiers)
  // 资产页自身已有完整页签（资产 / 智汇值 / 真钱账户 / AI 模拟盘 / 充值 / 银行卡），
  // 不再在顶部重复挂第二条钱包导航，避免白占一整行高度。
  if (pathname === '/assets') return null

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

  const crossLink = FAMILY_CROSS_LINKS[family.ariaLabelKey]
  const tabItems = [
    ...visibleItems.map((item) => ({
      key: item.href,
      href: item.href,
      label: tn(item.labelKey),
      active: item.href === activeHref,
    })),
    ...(crossLink
      ? [
          {
            key: `cross:${crossLink.href}`,
            href: crossLink.href,
            label: tn(crossLink.labelKey),
            active: false,
          },
        ]
      : []),
  ]

  return (
    <nav aria-label={tn(family.ariaLabelKey)} className="shrink-0 px-4 pt-4">
      <CategoryTabBar items={tabItems} />
    </nav>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
