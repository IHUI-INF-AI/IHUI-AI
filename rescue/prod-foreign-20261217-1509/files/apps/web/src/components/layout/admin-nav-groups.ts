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
  FolderCog,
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
  Boxes,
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
  LayoutGrid,
  Server,
  Gauge,
  Database,
  GitBranch,
  Terminal,
  FolderTree,
  ListChecks,
  BarChart3,
  MousePointerClick,
  Code2,
  BookMarked,
  MessageSquareReply,
  Smartphone,
  AlertTriangle,
  Receipt,
  Banknote,
  Ban,
  CreditCard,
  Filter,
  KeyRound,
  ShoppingBag,
  BadgeCheck,
  Images,
  Sparkles,
  Megaphone as AdIcon,
  Link2,
  Percent,
  Box,
  FileImage,
  Building2,
  Blocks,
  School,
  UserSquare,
  IdCard,
  ClipboardCheck,
  CreditCard as PayIcon,
  ScrollText as LogIcon,
  History,
  Hash,
  CalendarClock,
  Network,
  FileSearch,
  UserPlus,
  Files,
  Bell,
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
import { semanticIconComponent } from '@/lib/generated/semantic-icons'

export interface AdminNavItem {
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
    | 'apiLogs'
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
    | 'userAgentAudio'
    | 'userAgentContext'
    | 'userAgentImage'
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
    | 'pluginsStats'
    | 'aiCost'
    | 'pricing'
    | 'orgGovernance'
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
    | 'adminSkills'
    | 'adminSkillCategories'
    | 'adminSkillStats'
    | 'adminSkillVersions'
    | 'adminSkillBatch'
    | 'deployDiagnosis'
    | 'githubApp'
    | 'smsReceive'
  icon: React.ComponentType<{ className?: string }>
  dynamicLabel?: string
}

