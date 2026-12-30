// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 集中式 path → 标签规格映射单一事实来源。
 *
 * 用途:TagsView 渲染时根据 tag.path + 当前 locale 实时派生标签标题,
 * 取代"store 中存 title 字符串"的旧设计 — 语言切换后已存在标签自动重译。
 *
 * 复用现有导航定义,不重复维护:
 * - FLAT_NAV_ITEMS(主侧边栏) → ns='nav'
 * - ADMIN_NAV_GROUPS(后台分组表) → ns='nav'
 * - EXTRA_PATH_LABELS       → 未在侧边栏/AdminNav 的 271 条独立页面路由(2026-09-03 深度审计补齐)
 *
 * 匹配策略:精确匹配优先,未命中则按最长前缀匹配回退。
 * 兜底:TagsView 走 deriveTitle 把 kebab-case 转 Title Case(单语言英文标题)。
 */

import { FLAT_NAV_ITEMS } from '@/components/sidebar'
import { ADMIN_NAV_GROUPS } from '@/components/layout/admin-nav-groups'
import { ADMIN_WORKSPACE_TABS } from '@/components/layout/admin-workspace-tabs-data'

interface PathLabelSpec {
  /** 翻译命名空间(对应 messages/*.json 的顶层 key,如 'nav'/'admin'/'about') */
  ns: string
  /** 该命名空间下的翻译键 */
  key: string
}

interface PathLabelEntry {
  href: string
  spec: PathLabelSpec
}

/**
 * i18n 路由前缀列表(2026-08-12 立,用户反馈"标签栏卡片文本没做好 i18n")。
 *
 * 背景:Next.js 顶层独立 SEO 路由使用 `/en/...` 前缀(app/en/),
 * (main) 路由组下用 `/ko/`、`/ja/`、`/zh-TW/` 区分语言版 use-cases。
 * usePathname() 会原样返回这些前缀,直接送进 resolvePathLabelSpec 找不到 spec,
 * 走 deriveTitle 兜底成英文 Title Case,在中文/日文/韩文环境下视觉违和。
 *
 * 根治:resolvePathLabelSpec 入口先调用 stripI18nPrefix 剥离前缀,再走精确/前缀匹配。
 * 同步:i18n 路由目录或 (main)/<locale>/ 新增语言前缀时,必须在此处同步追加;
 * 与 i18n/request.ts LOCALES 保持语义一致(那里列了全部 5 语言,这里仅列实际有路由目录的)。
 */
const I18N_PATH_PREFIXES: readonly string[] = ['en', 'ko', 'ja', 'zh-TW', 'zh-CN']

/**
 * 剥离 pathname 起始的 i18n 路由前缀。
 * - `/en/docs` → `/docs`
 * - `/ko/use-cases/ai-translation` → `/use-cases/ai-translation`
 * - `/docs` → `/docs`(不变)
 * - `/` → `/`(不变)
 */
function stripI18nPrefix(pathname: string): string {
  if (!pathname) return pathname
  const segs = pathname.split('/').filter(Boolean)
  if (segs.length === 0) return pathname
  if (I18N_PATH_PREFIXES.includes(segs[0]!)) {
    return '/' + segs.slice(1).join('/')
  }
  return pathname
}

/** 去掉路径末尾多余斜杠（根路径保留 `/`），避免 `/status/` 与 `/status` 被当成两个标签或漏掉查询态规格。 */
function normalizePathname(pathname: string): string {
  if (!pathname) return pathname
  const trimmed = pathname.replace(/\/+$/, '')
  return trimmed || '/'
}

/** 带查询参数的页面身份：同一 path 的不同查询态可能是完全不同的页面（如 /following?tab=followers 是「粉丝」）。 */
interface QueryPathLabelEntry {
  path: string
  query: Record<string, string>
  spec: PathLabelSpec
}

/**
 * 复用导航清单里的带 ? 入口作为查询态标签规格唯一来源，避免手写第二份映射。
 * 例：sidebar 的 { href: '/following?tab=followers', labelKey: 'userFans' } →
 * 打开 /following?tab=followers 时标签显示「粉丝」，而 /following 仍是「关注」。
 */
const QUERY_PATH_LABEL_ENTRIES: QueryPathLabelEntry[] = []

function splitQueryHref(href: string): { path: string; query: Record<string, string> } | null {
  const queryIndex = href.indexOf('?')
  if (queryIndex < 0) return null
  const path = href.slice(0, queryIndex)
  const query: Record<string, string> = {}
  new URLSearchParams(href.slice(queryIndex + 1)).forEach((value, key) => {
    query[key] = value
  })
  return Object.keys(query).length > 0 ? { path, query } : null
}

function registerQueryNavEntry(href: string, spec: PathLabelSpec): boolean {
  const parsed = splitQueryHref(href)
  if (!parsed) return false
  const exists = QUERY_PATH_LABEL_ENTRIES.some(
    (entry) =>
      entry.path === parsed.path &&
      entry.spec.ns === spec.ns &&
      entry.spec.key === spec.key &&
      Object.entries(parsed.query).every(([key, value]) => entry.query[key] === value) &&
      Object.keys(entry.query).length === Object.keys(parsed.query).length,
  )
  if (!exists) QUERY_PATH_LABEL_ENTRIES.push({ ...parsed, spec })
  return true
}

/** 主侧边栏路由 → ns='nav',key=labelKey
 *
 * 2026-12-07:排除 `adminOnly` 项。统一侧栏把部分 admin 路由也塞进 FLAT_NAV_ITEMS,
 * 它们排在 ADMIN_ENTRIES 之前会用 `dashboard` 等占位键遮蔽真正的 admin 标签
 * (如 /admin/system/login-logs 被显示成「仪表盘」)。admin 路由统一由 ADMIN_ENTRIES 负责。
 * 带 ? 的入口不进 path 表，转登记到 QUERY_PATH_LABEL_ENTRIES 按 pathname + query 精确匹配。
 */
const NAV_ENTRIES: PathLabelEntry[] = (() => {
  const entries: PathLabelEntry[] = []
  for (const item of FLAT_NAV_ITEMS) {
    if (item.adminOnly) continue
    const spec: PathLabelSpec = { ns: 'nav', key: item.labelKey }
    if (registerQueryNavEntry(item.href, spec)) continue
    entries.push({ href: item.href, spec })
  }
  return entries
})()

/**
 * 后台导航路由 → ns='nav',key=labelKey(单一来源 = ADMIN_NAV_GROUPS 分组表)
 *
 * 2026-10-19 修复:原先写的是 ns='admin'。而 labelKey 是**nav 命名空间**的键
 * (全是 'nav.xxx' 前缀),`admin` 命名空间下只有 12 个字符串叶子且不含 dashboard/users
 * —— 于是 138 条 admin 路由里 135 条在 TagsView 上显示成英文兜底(deriveTitle)或**裸键名 `admin.users`**。
 *
 * 所有展示名统一走 i18n spec(五语言词条),不再使用中文硬编码旁路。
 */
const ADMIN_ENTRIES: PathLabelEntry[] = (() => {
  const entries: PathLabelEntry[] = []
  const seen = new Set<string>()
  // 旧扁平表 ADMIN_NAV 已并入分组表并删除,后台路由只认这一份来源。
  for (const group of ADMIN_NAV_GROUPS) {
    for (const item of group.items) {
      const spec: PathLabelSpec = { ns: 'nav', key: item.labelKey }
      if (registerQueryNavEntry(item.href, spec)) continue
      if (seen.has(item.href)) continue
      seen.add(item.href)
      entries.push({ href: item.href, spec })
    }
  }
  // 侧栏管理域还有几枚直接写在 ADMIN_ITEMS 的静态页(数据统计、成员、AI 学院等),
  // 两张后台表都不含它们;不补的话标签栏会掉进 /admin 前缀或英文兜底。
  for (const item of FLAT_NAV_ITEMS) {
    if (!item.adminOnly) continue
    const spec: PathLabelSpec = { ns: 'nav', key: item.labelKey }
    if (registerQueryNavEntry(item.href, spec)) continue
    if (seen.has(item.href)) continue
    seen.add(item.href)
    entries.push({ href: item.href, spec })
  }
  return entries
})()

