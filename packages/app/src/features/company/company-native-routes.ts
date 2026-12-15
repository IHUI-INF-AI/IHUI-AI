// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 公司能力库 / 部门详情「页面 chip」→ App 原生屏的导航映射（2026-12-15 立）。
 *
 * 背景：门户清零后，公司能力库 86 个 href 里有 84 条在台账
 * （scripts/data/web-rn-screen-map.jsonl）已是 aligned（App 有原生屏），但点击仍一律交给
 * 系统浏览器 —— 用户明明在 App 里，却被带出去。本表把这些 href 接到原生路由；表外的
 * 继续走系统浏览器，行为是「能原生就原生，不能才出去」，绝不白屏。
 *
 * 单一真相源：本表不复制台账的 aligned/excluded 判定，只登记台账没有表达的
 * 「web 路径 → 路由名 + 参数」。判据由单测钉住
 * （apps/mobile-rn/src/lib/__tests__/company-native-routes.test.ts）：
 *   ① 每条 web 键在台账 status='aligned'（判过有承载，不是猜的）；
 *   ② 每个 route 在 ui-routes.generated.ts 真实注册；
 *   ③ admin 深页的 route 参数在 ADMIN_PAGES 命中（否则会落到管理台概览 = 错页）；
 *   ④ departments.ts 的每条 href 都有去向（接入本表或进 BROWSER_ONLY 带原因），不许漏。
 *
 * 不接的三类（见 COMPANY_BROWSER_ONLY 逐条原因）：
 *   - 目标是底部 tab（news / enterprise）：从能力库跳 tab 会切走当前栈，体验突兀；
 *   - 目标需要业务 id（developer）：能力库只有列表路径，没有 id 可传；
 *   - 屏内没有对应子页（self-media/wechat|koubo）：跳过去会落到默认 tab，等于错页。
 */

export interface CompanyNativeTarget {
  /** RootStack 注册的路由名 */
  route: string
  /** 路由参数（字符串值，调用方按目标屏的参数表消费） */
  params?: Readonly<Record<string, string>>
}

/** web 路径（不带前导斜杠、query 与 hash）→ App 原生路由 */
export const COMPANY_NATIVE_ROUTES: Readonly<Record<string, CompanyNativeTarget>> = {
  // ── 管理台：AdminConsole 的 route 参数原样吃 web 路径（命中 ADMIN_PAGES 才有页可读）──
  admin: { route: 'AdminConsole' },
  'admin/org-governance': { route: 'AdminConsole', params: { route: 'admin/org-governance' } },
  'admin/logs': { route: 'AdminConsole', params: { section: 'ops' } },
  'admin/theme': { route: 'AdminConsole', params: { section: 'theme' } },
  'admin/edu/exam': { route: 'AdminConsole', params: { route: 'admin/edu/exam' } },
  'admin/edu/reports/lessonstudy': {
    route: 'AdminConsole',
    params: { route: 'admin/edu/reports/lessonstudy' },
  },
  'admin/fin-accounting': { route: 'AdminConsole', params: { route: 'admin/fin-accounting' } },
  'admin/hr-attendance': { route: 'AdminConsole', params: { route: 'admin/hr-attendance' } },
  'admin/hr-approval': { route: 'AdminConsole', params: { route: 'admin/hr-approval' } },
  'admin/monitor/panels': { route: 'AdminConsole', params: { route: 'admin/monitor/panels' } },
  'admin/circles/dynamics': { route: 'AdminConsole', params: { route: 'admin/circles/dynamics' } },
  'admin/gray-release': { route: 'AdminConsole', params: { route: 'admin/gray-release' } },
  'admin/api-debug': { route: 'AdminConsole', params: { route: 'admin/api-debug' } },
  'admin/security/threat-dashboard': {
    route: 'AdminConsole',
    params: { route: 'admin/security/threat-dashboard' },
  },
  'admin/oauth-audit-dashboard': {
    route: 'AdminConsole',
    params: { route: 'admin/oauth-audit-dashboard' },
  },

  // ── 教育 ──
  learn: { route: 'Learn' },
  live: { route: 'Live' },
  exam: { route: 'Exam' },
  schedule: { route: 'ScheduleTasks' },
  'edu/edu-management/schedule': { route: 'EduSchedule' },
  lecturers: { route: 'LecturerList' },
  'edu-ai/marking': { route: 'EduAiMarking' },
  'edu-ai/courses': { route: 'EduAi', params: { tab: 'courses' } },
  'edu-ai/certification': { route: 'EduAi', params: { tab: 'cert' } },
  'edu-ai/outbound': { route: 'EduOutbound' },
  'edu-ai/tbox': { route: 'EduTbox' },
  'edu/parent': { route: 'EduParent' },
  'edu/shop': { route: 'EduShop' },

  // ── 内容与自媒体 ──
  blog: { route: 'ArticleList' },
  'publish/history': { route: 'Publish' },
  'feature-center/documents': { route: 'FeatureCenterList', params: { section: 'documents' } },
  topics: { route: 'TopicList' },
  circles: { route: 'CircleIndex' },
  plaza: { route: 'Plaza' },
  community: { route: 'Community' },
  letters: { route: 'Letters' },
  activities: { route: 'Activity' },

  // ── 增长与商业化 ──
  distribution: { route: 'Distribution' },
  'member/dashboard': { route: 'MemberDashboard' },
  orders: { route: 'Order' },
  payment: { route: 'Payment' },
  assets: { route: 'Assets' },
  invoices: { route: 'Invoices' },
  'user/subscription': { route: 'Subscriptions' },
  earnings: { route: 'EarningsHub' },
  traders: { route: 'Traders' },
  stock: { route: 'StockAnalysis' },
  'fund-data': { route: 'FundData' },
  'finance-ai': { route: 'FinanceAi' },

  // ── 人事 ──
  'hr/my-attendance': { route: 'HrAttendance' },
  'hr/my-payroll': { route: 'HrSelfService', params: { tab: 'payroll' } },
  'hr/my-perf': { route: 'HrSelfService', params: { tab: 'perf' } },
  'hr/my-expense': { route: 'HrSelfService', params: { tab: 'expense' } },
  teams: { route: 'Teams' },
  checkin: { route: 'CheckinAssistant' },

  // ── 技术研发 ──
  // developer（开发者主页）不接：Developer 路由需要业务 id，见 BROWSER_ONLY。
  'developer/billing': { route: 'DeveloperConsole', params: { section: 'billing' } },
  'developer/team': { route: 'Team' },
  playground: { route: 'Playground' },
  models: { route: 'ModelPlaza' },
  agents: { route: 'Agent' },
  memory: { route: 'Memory' },
  workspace: { route: 'Workspace' },
  'knowledge-base': { route: 'KnowledgeBaseList' },
  'ai-world': { route: 'AiWorld' },
  voices: { route: 'VoiceLibrary' },
  'web-tools': { route: 'Tools' },
  'oauth/platform': { route: 'OauthPlatform' },
  ecosystem: { route: 'EcosystemHub' },

  // ── 账户与设置 ──
  settings: { route: 'SecuritySettings' },
  'settings/data-rights': { route: 'DataRights' },
  'messages/notice': { route: 'MessageCenter' },
  all: { route: 'ProfileAllFunctions' },
  help: { route: 'Help' },
}