export const ADMIN_NAV: AdminNavItem[] = [
  { href: '/admin', labelKey: 'dashboard', icon: LayoutDashboard },
  { href: '/admin/users', labelKey: 'users', icon: Users, dynamicLabel: '用户中心' },
  { href: '/admin/projects', labelKey: 'projects', icon: FolderCog },
  { href: '/admin/orders', labelKey: 'orders', icon: ShoppingCart },
  { href: '/admin/refund', labelKey: 'refund', icon: Receipt },
  { href: '/admin/edu/exam', labelKey: 'exam', icon: GraduationCap },
  { href: '/admin/edu/learn', labelKey: 'learn', icon: BookOpen },
  { href: '/admin/resources', labelKey: 'resources', icon: Package },
  { href: '/admin/live', labelKey: 'live', icon: Radio },
  { href: '/admin/point', labelKey: 'point', icon: Coins },
  { href: '/admin/news', labelKey: 'news', icon: Newspaper },
  { href: '/admin/edu/certificate', labelKey: 'certificate', icon: Award },
  // R3: 智能体市场
  { href: '/admin/agents', labelKey: 'agents', icon: Bot },
  { href: '/admin/agents/categories', labelKey: 'agentCategories', icon: Tag },
  { href: '/admin/agents/examine', labelKey: 'agentExamine', icon: ShieldCheck },
  { href: '/admin/agents/settlement', labelKey: 'agentSettlement', icon: Wallet },
  { href: '/admin/demand-square', labelKey: 'demandSquare', icon: LayoutGrid },
  // R6: 运维监控
  { href: '/admin/ai-cost', labelKey: 'aiCost', icon: Coins },
  // 2026-12-11:定价三页收敛为「定价工作台」,侧栏只留总览入口,治理与价目维护走页内标签。
  {
    href: '/admin/model-pricing',
    labelKey: 'pricing',
    icon: BadgeDollarSign,
    dynamicLabel: '定价工作台',
  },
  // 2026-12-06 去重复入口：原「Agent Token 治理」(agentGovernance) 指向 /admin/agents，
  // 与上方「智能体市场」同址，且该页无 Token 治理功能 ⇒ 删除重复入口，避免同名不同用的两个菜单项。
  // G6 企业治理控制台(2026-10-30 立):组织统账 + 策略编辑/留痕(/api/org/*)
  { href: '/admin/org-governance', labelKey: 'orgGovernance', icon: Building2 },
  // 2026-12-07 收敛:监控只留 /admin/monitor/wallboard 一张总墙;
  // 旧的 monitoring-dashboard 已删除,backend-health 不再挂导航。
  { href: '/admin/performance-dashboard', labelKey: 'performanceDashboard', icon: Gauge },
  { href: '/admin/error-dashboard', labelKey: 'errorDashboard', icon: AlertTriangle },
  { href: '/admin/database-optimization', labelKey: 'databaseOptimization', icon: Database },
  { href: '/admin/event-bus-monitor', labelKey: 'eventBusMonitor', icon: Activity },
  { href: '/admin/gray-release', labelKey: 'grayRelease', icon: GitBranch },
  // R6: API 管理
  { href: '/admin/api-debug', labelKey: 'apiDebug', icon: Terminal },
  { href: '/admin/api-groups', labelKey: 'apiGroups', icon: FolderTree },
  { href: '/admin/api-logs', labelKey: 'apiLogs', icon: ListChecks },
  { href: '/admin/api-usage', labelKey: 'apiUsage', icon: BarChart3 },
  // R6: 开发者工具
  { href: '/admin/developer', labelKey: 'developer', icon: Code2 },
  { href: '/admin/dict', labelKey: 'dict', icon: BookMarked },
  { href: '/admin/sms', labelKey: 'sms', icon: MessageSquareReply },
  // 2026-10-08 管理员短信接码(d1jiema 平台对接)
  { href: '/admin/sms-receive', labelKey: 'smsReceive', icon: Smartphone },
  { href: '/admin/notification-channels', labelKey: 'notificationChannels', icon: BellRing },
  {
    href: '/admin/notification-preferences',
    labelKey: 'notificationPreferences',
    icon: SlidersHorizontal,
  },
  { href: '/admin/notification-logs', labelKey: 'notificationLogs', icon: ScrollText },
  {
    href: '/admin/recommendation-config',
    labelKey: 'recommendationConfig',
    icon: SlidersHorizontal,
  },
  // R6: 其他工具
  { href: '/admin/mobile-adapter', labelKey: 'mobileAdapter', icon: Smartphone },
  { href: '/admin/feedbacks', labelKey: 'feedbacks', icon: MessageSquare },
  { href: '/admin/announcements', labelKey: 'announcements', icon: Megaphone },
  { href: '/admin/docs', labelKey: 'docs', icon: FileText },
  { href: '/admin/help', labelKey: 'help', icon: HelpCircle },
  { href: '/admin/roles', labelKey: 'roles', icon: Shield },
  { href: '/admin/permissions', labelKey: 'permissions', icon: Lock },
  { href: '/admin/workflows', labelKey: 'workflows', icon: Workflow },
  // 人事部(HR,2026-11-09 立):部门/员工/考勤/请假独立板块,复用 @ihui/attendance-core 判定内核
  { href: '/admin/hr-attendance', labelKey: 'dashboard', icon: Users, dynamicLabel: '人事部' },
  // 请假多级审批(2026-11-23):审批链配置 + 待办 + 超时升级一页
  {
    href: '/admin/hr-approval',
    labelKey: 'dashboard',
    icon: Workflow,
    dynamicLabel: '请假审批',
  },
  // 2026-12-07 收敛:财务 AI 统一走主侧栏 /finance-ai;旧 /admin/finance-ai 已删除,后台导航不挂重复入口。
  { href: '/admin/tags', labelKey: 'tags', icon: Tag },
  { href: '/admin/skills', labelKey: 'adminSkills', icon: semanticIconComponent('skill') },
  {
    href: '/admin/skill-market',
    labelKey: 'adminSkills',
    icon: ShoppingCart,
    dynamicLabel: '技能市场交易',
  },
  { href: '/admin/skill-categories', labelKey: 'adminSkillCategories', icon: Tag },
  { href: '/admin/skill-stats', labelKey: 'adminSkillStats', icon: BarChart3 },
  { href: '/admin/skill-versions', labelKey: 'adminSkillVersions', icon: GitBranch },
  { href: '/admin/skill-batch', labelKey: 'adminSkillBatch', icon: Download },
  { href: '/admin/configs', labelKey: 'configs', icon: SlidersHorizontal },
  { href: '/admin/home-schema', labelKey: 'dashboard', icon: LayoutGrid, dynamicLabel: '首页布局' },
  { href: '/admin/integrations', labelKey: 'integrations', icon: Plug },
  // D15④: GitHub App 安装台账 + webhook 配置状态(2026-09-26 立)
  { href: '/admin/github-app', labelKey: 'githubApp', icon: GitBranch },
  { href: '/admin/deploy-diagnosis', labelKey: 'deployDiagnosis', icon: Gauge },
  { href: '/admin/logs', labelKey: 'logs', icon: ScrollText },
  { href: '/admin/events', labelKey: 'events', icon: Activity },
  // API 平台管理
  { href: '/admin/api-platform/apps', labelKey: 'apiPlatformApps', icon: Plug },
  { href: '/admin/api-platform/packages', labelKey: 'apiPlatformPackages', icon: Package },
  { href: '/admin/api-platform/billing', labelKey: 'apiPlatformBilling', icon: CreditCard },
  { href: '/admin/api-platform/usage', labelKey: 'apiPlatformUsage', icon: BarChart3 },
  // 商品管理(支付订单页列表接口不存在,唯一有效动作「发货」已并回订单管理)
  { href: '/admin/shop/products', labelKey: 'shopProducts', icon: ShoppingBag },
  { href: '/admin/shop/funds', labelKey: 'shopFunds', icon: Wallet },
  // OAuth 开放平台
  { href: '/admin/oauth/apps', labelKey: 'oauthApps', icon: Plug },
  { href: '/admin/oauth-audit-dashboard', labelKey: 'oauthAuditDashboard', icon: Shield },
  { href: '/admin/oauth/tokens', labelKey: 'oauthTokens', icon: KeyRound },
  // 监控总仪表盘
  // 2026-12-13 收敛:监控只留 /admin/monitor/panels 一个入口,大屏是它的 view=wallboard 形态。
  // 旧 /admin/monitor/wallboard 路由已删除,不再在导航里保留兼容项。
  { href: '/admin/monitor/funnel', labelKey: 'monitorFunnel', icon: Filter },
  { href: '/admin/monitor/alerts', labelKey: 'monitorAlerts', icon: AlertTriangle },
  // 会员管理(组织成员/角色/权限点均已并入「用户中心」「角色中心」「权限总览」,不再单列重复入口)
  { href: '/admin/member/blacklist', labelKey: 'memberBlacklist', icon: Ban },
  // 系统管理
  { href: '/admin/system/monitor', labelKey: 'systemMonitor', icon: Activity },
  { href: '/admin/system/tasks', labelKey: 'systemTasks', icon: ListChecks },
  // R65: 实名认证审核
  { href: '/admin/realname-audit', labelKey: 'realnameAudit', icon: BadgeCheck },
  // P0/P1 补齐页面（2026-07-12）
  // AI 模块扩展
  { href: '/admin/task-developer', labelKey: 'taskDeveloper', icon: Terminal },
  { href: '/admin/agent-task', labelKey: 'agentTask', icon: ClipboardCheck },
  { href: '/admin/advertise', labelKey: 'advertise', icon: AdIcon },
  { href: '/admin/carousel', labelKey: 'carousel', icon: Images },
  { href: '/admin/ai-gc', labelKey: 'aiGc', icon: Sparkles },
  // P3: 多智能体协作 + RAG 知识库
  { href: '/admin/crew', labelKey: 'crew', icon: Bot },
  { href: '/admin/knowledge-rag', labelKey: 'knowledgeRag', icon: BookOpen },
  { href: '/admin/developer-link', labelKey: 'developerLink', icon: Link2 },
  { href: '/admin/identity-proportion', labelKey: 'identityProportion', icon: Percent },
  { href: '/admin/product-identity', labelKey: 'productIdentity', icon: Box },
  { href: '/admin/user-agent-assets', labelKey: 'userAgentAssets', icon: Boxes },
  { href: '/admin/zhs', labelKey: 'zhsManage', icon: Boxes },
  // Auth 模块扩展
  { href: '/admin/auth-accounts', labelKey: 'authAccounts', icon: Link2 },
  { href: '/admin/auth-dept', labelKey: 'authDept', icon: Network },
  { href: '/admin/auth-find-info', labelKey: 'authFindInfo', icon: HelpCircle },
  { href: '/admin/auth-role', labelKey: 'authRole', icon: Shield },
  { href: '/admin/auth-veri-codes', labelKey: 'authVeriCodes', icon: Hash },
  // 2026-12-07 去重:旧 /admin/login-logs 已删除,
  // 本清单 System 模块下只保留 /admin/system/login-logs 一条真实入口。
  // 教育模块扩展
  { href: '/admin/edu/organization', labelKey: 'eduOrganization', icon: Building2 },
  { href: '/admin/edu/platform', labelKey: 'eduPlatform', icon: School },
  { href: '/admin/edu/user-platform', labelKey: 'eduUserPlatform', icon: UserSquare },
  { href: '/admin/edu/zhs-identity', labelKey: 'eduZhsIdentity', icon: IdCard },
  { href: '/admin/edu/course/audit', labelKey: 'eduCourseAudit', icon: ClipboardCheck },
  { href: '/admin/edu/course/pay', labelKey: 'eduCoursePay', icon: PayIcon },
  { href: '/admin/edu/course/platform-log', labelKey: 'eduCoursePlatformLog', icon: LogIcon },
  // 这三页早已实现、接口也在,但从未挂进这份静态清单 ⇒ 管理员只能手敲 URL 才进得去
  // (本仓反复出现的"造好没装车"型:守门 64 / 115 同族)。
  { href: '/admin/edu/class/schedule', labelKey: 'eduScheduleMgr', icon: School },
  { href: '/admin/edu/student', labelKey: 'student', icon: UserSquare },
  { href: '/admin/edu/finance', labelKey: 'eduFinanceMgr', icon: PayIcon },
  // System 模块扩展
  { href: '/admin/system/login-logs', labelKey: 'systemLoginLogs', icon: History },
  { href: '/admin/system/operation-logs', labelKey: 'systemOperationLogs', icon: FileSearch },
  { href: '/admin/system/tasks/log', labelKey: 'systemTasksLog', icon: LogIcon },
  { href: '/admin/roles/auth-user', labelKey: 'rolesAuthUser', icon: UserCheck },
  { href: '/admin/roles/select-user', labelKey: 'rolesSelectUser', icon: UserPlus },
  // 文件管理
  { href: '/admin/oss/files', labelKey: 'ossFiles', icon: Files },
  // 定向通知派发
  { href: '/admin/notification-dispatch', labelKey: 'notificationDispatch', icon: Bell },
  // 官方页面
  { href: '/admin/contact', labelKey: 'contact', icon: MessageSquare },
  { href: '/admin/about-us', labelKey: 'aboutUs', icon: FileText },
  // R90: 运营监控 + 教育批阅
  { href: '/admin/message-overview', labelKey: 'messageOverview', icon: BarChart3 },
  {
    href: '/admin/plugins-stats',
    labelKey: 'pluginsStats',
    icon: Boxes,
    dynamicLabel: '插件统计',
  },
  { href: '/admin/exam-marking', labelKey: 'examMarking', icon: ClipboardCheck },
  // P1 audit 遗留:试卷管理(未归入分组,保留为扁平 item,路径已修正)
  {
    href: '/admin/edu/exam/papers-random',
    labelKey: 'dashboard',
    icon: LayoutGrid,
    dynamicLabel: '随机试卷',
  },
  {
    href: '/admin/edu/exam/papers-manual',
    labelKey: 'dashboard',
    icon: FileText,
    dynamicLabel: '模拟试卷',
  },
  {
    href: '/admin/edu/exam/papers-template',
    labelKey: 'dashboard',
    icon: LayoutGrid,
    dynamicLabel: '试卷模板',
  },
]