/**
 * 未在侧边栏中暴露但用户可能通过 URL 直接访问的独立页面路由。
 * 这些路由的标签规格走对应独立页面命名空间,确保标题正确翻译。
 *
 * 2026-07-28 自动扩展 86 条:基于 Next.js 路由扫描 + zh-CN.json 已有 key 匹配。
 * 用户反馈"标签栏卡片文本没做好 i18n",补全直接 URL 访问页面的翻译规格。
 */
const EXTRA_PATH_LABELS: PathLabelEntry[] = [
  // ===== 原有 21 条独立页面路由 =====
  // 2026-11-28:总管工作区(智能体 / 待你确认)不再是侧栏的一级「控制台页」,
  // 但顶栏标签仍要有中文名,不能退化成路由段 "Master"。
  { href: '/master', spec: { ns: 'aiChat', key: 'masterTitle' } },
  { href: '/remote', spec: { ns: 'remoteUi', key: 'title' } },
  { href: '/master/approvals', spec: { ns: 'masterApprovals', key: 'title' } },
  { href: '/about', spec: { ns: 'nav', key: 'about' } },
  { href: '/business-card', spec: { ns: 'nav', key: 'businessCard' } },
  { href: '/support', spec: { ns: 'nav', key: 'support' } },
  { href: '/ai-generation', spec: { ns: 'nav', key: 'aiGeneration' } },
  { href: '/drama', spec: { ns: 'nav', key: 'drama' } },
  { href: '/image-gen', spec: { ns: 'nav', key: 'imageGen' } },
  { href: '/contact', spec: { ns: 'nav', key: 'contact' } },
  { href: '/company/capabilities', spec: { ns: 'companyPage', key: 'allCompanyCapabilities' } },
  { href: '/mcp-projects', spec: { ns: 'nav', key: 'mcpProjects' } },
  { href: '/recruitment', spec: { ns: 'nav', key: 'recruitment' } },
  // 2026-08-01 立:AI 生涯指导页(家长填表 → AI 生成孩子学情分析报告)
  // 之前未注册,TagsView 走 deriveTitle 把 /ai-career 转 "Ai Career",i18n 缺失
  // AI 健康板块(2026-12-20 立):3D 全身解剖点选 + 健康智能体 + 健康指标跟踪

  // ===== 2026-07-31 修订:/chat 标签显示「首页」对齐主工作区内容 =====
  // 背景:/chat 路由本身只是 AISidePanel 的快捷入口,page.tsx 自 2026-12-07 起
  // 复用 /dashboard 的真实工作台(此前复用营销首页 /home)。原 spec 走 aiChat.title="AI任务",
  // 导致刷新 /chat?conversationId=xxx 时主工作区显示首页内容但标签显示"AI任务",
  // 用户反馈"AI任务这种东西不应该存在啊 ai任务不是在左侧任务列表里吗
  // 还有在ai对话框中就解决了啊"。
  // 解决:/chat 标签改用 nav.home="首页",与主工作区渲染的工作台内容视觉一致。
  // AI 任务的实际入口仍是左侧 SidebarChatHistory + 右侧 AISidePanel,标签栏不再
  // 重复出现"AI任务"概念。
  // /chat/history 已通过 NAV_ENTRIES(nav.chatHistory="对话历史")注册,此处不重复。
  // /chat/templates /chat/settings /chat/share/[id] 保留原 aiChat spec(独立功能页)。
  { href: '/chat', spec: { ns: 'nav', key: 'home' } },
  { href: '/chat/share/[id]', spec: { ns: 'aiChat', key: 'shareConversation' } },

  // ===== 2026-07-28 自动扩展(用户反馈"标签栏卡片文本没做好 i18n")=====
  // admin 子路由 - 走 admin 命名空间已有 key
  { href: '/admin/demand-square/[id]', spec: { ns: 'admin', key: 'demandSquare.title' } },
  { href: '/admin/distribution/orders', spec: { ns: 'admin', key: 'ordersPage.title' } },
  { href: '/admin/edu/class/members', spec: { ns: 'admin', key: 'eduClassMembers.title' } },
  { href: '/admin/refund/[id]', spec: { ns: 'admin', key: 'refund.title' } },
  { href: '/admin/saas/[slug]', spec: { ns: 'admin', key: 'saas.title' } },
  { href: '/admin/schedule/logs', spec: { ns: 'tagsview', key: 'titles.scheduleLogs' } },
  // 其他独立页面
  { href: '/news/ai-world/[id]', spec: { ns: 'tagsview', key: 'titles.newsAiWorldDetail' } },
  { href: '/news/articles/[id]', spec: { ns: 'tagsview', key: 'titles.articleDetail' } },
  { href: '/news/articles/edit', spec: { ns: 'articles', key: 'editTitle' } },
  { href: '/news/articles/hot', spec: { ns: 'articles', key: 'hotTitle' } },
  { href: '/news/blog/[slug]', spec: { ns: 'tagsview', key: 'titles.blogDetail' } },
  { href: '/certificate/download', spec: { ns: 'tagsview', key: 'titles.certificateDownload' } },
  { href: '/community/circles/post', spec: { ns: 'circlePostPage', key: 'cardTitle' } },
  { href: '/distribution/commission', spec: { ns: 'distribution', key: 'commissionTitle' } },
  { href: '/distribution/team', spec: { ns: 'distribution', key: 'teamTitle' } },
  {
    href: '/distribution/team/[id]',
    spec: { ns: 'tagsview', key: 'titles.distributionTeamDetail' },
  },
  { href: '/docs', spec: { ns: 'nav', key: 'docs' } },
  { href: '/edu', spec: { ns: 'eduHub', key: 'title' } },
  { href: '/feature-center/agents', spec: { ns: 'featureCenter.agents', key: 'title' } },
  { href: '/hr', spec: { ns: 'hrHub', key: 'title' } },
  { href: '/knowledge-rag/[id]/chunks', spec: { ns: 'knowledgeRag', key: 'chunks.title' } },
  { href: '/knowledge-rag/manage', spec: { ns: 'knowledgeRag', key: 'manage.title' } },
  { href: '/wiki', spec: { ns: 'nav', key: 'knowledgeBase' } },
  { href: '/learn/topic/[id]', spec: { ns: 'tagsview', key: 'titles.learnTopicDetail' } },
  { href: '/member', spec: { ns: 'tagsview', key: 'titles.memberCenter' } },
  { href: '/oauth/authorize', spec: { ns: 'oauth', key: 'authorizeTitle' } },
  { href: '/plugins', spec: { ns: 'plugins', key: 'title' } },
  { href: '/publish', spec: { ns: 'publish', key: 'title' } },
  { href: '/publish/accounts', spec: { ns: 'publish', key: 'accounts.title' } },
  { href: '/publish/analytics', spec: { ns: 'tagsview', key: 'titles.publishAnalytics' } },
  { href: '/publish/calendar', spec: { ns: 'publish', key: 'calendar.title' } },
  { href: '/publish/new', spec: { ns: 'publish', key: 'new.title' } },
  { href: '/settings/authorizations', spec: { ns: 'settings', key: 'authorizationsTitle' } },
  { href: '/settings/data-rights', spec: { ns: 'settings', key: 'dataRightsTitle' } },
  { href: '/settings/icp-record', spec: { ns: 'settings', key: 'icpRecordTitle' } },
  { href: '/settings/model-record', spec: { ns: 'settings', key: 'modelRecordTitle' } },
  { href: '/settings/security-log', spec: { ns: 'settings', key: 'securityLogTitle' } },
  { href: '/skills/market', spec: { ns: 'skills', key: 'market.title' } },
  { href: '/sso/redirect', spec: { ns: 'sso', key: 'redirect.title' } },
  { href: '/sso/register', spec: { ns: 'sso', key: 'registerTitle' } },
  { href: '/learn/me/certificates', spec: { ns: 'student', key: 'certificates' } },
  { href: '/vip/details', spec: { ns: 'vip', key: 'details' } },
  { href: '/workspace/permissions', spec: { ns: 'workspace', key: 'permissionsPage.title' } },
  { href: '/activities/[slug]', spec: { ns: 'tagsview', key: 'titles.activityDetail' } },
  { href: '/admin/crew/[id]', spec: { ns: 'admin', key: 'title' } },
  { href: '/admin/distribution/rules', spec: { ns: 'distribution', key: 'adminRules.pageTitle' } },
  {
    href: '/admin/distribution/settlements',
    spec: { ns: 'admin', key: 'distributionSettlementsPage.title' },
  },
  {
    href: '/admin/i18n-dashboard/missing',
    spec: { ns: 'admin', key: 'i18nDashboard.missingTitle' },
  },
  { href: '/admin/member/companies', spec: { ns: 'admin', key: 'member.companiesTitle' } },
  {
    href: '/admin/member/company-types',
    spec: { ns: 'tagsview', key: 'titles.memberCompanyTypes' },
  },
  { href: '/admin/member/departments', spec: { ns: 'admin', key: 'userDeptPage.title' } },
  { href: '/admin/member/unaudited', spec: { ns: 'admin', key: 'unauditedPage.title' } },
  { href: '/admin/members/levels', spec: { ns: 'admin', key: 'membersLevels.title' } },
  { href: '/admin/point/records', spec: { ns: 'adminWorkspace', key: 'pointRecords' } },
  { href: '/admin/point/rules', spec: { ns: 'adminWorkspace', key: 'pointRules' } },
  { href: '/admin/relay/overview', spec: { ns: 'admin', key: 'relayOverviewPage.title' } },
  { href: '/admin/resources/categories', spec: { ns: 'admin', key: 'resources.categoriesTitle' } },
  {
    href: '/admin/resources/product-categories',
    spec: { ns: 'admin', key: 'resources.categoryTreeTitle' },
  },
  { href: '/admin/theme/edit/[id]', spec: { ns: 'admin', key: 'themeEdit' } },
  { href: '/admin/unauthorized', spec: { ns: 'admin', key: 'unauthorized' } },
  { href: '/agent-plan', spec: { ns: 'agentPlan', key: 'title' } },
  { href: '/agent-runtime', spec: { ns: 'agentRuntime', key: 'title' } },
  { href: '/agents/[id]', spec: { ns: 'tagsview', key: 'titles.agentDetail' } },
  { href: '/agents/categories/[id]', spec: { ns: 'agentsCategoriesPage', key: 'agentsTitle' } },
  { href: '/agents/create', spec: { ns: 'tagsview', key: 'titles.agentCreate' } },
  { href: '/agents/edit/[id]', spec: { ns: 'tagsview', key: 'titles.agentEdit' } },
  { href: '/agents/my', spec: { ns: 'agentsMyPage', key: 'title' } },
  { href: '/agreement/[type]', spec: { ns: 'agreement', key: 'title' } },
  { href: '/news/ai-news', spec: { ns: 'aiNews', key: 'title' } },
  { href: '/ai-skills', spec: { ns: 'aiSkills', key: 'title' } },
  { href: '/ai-skills/[id]', spec: { ns: 'aiSkills', key: 'detail' } },
  { href: '/news/ai-world/edit/[id]', spec: { ns: 'aiWorldEditPage', key: 'title' } },
  { href: '/news/ai-world/share/[id]', spec: { ns: 'aiWorldSharePage', key: 'title' } },
  { href: '/news/announcements/[id]', spec: { ns: 'tagsview', key: 'titles.announcementDetail' } },
  { href: '/apple/callback', spec: { ns: 'apple', key: 'callback' } },
  { href: '/community/asks/[id]', spec: { ns: 'asks', key: 'detail' } },
  { href: '/community/asks/edit', spec: { ns: 'asksEditFormPage', key: 'publishTitle' } },
  { href: '/community/asks/edit/[id]', spec: { ns: 'asksEditFormPage', key: 'editTitle' } },
  { href: '/business-license', spec: { ns: 'businessLicense', key: 'title' } },
  { href: '/callback', spec: { ns: 'common', key: 'callback' } },
  { href: '/certificate/[id]', spec: { ns: 'certificate', key: 'title' } },
  { href: '/community/circles/[id]', spec: { ns: 'circles', key: 'detail' } },
  { href: '/compare', spec: { ns: 'compare', key: 'title' } },
  { href: '/compare/ihui-vs-autogen', spec: { ns: 'tagsview', key: 'titles.compareVsAutogen' } },
  { href: '/compare/ihui-vs-bolt-new', spec: { ns: 'tagsview', key: 'titles.compareVsBoltNew' } },
  {
    href: '/compare/ihui-vs-claude-code',
    spec: { ns: 'tagsview', key: 'titles.compareVsClaudeCode' },
  },
  {
    href: '/compare/ihui-vs-copilot-studio',
    spec: { ns: 'tagsview', key: 'titles.compareVsCopilotStudio' },
  },
  { href: '/compare/ihui-vs-crewai', spec: { ns: 'tagsview', key: 'titles.compareVsCrewai' } },
  { href: '/compare/ihui-vs-cursor', spec: { ns: 'tagsview', key: 'titles.compareVsCursor' } },
  {
    href: '/compare/ihui-vs-deepseek-platform',
    spec: { ns: 'tagsview', key: 'titles.compareVsDeepseekPlatform' },
  },
  { href: '/compare/ihui-vs-devin', spec: { ns: 'tagsview', key: 'titles.compareVsDevin' } },
  { href: '/compare/ihui-vs-dify', spec: { ns: 'tagsview', key: 'titles.compareVsDify' } },
  { href: '/compare/ihui-vs-doubao', spec: { ns: 'tagsview', key: 'titles.compareVsDoubao' } },
  { href: '/compare/ihui-vs-ernie', spec: { ns: 'tagsview', key: 'titles.compareVsErnie' } },
  { href: '/compare/ihui-vs-fastgpt', spec: { ns: 'tagsview', key: 'titles.compareVsFastgpt' } },
  { href: '/compare/ihui-vs-flowise', spec: { ns: 'tagsview', key: 'titles.compareVsFlowise' } },
  {
    href: '/compare/ihui-vs-github-copilot',
    spec: { ns: 'tagsview', key: 'titles.compareVsGithubCopilot' },
  },
  {
    href: '/compare/ihui-vs-kimi-platform',
    spec: { ns: 'tagsview', key: 'titles.compareVsKimiPlatform' },
  },
  {
    href: '/compare/ihui-vs-langchain',
    spec: { ns: 'tagsview', key: 'titles.compareVsLangchain' },
  },
  {
    href: '/compare/ihui-vs-llamaindex',
    spec: { ns: 'tagsview', key: 'titles.compareVsLlamaindex' },
  },
  { href: '/compare/ihui-vs-lovable', spec: { ns: 'tagsview', key: 'titles.compareVsLovable' } },
  { href: '/compare/ihui-vs-make', spec: { ns: 'tagsview', key: 'titles.compareVsMake' } },
  { href: '/compare/ihui-vs-manus', spec: { ns: 'tagsview', key: 'titles.compareVsManus' } },
  { href: '/compare/ihui-vs-minimax', spec: { ns: 'tagsview', key: 'titles.compareVsMinimax' } },
  {
    href: '/compare/ihui-vs-openai-agent',
    spec: { ns: 'tagsview', key: 'titles.compareVsOpenaiAgent' },
  },
  {
    href: '/compare/ihui-vs-qwen-platform',
    spec: { ns: 'tagsview', key: 'titles.compareVsQwenPlatform' },
  },
  {
    href: '/compare/ihui-vs-relevance-ai',
    spec: { ns: 'tagsview', key: 'titles.compareVsRelevanceAi' },
  },
  {
    href: '/compare/ihui-vs-replit-agent',
    spec: { ns: 'tagsview', key: 'titles.compareVsReplitAgent' },
  },
  { href: '/compare/ihui-vs-spark', spec: { ns: 'tagsview', key: 'titles.compareVsSpark' } },
  { href: '/compare/ihui-vs-stack-ai', spec: { ns: 'tagsview', key: 'titles.compareVsStackAi' } },
  { href: '/compare/ihui-vs-typebot', spec: { ns: 'tagsview', key: 'titles.compareVsTypebot' } },
  { href: '/compare/ihui-vs-v0-dev', spec: { ns: 'tagsview', key: 'titles.compareVsV0Dev' } },
  {
    href: '/compare/ihui-vs-voiceflow',
    spec: { ns: 'tagsview', key: 'titles.compareVsVoiceflow' },
  },
  { href: '/compare/ihui-vs-windsurf', spec: { ns: 'tagsview', key: 'titles.compareVsWindsurf' } },
  { href: '/compare/ihui-vs-wordware', spec: { ns: 'tagsview', key: 'titles.compareVsWordware' } },
  { href: '/compare/ihui-vs-zapier-ai', spec: { ns: 'tagsview', key: 'titles.compareVsZapierAi' } },
  { href: '/compare/ihui-vs-zhipu', spec: { ns: 'tagsview', key: 'titles.compareVsZhipu' } },
  { href: '/connectors', spec: { ns: 'connectors', key: 'title' } },
  { href: '/context/compression', spec: { ns: 'context', key: 'compression' } },
  { href: '/context/mentions', spec: { ns: 'context', key: 'mentions' } },
  { href: '/context/visualization', spec: { ns: 'context', key: 'visualization' } },
  { href: '/design', spec: { ns: 'design', key: 'title' } },
  { href: '/developers', spec: { ns: 'developers', key: 'title' } },
  { href: '/distribution/company', spec: { ns: 'nav', key: 'companyEntity' } },
  { href: '/distribution/orders', spec: { ns: 'distribution', key: 'commissionOrders' } },
  { href: '/distribution/referrer', spec: { ns: 'referrer', key: 'title' } },
  { href: '/download/[platform]', spec: { ns: 'download', key: 'title' } },
  { href: '/enterprise/inquiry', spec: { ns: 'enterprise', key: 'inquiry' } },
  { href: '/exam/[id]', spec: { ns: 'exam', key: 'title' } },
  { href: '/exam/[id]/result', spec: { ns: 'tagsview', key: 'titles.examResult' } },
  { href: '/faq', spec: { ns: 'nav', key: 'faq' } },
  { href: '/feature-center', spec: { ns: 'nav', key: 'featureCenter' } },
  { href: '/feature-center/apis', spec: { ns: 'featureCenter.apis', key: 'title' } },
  { href: '/feature-center/sdks', spec: { ns: 'featureCenter.sdks', key: 'title' } },
  { href: '/feedback/[id]', spec: { ns: 'comments', key: 'title' } },
  { href: '/forbidden', spec: { ns: 'common', key: 'forbidden' } },
  { href: '/forgot-password', spec: { ns: 'common', key: 'forgotPassword' } },
  { href: '/google/callback', spec: { ns: 'google', key: 'callback' } },
  { href: '/help/[slug]', spec: { ns: 'tagsview', key: 'titles.helpDetail' } },
  { href: '/hooks', spec: { ns: 'hooks', key: 'title' } },
  { href: '/knowledge-base/[id]', spec: { ns: 'knowledgeRag', key: 'detail.title' } },
  { href: '/knowledge-base/edit/[id]', spec: { ns: 'knowledgeRag', key: 'edit' } },
  { href: '/knowledge-rag/[id]', spec: { ns: 'tagsview', key: 'titles.knowledgeRagDetail' } },
  { href: '/learn/[id]', spec: { ns: 'tagsview', key: 'titles.learnDetail' } },
  { href: '/learn/[id]/homework', spec: { ns: 'learnHomeworkPage', key: 'title' } },
  { href: '/learn/[id]/rate', spec: { ns: 'learnRatePage', key: 'title' } },
  { href: '/learn/buyconfirm', spec: { ns: 'learn', key: 'buyConfirm' } },
  { href: '/learn/payment/confirm', spec: { ns: 'learn', key: 'paymentConfirm' } },
  { href: '/lecturers/[id]', spec: { ns: 'tagsview', key: 'titles.lecturerDetail' } },
  {
    href: '/legal/service-specific-terms',
    spec: { ns: 'legal.serviceSpecificTerms', key: 'title' },
  },
  { href: '/legal/supported-regions', spec: { ns: 'legal.supportedRegions', key: 'title' } },
  { href: '/legal/terms', spec: { ns: 'legal.terms', key: 'title' } },
  { href: '/legal/usage-policy', spec: { ns: 'legal.usagePolicy', key: 'title' } },
  { href: '/live/[id]', spec: { ns: 'live', key: 'title' } },
  { href: '/live/[id]/play', spec: { ns: 'tagsview', key: 'titles.livePlay' } },
  { href: '/live/host', spec: { ns: 'liveHost', key: 'title' } },
  { href: '/login', spec: { ns: 'common', key: 'login' } },
  { href: '/mcp-store', spec: { ns: 'mcpStore', key: 'title' } },
  { href: '/memory/[id]', spec: { ns: 'tagsview', key: 'titles.memoryDetail' } },
  { href: '/memory/new', spec: { ns: 'memory', key: 'new' } },
  { href: '/memory/scope/[scope]', spec: { ns: 'tagsview', key: 'titles.memoryScope' } },
  { href: '/models/pricing', spec: { ns: 'models', key: 'pricing' } },
  { href: '/news/[id]', spec: { ns: 'news', key: 'detailTitle' } },
  { href: '/news/category/[id]', spec: { ns: 'tagsview', key: 'titles.newsCategory' } },
  { href: '/orders/[id]', spec: { ns: 'tagsview', key: 'titles.orderDetail' } },
  { href: '/plan/[id]', spec: { ns: 'plan', key: 'detail' } },
  { href: '/plan/new', spec: { ns: 'plan', key: 'new' } },
  { href: '/community/plaza/new', spec: { ns: 'plazaNew', key: 'title' } },
  { href: '/community/circles/create', spec: { ns: 'circleCreate', key: 'title' } },
  // 2026-12-13 删除:旧 /share 根页与 /publish 根页均已被真实页面替代,不再留标签项。
  { href: '/ranking', spec: { ns: 'ranking', key: 'title' } },
  { href: '/refund/[id]', spec: { ns: 'refundDetailPage', key: 'title' } },
  { href: '/resources/[id]', spec: { ns: 'resources', key: 'detailContent' } },
  { href: '/resources/affiliates', spec: { ns: 'affiliates', key: 'heroTitle' } },
  { href: '/resources/edit', spec: { ns: 'resources', key: 'edit' } },
  { href: '/search', spec: { ns: 'search', key: 'q' } },
  { href: '/settings/account-deletion', spec: { ns: 'settings', key: 'accountDeletionTitle' } },
  { href: '/settings/api-keys', spec: { ns: 'settings', key: 'apiKeysNavTitle' } },
  {
    href: '/settings/connected-accounts',
    spec: { ns: 'settings', key: 'connectedAccountsTitle' },
  },
  { href: '/settings/data-export', spec: { ns: 'settings', key: 'dataExportTitle' } },
  { href: '/settings/gateway', spec: { ns: 'settings.gateway', key: 'title' } },
  { href: '/settings/llm', spec: { ns: 'settings', key: 'llmConfigsTitle' } },
  { href: '/settings/notifications', spec: { ns: 'settings', key: 'notificationsTitle' } },
  { href: '/settings/preferences', spec: { ns: 'settings', key: 'preferencesTitle' } },
  { href: '/settings/privacy', spec: { ns: 'settings', key: 'privacyTitle' } },
  // 2026-12-13 删除:旧 /share 根页只是 redirect('/'),不再保留标签项。
  // 2026-12-17 删除:/share/[code] 重复分享页已合并到 /h5/share/[code]（旧地址 404）。
  // 2026-12-23 删除:/skills/market 已在前面注册为 skills.market.title(技能市场)，此处重复且误指向技能管理。
  { href: '/spec/[id]', spec: { ns: 'spec', key: 'detail' } },
  { href: '/spec/generate', spec: { ns: 'spec', key: 'generate' } },
  { href: '/spec/templates', spec: { ns: 'spec', key: 'templates' } },
  { href: '/sso/[provider]', spec: { ns: 'tagsview', key: 'titles.providerLoginRedirect' } },
  { href: '/sso/auth', spec: { ns: 'tagsview', key: 'titles.ssoAuthorize' } },
  { href: '/sso/dingtalk', spec: { ns: 'tagsview', key: 'titles.dingtalkLogin' } },
  { href: '/sso/login', spec: { ns: 'sso', key: 'title' } },
  { href: '/sso/mobile-auth', spec: { ns: 'sso.mobileAuth', key: 'title' } },
  { href: '/sso/wecom', spec: { ns: 'tagsview', key: 'titles.wecomLogin' } },
  { href: '/status', spec: { ns: 'tagsview', key: 'titles.systemStatus' } },
  { href: '/learn/me/my-articles', spec: { ns: 'myArticles', key: 'title' } },
  { href: '/learn/me/offline-records', spec: { ns: 'offlineRecords', key: 'title' } },
  { href: '/learn/me/papers', spec: { ns: 'nav', key: 'examPapers' } },
  { href: '/subagents/detail', spec: { ns: 'subagents', key: 'detail' } },
  { href: '/subagents/dispatch', spec: { ns: 'subagents', key: 'dispatch' } },
  { href: '/subagents/topology', spec: { ns: 'subagents', key: 'topology' } },
  { href: '/tags/[slug]', spec: { ns: 'tagsview', key: 'titles.tagCenter' } },
  { href: '/teams/[id]', spec: { ns: 'tagsview', key: 'titles.teamDetail' } },
  { href: '/tools', spec: { ns: 'common.tools', key: 'title' } },
  { href: '/tools/pdf/merge', spec: { ns: 'tagsview', key: 'titles.pdfMerge' } },
  { href: '/tools/pdf/split', spec: { ns: 'toolsPdfSplitPage', key: 'title' } },
  { href: '/tools/pdf/watermark', spec: { ns: 'pdfWatermarkPage', key: 'title' } },
  { href: '/use-cases', spec: { ns: 'useCases', key: 'title' } },
  { href: '/use-cases/ai-design', spec: { ns: 'tagsview', key: 'titles.useCaseAiDesign' } },
  { href: '/use-cases/ai-edu', spec: { ns: 'tagsview', key: 'titles.useCaseAiEdu' } },
  { href: '/use-cases/ai-marketing', spec: { ns: 'tagsview', key: 'titles.useCaseAiMarketing' } },
  { href: '/use-cases/ai-research', spec: { ns: 'tagsview', key: 'titles.useCaseAiResearch' } },
  {
    href: '/use-cases/ai-translation',
    spec: { ns: 'tagsview', key: 'titles.useCaseAiTranslation' },
  },
  {
    href: '/use-cases/code-assistant',
    spec: { ns: 'tagsview', key: 'titles.useCaseCodeAssistant' },
  },
  {
    href: '/use-cases/content-generation',
    spec: { ns: 'tagsview', key: 'titles.useCaseContentGeneration' },
  },
  {
    href: '/use-cases/customer-support',
    spec: { ns: 'tagsview', key: 'titles.useCaseCustomerSupport' },
  },
  { href: '/use-cases/data-analysis', spec: { ns: 'tagsview', key: 'titles.useCaseDataAnalysis' } },
  { href: '/use-cases/hr-recruiting', spec: { ns: 'tagsview', key: 'titles.useCaseHrRecruiting' } },
  { href: '/use-cases/it-ops', spec: { ns: 'tagsview', key: 'titles.useCaseItOps' } },
  {
    href: '/use-cases/knowledge-base',
    spec: { ns: 'tagsview', key: 'titles.useCaseKnowledgeBase' },
  },
  {
    href: '/use-cases/market-analysis',
    spec: { ns: 'tagsview', key: 'titles.useCaseMarketAnalysis' },
  },
  {
    href: '/use-cases/product-analysis',
    spec: { ns: 'tagsview', key: 'titles.useCaseProductAnalysis' },
  },
  { href: '/use-cases/sales', spec: { ns: 'tagsview', key: 'titles.useCaseSales' } },
  { href: '/user/[id]', spec: { ns: 'user', key: 'profile.title' } },
  { href: '/user/qr-code', spec: { ns: 'qrCode', key: 'title' } },
  { href: '/workflows', spec: { ns: 'workflows', key: 'title' } },
  { href: '/workflows/[id]', spec: { ns: 'workflows', key: 'detail.title' } },
  { href: '/workflows/instances/[id]', spec: { ns: 'workflows', key: 'instance' } },
  { href: '/workspace/[id]', spec: { ns: 'workspace', key: 'detail.title' } },
]