/**
 * 保留系统浏览器的 href 及原因（验过才免：每条都要说清为什么不能原生）。
 * 归一口径与 COMPANY_NATIVE_ROUTES 相同（不带前导斜杠、query 与 hash）。
 */
export const COMPANY_BROWSER_ONLY: Readonly<Record<string, string>> = {
  'admin/edu':
    'ADMIN_PAGES 未覆盖 admin/edu（管理台没有该深页的读端点），跳过去会落概览 = 错页',
  'admin/live': 'ADMIN_PAGES 未覆盖 admin/live，同上',
  'admin/agents': 'ADMIN_PAGES 未覆盖 admin/agents，同上',
  'admin/workflows': 'ADMIN_PAGES 未覆盖 admin/workflows，同上',
  'admin/ticket': 'ADMIN_PAGES 未覆盖 admin/ticket，同上',
  'admin/feedbacks': 'ADMIN_PAGES 未覆盖 admin/feedbacks，同上',
  'admin/refund': 'ADMIN_PAGES 未覆盖 admin/refund（单条详情页），能力库只有列表路径',
  news: '目标是底部 tab（NewsMain），从能力库跳 tab 会切走当前栈，体验突兀，留给浏览器',
  enterprise: '目标是底部 tab（CompanyMain），同上',
  developer: '开发者屏需要业务 id（Developer: { id }），能力库只有列表路径，没有 id 可传',
  'bi-dashboard':
    'web 路由集里没有 /bi-dashboard（只有 admin/bi-dashboard），该 href 是坏链，保留浏览器并待数据侧修正',
  'self-media/wechat': 'SelfMedia 屏只有 skills/records 两个 tab，没有公众号子页，跳过去会错页',
  'self-media/koubo': 'SelfMedia 屏只有 skills/records 两个 tab，没有口播子页，跳过去会错页',
}

/** 归一：去 query/hash 与首尾斜杠（与台账 web 键同口径） */
export function normalizeCompanyHref(href: string): string {
  const noQuery = String(href ?? '').split('?')[0] ?? ''
  const noHash = noQuery.split('#')[0] ?? ''
  return noHash.replace(/^\/+/, '').replace(/\/+$/, '')
}

/** 查原生目标；表外返回 null（调用方回落系统浏览器） */
export function companyNativeTargetOf(href: string): CompanyNativeTarget | null {
  const key = normalizeCompanyHref(href)
  if (!key) return null
  return COMPANY_NATIVE_ROUTES[key] ?? null
}