export type AdminGroupKey =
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
        href: '/admin/i18n-dashboard',
        labelKey: 'dashboard',
        icon: Activity,
        dynamicLabel: '多语言看板',
      },
      {
        href: '/admin/system/operation-logs',
        labelKey: 'systemOperationLogs',
        icon: Activity,
        dynamicLabel: '操作日志',
      },
      {
        // 2026-12-07:两条日志项原先都挂 labelKey:'dashboard'(复制粘贴遗留),
        // 顶栏标签因此解析成「仪表盘」——这里归到各自的真键,动态中文名不变。
        href: '/admin/system/login-logs',
        labelKey: 'systemLoginLogs',
        icon: History,
        dynamicLabel: '登录信息',
      },
      {
        href: '/admin/online-users',
        labelKey: 'dashboard',
        icon: Users,
        dynamicLabel: '在线用户',
      },
      {
        href: '/admin/announcements',
        labelKey: 'dashboard',
        icon: Megaphone,
        dynamicLabel: '公告通知',
      },
      {
        href: '/admin/agreements',
        labelKey: 'dashboard',
        icon: ScrollText,
        dynamicLabel: '协议管理',
      },
      {
        href: '/admin/configs',
        labelKey: 'dashboard',
        icon: SlidersHorizontal,
        dynamicLabel: '系统配置',
      },
      {
        href: '/admin/theme',
        labelKey: 'dashboard',
        icon: Sparkles,
        dynamicLabel: '主题外观',
      },
      {
        href: '/admin/menu',
        labelKey: 'dashboard',
        icon: ListChecks,
        dynamicLabel: '菜单管理',
      },
      {
        href: '/admin/oss-config',
        labelKey: 'dashboard',
        icon: Server,
        dynamicLabel: '对象存储配置',
      },
      {
        href: '/admin/oss',
        labelKey: 'dashboard',
        icon: Server,
        dynamicLabel: '存储驱动',
      },
      {
        href: '/admin/schedule',
        labelKey: 'dashboard',
        icon: CalendarClock,
        dynamicLabel: '定时任务',
      },
      {
        href: '/admin/tool/gen',
        labelKey: 'dashboard',
        icon: Code2,
        dynamicLabel: '代码生成器',
      },
      {
        href: '/admin/site-map',
        labelKey: 'dashboard',
        icon: Files,
        dynamicLabel: '全站页面索引',
      }
    ],
  },
  // 内容审核
  {
    groupKey: 'moderation',
    icon: ShieldCheck,
    items: [
      {
        href: '/admin/articles',
        labelKey: 'dashboard',
        icon: FileText,
        dynamicLabel: '文章审核',
      },
      {
        href: '/admin/comments',
        labelKey: 'dashboard',
        icon: MessageSquare,
        dynamicLabel: '评论管理',
      },
      {
        href: '/admin/video-logs',
        labelKey: 'dashboard',
        icon: FileImage,
        dynamicLabel: '视频日志',
      },
      {
        href: '/admin/asks',
        labelKey: 'dashboard',
        icon: HelpCircle,
        dynamicLabel: '问答管理',
      },
      {
        href: '/admin/edu/course',
        labelKey: 'dashboard',
        icon: GraduationCap,
        dynamicLabel: '课程管理',
      },
      {
        href: '/admin/edu/exam',
        labelKey: 'dashboard',
        icon: FileText,
        dynamicLabel: '试卷审核',
      },
      {
        href: '/admin/sensitive-word',
        labelKey: 'dashboard',
        icon: AlertTriangle,
        dynamicLabel: '敏感词',
      },
      {
        href: '/admin/feedbacks',
        labelKey: 'dashboard',
        icon: MessageSquare,
        dynamicLabel: '用户反馈',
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
        labelKey: 'dashboard',
        icon: Banknote,
        dynamicLabel: '提现管理',
      },
      {
        href: '/admin/invoices/applications',
        labelKey: 'dashboard',
        icon: ClipboardCheck,
        dynamicLabel: '发票申请',
      },
      {
        href: '/admin/invoices/titles',
        labelKey: 'dashboard',
        icon: Receipt,
        dynamicLabel: '发票管理',
      },
      { href: '/admin/tax', labelKey: 'dashboard', icon: FileText, dynamicLabel: '税务管理' },
      {
        href: '/admin/exchange-rates',
        labelKey: 'dashboard',
        icon: Coins,
        dynamicLabel: '汇率管理',
      },
      {
        href: '/admin/user-margin',
        labelKey: 'dashboard',
        icon: TrendingUp,
        dynamicLabel: '用户毛利',
      },
      // 2026-12-11:财务账套是客户→账套→凭证→报表→报税的主线,原先侧栏完全没有入口。
      {
        href: '/admin/fin-accounting',
        labelKey: 'dashboard',
        icon: BookOpen,
        dynamicLabel: '财务账套',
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
        labelKey: 'dashboard',
        icon: ClipboardCheck,
        dynamicLabel: '考勤总览',
      },
      {
        href: '/admin/hr-approval',
        labelKey: 'dashboard',
        icon: FileText,
        dynamicLabel: '请假审批',
      },
      {
        href: '/admin/hr-data',
        labelKey: 'dashboard',
        icon: Database,
        dynamicLabel: '人事数据中心',
      },
      {
        href: '/admin/hr-lifecycle',
        labelKey: 'dashboard',
        icon: Workflow,
        dynamicLabel: '人事生命周期',
      },
      {
        href: '/admin/social-insurance',
        labelKey: 'dashboard',
        icon: ShieldCheck,
        dynamicLabel: '社保医保',
      },
      {
        href: '/admin/post',
        labelKey: 'dashboard',
        icon: IdCard,
        dynamicLabel: '岗位管理',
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
        labelKey: 'dashboard',
        icon: Tag,
        dynamicLabel: '智能体分类',
      },
      {
        href: '/admin/agent-rules',
        labelKey: 'dashboard',
        icon: Shield,
        dynamicLabel: '智能体规则',
      },
      {
        href: '/admin/agents/examine',
        labelKey: 'dashboard',
        icon: ShieldCheck,
        dynamicLabel: '智能体审核',
      },
      {
        href: '/admin/ai-models',
        labelKey: 'dashboard',
        icon: SlidersHorizontal,
        dynamicLabel: '大模型配置',
      },
      {
        href: '/admin/ai-skills',
        labelKey: 'dashboard',
        icon: Blocks,
        dynamicLabel: '技能管理',
      },
      {
        href: '/admin/ai-metrics',
        labelKey: 'dashboard',
        icon: Gauge,
        dynamicLabel: 'AI 指标',
      },
      {
        href: '/admin/ai-feed',
        labelKey: 'dashboard',
        icon: Newspaper,
        dynamicLabel: 'AI 资讯采集',
      },
      {
        href: '/admin/ai-world/sites',
        labelKey: 'dashboard',
        icon: Link2,
        dynamicLabel: 'AI 世界站点',
      },
      { href: '/admin/relay', labelKey: 'adminRelayOverview', icon: Zap },
      { href: '/admin/relay/models', labelKey: 'adminRelayModels', icon: Package },
    ],
  },
  // 营销直播
  {
    groupKey: 'marketing',
    icon: Megaphone,
    items: [
      { href: '/admin/lottery', labelKey: 'dashboard', icon: Sparkles, dynamicLabel: '抽奖活动' },
      { href: '/admin/carousel', labelKey: 'dashboard', icon: Images, dynamicLabel: '横幅轮播' },
      {
        href: '/admin/signin-rule',
        labelKey: 'dashboard',
        icon: CalendarClock,
        dynamicLabel: '签到规则',
      },
      {
        href: '/admin/distribution',
        labelKey: 'dashboard',
        icon: GitBranch,
        dynamicLabel: '分销中心',
      },
      {
        href: '/admin/member-groups',
        labelKey: 'dashboard',
        icon: Users,
        dynamicLabel: '会员分组',
      },
      {
        href: '/admin/points-mall',
        labelKey: 'dashboard',
        icon: ShoppingBag,
        dynamicLabel: '积分商城',
      },
      {
        href: '/admin/promotion-rule',
        labelKey: 'dashboard',
        icon: Percent,
        dynamicLabel: '促销规则',
      },
      {
        href: '/admin/live/lecturers',
        labelKey: 'dashboard',
        icon: UserCheck,
        dynamicLabel: '讲师管理',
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
        labelKey: 'dashboard',
        icon: School,
        dynamicLabel: '教育中心',
      },
      { href: '/admin/edu/learn', labelKey: 'dashboard', icon: Network, dynamicLabel: '学习地图' },
      {
        href: '/admin/edu/certificate',
        labelKey: 'dashboard',
        icon: Award,
        dynamicLabel: '证书管理',
      },
      { href: '/admin/edu/student', labelKey: 'dashboard', icon: Users, dynamicLabel: '学员管理' },
      { href: '/admin/edu/finance', labelKey: 'dashboard', icon: Wallet, dynamicLabel: '教育财务' },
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
        labelKey: 'dashboard',
        icon: BarChart3,
        dynamicLabel: '分析中心',
      },
      {
        href: '/admin/behavior-analytics',
        labelKey: 'behaviorAnalytics',
        icon: MousePointerClick,
        dynamicLabel: '行为分析',
      },
      { href: '/admin/user-stat', labelKey: 'dashboard', icon: Users, dynamicLabel: '用户统计' },
      {
        href: '/admin/revenue-stat',
        labelKey: 'dashboard',
        icon: Banknote,
        dynamicLabel: '营收统计',
      },
    ],
  },
  // 客服工单
  {
    groupKey: 'support',
    icon: MessageSquare,
    items: [
      {
        href: '/admin/customer-service',
        labelKey: 'dashboard',
        icon: MessageSquare,
        dynamicLabel: '在线客服',
      },
      {
        href: '/admin/ticket',
        labelKey: 'dashboard',
        icon: MessageSquare,
        dynamicLabel: '工单管理',
      },
      {
        href: '/admin/ticket-reply',
        labelKey: 'dashboard',
        icon: MessageSquareReply,
        dynamicLabel: '工单回复',
      },
    ],
  },
  // 社区圈子
  {
    groupKey: 'community',
    icon: Users,
    items: [
      {
        href: '/admin/circles',
        labelKey: 'dashboard',
        icon: Users,
        dynamicLabel: '圈子管理',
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
        labelKey: 'dashboard',
        icon: Tag,
        dynamicLabel: '资源标签',
      },
      {
        href: '/admin/resources/products',
        labelKey: 'dashboard',
        icon: Package,
        dynamicLabel: '资源商品',
      },
    ],
  },
  // 开发者中心
  {
    groupKey: 'developer',
    icon: Code2,
    items: [
      {
        href: '/admin/gen-ui',
        labelKey: 'dashboard',
        icon: Code2,
        dynamicLabel: '生成式 UI 管理台',
      },
      {
        href: '/admin/menu-permission',
        labelKey: 'dashboard',
        icon: Lock,
        dynamicLabel: '菜单权限',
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
  // 系统运维:2026-12-17 菜单收敛后只保留「健康检查」主入口(其余运维页留在页面直达,不再挂侧栏)。
  {
    groupKey: 'ops',
    icon: Terminal,
    items: [
      {
        href: '/admin/backend-health',
        labelKey: 'dashboard',
        icon: Activity,
        dynamicLabel: '健康检查',
      },
    ],
  },
]
