// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 公司能力库 / 部门详情「页面 chip」→ App 原生屏的导航映射（2026-12-15 立）。
 *
 * 背景：门户清零后，公司能力库 223 处 href（去重 220 条）在台账里绝大多数已是 aligned
 * （App 有原生屏），但点击仍一律交给系统浏览器 —— 用户明明在 App 里，却被带出去。本表把这些
 * href 接到原生路由；表外的继续走系统浏览器，行为是「能原生就原生，不能才出去」，绝不白屏。
 * 现状（2026-12-15 覆盖扫描现读）：NATIVE 207 条 + BROWSER_ONLY 12 条，覆盖全部 218 条去重
 * href，孤儿 0、腐烂豁免 0（单测④钉住）。
 *
 * 单一真相源：本表不复制台账的 aligned/excluded 判定，只登记台账没有表达的
 * 「web 路径 → 路由名 + 参数」。判据由单测钉住
 * （apps/mobile-rn/src/lib/__tests__/company-native-routes.test.ts）：
 *   ① 每条 web 键在台账 status='aligned'（判过有承载，不是猜的）；
 *   ② 每个 route 在 ui-routes.generated.ts 真实注册；
 *   ③ admin 深页的 route 参数要么在 ADMIN_PAGES 命中，要么由管理台的「未适配」降级卡兜底；
 *   ④ departments.ts 的每条 href 都有去向（接入本表或进 BROWSER_ONLY 带原因），不许漏。
 *
 * 剩下不接的三类（COMPANY_BROWSER_ONLY 逐条原因，共 12 条）：
 *   - SelfMedia 屏没有公众号 / 口播子页（self-media/wechat|koubo）；
 *   - DeveloperConsole 没有订阅子页 / 沙箱 / 版本三档
 *     （developer/relay/subscriptions|sandbox|versions）；
 *   - 台账判 excluded 的六张桌面配置台（宽表 / 图表 / 批量处置，App 不提供该管理入口）；
 *   - Web /enterprise 企业服务营销长页（RN 无等价屏）。
 * 注：admin 深页已于第六批全部接原生 —— 管理台对未登记路由渲染的是
 * 「该页手机端未适配 + 用浏览器打开这一页」的降级卡（见 AdminConsoleScreen），
 * 不是概览错页；news 接 MainTabs 的资讯 tab。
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
  // developer（开发者主页）：web `/developer` 就是 8 块控制台（概览/日志/账单/API 文档/Webhook/密钥/指南/账号），
  // 与端内 DeveloperConsole 的 DeveloperSection 一一对应，落概览即可（此前误判为「需要 id」而留给浏览器）。
  developer: { route: 'DeveloperConsole', params: { section: 'overview' } },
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

  // ── 第二批（2026-12-15 覆盖扫描自动补齐：admin 深页按段/页承载，其余走深链表同名屏）──
  'account-pool': { route: 'AccountPool' },
  'admin/agents/categories': { route: 'AdminConsole', params: { route: 'admin/agents/categories' } },
  'admin/agents/examine': { route: 'AdminConsole', params: { route: 'admin/agents/examine' } },
  'admin/agents/settlement': { route: 'AdminConsole', params: { route: 'admin/agents/settlement' } },
  'admin/api-groups': { route: 'AdminConsole', params: { route: 'admin/api-groups' } },
  'admin/api-logs': { route: 'AdminConsole', params: { route: 'admin/api-logs' } },
  'admin/api-usage': { route: 'AdminConsole', params: { route: 'admin/api-usage' } },
  'admin/bi-dashboard': { route: 'AdminConsole', params: { route: 'admin/bi-dashboard' } },
  'admin/database-optimization': { route: 'AdminConsole', params: { route: 'admin/database-optimization' } },
  'admin/demand-square': { route: 'AdminConsole', params: { route: 'admin/demand-square' } },
  'admin/edu/certificate': { route: 'AdminConsole', params: { route: 'admin/edu/certificate' } },
  'admin/edu/certificate/issued': { route: 'AdminConsole', params: { route: 'admin/edu/certificate/issued' } },
  'admin/edu/certificate/templates': { route: 'AdminConsole', params: { route: 'admin/edu/certificate/templates' } },
  'admin/edu/class': { route: 'AdminConsole', params: { route: 'admin/edu/class' } },
  'admin/edu/class/schedule': { route: 'AdminConsole', params: { route: 'admin/edu/class/schedule' } },
  'admin/edu/course': { route: 'AdminConsole', params: { route: 'admin/edu/course' } },
  'admin/edu/course/audit': { route: 'AdminConsole', params: { route: 'admin/edu/course/audit' } },
  'admin/edu/reports/companystudy': { route: 'AdminConsole', params: { route: 'admin/edu/reports/companystudy' } },
  'admin/edu/reports/memberstudy': { route: 'AdminConsole', params: { route: 'admin/edu/reports/memberstudy' } },
  'admin/edu/reports/signup': { route: 'AdminConsole', params: { route: 'admin/edu/reports/signup' } },
  'admin/error-dashboard': { route: 'AdminConsole', params: { route: 'admin/error-dashboard' } },
  'admin/event-bus-monitor': { route: 'AdminConsole', params: { route: 'admin/event-bus-monitor' } },
  'admin/hr-data': { route: 'AdminConsole', params: { section: 'hr-data' } },
  'admin/hr-lifecycle': { route: 'AdminConsole', params: { route: 'admin/hr-lifecycle' } },
  'admin/meta-learner': { route: 'AdminConsole', params: { route: 'admin/meta-learner' } },
  'admin/monitor/alerts': { route: 'AdminConsole', params: { route: 'admin/monitor/alerts' } },
  'admin/monitor/funnel': { route: 'AdminConsole', params: { route: 'admin/monitor/funnel' } },
  'admin/news/categories': { route: 'AdminConsole', params: { route: 'admin/news/categories' } },
  'admin/oauth/apps': { route: 'AdminConsole', params: { route: 'admin/oauth/apps' } },
  'admin/oauth/tokens': { route: 'AdminConsole', params: { route: 'admin/oauth/tokens' } },
  'admin/performance-dashboard': { route: 'AdminConsole', params: { route: 'admin/performance-dashboard' } },
  'admin/security/anomalies': { route: 'AdminConsole', params: { route: 'admin/security/anomalies' } },
  'admin/statistics': { route: 'AdminConsole', params: { section: 'statistics' } },
  'admin/system/monitor': { route: 'AdminConsole', params: { route: 'admin/system/monitor' } },
  'admin/system/operation-logs': { route: 'AdminConsole', params: { route: 'admin/system/operation-logs' } },
  'developer/limits': { route: 'DeveloperLimits' },
  'developer/notifications': { route: 'DeveloperNotifications' },
  'developer/settings': { route: 'DeveloperSettings' },
  'favorites': { route: 'Favorite' },
  'feedback': { route: 'Feedback' },
  'groups': { route: 'Groups' },
  'invitations': { route: 'Invitations' },
  'knowledge-rag': { route: 'KnowledgeRag' },
  'mcp-store': { route: 'McpStore' },
  'member/addresses': { route: 'Addresses' },
  'member/coupons': { route: 'Coupon' },
  'plan': { route: 'Plan' },
  'purchase': { route: 'Purchase' },
  'repo-wiki': { route: 'RepoWiki' },
  'resources': { route: 'Resources' },
  'spec': { route: 'Spec' },
  'subagents': { route: 'Subagents' },
  'support': { route: 'Support' },
  'tags': { route: 'Tags' },
  'team-knowledge': { route: 'TeamKnowledge' },
  'tools': { route: 'Tools' },
  'tools/voice-stt': { route: 'VoiceStt' },
  'vip': { route: 'Vip' },

  // ── 第三批（2026-12-15 由 RootNavigator 注册表反查屏名，只收语义逐字一致的）──
  'a2a': { route: 'A2AConsole' },
  'agent-canvas': { route: 'AgentCanvas' },
  'agent-teams': { route: 'Subagents' },
  'agent-workbench': { route: 'MyAgents' },
  'ai-skills': { route: 'AiSkill' },
  'ai-world/favorites': { route: 'AiWorldFavorites' },
  'announcements': { route: 'Announcement' },
  'app-square': { route: 'AppSquare' },
  'apps': { route: 'MyApps' },
  'asks': { route: 'AskList' },
  'capability-market': { route: 'CapabilityMarket' },
  'cloud-run': { route: 'CloudRun' },
  'computer-use': { route: 'ComputerUse' },
  'context': { route: 'Context' },
  'dashboard': { route: 'Home' },
  'edu/edu-management/history': { route: 'EduHistory' },
  'edu/edu-management/homework': { route: 'EduHomeworkManagement' },
  'edu/edu-management/procurement': { route: 'EduCanteenProcurement' },
  'edu/edu-management/study-plan': { route: 'EduTeacherStudyPlan' },
  'edu/progress': { route: 'StudyProgress' },
  'edu/qa': { route: 'CourseQAList' },
  'figma-import': { route: 'FigmaImport' },
  'forge': { route: 'Forge' },
  'knowledge-graph': { route: 'KnowledgeGraph' },
  'media-tasks': { route: 'TaskCenter' },
  'member/benefits': { route: 'VipBenefit' },
  'member/history': { route: 'History' },
  'models-pricing': { route: 'ModelsPricing' },
  'orchestration': { route: 'AiOrchestration' },
  'plugins': { route: 'PluginMarket' },
  'refund': { route: 'RefundHistory' },
  'sag2': { route: 'Sag2' },
  'skills/market': { route: 'SkillMarketList' },
  'tools/pdf': { route: 'PdfTools' },

  // ── 第四批（2026-12-15 收尾：人事自助按 tab 子页、视频合成独立屏）──
  'hr/my-leave': { route: 'HrSelfService', params: { tab: 'leave' } },
  'hr/my-training': { route: 'HrSelfService', params: { tab: 'training' } },
  'edu-ai/video-compose': { route: 'EduAiVideoCompose' },
  'edu-ai/aigc-tools': { route: 'EduAi', params: { tab: 'aigc' } },
  'edu-ai/policy': { route: 'EduAi', params: { tab: 'policy' } },
  'developer/api-docs': { route: 'DeveloperConsole', params: { section: 'api-docs' } },
  'developer/logs': { route: 'DeveloperConsole', params: { section: 'logs' } },
  'developer/relay': { route: 'DeveloperConsole', params: { section: 'relay' } },
  'developer/relay/keys': { route: 'DeveloperConsole', params: { section: 'relay' } },
  'developer/relay/usage': { route: 'DeveloperConsole', params: { section: 'relay' } },
  'developer/webhooks': { route: 'DeveloperConsole', params: { section: 'webhooks' } },

  // ── 第五批（2026-12-15 与台账交叉核对补漏）：这批此前被误判为「屏内无对应子页」而留给浏览器，
  //    台账（scripts/data/web-rn-screen-map.jsonl）明确记着它们各自的承载屏且均 aligned，逐条核实屏名后接入。
  'edu/attendance': { route: 'EduMyAttendance' },
  'edu/edu-management/attendance': { route: 'EduAttendanceQr' },
  'edu/edu-management/enrollment': { route: 'EduEnrollment' },
  'edu/edu-management/finance': { route: 'EduFinance' },
  'edu/edu-management/grades': { route: 'EduGrades' },
  'edu/edu-management/meal': { route: 'EduMeal' },
  'edu/edu-management/scheduling': { route: 'EduScheduling' },
  'edu/schedule': { route: 'EduSchedule' },
  'exam/wrong-questions': { route: 'WrongQuestions' },
  'learn/review': { route: 'LearnReview' },
  'knowledge-cards': { route: 'KnowledgeRagManage' },
  'context-compaction': { route: 'Context' },
  'edu-ai/map': { route: 'LearnMap' },
  members: { route: 'MemberDashboard' },
  registry: { route: 'McpStore' },
  'settings/data-export': { route: 'DataRights' },
  'developer/subscription': { route: 'Subscriptions' },
  // 错误码在 DeveloperConsole 的 GUIDES 静态说明里（key: 'error-codes'），落 guides 档即可看到
  'developer/error-codes': { route: 'DeveloperConsole', params: { section: 'guides' } },
  // 学生笔记（课堂笔记的落地页）
  'student/notes': { route: 'NoteList' },

  // ── 第六批（2026-12-15 修正一处系统性误判）──
  // 旧理由把两件事混成一件：「ADMIN_PAGES 未登记」只影响能不能取数，不影响能不能进屏；
  // 「公网 403」是取数结果，不是拒绝进屏。管理台对未登记路由渲染的是「未适配 + 用浏览器
  // 打开这一页」的降级卡（AdminConsoleScreen），不是概览 —— 所以这批深页接原生后用户
  // 至少留在 App 内、看得懂为什么没数据、一键决定要不要去浏览器，比直接把人甩出去好。
  'admin/edu': { route: 'AdminConsole', params: { route: 'admin/edu' } },
  'admin/live': { route: 'AdminConsole', params: { route: 'admin/live' } },
  'admin/agents': { route: 'AdminConsole', params: { route: 'admin/agents' } },
  'admin/workflows': { route: 'AdminConsole', params: { route: 'admin/workflows' } },
  'admin/ticket': { route: 'AdminConsole', params: { route: 'admin/ticket' } },
  'admin/feedbacks': { route: 'AdminConsole', params: { route: 'admin/feedbacks' } },
  // admin/refund 是退款审核列表（web 侧另有 refund 键指向用户端 RefundHistory）
  'admin/refund': { route: 'AdminConsole', params: { route: 'admin/refund' } },
  'admin/announcements': { route: 'AdminConsole', params: { route: 'admin/announcements' } },
  'admin/news': { route: 'AdminConsole', params: { route: 'admin/news' } },
  // 注意：admin/edu/answer/*、admin/edu/class/members、admin/edu/teacher/review、
  // admin/security/ip-reputation 六条台账判「excluded（桌面配置台）」——App 明确不提供入口，
  // 按判据①不进本表，留在 COMPANY_BROWSER_ONLY。
  // 底部 tab 目标：用户点「资讯与公告 / 企业中心」本来就是要那张页，
  // 旧理由「会切走当前栈」站不住 —— 切过去才是对，留在原地看浏览器才是错。
  news: { route: 'Main', params: { screen: 'NewsMain' } },
  // 开发者后台三页（2026-12-15 接原生）：
  //   relay/subscriptions → DeveloperConsole 新增「订阅方案」分节（状态 + 方案卡，支付仍回桌面端）
  //   sandbox → DeveloperConsole 新增「沙箱」分节（后端环境快照：密钥/订阅/Webhook 真实计数）
  //   versions → 后端 /api/developer/versions 现为空占位，不造空列表，投 API 文档分节
  'developer/relay/subscriptions': {
    route: 'DeveloperConsole',
    params: { section: 'relay-subscriptions' },
  },
  'developer/sandbox': { route: 'DeveloperConsole', params: { section: 'sandbox' } },
  'developer/versions': { route: 'DeveloperConsole', params: { section: 'api-docs' } },
  // 自媒体两页（2026-12-15 接原生）：SelfMedia 屏补了「公众号 / 口播」两个页签，
  // 手机端只读历史进度；生成 / 校验 / 发布要长文本与发布凭据，留在桌面端。
  'self-media/wechat': { route: 'SelfMedia', params: { tab: 'wechat' } },
  'self-media/koubo': { route: 'SelfMedia', params: { tab: 'koubo' } },
  // 企业服务介绍（2026-12-15 接原生）：独立 Enterprise 屏做介绍 + 咨询入口，
  // 价格与服务范围不写死在屏里，报价以顾问确认为准。
  enterprise: { route: 'Enterprise' },
}