/**
 * 管理后台工作区页签里的全部页面 → 复用页签同款 adminWorkspace 词条(单一来源 = admin-workspace-tabs-data.ts)。
 *
 * 2026-12-24 体检整改(第 7 批起):这些页只登记在页签组里、不在后台侧栏分组里 ⇒ ADMIN_ENTRIES 没有它们。
 * 第 7 批先手工补了 23 条,第 8 批改为直接从页签分组数据生成,并且覆盖所有页签页:
 * 此前 `/admin/edu/learn/*` 12 个子页顶栏全叫「学习地图」、`/admin/gen-ui/*` 5 页全叫「生成式 UI 管理台」、
 * `/admin/edu/*` 多个子页全叫「教育中心」,用户从顶栏分不清开了哪一页;现在与页签条同名。
 * 精确命中 NAV_ENTRIES / ADMIN_ENTRIES 的页面仍优先用侧栏名称(顺序在它们之后、在前缀匹配之前)。
 */
const ADMIN_WORKSPACE_TAB_LABELS: PathLabelEntry[] = ADMIN_WORKSPACE_TABS.map((tab) => ({
  href: tab.href,
  spec: { ns: tab.labelNamespace ?? 'adminWorkspace', key: tab.labelKey },
}))

/**
 * 前台 17 个此前无标签规格的页面(2026-12-24 体检整改第 7 批)。
 * 病灶:`resolvePathLabelSpec` 对它们全部返回 null ⇒ TagsView 走 deriveTitle 把路径转 Title Case,
 * 中文界面顶栏标签冒出「Agent Timeline」「Publish/Account-Pool」「Free Ai」这类英文 slug。
 * 全部复用既有词条(五语言实测齐全)或导航卡片同款定稿名,不新增词条。
 */
