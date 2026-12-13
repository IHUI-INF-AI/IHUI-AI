// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { CSSProperties } from 'react'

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
 * 与页面内已有的二级导航(知识/社区/资讯/应用/技能/定价/内容/收件箱)不重叠:
 * 本表刻意不收录那些族,避免同一条导航出现两遍。
 */
interface FamilyItem {
  href: string
  label: string
  /** i18n 键（nav 命名空间）；缺省用中文 label 原样渲染，逐族迁移不回归 */
  labelKey?: string
  /**
   * 额外的「当前页」判定前缀(仅影响高亮,不影响跳转)。
   * 站内消息是 /messages/:type 动态路由,导航项指向 /messages/notice,
   * 但 /messages/private-letter 也必须把「站内消息」点亮,否则用户不知道自己在哪里。
   */
  activePrefix?: string
}

interface Family {
  /** 无障碍标签 */
  ariaLabel: string
  /** i18n 键（nav 命名空间）；缺省用中文 ariaLabel */
  ariaLabelKey?: string
  items: FamilyItem[]
  /** 额外的前缀(动态路由,如 /messages/:type),参与「是否属于本族」判定,不出现在导航里 */
  extraPrefixes?: string[]
}

const FAMILIES: Family[] = [
  {
    ariaLabel: '知识导航',
    ariaLabelKey: 'knowledgeNavAria',
    items: [
      { href: '/knowledge', label: '记忆搜索', labelKey: 'knowledgeSearch' },
      { href: '/knowledge-base', label: '知识库管理', labelKey: 'knowledgeBaseManage' },
      { href: '/knowledge-rag', label: 'RAG 知识库', labelKey: 'ragKnowledge' },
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
      { href: '/memory-manager', label: '记忆管理', labelKey: 'memoryManage' },
      { href: '/context', label: '上下文', labelKey: 'contextNav' },
      { href: '/context-compaction', label: '上下文压缩', labelKey: 'contextCompaction' },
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
      { href: '/mcp-store', label: 'MCP 商店', labelKey: 'mcpStore' },
      { href: '/mcp-projects', label: 'MCP 项目', labelKey: 'mcpProjects' },
    ],
  },
  {
    ariaLabel: '自动化导航',
    ariaLabelKey: 'automationNavAria',
    items: [
      { href: '/workflows', label: '工作流', labelKey: 'workflowsNav' },
      { href: '/automations', label: '自动化', labelKey: 'automationsNav' },
      { href: '/orchestration', label: '编排', labelKey: 'orchestrationNav' },
      { href: '/hooks', label: '钩子', labelKey: 'hooksNav' },
    ],
  },
  {
    ariaLabel: '能力导航',
    ariaLabelKey: 'capabilityNavAria',
    items: [
      { href: '/capabilities', label: '能力总览', labelKey: 'capabilitiesOverview' },
      { href: '/capability-market', label: '能力市场', labelKey: 'capabilityMarket' },
      { href: '/rea-capabilities', label: 'REA 能力', labelKey: 'reaCapabilities' },
      { href: '/feature-center', label: '功能中心', labelKey: 'featureCenter' },
    ],
  },
  {
    ariaLabel: '智能体导航',
    ariaLabelKey: 'agentsNavAria',
    items: [
      { href: '/agents', label: '智能体', labelKey: 'agentsNav' },
      { href: '/subagents', label: '子智能体', labelKey: 'subagentsNav' },
      { href: '/cloud-run', label: '云托管 Agent', labelKey: 'cloudRunAgents' },
      { href: '/super-agent', label: '超级智能体', labelKey: 'superAgent' },
      { href: '/agent-workbench', label: '工作台', labelKey: 'agentWorkbench' },
      { href: '/agent-canvas', label: '画布', labelKey: 'agentCanvas' },
      { href: '/agent-runtime', label: '运行时', labelKey: 'agentRuntime' },
      { href: '/agent-plan', label: '计划', labelKey: 'agentPlan' },
      { href: '/agent-kanban', label: '看板', labelKey: 'agentKanban' },
      { href: '/agent-timeline', label: '活动时间线', labelKey: 'agentTimeline' },
      { href: '/agent-step-recorder', label: '步骤记录', labelKey: 'agentStepRecorder' },
    ],
  },
  {
    ariaLabel: '团队导航',
    ariaLabelKey: 'teamNavAria',
    items: [
      { href: '/teams', label: '团队', labelKey: 'teamsNav' },
      { href: '/agent-teams', label: '智能体团队', labelKey: 'agentTeams' },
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
  {
    ariaLabel: '社区导航',
    ariaLabelKey: 'communityNavAria',
    items: [
      { href: '/community', label: '社区', labelKey: 'communityNav' },
      { href: '/plaza', label: '广场', labelKey: 'plazaNav' },
    ],
  },
  {
    ariaLabel: '资讯导航',
    ariaLabelKey: 'newsNavAria',
    items: [
      { href: '/news', label: '行业资讯', labelKey: 'industryNews' },
      { href: '/ai-news', label: 'AI 情报台', labelKey: 'aiNewsDesk' },
    ],
  },
  {
    ariaLabel: '内容导航',
    ariaLabelKey: 'contentNavAria',
    items: [
      { href: '/blog', label: '技术博客', labelKey: 'techBlog' },
      { href: '/articles', label: 'AI 技术文章', labelKey: 'aiArticles' },
    ],
  },
  {
    ariaLabel: '会员服务导航',
    ariaLabelKey: 'memberServiceNavAria',
    items: [
      { href: '/member/dashboard', label: '会员概览', labelKey: 'memberDashboard' },
      { href: '/member/benefits', label: '会员权益', labelKey: 'memberBenefits' },
      { href: '/user/subscription', label: '订阅管理', labelKey: 'subscriptionManage' },
      { href: '/member/coupons', label: '优惠券', labelKey: 'couponsNav' },
      { href: '/favorites', label: '我的收藏', labelKey: 'myFavorites' },
      { href: '/member/history', label: '浏览历史', labelKey: 'browseHistory' },
      { href: '/member/addresses', label: '收货地址', labelKey: 'shippingAddresses' },
      { href: '/member/exam/sign-up', label: '考试报名', labelKey: 'examSignup' },
      { href: '/member/exam/record', label: '考试记录', labelKey: 'examRecords' },
    ],
    extraPrefixes: ['/member'],
  },
  {
    ariaLabel: '学员中心导航',
    ariaLabelKey: 'studentNavAria',
    items: [
      { href: '/student', label: '学员中心', labelKey: 'studentCenter' },
      { href: '/student/my-lessons', label: '我的课程', labelKey: 'myLessons' },
      { href: '/student/notes', label: '学习笔记', labelKey: 'studyNotes' },
      { href: '/student/wrong-book', label: '错题本', labelKey: 'wrongQuestionBook' },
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
    ariaLabel: '个人主页导航',
    ariaLabelKey: 'profileNavAria',
    items: [
      { href: '/user/profile', label: '个人资料', labelKey: 'profileNav' },
      { href: '/following?tab=followers', label: '粉丝', labelKey: 'fansNav' },
      { href: '/following', label: '关注', labelKey: 'followingNav' },
      { href: '/settings/login-security', label: '账号安全', labelKey: 'accountSecurity' },
      { href: '/user/realname', label: '实名认证', labelKey: 'realNameVerify' },
      { href: '/user/qr-code', label: '我的二维码', labelKey: 'myQrCode' },
    ],
  },
  {
    ariaLabel: '发布工作台导航',
    ariaLabelKey: 'publishNavAria',
    items: [
      { href: '/publish', label: '发布总览', labelKey: 'publishOverview' },
      { href: '/publish/new', label: '新建发布', labelKey: 'publishNew' },
      { href: '/publish/workspace', label: '发布工作区', labelKey: 'publishWorkspace' },
      { href: '/publish/ai-draft', label: 'AI 草稿', labelKey: 'aiDraft' },
      { href: '/publish/calendar', label: '发布日历', labelKey: 'publishCalendar' },
      { href: '/publish/history', label: '发布历史', labelKey: 'publishHistory' },
      { href: '/publish/analytics', label: '数据分析', labelKey: 'publishAnalytics' },
      { href: '/publish/monitor', label: '发布监控', labelKey: 'publishMonitor' },
      { href: '/publish/accounts', label: '账号管理', labelKey: 'accountManage' },
      { href: '/publish/account-pool', label: '账号池', labelKey: 'accountPool' },
    ],
  },
  {
    ariaLabel: '分销导航',
    ariaLabelKey: 'distributionNavAria',
    items: [
      { href: '/distribution', label: '分销总览', labelKey: 'distributionOverview' },
      { href: '/distribution/orders', label: '分销订单', labelKey: 'distributionOrders' },
      { href: '/distribution/commission', label: '佣金', labelKey: 'commissionNav' },
      { href: '/distribution/withdraw', label: '提现', labelKey: 'withdrawNav' },
      { href: '/distribution/withdraw/records', label: '提现记录', labelKey: 'withdrawRecordsNav' },
      { href: '/distribution/referrer', label: '推荐人', labelKey: 'referrerNav' },
      { href: '/distribution/team', label: '分销团队', labelKey: 'distributionTeam' },
      { href: '/distribution/token', label: '推广码', labelKey: 'promoCode' },
      { href: '/distribution/company', label: '公司主体', labelKey: 'companyEntity' },
    ],
  },
  {
    ariaLabel: '模型中心导航',
    ariaLabelKey: 'modelsNavAria',
    items: [
      { href: '/models', label: '模型总览', labelKey: 'modelsOverview' },
      { href: '/models/channels', label: '渠道', labelKey: 'modelChannels' },
      { href: '/models/usage', label: '用量', labelKey: 'modelUsage' },
      { href: '/models/eval', label: '测评', labelKey: 'modelEval' },
      { href: '/models/prompts', label: '提示词', labelKey: 'modelPrompts' },
      { href: '/models/trajectory', label: '调用轨迹', labelKey: 'modelTrajectory' },
      { href: '/models/contact', label: '商务联系', labelKey: 'businessContact' },
    ],
  },
  {
    ariaLabel: '会员与定价导航',
    ariaLabelKey: 'membershipNavAria',
    items: [
      { href: '/vip', label: '会员中心', labelKey: 'membershipCenter' },
      { href: '/pricing', label: '会员定价', labelKey: 'membershipPricing' },
      { href: '/models-pricing', label: '模型定价', labelKey: 'modelPricingNav' },
      { href: '/vip/referral', label: '推广中心', labelKey: 'referralCenter' },
      { href: '/vip/trader', label: '交易者方案', labelKey: 'traderPlans' },
    ],
  },
  {
    ariaLabel: '钱包导航',
    ariaLabelKey: 'walletNavAria',
    items: [
      { href: '/wallet', label: '钱包', labelKey: 'walletNav' },
      { href: '/wallet/recharge', label: '充值', labelKey: 'rechargeNav' },
      { href: '/wallet/withdraw', label: '提现', labelKey: 'withdrawNav' },
      { href: '/wallet/withdraw/records', label: '提现记录', labelKey: 'withdrawRecordsNav' },
      { href: '/wallet/bank-cards', label: '银行卡', labelKey: 'bankCards' },
    ],
  },
  {
    ariaLabel: '收件箱导航',
    ariaLabelKey: 'inboxNavAria',
    items: [
      {
        href: '/messages/notice',
        label: '站内消息',
        labelKey: 'inboxNav',
        activePrefix: '/messages',
      },
      { href: '/notifications', label: '通知中心', labelKey: 'notificationCenter' },
    ],
    extraPrefixes: ['/messages'],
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
  return pathname === href || pathname.startsWith(`${href}/`)
}

function isActive(pathname: string, item: FamilyItem): boolean {
  return (
    matches(pathname, item.href) ||
    (item.activePrefix ? matches(pathname, item.activePrefix) : false)
  )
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
  const family = findFamily(pathname)
  if (!family) return null
  /** 有 i18n 键且键存在才翻译，否则原样中文（逐族迁移的安全网） */
  const tr = (key: string | undefined, fallback: string) =>
    key && tn.has(key) ? tn(key) : fallback

  /**
   * 2026-12-13：一族里同一时刻只许点亮一个标签。
   * 病灶：`/vip/trader` 既命中 `/vip`（前缀匹配）又命中 `/vip/trader`，
   * 旧写法按「每项各自判 active」⇒ 「会员中心」和「交易者方案」同时带下划线，
   * 用户看不出自己在哪一页（实测 /vip/trader 截图两项同时高亮）。
   * 改为整族先选出**最长匹配前缀**那一项，其余一律按未选中渲染。
   */
  const activeHref = family.items
    .filter((item) => isActive(pathname, item))
    .reduce<string | null>(
      (best, item) => (best === null || item.href.length > best.length ? item.href : best),
      null,
    )

  return (
    <nav
      aria-label={tr(family.ariaLabelKey, family.ariaLabel)}
      className="flex shrink-0 overflow-x-auto border-b border-stroke-subtle bg-shell-panel px-4 py-2"
    >
      {/* 2026-12-13 二次定档：去掉「一层描边容器 + 段内圆角底」的分段控件形态，
          （那版在 34px 条上仍被读成胶囊）；改成一排纯文字标签，选中项只留底部指示线。
          容器只保留整条导航的下边界（结构性收口，不是分隔线）。 */}
      <div className="inline-flex items-center gap-1">
        {family.items.map((item) => {
          const active = item.href === activeHref
          const text = tr(item.labelKey, item.label)
          return active ? (
            <span
              key={item.href}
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
