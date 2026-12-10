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
    items: [
      { href: '/knowledge', label: '记忆搜索' },
      { href: '/knowledge-base', label: '知识库管理' },
      { href: '/knowledge-rag', label: 'RAG 知识库' },
      { href: '/knowledge-cards', label: '知识卡片' },
      { href: '/knowledge-graph', label: '知识图谱' },
      { href: '/knowledge-planet', label: '知识星球' },
    ],
  },
  {
    ariaLabel: '记忆与上下文导航',
    items: [
      { href: '/memory', label: '记忆库' },
      { href: '/memory-manager', label: '记忆管理' },
      { href: '/context', label: '上下文' },
      { href: '/context-compaction', label: '上下文压缩' },
    ],
  },
  {
    ariaLabel: '工具与连接导航',
    items: [
      { href: '/tools', label: '工具中心' },
      { href: '/web-tools', label: '网页工具' },
      { href: '/connectors', label: '连接器' },
      { href: '/plugins', label: '插件市场' },
      { href: '/mcp-store', label: 'MCP 商店' },
      { href: '/mcp-projects', label: 'MCP 项目' },
    ],
  },
  {
    ariaLabel: '自动化导航',
    items: [
      { href: '/workflows', label: '工作流' },
      { href: '/automations', label: '自动化' },
      { href: '/orchestration', label: '编排' },
      { href: '/hooks', label: '钩子' },
    ],
  },
  {
    ariaLabel: '能力导航',
    items: [
      { href: '/capabilities', label: '能力总览' },
      { href: '/capability-market', label: '能力市场' },
      { href: '/rea-capabilities', label: 'REA 能力' },
      { href: '/feature-center', label: '功能中心' },
    ],
  },
  {
    ariaLabel: '智能体导航',
    items: [
      { href: '/agents', label: '智能体' },
      { href: '/subagents', label: '子智能体' },
      { href: '/cloud-run', label: '云托管 Agent' },
      { href: '/super-agent', label: '超级智能体' },
      { href: '/agent-workbench', label: '工作台' },
      { href: '/agent-canvas', label: '画布' },
      { href: '/agent-runtime', label: '运行时' },
      { href: '/agent-plan', label: '计划' },
      { href: '/agent-kanban', label: '看板' },
      { href: '/agent-timeline', label: '活动时间线' },
      { href: '/agent-step-recorder', label: '步骤记录' },
    ],
  },
  {
    ariaLabel: '团队导航',
    items: [
      { href: '/teams', label: '团队' },
      { href: '/agent-teams', label: '智能体团队' },
      { href: '/team-memory', label: '团队记忆' },
      { href: '/team-knowledge', label: '团队知识库' },
    ],
  },
  {
    ariaLabel: '应用导航',
    items: [
      { href: '/apps', label: '我的应用' },
      { href: '/app-square', label: '生成应用广场' },
    ],
  },
  {
    ariaLabel: '技能导航',
    items: [
      { href: '/ai-skills', label: 'AI 技能库' },
      { href: '/skills/market', label: '技能市场' },
    ],
  },
  {
    ariaLabel: '社区导航',
    items: [
      { href: '/community', label: '社区' },
      { href: '/plaza', label: '广场' },
    ],
  },
  {
    ariaLabel: '资讯导航',
    items: [
      { href: '/news', label: '行业资讯' },
      { href: '/ai-news', label: 'AI 情报台' },
    ],
  },
  {
    ariaLabel: '内容导航',
    items: [
      { href: '/blog', label: '技术博客' },
      { href: '/articles', label: 'AI 技术文章' },
    ],
  },
  {
    ariaLabel: '会员服务导航',
    items: [
      { href: '/member/dashboard', label: '会员概览' },
      { href: '/member/benefits', label: '会员权益' },
      { href: '/member/subscription', label: '订阅管理' },
      { href: '/member/coupons', label: '优惠券' },
      { href: '/member/favorites', label: '我的收藏' },
      { href: '/member/history', label: '浏览历史' },
      { href: '/member/addresses', label: '收货地址' },
      { href: '/member/exam/sign-up', label: '考试报名' },
      { href: '/member/exam/record', label: '考试记录' },
      { href: '/member/settings', label: '会员设置' },
      { href: '/member/feedback', label: '意见反馈' },
      { href: '/member/help', label: '帮助中心' },
    ],
    extraPrefixes: ['/member'],
  },
  {
    ariaLabel: '学员中心导航',
    items: [
      { href: '/student', label: '学员中心' },
      { href: '/student/my-lessons', label: '我的课程' },
      { href: '/student/notes', label: '学习笔记' },
      { href: '/student/wrong-book', label: '错题本' },
      { href: '/student/papers', label: '试卷' },
      { href: '/student/certificates', label: '证书' },
      { href: '/student/my-articles', label: '我的文章' },
      { href: '/student/my-asks', label: '我的问答' },
      { href: '/student/my-circles', label: '我的圈子' },
      { href: '/student/my-comments', label: '我的评论' },
      { href: '/student/my-resources', label: '我的资源' },
      { href: '/student/offline-records', label: '线下记录' },
    ],
  },
  {
    ariaLabel: '个人主页导航',
    items: [
      { href: '/user/profile', label: '个人资料' },
      { href: '/user/articles', label: '我的文章' },
      { href: '/user/ask', label: '我的提问' },
      { href: '/user/circle', label: '我的圈子' },
      { href: '/comments', label: '我的评论' },
      { href: '/user/resource', label: '我的资源' },
      { href: '/following?tab=followers', label: '粉丝' },
      { href: '/following', label: '关注' },
      { href: '/user/learn-record', label: '学习记录' },
      { href: '/user/exam', label: '我的考试' },
      { href: '/settings/login-security', label: '账号安全' },
      { href: '/user/realname', label: '实名认证' },
      { href: '/user/qr-code', label: '我的二维码' },
    ],
  },
  {
    ariaLabel: '发布工作台导航',
    items: [
      { href: '/publish', label: '发布总览' },
      { href: '/publish/new', label: '新建发布' },
      { href: '/publish/workspace', label: '发布工作区' },
      { href: '/publish/ai-draft', label: 'AI 草稿' },
      { href: '/publish/calendar', label: '发布日历' },
      { href: '/publish/history', label: '发布历史' },
      { href: '/publish/analytics', label: '数据分析' },
      { href: '/publish/monitor', label: '发布监控' },
      { href: '/publish/accounts', label: '账号管理' },
      { href: '/publish/account-pool', label: '账号池' },
    ],
  },
  {
    ariaLabel: '分销导航',
    items: [
      { href: '/distribution', label: '分销总览' },
      { href: '/distribution/orders', label: '分销订单' },
      { href: '/distribution/commission', label: '佣金' },
      { href: '/distribution/withdraw', label: '提现' },
      { href: '/distribution/withdraw/records', label: '提现记录' },
      { href: '/distribution/referrer', label: '推荐人' },
      { href: '/distribution/team', label: '分销团队' },
      { href: '/distribution/token', label: '推广码' },
      { href: '/distribution/company', label: '公司主体' },
    ],
  },
  {
    ariaLabel: '模型中心导航',
    items: [
      { href: '/models', label: '模型总览' },
      { href: '/models/channels', label: '渠道' },
      { href: '/models/usage', label: '用量' },
      { href: '/models/eval', label: '测评' },
      { href: '/models/prompts', label: '提示词' },
      { href: '/models/trajectory', label: '调用轨迹' },
      { href: '/models/contact', label: '商务联系' },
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
    items: [
      { href: '/wallet', label: '钱包' },
      { href: '/wallet/recharge', label: '充值' },
      { href: '/wallet/withdraw', label: '提现' },
      { href: '/wallet/withdraw/records', label: '提现记录' },
      { href: '/wallet/bank-cards', label: '银行卡' },
    ],
  },
  {
    ariaLabel: '收件箱导航',
    items: [
      { href: '/messages/notice', label: '站内消息', activePrefix: '/messages' },
      { href: '/notifications', label: '通知中心' },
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

/** 字号/字重走项目档名（2026-12-10 单源收口）：13 号 = text-body-sm，
 *  字重交回 font-semibold / font-medium；原来 inline 裸写 fontSize:13 + fontWeight:600/500 判红门 332。 */
const PILL_BASE: CSSProperties = {
  borderRadius: 999,
  padding: '5px 14px',
  textDecoration: 'none',
  whiteSpace: 'nowrap',
}

const PILL_ACTIVE: CSSProperties = {
  ...PILL_BASE,
  color: '#fff',
  background: 'var(--color-brand-accent-deep, #4A7A96)',
}

const PILL_IDLE: CSSProperties = {
  ...PILL_BASE,
  color: 'var(--color-text-secondary, #66727d)',
  background: 'var(--color-surface-card, #fff)',
  border: '1px solid var(--color-border-light, #e8edf2)',
}

export function FamilyNavBar() {
  const pathname = stripLocale(usePathname() ?? '/')
  const tn = useTranslations('nav')
  const family = findFamily(pathname)
  if (!family) return null
  /** 有 i18n 键且键存在才翻译，否则原样中文（逐族迁移的安全网） */
  const tr = (key: string | undefined, fallback: string) =>
    key && tn.has(key) ? tn(key) : fallback

  return (
    <nav
      aria-label={tr(family.ariaLabelKey, family.ariaLabel)}
      className="flex shrink-0 gap-2 overflow-x-auto border-b border-stroke-subtle bg-shell-panel px-4 py-2"
    >
      {family.items.map((item) => {
        const active = isActive(pathname, item)
        const text = tr(item.labelKey, item.label)
        return active ? (
          <span
            key={item.href}
            aria-current="page"
            className="text-body-sm font-semibold"
            style={PILL_ACTIVE}
          >
            {text}
          </span>
        ) : (
          <Link
            key={item.href}
            href={item.href}
            className="text-body-sm font-medium"
            style={PILL_IDLE}
          >
            {text}
          </Link>
        )
      })}
    </nav>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