const UNLABELLED_PAGE_LABELS: PathLabelEntry[] = [
  // 2026-12-27 标签栏深度审计补齐:这些路由会进入 GlobalShell 并生成标签,原表无规格会退化成英文 slug。
  // /m/master 与 /master 是同一总管工作台的移动端入口,显示名同源。
  { href: '/m/master', spec: { ns: 'aiChat', key: 'masterTitle' } },
  { href: '/capability-apps/[id]', spec: { ns: 'tagsview', key: 'titles.capabilityAppDetail' } },
  { href: '/p/[artifactId]', spec: { ns: 'tagsview', key: 'titles.aiPage' } },
  { href: '/s/[code]/[[...pagePath]]', spec: { ns: 'apps', key: 'genTitle' } },
  { href: '/h5/share/[code]', spec: { ns: 'aiChat', key: 'share' } },
  { href: '/gen-ui-audit-verify', spec: { ns: 'genUiPanels', key: 'publicVerify' } },
  { href: '/agent-timeline', spec: { ns: 'nav', key: 'agentTimeline' } },
  { href: '/app-square', spec: { ns: 'nav', key: 'appSquare' } },
  { href: '/apps', spec: { ns: 'nav', key: 'myApps' } },
  { href: '/artifacts', spec: { ns: 'artifacts', key: 'title' } },
  { href: '/automations', spec: { ns: 'nav', key: 'automationsNav' } },
  { href: '/capability-market', spec: { ns: 'nav', key: 'capabilityMarket' } },
  { href: '/channel-status', spec: { ns: 'channelStatus', key: 'title' } },
  { href: '/dashboard', spec: { ns: 'nav', key: 'workbench' } },
  { href: '/free-ai', spec: { ns: 'tagsview', key: 'titles.freeAi' } },
  { href: '/member/exam/sign-up', spec: { ns: 'nav', key: 'examSignup' } },
  { href: '/openclaw', spec: { ns: 'nav', key: 'openclawWorkspace' } },
  { href: '/publish/account-pool', spec: { ns: 'publishAccountPool', key: 'pageTitle' } },
  { href: '/publish/ai-draft', spec: { ns: 'publish', key: 'tabs.aiDraft' } },
  { href: '/publish/monitor', spec: { ns: 'publish', key: 'tabs.monitor' } },
  { href: '/publish/workspace', spec: { ns: 'tagsview', key: 'titles.publishWorkspace' } },
  { href: '/super-agent', spec: { ns: 'nav', key: 'superAgent' } },
  { href: '/team-memory', spec: { ns: 'nav', key: 'teamMemory' } },
]

