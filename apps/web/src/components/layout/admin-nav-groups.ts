// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 纯数据模块(无 "use client"):ADMIN 导航分组清单与类型。
// 拆出原因(2026-11-17):原定义住在 AdminNav.tsx('use client'),服务端(nav-data.ts → 页面)
// 导入它时拿到的是 client reference,运行期 `ADMIN_NAV_GROUPS.map is not a function`,
// 使页面数据收集阶段的构建失败可被定位。数据与组件分层后两侧都能拿到真实值。

import type * as React from 'react'
import {
  LayoutDashboard,
  Users,
  ShoppingCart,
  ShieldCheck,
  Shield,
  Lock,
  Workflow,
  Tag,
  MessageSquare,
  Megaphone,
  FileText,
  HelpCircle,
  SlidersHorizontal,
  Plug,
  ScrollText,
  Activity,
  BadgeDollarSign,
  GraduationCap,
  BookOpen,
  UserCheck,
  Package,
  Radio,
  Newspaper,
  Award,
  Coins,
  Bot,
  Wallet,
  Server,
  Gauge,
  Database,
  GitBranch,
  Terminal,
  ListChecks,
  BarChart3,
  MousePointerClick,
  Code2,
  MessageSquareReply,
  Smartphone,
  AlertTriangle,
  Receipt,
  Banknote,
  CreditCard as PayIcon,
  Ban,
  Filter,
  KeyRound,
  ShoppingBag,
  Images,
  Sparkles,
  Link2,
  Percent,
  FileImage,
  Building2,
  Blocks,
  School,
  UserSquare,
  IdCard,
  ClipboardCheck,
  History,
  CalendarClock,
  Network,
  FileSearch,
  UserPlus,
  Files,
  BellRing,
  BrainCircuit,
  Settings,
  Layers,
  Zap,
  Shuffle,
  TrendingUp,
  Download,
  Clock,
  ShieldAlert,
  ScanSearch,
  Tags,
  HardDriveDownload,
} from 'lucide-react'

interface AdminNavItem {
  href: string
  labelKey:
    | 'dashboard'
    | 'users'
    | 'projects'
    | 'orders'
    | 'roles'
    | 'permissions'
    | 'workflows'
    | 'tags'
    | 'feedbacks'
    | 'announcements'
    | 'docs'
    | 'help'
    | 'configs'
    | 'integrations'
    | 'logs'
    | 'events'
    | 'exam'
    | 'learn'
    | 'members'
    | 'resources'
    | 'live'
    | 'news'
    | 'certificate'
    | 'point'
    | 'agents'
    | 'agentCategories'
    | 'agentExamine'
    | 'agentSettlement'
    | 'demandSquare'
    | 'backendHealth'
    | 'performanceDashboard'
    | 'databaseOptimization'
    | 'eventBusMonitor'
    | 'grayRelease'
    | 'apiDebug'
    | 'apiGroups'
    | 'apiUsage'
    | 'developer'
    | 'dict'
    | 'sms'
    | 'notificationChannels'
    | 'notificationPreferences'
    | 'notificationLogs'
    | 'recommendationConfig'
    | 'mobileAdapter'
    | 'oauthAuditDashboard'
    | 'errorDashboard'
    | 'monitoringDashboard'
    | 'refund'
    | 'apiPlatformApps'
    | 'apiPlatformPackages'
    | 'apiPlatformBilling'
    | 'apiPlatformUsage'
    | 'shopProducts'
    | 'shopFunds'
    | 'oauthApps'
    | 'oauthTokens'
    | 'monitorDashboard'
    | 'monitorWallboard'
    | 'monitorFunnel'
    | 'monitorAlerts'
    | 'memberUsers'
    | 'memberRoles'
    | 'memberPermissions'
    | 'memberBlacklist'
    | 'systemMonitor'
    | 'systemTasks'
    | 'realnameAudit'
    | 'agentRules'
    | 'taskDeveloper'
    | 'contact'
    | 'aboutUs'
    | 'aiGc'
    | 'advertise'
    | 'carousel'
    | 'zhsManage'
    | 'agentTask'
    | 'agentRule'
    | 'developerLink'
    | 'identityProportion'
    | 'productIdentity'
    | 'userAgentAssets'
    | 'authAccounts'
    | 'authDept'
    | 'authFindInfo'
    | 'authRole'
    | 'authUserVip'
    | 'authVeriCodes'
    | 'eduOrganization'
    | 'eduPlatform'
    | 'eduUserPlatform'
    | 'eduZhsIdentity'
    | 'eduCourseAudit'
    | 'eduCoursePay'
    | 'eduCoursePlatformLog'
    | 'eduScheduleMgr'
    | 'eduFinanceMgr'
    | 'student'
    | 'systemLoginLogs'
    | 'systemOperationLogs'
    | 'systemTasksLog'
    | 'rolesAuthUser'
    | 'rolesSelectUser'
    | 'ossFiles'
    | 'notificationDispatch'
    | 'messageOverview'
    | 'visitTracking'
    | 'behaviorAnalytics'
    | 'examMarking'
    | 'crew'
    | 'knowledgeRag'
    | 'saasTenants'
    | 'saasCertificates'
    | 'aiCost'
    | 'pricing'
    | 'adminRelayOverview'
    | 'adminRelayModels'
    | 'adminRelayKeyPool'
    | 'adminRelayDiscovery'
    | 'adminRelayLogs'
    | 'adminRelayModelMappings'
    | 'imChannels'
    | 'topupConfig'
    | 'relayParamOps'
    | 'adminRelayAlertRules'
    | 'adminRelayCapacity'
    | 'adminRelayInsights'
    | 'adminRelayEnterprise'
    | 'adminRelayPlugins'
    | 'adminRelayPeakPricing'
    | 'adminRelayKeyScheduling'
    | 'adminRelayErrorRules'
    | 'adminRelayPromptAudit'
    | 'adminRelayUserAttributes'
    | 'adminRelayDataManagement'
    | 'adminBackupJobs'
    | 'deployDiagnosis'
    | 'githubApp'
    | 'smsReceive'
  icon: React.ComponentType<{ className?: string }>
  dynamicLabel?: string
}