/**
 * 保留系统浏览器的 href 及原因（验过才免：每条都要说清为什么不能原生）。
 * 归一口径与 COMPANY_NATIVE_ROUTES 相同（不带前导斜杠、query 与 hash）。
 */
export const COMPANY_BROWSER_ONLY: Readonly<Record<string, string>> = {
  // self-media：2026-12-15 起 SelfMedia 屏有 skills / records / 公众号 / 口播 四个页签，
  // wechat 与 koubo 两条已进 NATIVE（手机端只读历史）；本段不再有项。

  // 开发者控制台：八条基础路径与 relay/sandbox/versions 三页均已接原生
  // （relay-subscriptions / sandbox 两个分节 2026-12-15 补，versions 投 API 文档分节），
  // 本段不再有 BROWSER_ONLY 项。

  // 桌面配置台（台账判 excluded，App 明确不提供该管理入口）：
  // 这六页是宽表 / 图表 / 批量处置形态，手机端形态承载不了 —— 台账已登记「App 不提供」，
  // 按判据①不进 COMPANY_NATIVE_ROUTES；用户侧数据走对应列表页，管理侧留给浏览器 / 桌面端。
  'admin/edu/answer/card': '台账判 excluded（桌面配置台）：宽表与批量处置只在桌面端，App 不提供该管理入口',
  'admin/edu/answer/online': '台账判 excluded（桌面配置台）：宽表与批量处置只在桌面端，App 不提供该管理入口',
  'admin/edu/answer/programming':
    '台账判 excluded（桌面配置台）：宽表与批量处置只在桌面端，App 不提供该管理入口',
  'admin/edu/class/members': '台账判 excluded（桌面配置台）：宽表与批量处置只在桌面端，App 不提供该管理入口',
  'admin/edu/teacher/review': '台账判 excluded（桌面配置台）：宽表与批量处置只在桌面端，App 不提供该管理入口',
  'admin/security/ip-reputation':
    '台账判 excluded（桌面配置台）：宽表与批量处置只在桌面端，App 不提供该管理入口',

  // 企业服务介绍页：2026-12-15 起有独立原生屏 EnterpriseScreen（介绍 + 咨询入口），
  // 咨询仍走 CustomerService；本段不再有项。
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