/**
 * 前台常用子页的精确标签(2026-12-24 体检整改第 8 批)。
 * 这些页此前只命中父级前缀(设置/VIP 会员/图片生成/交易),同模块多页在顶栏和浏览器标签上同名,
 * 分不清开的是哪一页。全部复用页面自身已在用的标题词条(五语言齐全,零新增词条)。
 */
const FRONT_SUBPAGE_LABELS: PathLabelEntry[] = [
  // 2026-12-28 标签栏五语言深度审计：导航/后台同款词条在英日韩偶发同词坍缩
  // （如 adminPosts「Announcements」= news「Announcements」、settings「設定」= developerSettings「設定」），
  // 导致不同页面标签同名串页。以下路由改用独立标签标题词条，保证五语言下均能与父级/兄弟区分；
  // 回归守卫见 tagsview-route-coverage.test.ts 的五语言重复与同名父级检查。
  { href: '/admin/announcements', spec: { ns: 'tagsview', key: 'titles.announcementsAdmin' } },
  { href: '/admin/comments', spec: { ns: 'tagsview', key: 'titles.commentsAdmin' } },
  { href: '/admin/edu/certificate', spec: { ns: 'tagsview', key: 'titles.certificateAdmin' } },
  { href: '/admin/live/lecturers', spec: { ns: 'tagsview', key: 'titles.lecturersAdmin' } },
  { href: '/admin/tags', spec: { ns: 'tagsview', key: 'titles.tagsAdmin' } },
  { href: '/admin/members', spec: { ns: 'tagsview', key: 'titles.membersAdmin' } },
  { href: '/admin/relay/enterprise', spec: { ns: 'tagsview', key: 'titles.adminRelayEnterprise' } },
  { href: '/admin/edu/learn/records', spec: { ns: 'tagsview', key: 'titles.adminLearnRecords' } },
  {
    href: '/edu/edu-management/scheduling',
    spec: { ns: 'tagsview', key: 'titles.smartScheduling' },
  },
  { href: '/edu/schedule', spec: { ns: 'tagsview', key: 'titles.eduSchedule' } },
  { href: '/developer/settings', spec: { ns: 'tagsview', key: 'titles.developerSettings' } },
  { href: '/knowledge-rag', spec: { ns: 'tagsview', key: 'titles.knowledgeRagList' } },
  { href: '/member/history', spec: { ns: 'tagsview', key: 'titles.memberHistory' } },

  // 2026-12-28 标签栏全量审计补齐:精确指向页面自身标题/独立词条,避免与同名页面混淆。
  {
    href: '/admin/edu/learn/community',
    spec: { ns: 'tagsview', key: 'titles.adminLearnCommunity' },
  },
  { href: '/admin/gen-ui/ai', spec: { ns: 'tagsview', key: 'titles.adminGenUiAi' } },
  { href: '/admin/news/categories', spec: { ns: 'tagsview', key: 'titles.newsCategoriesAdmin' } },
  { href: '/feature-center/documents', spec: { ns: 'featureCenter.documents', key: 'title' } },

  // 文档中心（2026-12-27 标签栏审计）：复用 docs 命名空间既有栏目/手册章节词条，
  // 避免 /docs/** 全部只靠 `/docs` 静态前缀兜底而显示同一个「文档」。
  { href: '/docs/manual', spec: { ns: 'docs', key: 'navManual' } },
  { href: '/docs/quickstart', spec: { ns: 'docs', key: 'navQuickstart' } },
  { href: '/docs/self-host', spec: { ns: 'docs', key: 'navSelfHost' } },
  { href: '/docs/agent', spec: { ns: 'docs', key: 'navAgent' } },
  { href: '/docs/rag', spec: { ns: 'docs', key: 'navRag' } },
  { href: '/docs/models', spec: { ns: 'docs', key: 'navModels' } },
  { href: '/docs/mcp', spec: { ns: 'docs', key: 'navMcp' } },
  { href: '/docs/workflow', spec: { ns: 'docs', key: 'navWorkflow' } },
  { href: '/docs/api', spec: { ns: 'docs', key: 'navApi' } },
  { href: '/docs/team', spec: { ns: 'docs', key: 'navTeam' } },
  {
    href: '/docs/manual/getting-started',
    spec: { ns: 'tagsview', key: 'titles.manualGettingStarted' },
  },
  { href: '/docs/manual/ai-chat', spec: { ns: 'docs', key: 'manual.ai-chat.title' } },
  { href: '/docs/manual/agent', spec: { ns: 'docs', key: 'manual.agent.title' } },
  {
    href: '/docs/manual/knowledge-base',
    spec: { ns: 'tagsview', key: 'titles.manualKnowledgeBase' },
  },
  { href: '/docs/manual/billing', spec: { ns: 'docs', key: 'manual.billing.title' } },
  { href: '/docs/manual/account', spec: { ns: 'docs', key: 'manual.account.title' } },
  { href: '/docs/manual/faq', spec: { ns: 'tagsview', key: 'titles.manualFaq' } },
  {
    href: '/docs/manual/developer-access',
    spec: { ns: 'docs', key: 'manual.developer-access.title' },
  },
  { href: '/docs/[slug]', spec: { ns: 'tagsview', key: 'titles.docsDetail' } },
  { href: '/assets/bank-cards', spec: { ns: 'bankCard', key: 'title' } },
  { href: '/chat/workbench', spec: { ns: 'aiChat', key: 'headerActions.openWorkbench' } },
  { href: '/developer/enterprise', spec: { ns: 'developerEnterprisePage', key: 'title' } },
  { href: '/developer/ide', spec: { ns: 'tagsview', key: 'titles.cloudIde' } },
  { href: '/image-gen/gallery', spec: { ns: 'imageGenGallery', key: 'title' } },
  { href: '/image-gen/history', spec: { ns: 'imageGenPage', key: 'historyTitle' } },
  { href: '/image-gen/templates', spec: { ns: 'imageGenPage', key: 'templatesTitle' } },
  { href: '/settings/agent-security', spec: { ns: 'settings', key: 'agentSecurityTitle' } },
  { href: '/settings/devices', spec: { ns: 'settings', key: 'devices.navTitle' } },
  { href: '/settings/import', spec: { ns: 'conversationImport', key: 'pageTitle' } },
  { href: '/settings/tenant-apps', spec: { ns: 'tenantApps', key: 'title' } },
  { href: '/skills/market/earnings', spec: { ns: 'skillMarket', key: 'earningsTitle' } },
  { href: '/tools/exchange-rates', spec: { ns: 'exchangeRates', key: 'pageTitle' } },
  { href: '/vip/enterprise', spec: { ns: 'tagsview', key: 'titles.enterpriseEdition' } },
  { href: '/vip/license', spec: { ns: 'nav', key: 'vipLicense' } },
  { href: '/vip/referral', spec: { ns: 'vip', key: 'referralTitle' } },
  { href: '/vip/refund', spec: { ns: 'refund', key: 'title' } },
  // 2026-12-27 标签栏深度审计：这些独立子页原先只命中父级前缀，与列表页同名；
  // 精确登记独立翻译规格，任何语言下都显示对应页面短名。
  { href: '/apps/[appId]/data/[collectionKey]', spec: { ns: 'tagsview', key: 'titles.appData' } },
  { href: '/apps/[appId]/settings', spec: { ns: 'tagsview', key: 'titles.appSettings' } },
  { href: '/apps/[appId]/[[...pagePath]]', spec: { ns: 'tagsview', key: 'titles.appPage' } },
  { href: '/assets/recharge/fail', spec: { ns: 'tagsview', key: 'titles.rechargeFail' } },
  { href: '/assets/recharge/success', spec: { ns: 'tagsview', key: 'titles.rechargeSuccess' } },
  { href: '/business-card/edit', spec: { ns: 'businessCardEditPage', key: 'editTitle' } },
  { href: '/business-card/share/[id]', spec: { ns: 'tagsview', key: 'titles.businessCardShare' } },
  {
    href: '/admin/demand-audit/[id]',
    spec: { ns: 'tagsview', key: 'titles.adminDemandAuditDetail' },
  },
  { href: '/admin/edu/student/detail', spec: { ns: 'tagsview', key: 'titles.adminStudentDetail' } },
  { href: '/admin/edu/teacher/detail', spec: { ns: 'tagsview', key: 'titles.adminTeacherDetail' } },
  { href: '/admin/gen/[specId]', spec: { ns: 'tagsview', key: 'titles.adminGenSpecDetail' } },
  {
    href: '/admin/saas/[slug]/backups',
    spec: { ns: 'tagsview', key: 'titles.adminTenantBackups' },
  },
  {
    href: '/app-square/authors/[userId]',
    spec: { ns: 'tagsview', key: 'titles.appAuthorProfile' },
  },
  {
    href: '/community/circles/posts/[id]',
    spec: { ns: 'tagsview', key: 'titles.circlePostDetail' },
  },
  { href: '/community/plaza/[id]', spec: { ns: 'tagsview', key: 'titles.plazaDetail' } },
  { href: '/company/departments/[dept]', spec: { ns: 'tagsview', key: 'titles.departmentDetail' } },
  { href: '/edu/courses/[id]/learn', spec: { ns: 'tagsview', key: 'titles.courseLearn' } },
  {
    href: '/edu/edu-management/grades/trend/[studentId]',
    spec: { ns: 'eduGrades', key: 'scoreTrend' },
  },
  { href: '/recruitment/[id]', spec: { ns: 'tagsview', key: 'titles.jobDetail' } },
]