type AdminGroupKey =
  | 'operation'
  | 'moderation'
  | 'finance'
  | 'hr'
  | 'aiAgent'
  | 'marketing'
  | 'courseExam'
  | 'analytics'
  | 'support'
  | 'community'
  | 'resource'
  | 'developer'
  | 'saas'
  | 'ops'

export interface AdminNavGroup {
  groupKey: AdminGroupKey
  icon: React.ComponentType<{ className?: string }>
  items: AdminNavItem[]
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  // 运营管理
  {
    groupKey: 'operation',
    icon: Settings,
    // 操作日志与登录日志直接挂系统管理规范页；旧 /admin/operlog、/admin/login-logs 只作历史兜底。
    items: [
      {
        href: '/admin/system/operation-logs',
        labelKey: 'adminNavSystemOperationLogs',
        icon: Activity,
      },
      {
        // 2026-12-07:两条日志项原先都挂 labelKey:'dashboard'(复制粘贴遗留),
        // 顶栏标签因此解析成「仪表盘」——这里归到各自的真键,动态中文名不变。
        href: '/admin/system/login-logs',
        labelKey: 'adminNavSystemLoginLogs',
        icon: History,
      },
      {
        href: '/admin/online-users',
        labelKey: 'adminNavOnlineUsers',
        icon: Users,
      },
      {
        href: '/admin/announcements',
        labelKey: 'adminNavAnnouncements',
        icon: Megaphone,
      },
      // 2026-12-11:协议正文维护页原先无导航;它是注册/隐私条款的唯一后台入口,补进运营管理。
      {
        href: '/admin/agreements',
        labelKey: 'adminNavAgreements',
        icon: ScrollText,
      },
      {
        href: '/admin/configs',
        labelKey: 'adminNavConfigs',
        icon: SlidersHorizontal,
      },
      {
        href: '/admin/theme',
        labelKey: 'adminNavTheme',
        icon: Sparkles,
      },
      {
        href: '/admin/menu',
        labelKey: 'adminNavMenu',
        icon: ListChecks,
      },
      {
        href: '/admin/i18n-dashboard',
        labelKey: 'adminNavI18nDashboard',
        icon: FileText,
      },
      // 2026-12-17 零入口补登记:多语言对比是看板的对照视图,原先进看板后无入口可直达。
      {
        href: '/admin/i18n-dashboard/compare',
        labelKey: 'adminNavI18nDashboardCompare',
        icon: FileSearch,
      },
      // 2026-12-11:对象存储配置原先误挂在“客服工单”组,与工单毫无关系,归回系统运营。
      {
        href: '/admin/oss-config',
        labelKey: 'adminNavOssConfig',
        icon: Server,
      },
      // 2026-12-11:存储驱动页管理各云厂商驱动,原先只能靠全站页面索引找,补到运营管理。
      {
        href: '/admin/oss',
        labelKey: 'adminNavOss',
        icon: Server,
      },
      {
        href: '/admin/schedule',
        labelKey: 'adminNavSchedule',
        icon: CalendarClock,
      },
      {
        href: '/admin/tool/gen',
        labelKey: 'adminNavToolGen',
        icon: Code2,
      },
      // 2026-12-11:后台 908 个页面里有 100+ 个没有侧栏入口。全站页面索引已存在但也没入口,
      // 挂到运营管理作为统一兜底检索,不再为每个长尾页硬塞一条侧栏。
      {
        href: '/admin/site-map',
        labelKey: 'adminNavSiteMap',
        icon: Files,
      },
    ],
  },
  // 内容审核
  {
    groupKey: 'moderation',
    icon: ShieldCheck,
    items: [
      {
        href: '/admin/articles',
        labelKey: 'adminNavArticles',
        icon: FileText,
      },
      // 2026-12-11:评论/问答原先只有直链可进,侧边栏无入口(实测 114 个后台静态页无导航)。
      // 评论审核与问答审核属于日常审核主线,补进「内容审核」,不再靠记 URL。
      {
        href: '/admin/comments',
        labelKey: 'adminNavComments',
        icon: MessageSquare,
      },
      {
        href: '/admin/comment-logs',
        labelKey: 'adminNavCommentLogs',
        icon: MessageSquare,
      },
      {
        href: '/admin/video-logs',
        labelKey: 'adminNavVideoLogs',
        icon: FileImage,
      },
      {
        href: '/admin/asks',
        labelKey: 'adminNavAsks',
        icon: HelpCircle,
      },
      {
        href: '/admin/edu/course',
        labelKey: 'adminNavEduCourse',
        icon: GraduationCap,
      },
      {
        href: '/admin/edu/exam',
        labelKey: 'adminNavEduExam',
        icon: FileText,
      },
      {
        href: '/admin/edu/exam/questions',
        labelKey: 'adminNavEduExamQuestions',
        icon: HelpCircle,
      },
      {
        href: '/admin/live/categories',
        labelKey: 'adminNavLiveCategories',
        icon: Radio,
      },
      {
        href: '/admin/sensitive-word',
        labelKey: 'adminNavSensitiveWord',
        icon: AlertTriangle,
      },
      {
        href: '/admin/feedbacks',
        labelKey: 'adminNavFeedbacks',
        icon: MessageSquare,
      },
      {
        href: '/admin/gen-apps/reports',
        labelKey: 'adminNavGenAppsReports',
        icon: ShieldCheck,
      },
      // 2026-12-17 零入口补登记:需求审核是需求广场的审核工作台,原先无任何入口。
      {
        href: '/admin/demand-audit',
        labelKey: 'adminNavDemandAudit',
        icon: ClipboardCheck,
      },
    ],
  },
  // 财务管理
  {
    groupKey: 'finance',
    icon: Wallet,
    items: [
      {
        href: '/admin/shop/withdrawals',
        labelKey: 'adminNavShopWithdrawals',
        icon: Banknote,
      },
      {
        href: '/admin/fiat-account',
        labelKey: 'adminNavFiatAccount',
        icon: Wallet,
      },
      {
        href: '/admin/invoices/applications',
        labelKey: 'adminNavInvoicesApplications',
        icon: ClipboardCheck,
      },
      {
        href: '/admin/invoices/titles',
        labelKey: 'adminNavInvoicesTitles',
        icon: Receipt,
      },
      { href: '/admin/tax', labelKey: 'adminNavTax', icon: FileText },
      {
        href: '/admin/exchange-rates',
        labelKey: 'adminNavExchangeRates',
        icon: Coins,
      },
      {
        href: '/admin/user-margin',
        labelKey: 'adminNavUserMargin',
        icon: TrendingUp,
      },
      // 2026-12-11:财务账套是客户→账套→凭证→报表→报税的主线,原先侧栏完全没有入口。
      {
        href: '/finance-accounting',
        labelKey: 'adminNavFinanceAccounting',
        icon: BookOpen,
      },
    ],
  },
  // 人事行政
  {
    groupKey: 'hr',
    icon: IdCard,
    items: [
      {
        href: '/admin/hr-attendance',
        labelKey: 'adminNavHrAttendance',
        icon: ClipboardCheck,
      },
      {
        href: '/admin/hr-approval',
        labelKey: 'adminNavHrApproval',
        icon: FileText,
      },
      {
        href: '/admin/hr-data',
        labelKey: 'adminNavHrData',
        icon: Database,
      },
      {
        href: '/admin/hr-lifecycle',
        labelKey: 'adminNavHrLifecycle',
        icon: Workflow,
      },
      {
        href: '/admin/social-insurance',
        labelKey: 'adminNavSocialInsurance',
        icon: ShieldCheck,
      },
      {
        href: '/admin/post',
        labelKey: 'adminNavPost',
        icon: IdCard,
      },
    ],
  },
  // AI 智能体
  {
    groupKey: 'aiAgent',
    icon: Bot,
    items: [
      {
        href: '/admin/agents/categories',
        labelKey: 'adminNavAgentsCategories',
        icon: Tag,
      },
      {
        href: '/admin/agent-rules',
        labelKey: 'adminNavAgentRules',
        icon: Shield,
      },
      {
        href: '/admin/agents/examine',
        labelKey: 'adminNavAgentsExamine',
        icon: ShieldCheck,
      },
      {
        href: '/admin/ai-models',
        labelKey: 'adminNavAiModels',
        icon: SlidersHorizontal,
      },
      // 2026-12-11:技能、AI 指标是排障与运营高频页,原先只能手敲 URL。
      // 供应商健康收进「健康检查」页内标签,不再单列。
      {
        href: '/admin/ai-skills',
        labelKey: 'adminNavAiSkills',
        icon: Blocks,
      },
      {
        href: '/admin/ai-metrics',
        labelKey: 'adminNavAiMetrics',
        icon: Gauge,
      },
      {
        href: '/admin/ai-feed',
        labelKey: 'adminNavAiFeed',
        icon: Newspaper,
      },
      // 2026-12-17 零入口补登记:AI 世界站点管理是真实可用的表格页,原先无任何入口。
      {
        href: '/admin/ai-world/sites',
        labelKey: 'adminNavAiWorldSites',
        icon: Link2,
      },
      // 定价治理台不再单独占用侧栏,从「定价工作台」页内标签进入。
      // P0-5 模型 API 网关(2026-07-29 立,5 个入口)
      { href: '/admin/relay', labelKey: 'adminRelayOverview', icon: Zap },
      { href: '/admin/relay/models', labelKey: 'adminRelayModels', icon: Package },
      { href: '/admin/relay/key-pool', labelKey: 'adminRelayKeyPool', icon: KeyRound },
      // 第三方 AI IDE 账号池(2026-10-22 立,trae/workbuddy/codearts 账号导入与调度)
      {
        href: '/admin/relay/account-pool',
        labelKey: 'adminNavRelayAccountPool',
        icon: IdCard,
      },
      // 号池自助授权会话(2026-11-17 立):免客户端 OAuth 设备授权 / PAT 直贴入池
      // dynamicLabel 沿用同组账号池惯例 ⇒ 不新增 i18n 键(避开他席在途的五语改动)
      {
        href: '/admin/relay/auth-sessions',
        labelKey: 'adminNavRelayAuthSessions',
        icon: IdCard,
      },
      // 号池任务中心(2026-10-27 立,缺口④:四载体周期任务观测+手动触发)
      {
        href: '/admin/relay/tasks',
        labelKey: 'adminNavRelayTasks',
        icon: ListChecks,
      },
      { href: '/admin/relay/discovery', labelKey: 'adminRelayDiscovery', icon: Activity },
      { href: '/admin/relay/logs', labelKey: 'adminRelayLogs', icon: Coins },
      { href: '/admin/relay/alert-rules', labelKey: 'adminRelayAlertRules', icon: BellRing },
      { href: '/admin/relay/capacity', labelKey: 'adminRelayCapacity', icon: TrendingUp },
      { href: '/admin/relay/insights', labelKey: 'adminRelayInsights', icon: BrainCircuit },
      // 企业合规(2026-09-17,补强 61,差异化:认证/发票/合同/对公结算)
      { href: '/admin/relay/enterprise', labelKey: 'adminRelayEnterprise', icon: Building2 },
      // 插件系统(2026-09-17,补强 59,声明式插件零代码执行)
      { href: '/admin/relay/plugins', labelKey: 'adminRelayPlugins', icon: Blocks },
      // 分时高峰倍率(2026-09-17,4-1 条目 7 管理端补齐)
      { href: '/admin/relay/peak-pricing', labelKey: 'adminRelayPeakPricing', icon: Clock },
      // 号池调度精细控制(2026-09-17,4-2 条目 51 管理端补齐)
      {
        href: '/admin/relay/key-scheduling',
        labelKey: 'adminRelayKeyScheduling',
        icon: Gauge,
      },
      // 上游错误透传规则(2026-09-17,4-3 条目 53 管理端补齐)
      {
        href: '/admin/relay/error-rules',
        labelKey: 'adminRelayErrorRules',
        icon: ShieldAlert,
      },
      // 提示词审计(2026-09-17,4-3 条目 54 管理端补齐)
      {
        href: '/admin/relay/prompt-audit',
        labelKey: 'adminRelayPromptAudit',
        icon: ScanSearch,
      },
      // 用户自定义属性(2026-09-17,4-3 条目 55 管理端补齐)
      {
        href: '/admin/relay/user-attributes',
        labelKey: 'adminRelayUserAttributes',
        icon: Tags,
      },
      // 数据保留与清理(2026-09-17,4-3 条目 56 管理端补齐)
      {
        href: '/admin/relay/data-management',
        labelKey: 'adminRelayDataManagement',
        icon: Database,
      },
      // 数据库备份作业(2026-09-17,4-2 条目 48 管理端补齐)
      { href: '/admin/backup-jobs', labelKey: 'adminBackupJobs', icon: HardDriveDownload },
      // P0 网关造血能力对齐批次(2026-07-31 立):模型映射(渠道管理)
      { href: '/admin/relay/channels', labelKey: 'adminRelayModelMappings', icon: Shuffle },
      // P0-20b 参数覆盖规则(2026-08-01 立,转发层 applyParamOps 管理)
      { href: '/admin/relay-param-ops', labelKey: 'relayParamOps', icon: SlidersHorizontal },
      // P0 第四批次(2026-08-01 立):渠道配额 + 充值阶梯折扣
      {
        href: '/admin/channel-quota',
        labelKey: 'adminNavChannelQuota',
        icon: Gauge,
      },
      {
        href: '/admin/topup-config',
        labelKey: 'adminNavTopupConfig',
        icon: TrendingUp,
      },
      // P0 IM 多平台远程连接控制(2026-07-31 立,16 平台适配器配置 + 消息历史)
      { href: '/admin/im-channels', labelKey: 'imChannels', icon: MessageSquareReply },
      // 微信智联(2026-11-23 立,账号扫码/长轮询/会话/发送/AI 分析/审计)
      {
        href: '/admin/wechat-hub',
        labelKey: 'adminNavWechatHub',
        icon: MessageSquareReply,
      },
      // 2026-12-17 零入口补登记:生成式 UI 管理台(含 ai / audit-ledger / drift / preview 子页,
      // 原先进不到,/admin/gen-ui 只能靠手输地址;子页入口在管理台页头内)。
      {
        href: '/admin/gen-ui',
        labelKey: 'adminNavGenUi',
        icon: Sparkles,
      },
    ],
  },
  // 营销直播
  {
    groupKey: 'marketing',
    icon: Megaphone,
    items: [
      { href: '/admin/lottery', labelKey: 'adminNavLottery', icon: Sparkles },
      { href: '/admin/carousel', labelKey: 'adminNavCarousel', icon: Images },
      {
        href: '/admin/signin-rule',
        labelKey: 'adminNavSigninRule',
        icon: CalendarClock,
      },
      // 2026-12-11:分销、会员分组、积分商城、促销规则原先只有全站索引可搜到,
      // 都是日常运营动作,归到营销直播组,不再靠记 URL。
      {
        href: '/admin/distribution',
        labelKey: 'adminNavDistribution',
        icon: GitBranch,
      },
      {
        href: '/admin/member-groups',
        labelKey: 'adminNavMemberGroups',
        icon: Users,
      },
      {
        href: '/admin/points-mall',
        labelKey: 'adminNavPointsMall',
        icon: ShoppingBag,
      },
      {
        href: '/admin/promotion-rule',
        labelKey: 'adminNavPromotionRule',
        icon: Percent,
      },
      // 2026-12-11:热词、VIP 线索、VIP 漏斗、变现配置都是运营日常页,补进营销组。
      {
        href: '/admin/search-hot-words',
        labelKey: 'adminNavSearchHotWords',
        icon: FileSearch,
      },
      {
        href: '/admin/vip-enterprise-leads',
        labelKey: 'adminNavVipEnterpriseLeads',
        icon: UserPlus,
      },
      {
        href: '/admin/vip-funnel',
        labelKey: 'adminNavVipFunnel',
        icon: Filter,
      },
      {
        href: '/admin/monetization',
        labelKey: 'adminNavMonetization',
        icon: Percent,
      },
      {
        href: '/admin/live/lecturers',
        labelKey: 'adminNavLiveLecturers',
        icon: UserCheck,
      },
    ],
  },
  // 课程考试
  {
    groupKey: 'courseExam',
    icon: GraduationCap,
    items: [
      {
        href: '/admin/edu',
        labelKey: 'adminNavEdu',
        icon: School,
      },
      { href: '/admin/edu/learn', labelKey: 'adminNavEduLearn', icon: Network },
      {
        href: '/admin/edu/certificate',
        labelKey: 'adminNavEduCertificate',
        icon: Award,
      },
      {
        href: '/admin/edu/answer/online',
        labelKey: 'adminNavEduAnswerOnline',
        icon: FileText,
      },
      {
        href: '/admin/edu/exam/categories',
        labelKey: 'adminNavEduExamCategories',
        icon: Tag,
      },
      {
        href: '/admin/edu/exam/records',
        labelKey: 'adminNavEduExamRecords',
        icon: History,
      },
      // 教育教务三页挂在**分组 items** 上,侧栏与标签栏都只读这一份分组表(旧扁平 ADMIN_NAV 已删除)。
      // 补充(第九批曾据探针写"仍未生效",那是**无效证据**,别再照它排查):我找的
      // `button[aria-controls="admin-nav-group-courseExam"]` 属于本组件自身,而本组件
      // 没有任何布局挂载 —— 那个按钮注定不存在,不能用来证明侧栏没有这些项。
      // 有效事实是:`nav-data.ts` 把 ADMIN_NAV_GROUPS 经 adminGroupToNavItem 转成三级子菜单,
      // 所以数据已在渲染链上。可见性请按用户真实路径确认:侧栏 → 管理域(adminOnly) → 课程考试。
      {
        href: '/admin/edu/class/schedule',
        labelKey: 'adminNavEduClassSchedule',
        icon: GraduationCap,
      },
      { href: '/admin/edu/student', labelKey: 'adminNavEduStudent', icon: Users },
      { href: '/admin/edu/finance', labelKey: 'adminNavEduFinance', icon: Wallet },
    ],
  },
  // 监控 BI
  {
    groupKey: 'analytics',
    icon: BarChart3,
    items: [
      {
        // 0d7e617a 防回退口径:分析中心主入口统一到 /admin/bi-dashboard(统计快照走工作台页内标签)。
        href: '/admin/bi-dashboard',
        labelKey: 'adminNavBiDashboard',
        icon: BarChart3,
      },
      {
        href: '/admin/behavior-analytics',
        labelKey: 'adminNavBehaviorAnalytics',
        icon: MousePointerClick,
      },
      { href: '/admin/user-stat', labelKey: 'adminNavUserStat', icon: Users },
      {
        href: '/admin/revenue-stat',
        labelKey: 'adminNavRevenueStat',
        icon: Banknote,
      },
      {
        href: '/admin/downloads',
        labelKey: 'adminNavDownloads',
        icon: Download,
      },
      // 2026-12-13 收敛:监控面板与大屏是同一页的两个视图,导航只保留这一个入口。
      // 大屏入口经 /admin/monitor/panels?view=wallboard 直达;旧墙板路由已删除。
      {
        href: '/admin/monitor/panels',
        labelKey: 'adminNavMonitorPanels',
        icon: Gauge,
      },
    ],
  },
  // 客服工单
  {
    groupKey: 'support',
    icon: MessageSquare,
    items: [
      // 2026-12-11:在线客服是真实会话/发送接口,原先无导航入口,补到客服工单组首位。
      {
        href: '/admin/customer-service',
        labelKey: 'adminNavCustomerService',
        icon: MessageSquare,
      },
      {
        href: '/admin/ticket',
        labelKey: 'adminNavTicket',
        icon: MessageSquare,
      },
      // 2026-12-17 零入口补登记:工单回复页是工单处理的落脚页,原先只能手敲地址。
      {
        href: '/admin/ticket-reply',
        labelKey: 'adminNavTicketReply',
        icon: MessageSquareReply,
      },
      {
        href: '/admin/private-letters',
        labelKey: 'adminNavPrivateLetters',
        icon: MessageSquareReply,
      },
    ],
  },
  // 社区圈子
  {
    groupKey: 'community',
    icon: Users,
    items: [
      // 2026-12-11:圈子列表页原先无导航,只能从动态页反查;补到社区分组首位。
      {
        href: '/admin/circles',
        labelKey: 'adminNavCircles',
        icon: Users,
      },
      {
        href: '/admin/circles/dynamics',
        labelKey: 'adminNavCirclesDynamics',
        icon: Activity,
      },
      {
        href: '/admin/news/categories',
        labelKey: 'adminNavNewsCategories',
        icon: Tag,
      },
    ],
  },
  // 资源中心
  {
    groupKey: 'resource',
    icon: Package,
    items: [
      {
        href: '/admin/resources/tags',
        labelKey: 'adminNavResourcesTags',
        icon: Tag,
      },
      {
        href: '/admin/resources/products',
        labelKey: 'adminNavResourcesProducts',
        icon: Package,
      },
    ],
  },
  // 开发者中心
  {
    groupKey: 'developer',
    icon: Code2,
    items: [
      {
        href: '/admin/menu-permission',
        labelKey: 'adminNavMenuPermission',
        icon: Lock,
      },
    ],
  },
  // P1-2.2: SaaS 部署层管理(仅 superadmin 可访问)
  {
    groupKey: 'saas',
    icon: Server,
    items: [
      { href: '/admin/saas', labelKey: 'saasTenants', icon: Layers },
      { href: '/admin/saas/certificates', labelKey: 'saasCertificates', icon: Lock },
    ],
  },
  // 系统运维(2026-12-11):此前数据库/Redis/健康检查混在「数据看板」,
  // API 调试/事件总线/部署诊断只写在扁平清单、掉进「更多」——业务后台里翻不到。
  // 现统一收口成独立运维域,与经营数据分开。
  {
    groupKey: 'ops',
    icon: Terminal,
    items: [
      {
        href: '/admin/backend-health',
        labelKey: 'adminNavBackendHealth',
        icon: Activity,
      },
    ],
  },
]