/**
 * 合并所有路由 → 标签规格映射(唯一规范化表)。
 *
 * 2026-12-28 根治重复来源冲突:
 * 旧实现直接把 6 张表拼起来,同一 href 可能出现多次,exact 取第一条、
 * 硬编码中文旁路又在全部条目里另取一条,导致最终展示依赖拼接顺序且无法翻译。
 * 现在按显式优先级做首条收敛,保证最终表每个 href 只保留一条规格;
 * 调整优先级只改这一个数组,不再散落到查找逻辑里。
 *
 * 优先级(从高到低):
 * 1. FRONT_SUBPAGE_LABELS  文档中心等前端子页精修
 * 2. UNLABELLED_PAGE_LABELS 全站审计补齐的独立页
 * 3. NAV_ENTRIES           主侧边栏(与 /hr 等入口同源)
 * 4. EXTRA_PATH_LABELS     独立页与后台精修(压过 adminWorkspace 列表短名)
 * 5. ADMIN_ENTRIES         后台侧边栏
 * 6. ADMIN_WORKSPACE_TAB_LABELS 后台工作区页签兜底
 */
const ALL_PATH_LABEL_MAP: readonly PathLabelEntry[] = (() => {
  const seen = new Set<string>()
  const merged: PathLabelEntry[] = []
  const sources: PathLabelEntry[][] = [
    FRONT_SUBPAGE_LABELS,
    UNLABELLED_PAGE_LABELS,
    NAV_ENTRIES,
    EXTRA_PATH_LABELS,
    ADMIN_ENTRIES,
    ADMIN_WORKSPACE_TAB_LABELS,
  ]
  for (const source of sources) {
    for (const entry of source) {
      const href = entry.href.length > 1 ? entry.href.replace(/\/+$/, '') : entry.href
      if (seen.has(href)) continue
      seen.add(href)
      merged.push({ href, spec: entry.spec })
    }
  }
  return merged
})()

/** 守门测试专用：最终规范化表只读快照（每个 href 至多一条）。 */
export const __ALL_PATH_LABEL_MAP = ALL_PATH_LABEL_MAP

/** 路由模板优先级:段数越深越具体;同深度时静态段越多越具体,再避开 catch-all,最后按模板长度降序。 */
function pathLabelSpecificity(entry: PathLabelEntry): [number, number, number, number] {
  const segments = entry.href.split('/').filter(Boolean)
  let staticCount = 0
  let catchAllRank = 0
  for (const segment of segments) {
    if (/^\[\[\.\.\.[^\]]+\]\]$/.test(segment)) catchAllRank = Math.max(catchAllRank, 2)
    else if (/^\[\.\.\.[^\]]+\]$/.test(segment)) catchAllRank = Math.max(catchAllRank, 1)
    else if (!segment.startsWith('[')) staticCount++
  }
  return [segments.length, staticCount, -catchAllRank, entry.href.length]
}

/** 按匹配优先级降序排列,用于最长前缀匹配 */
const SORTED_PATH_LABELS = [...ALL_PATH_LABEL_MAP].sort((a, b) => {
  const [aSeg, aStatic, aCatch, aLen] = pathLabelSpecificity(a)
  const [bSeg, bStatic, bCatch, bLen] = pathLabelSpecificity(b)
  return bSeg - aSeg || bStatic - aStatic || bCatch - aCatch || bLen - aLen
})

/** 动态路由模板段转成实际路径匹配:普通段按最长前缀命中整个段,`[...x]`/`[[...x]]` 支持多级尾段。 */
function pathEntryMatches(entryHref: string, normalized: string): boolean {
  if (normalized === entryHref) return true
  if (!entryHref.includes('[')) {
    return normalized.startsWith(`${entryHref}/`)
  }
  const segments = entryHref.split('/').filter(Boolean)
  let pattern = ''
  for (const segment of segments) {
    if (/^\[\[\.\.\.[^\]]+\]\]$/.test(segment)) {
      // 可选 catch-all(`[[...pagePath]]`):允许零级或多级尾段,如 /s/abc 与 /s/abc/foo/bar 都命中。
      pattern += '(?:/[^/]+)*'
    } else if (/^\[\.\.\.[^\]]+\]$/.test(segment)) {
      pattern += '(?:/[^/]+)+'
    } else if (/^\[[^/]+\]$/.test(segment)) {
      pattern += '/[^/]+'
    } else {
      pattern += '/' + segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    }
  }
  return new RegExp(`^${pattern}(?:/|$)`).test(normalized)
}

/**
 * 标签身份别名：同一工作区页面的多个入口 URL 归并成一个标签，避免同时出现两个「首页」。
 * 例如 /chat?conversationId=xxx 是首页工作区的深链（页面保持 URL 不跳走），
 * 标签栏必须复用「首页」标签而不是再开一枚「首页 · chat」。
 */
const TAG_PATH_ALIASES: Readonly<Record<string, string>> = {
  '/chat': '/',
  '/m/master': '/master',
}

/**
 * 查询参数承载“文档实例身份”的详情/编辑/流程页。
 *
 * 这类页面的 pathname 固定，但 `?id=` 等参数决定打开的是哪一条记录：
 * - 若仍只用 pathname 当标签 key，打开第二条记录会把第一条的 query 覆盖掉，
 *   标签栏看起来永远只有一枚“子智能体详情/资源编辑”，无法多开并存；
 * - 只登记“参数就是页面实例身份”的页面；`?tab=`、`?view=`、`?q=`、列表筛选等页内
 *   视图状态不在此表，仍保持一个标签原地更新 query 的语义。
 */
const QUERY_IDENTITY_KEYS: Readonly<Record<string, readonly string[]>> = {
  '/subagents/detail': ['id'],
  '/resources/edit': ['id'],
  '/news/articles/edit': ['id'],
  '/business-card/edit': ['id'],
  '/vip/details': ['levelId'],
  '/learn/buyconfirm': ['courseId'],
  '/learn/payment/confirm': ['orderNo'],
  '/assets/recharge/success': ['orderNo'],
  '/assets/recharge/fail': ['orderNo'],
  '/admin/edu/teacher/detail': ['id'],
  '/admin/edu/student/detail': ['id'],
  '/admin/ticket-reply': ['ticketId'],
  '/admin/gen-ui/ai': ['spec'],
  '/admin/gen-ui/preview': ['spec'],
}

/**
 * pathname 自带查询串与调用方显式传入的 query 合并：显式 query 优先，但不得把
 * pathname 里的参数整体丢掉（如 `resolvePathLabelSpec('/following?tab=followers', {})`
 * 或 `queryIdentityValuesOf('/subagents/detail?id=42', { from: 'list' })`）。
 */
function effectiveQueryOf(pathname: string, query?: PathLabelQuery): PathLabelQuery | undefined {
  const queryIndex = pathname.indexOf('?')
  const embedded = queryIndex >= 0 ? new URLSearchParams(pathname.slice(queryIndex + 1)) : null
  if (!embedded) return query ?? undefined
  if (!query) return embedded
  const merged = new URLSearchParams(embedded)
  if (query instanceof URLSearchParams) {
    query.forEach((value, key) => merged.set(key, value))
  } else {
    for (const [key, value] of Object.entries(query)) {
      if (typeof value === 'string') merged.set(key, value)
    }
  }
  return merged
}

function queryIdentityParamsOf(pathOnly: string, query?: PathLabelQuery): string | null {
  const normalized = normalizePathname(stripI18nPrefix(pathOnly))
  const keys = QUERY_IDENTITY_KEYS[normalized]
  if (!keys || !query) return null
  const params = new URLSearchParams()
  for (const key of keys) {
    const value = readQueryParam(query, key)
    if (value) params.set(key, value)
  }
  const qs = params.toString()
  return qs || null
}

/**
 * 查询参数实例的短标识（用于同名标签消歧）：
 * `/subagents/detail?id=42` → `['42']`；无实例参数的普通页面返回空数组。
 */
export function queryIdentityValuesOf(pathname: string, query?: PathLabelQuery): string[] {
  if (!pathname) return []
  const queryIndex = pathname.indexOf('?')
  const pathOnly = normalizePathname(queryIndex >= 0 ? pathname.slice(0, queryIndex) : pathname)
  const normalized = normalizePathname(stripI18nPrefix(pathOnly))
  const keys = QUERY_IDENTITY_KEYS[normalized]
  if (!keys) return []
  const effectiveQuery = effectiveQueryOf(pathname, query)
  if (!effectiveQuery) return []
  const values: string[] = []
  for (const key of keys) {
    const value = readQueryParam(effectiveQuery, key)
    if (value) values.push(value)
  }
  return values
}

/**
 * 把入口别名归并成稳定标签 key；非别名路径原样返回（保留 /en/docs 等多语言页面区分）。
 * 带查询参数的独立导航入口（如 /following?tab=followers 粉丝页）也拥有独立 key，
 * 允许与 /following（关注页）同时存在，不再互相覆盖标题与地址。
 * 详情/编辑页的实例参数（如 /subagents/detail?id=42）同样进入 key，支持多个实例并存。
 */
export function canonicalTagPath(pathname: string, query?: PathLabelQuery): string {
  if (!pathname) return pathname
  const queryIndex = pathname.indexOf('?')
  const pathOnly = normalizePathname(queryIndex >= 0 ? pathname.slice(0, queryIndex) : pathname)
  const alias = TAG_PATH_ALIASES[pathOnly]
  if (alias) return alias
  const matched = findQueryPathLabelEntry(pathname, query)
  if (matched) return `${pathOnly}?${new URLSearchParams(matched.query).toString()}`
  const identity = queryIdentityParamsOf(pathOnly, effectiveQueryOf(pathname, query))
  if (identity) return `${pathOnly}?${identity}`
  return pathOnly
}

export type PathLabelQuery =
  Readonly<Record<string, string | undefined>> | URLSearchParams | null | undefined

function readQueryParam(query: PathLabelQuery, key: string): string | null {
  if (!query) return null
  if (query instanceof URLSearchParams) return query.get(key)
  const value = (query as Record<string, string | undefined>)[key]
  return typeof value === 'string' ? value : null
}

/**
 * 在导航清单登记的查询态入口里找当前 pathname + query 对应的页面身份。
 * 路径统一去尾斜杠并剥离多语言前缀；查询参数按入口声明逐项精确匹配(允许页面附带其它参数)。
 */
function findQueryPathLabelEntry(
  pathname: string,
  query?: PathLabelQuery,
): QueryPathLabelEntry | null {
  if (!pathname) return null
  const queryIndex = pathname.indexOf('?')
  const pathnameOnly = normalizePathname(queryIndex >= 0 ? pathname.slice(0, queryIndex) : pathname)
  const effectiveQuery = effectiveQueryOf(pathname, query)
  if (!effectiveQuery) return null
  const normalized = normalizePathname(stripI18nPrefix(pathnameOnly))
  for (const entry of QUERY_PATH_LABEL_ENTRIES) {
    if (normalizePathname(entry.path) !== normalized) continue
    const matched = Object.entries(entry.query).every(
      ([key, value]) => readQueryParam(effectiveQuery, key) === value,
    )
    if (matched) return entry
  }
  return null
}

/**
 * 解析 pathname → 标签规格。
 *
 * 1. '/' → {ns:'nav', key:'home'}
 * 2. 先剥离 i18n 路由前缀(/en//ko//ja//zh-TW//zh-CN-)→ 复用 /docs 等非前缀版本 spec
 * 3. 带查询参数的入口优先按 pathname + query 精确匹配（如 /following?tab=followers → nav.userFans）
 * 4. 精确匹配 ALL_PATH_LABEL_MAP
 * 5. 最长前缀匹配(SORTED_PATH_LABELS 中按 href 长度降序的第一条 startsWith 命中)
 * 6. 未命中返回 null(TagsView 会回退到 deriveTitle,kebab-case → Title Case)
 */
export function resolvePathLabelSpec(
  pathname: string,
  query?: PathLabelQuery,
): PathLabelSpec | null {
  if (!pathname) return { ns: 'nav', key: 'home' }

  // 兼容直接传带 ? 的 href（导航清单审计/旧调用点）：路径与查询串拆开分别参与匹配。
  const queryIndex = pathname.indexOf('?')
  const pathnameOnly = normalizePathname(queryIndex >= 0 ? pathname.slice(0, queryIndex) : pathname)
  if (!pathnameOnly || pathnameOnly === '/') return { ns: 'nav', key: 'home' }

  // 2026-08-12 修复:i18n 路由前缀剥离(用户反馈"/en/docs 标签栏卡片文本没做好 i18n")。
  // 例:`/en/docs` → 剥离后 `/docs` → 命中 EXTRA_PATH_LABELS 的 nav.docs = "文档"。
  // 副作用:`/en/agents`、`/en/models`、`/ko/use-cases/...` 等 i18n 路由全部自动受益,
  // 不再退化为 deriveTitle 兜底的英文 Title Case。
  const normalized = normalizePathname(stripI18nPrefix(pathnameOnly))
  // `/en` 这类纯语言前缀剥离后是 `/`;入口的根路径判断发生在剥离前,
  // 这里必须再判一次,否则英文首页会掉到 deriveTitle 兜底。
  if (!normalized || normalized === '/') return { ns: 'nav', key: 'home' }

  // 查询态精确匹配优先于基础 path：/following?tab=followers 是「粉丝」，
  // 而 /following 自身仍是「关注」；两者互不串页。
  const queryMatched = findQueryPathLabelEntry(pathname, query)
  if (queryMatched) return queryMatched.spec

  // 精确匹配
  const exact = ALL_PATH_LABEL_MAP.find((e) => e.href === normalized)
  if (exact) return exact.spec

  // 最长前缀匹配(已按 href 长度降序)
  for (const entry of SORTED_PATH_LABELS) {
    if (pathEntryMatches(entry.href, normalized)) return entry.spec
  }

  return null
}

/**
 * 路由覆盖守门专用：判断该路由模板本身是否已登记精确标签条目。
 * 防止动态详情页只靠父级静态前缀兜底、与父页面同名（2026-12-27 标签栏审计）。
 */
export function hasPathLabelTemplate(template: string): boolean {
  return ALL_PATH_LABEL_MAP.some((entry) => entry.href === template)
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
