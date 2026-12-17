// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { LayoutDashboard, ShieldCheck, ChevronDown, LayoutGrid, Search } from 'lucide-react'

import { Button, TapTarget } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { TruncatedText } from '@/components/common'
import { useAdminRouters } from '@/hooks/use-admin-routers'

import {
  ADMIN_NAV,
  ADMIN_NAV_GROUPS,
  type AdminGroupKey,
  type AdminNavGroup,
  type AdminNavItem,
} from './admin-nav-groups'
import { groupMoreNavItems } from './admin-nav-more-groups'

export type { AdminGroupKey, AdminNavGroup, AdminNavItem } from './admin-nav-groups'

/**
 * 11 大运营域可折叠分组
 * - 73 个 audit 新增 item 归属到对应分组
 * - 默认全部展开
 * - localStorage key `adminNav.collapsed` 记忆用户折叠偏好
 */

/** i18n 静态映射表 — 用于消除 `t(`nav.${labelKey}`)` 动态拼接 */
const NAV_LABEL_KEY: Record<AdminNavItem['labelKey'], string> = {
  dashboard: 'nav.dashboard',
  users: 'nav.users',
  projects: 'nav.projects',
  orders: 'nav.orders',
  roles: 'nav.roles',
  permissions: 'nav.permissions',
  workflows: 'nav.workflows',
  tags: 'nav.tags',
  feedbacks: 'nav.feedbacks',
  announcements: 'nav.announcements',
  docs: 'nav.docs',
  help: 'nav.help',
  configs: 'nav.configs',
  integrations: 'nav.integrations',
  deployDiagnosis: 'nav.adminDeployDiagnosis',
  githubApp: 'nav.githubApp',
  logs: 'nav.logs',
  events: 'nav.events',
  exam: 'nav.exam',
  learn: 'nav.learn',
  members: 'nav.members',
  resources: 'nav.resources',
  live: 'nav.live',
  news: 'nav.news',
  certificate: 'nav.certificate',
  point: 'nav.point',
  agents: 'nav.agents',
  agentCategories: 'nav.agentCategories',
  agentExamine: 'nav.agentExamine',
  agentSettlement: 'nav.agentSettlement',
  demandSquare: 'nav.demandSquare',
  backendHealth: 'nav.backendHealth',
  performanceDashboard: 'nav.performanceDashboard',
  databaseOptimization: 'nav.databaseOptimization',
  eventBusMonitor: 'nav.eventBusMonitor',
  grayRelease: 'nav.grayRelease',
  apiDebug: 'nav.apiDebug',
  apiGroups: 'nav.apiGroups',
  apiLogs: 'nav.apiLogs',
  apiUsage: 'nav.apiUsage',
  developer: 'nav.developer',
  dict: 'nav.dict',
  sms: 'nav.sms',
  smsReceive: 'nav.smsReceive',
  notificationChannels: 'nav.notificationChannels',
  notificationPreferences: 'nav.notificationPreferences',
  notificationLogs: 'nav.notificationLogs',
  recommendationConfig: 'nav.recommendationConfig',
  mobileAdapter: 'nav.mobileAdapter',
  oauthAuditDashboard: 'nav.oauthAuditDashboard',
  errorDashboard: 'nav.errorDashboard',
  monitoringDashboard: 'nav.monitoringDashboard',
  refund: 'nav.refund',
  apiPlatformApps: 'nav.apiPlatformApps',
  apiPlatformPackages: 'nav.apiPlatformPackages',
  apiPlatformBilling: 'nav.apiPlatformBilling',
  apiPlatformUsage: 'nav.apiPlatformUsage',
  shopProducts: 'nav.shopProducts',
  shopFunds: 'nav.shopFunds',
  oauthApps: 'nav.oauthApps',
  oauthTokens: 'nav.oauthTokens',
  monitorDashboard: 'nav.monitorDashboard',
  monitorWallboard: 'nav.monitorWallboard',
  monitorFunnel: 'nav.monitorFunnel',
  monitorAlerts: 'nav.monitorAlerts',
  memberUsers: 'nav.memberUsers',
  memberRoles: 'nav.memberRoles',
  memberPermissions: 'nav.memberPermissions',
  memberBlacklist: 'nav.memberBlacklist',
  systemMonitor: 'nav.systemMonitor',
  systemTasks: 'nav.systemTasks',
  realnameAudit: 'nav.realnameAudit',
  agentRules: 'nav.agentRules',
  taskDeveloper: 'nav.taskDeveloper',
  contact: 'nav.contact',
  aboutUs: 'nav.aboutUs',
  aiGc: 'nav.aiGc',
  advertise: 'nav.advertise',
  carousel: 'nav.carousel',
  zhsManage: 'nav.zhsManage',
  agentTask: 'nav.agentTask',
  agentRule: 'nav.agentRule',
  developerLink: 'nav.developerLink',
  identityProportion: 'nav.identityProportion',
  productIdentity: 'nav.productIdentity',
  userAgentAudio: 'nav.userAgentAudio',
  userAgentContext: 'nav.userAgentContext',
  userAgentImage: 'nav.userAgentImage',
  userAgentAssets: 'nav.userAgentAssets',
  authAccounts: 'nav.authAccounts',
  authDept: 'nav.authDept',
  authFindInfo: 'nav.authFindInfo',
  authRole: 'nav.authRole',
  authUserVip: 'nav.authUserVip',
  authVeriCodes: 'nav.authVeriCodes',
  eduOrganization: 'nav.eduOrganization',
  eduPlatform: 'nav.eduPlatform',
  eduUserPlatform: 'nav.eduUserPlatform',
  eduZhsIdentity: 'nav.eduZhsIdentity',
  eduCourseAudit: 'nav.eduCourseAudit',
  eduCoursePay: 'nav.eduCoursePay',
  eduCoursePlatformLog: 'nav.eduCoursePlatformLog',
  eduScheduleMgr: 'nav.eduScheduleMgr',
  eduFinanceMgr: 'nav.eduFinanceMgr',
  student: 'nav.student',
  systemLoginLogs: 'nav.systemLoginLogs',
  systemOperationLogs: 'nav.systemOperationLogs',
  systemTasksLog: 'nav.systemTasksLog',
  rolesAuthUser: 'nav.rolesAuthUser',
  rolesSelectUser: 'nav.rolesSelectUser',
  ossFiles: 'nav.ossFiles',
  notificationDispatch: 'nav.notificationDispatch',
  messageOverview: 'nav.messageOverview',
  visitTracking: 'nav.visitTracking',
  behaviorAnalytics: 'nav.behaviorAnalytics',
  examMarking: 'nav.examMarking',
  crew: 'nav.crew',
  knowledgeRag: 'nav.knowledgeRag',
  saasTenants: 'nav.saasTenants',
  saasCertificates: 'nav.saasCertificates',
  pluginsStats: 'nav.pluginsStats',
  aiCost: 'nav.aiCost',
  pricing: 'nav.pricing',
  orgGovernance: 'nav.orgGovernance',
  adminRelayOverview: 'nav.adminRelayOverview',
  adminRelayModels: 'nav.adminRelayModels',
  adminRelayKeyPool: 'nav.adminRelayKeyPool',
  adminRelayDiscovery: 'nav.adminRelayDiscovery',
  adminRelayLogs: 'nav.adminRelayLogs',
  adminRelayModelMappings: 'nav.adminRelayModelMappings',
  imChannels: 'nav.imChannels',
  topupConfig: 'nav.topupConfig',
  relayParamOps: 'nav.relayParamOps',
  adminRelayAlertRules: 'nav.adminRelayAlertRules',
  adminRelayCapacity: 'nav.adminRelayCapacity',
  adminRelayInsights: 'nav.adminRelayInsights',
  adminRelayEnterprise: 'nav.adminRelayEnterprise',
  adminRelayPlugins: 'nav.adminRelayPlugins',
  adminRelayPeakPricing: 'nav.adminRelayPeakPricing',
  adminRelayKeyScheduling: 'nav.adminRelayKeyScheduling',
  adminRelayErrorRules: 'nav.adminRelayErrorRules',
  adminRelayPromptAudit: 'nav.adminRelayPromptAudit',
  adminRelayUserAttributes: 'nav.adminRelayUserAttributes',
  adminRelayDataManagement: 'nav.adminRelayDataManagement',
  adminBackupJobs: 'nav.adminBackupJobs',
  adminSkills: 'nav.adminSkills',
  adminSkillCategories: 'nav.adminSkillCategories',
  adminSkillStats: 'nav.adminSkillStats',
  adminSkillVersions: 'nav.adminSkillVersions',
  adminSkillBatch: 'nav.adminSkillBatch',
}

/** i18n 静态映射表 — 指向既有 nav.adminGroup.*(五语齐备,不新造第二份组名) */
const NAV_GROUP_KEY: Record<AdminGroupKey, string> = {
  operation: 'nav.adminGroup.operation',
  moderation: 'nav.adminGroup.moderation',
  finance: 'nav.adminGroup.finance',
  hr: 'nav.adminGroup.hr',
  aiAgent: 'nav.adminGroup.aiAgent',
  marketing: 'nav.adminGroup.marketing',
  courseExam: 'nav.adminGroup.courseExam',
  analytics: 'nav.adminGroup.analytics',
  support: 'nav.adminGroup.support',
  community: 'nav.adminGroup.community',
  resource: 'nav.adminGroup.resource',
  developer: 'nav.adminGroup.developer',
  saas: 'nav.adminGroup.saas',
  ops: 'nav.adminGroup.ops',
}

const STORAGE_KEY = 'adminNav.collapsed'
/** 2026-12-13:旧后台别名页已物理删除,动态菜单只剩真实入口。 */
const REDUNDANT_ADMIN_HREFS = new Set([
  '/admin/projects',
  '/admin/live',
  '/admin/point',
  '/admin/news',
  '/admin/agents/settlement',
  '/admin/demand-square',
  '/admin/ai-cost',
  '/admin/org-governance',
  '/admin/performance-dashboard',
  '/admin/error-dashboard',
  '/admin/gray-release',
  '/admin/api-groups',
  '/admin/api-logs',
  '/admin/api-usage',
  '/admin/developer',
  '/admin/dict',
  '/admin/sms',
  '/admin/sms-receive',
  '/admin/notification-channels',
  '/admin/notification-preferences',
  '/admin/notification-logs',
  '/admin/recommendation-config',
  '/admin/mobile-adapter',
  '/admin/docs',
  '/admin/help',
  '/admin/roles',
  '/admin/permissions',
  '/admin/workflows',
  '/admin/tags',
  '/admin/skills',
  '/admin/skill-market',
  '/admin/skill-categories',
  '/admin/skill-stats',
  '/admin/skill-versions',
  '/admin/skill-batch',
  '/admin/home-schema',
  '/admin/integrations',
  '/admin/github-app',
  '/admin/logs',
  '/admin/events',
  '/admin/api-platform/apps',
  '/admin/api-platform/packages',
  '/admin/api-platform/billing',
  '/admin/api-platform/usage',
  '/admin/shop/products',
  '/admin/shop/funds',
  '/admin/oauth/apps',
  '/admin/oauth-audit-dashboard',
  '/admin/oauth/tokens',
  '/admin/monitor/funnel',
  '/admin/monitor/alerts',
  '/admin/member/blacklist',
  '/admin/system/monitor',
  '/admin/system/tasks',
  '/admin/realname-audit',
  '/admin/task-developer',
  '/admin/agent-task',
  '/admin/advertise',
  '/admin/ai-gc',
  '/admin/crew',
  '/admin/knowledge-rag',
  '/admin/developer-link',
  '/admin/identity-proportion',
  '/admin/product-identity',
  '/admin/user-agent-assets',
  '/admin/zhs',
  '/admin/auth-accounts',
  '/admin/auth-dept',
  '/admin/auth-find-info',
  '/admin/auth-role',
  '/admin/auth-veri-codes',
  '/admin/edu/organization',
  '/admin/edu/platform',
  '/admin/edu/user-platform',
  '/admin/edu/zhs-identity',
  '/admin/edu/course/audit',
  '/admin/edu/course/pay',
  '/admin/edu/course/platform-log',
  '/admin/system/tasks/log',
  '/admin/roles/auth-user',
  '/admin/roles/select-user',
  '/admin/oss/files',
  '/admin/notification-dispatch',
  '/admin/contact',
  '/admin/about-us',
  '/admin/message-overview',
  '/admin/plugins-stats',
  '/admin/exam-marking',
  '/admin/edu/exam/papers-random',
  '/admin/edu/exam/papers-manual',
  '/admin/edu/exam/papers-template',
  '/admin/user-agent-audio',
  '/admin/user-agent-context',
  '/admin/user-agent-image',
])
const GROUPED_HREFS = new Set<string>(ADMIN_NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href)))
/** 2026-12-17:后台侧栏收敛(220→80 项)。低频/运维调试/重复子页不再挂侧栏,页面本身仍可直达;取消隐藏即恢复入口。 */
const SIDEBAR_HIDDEN_GROUP_HREFS = new Set<string>([
  '/admin/i18n-dashboard/compare',
  '/admin/comment-logs',
  '/admin/edu/exam/questions',
  '/admin/live/categories',
  '/admin/gen-apps/reports',
  '/admin/demand-audit',
  '/admin/relay/key-pool',
  '/admin/relay/account-pool',
  '/admin/relay/auth-sessions',
  '/admin/relay/tasks',
  '/admin/relay/discovery',
  '/admin/relay/logs',
  '/admin/relay/alert-rules',
  '/admin/relay/capacity',
  '/admin/relay/insights',
  '/admin/relay/enterprise',
  '/admin/relay/plugins',
  '/admin/relay/peak-pricing',
  '/admin/relay/key-scheduling',
  '/admin/relay/error-rules',
  '/admin/relay/prompt-audit',
  '/admin/relay/user-attributes',
  '/admin/relay/data-management',
  '/admin/backup-jobs',
  '/admin/relay/channels',
  '/admin/relay-param-ops',
  '/admin/channel-quota',
  '/admin/topup-config',
  '/admin/im-channels',
  '/admin/wechat-hub',
  '/admin/search-hot-words',
  '/admin/vip-enterprise-leads',
  '/admin/vip-funnel',
  '/admin/monetization',
  '/admin/edu/answer/online',
  '/admin/edu/exam/categories',
  '/admin/edu/exam/records',
  '/admin/edu/class/schedule',
  '/admin/downloads',
  '/admin/monitor/panels',
  '/admin/private-letters',
  '/admin/circles/dynamics',
  '/admin/news/categories',
  '/admin/database-optimization',
  '/admin/redis-monitor',
  '/admin/api-debug',
  '/admin/event-bus-monitor',
  '/admin/deploy-diagnosis',
  '/admin/server-recovery',
])
const VISIBLE_ADMIN_GROUPS = ADMIN_NAV_GROUPS.map((g) => ({
  ...g,
  items: g.items.filter((i) => !SIDEBAR_HIDDEN_GROUP_HREFS.has(i.href)),
})).filter((g) => g.items.length > 0)
/** 2026-12-07:后台天天要点的入口固定在首屏,其余未归组入口收进「更多」。 */
const PINNED_FLAT_HREFS = new Set([
  '/admin',
  '/admin/users',
  '/admin/orders',
  '/admin/refund',
  '/admin/agents',
  '/admin/resources',
  '/admin/configs',
])

function loadCollapsed(): Set<AdminGroupKey> {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((v): v is AdminGroupKey => typeof v === 'string'))
  } catch {
    return new Set()
  }
}

export function AdminNav({ children }: { children: React.ReactNode }) {
  // 注:NAV_LABEL_KEY 映射表用的是 'nav.xxx' 完整 key,需用不限命名空间的 useTranslations()
  // 不能用 useTranslations('admin')(admin 命名空间不存在会 fallback 显示 key 本身)
  const t = useTranslations()
  const pathname = usePathname()
  const { list: dynamicList, loaded } = useAdminRouters()
  const [collapsed, setCollapsed] = React.useState<Set<AdminGroupKey>>(() => new Set())
  // 2026-12-07 收敛:未归组的 130+ 条旧扁平入口默认收起,只留一个「更多功能」。
  // 此前它们全部铺在 12 个分组上方,后台侧栏首屏就是一条看不到头的链接墙。
  const [showAllFlat, setShowAllFlat] = React.useState(false)
  // 「更多」里仍有一百多条未归组入口:给一个就地筛选框,避免逐条滚动找功能。
  const [flatQuery, setFlatQuery] = React.useState('')

  React.useEffect(() => {
    setCollapsed(loadCollapsed())
  }, [])

  const toggleGroup = React.useCallback((key: AdminGroupKey) => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]))
      } catch {
        // localStorage 写入失败时静默忽略(隐私模式 / 配额超限)
      }
      return next
    })
  }, [])

  // 2026-12-11:定价/分析/用户中心收敛后,页内标签的兄弟路由仍要高亮同一个侧栏入口,
  // 否则从「价目维护」「访问趋势」「VIP 记录」进来时侧栏像丢了当前位置。
  const WORKSPACE_ACTIVE_HREF: Record<string, string> = {
    '/admin/model-pricing-console': '/admin/model-pricing',
    '/admin/ai-pricing': '/admin/model-pricing',
    '/admin/visit-tracking': '/admin/bi-dashboard',
    '/admin/visit-trend': '/admin/bi-dashboard',
    '/admin/statistics': '/admin/bi-dashboard',
    '/admin/members': '/admin/users',
    '/admin/auth-user-vip': '/admin/users',
    '/admin/providers-health': '/admin/backend-health',
    '/admin/behavior': '/admin/behavior-analytics',
    '/admin/edu-settings': '/admin/edu',
    '/admin/meta-learner': '/admin/edu',
    '/admin/edu/student/levels': '/admin/edu/student',
    '/admin/edu/exam/arrangements': '/admin/edu/exam',
    '/admin/edu/finance/invoices': '/admin/edu/finance',
    '/admin/edu/finance/statistics': '/admin/edu/finance',
    '/admin/edu/course/trash': '/admin/edu/course',
  }
  const activePath = WORKSPACE_ACTIVE_HREF[pathname] ?? pathname
  const isActive = (href: string) =>
    href === '/admin' ? activePath === '/admin' : activePath.startsWith(href)

  // 旧版扁平 nav items:仅保留未归入分组的条目
  const flatItems: AdminNavItem[] = React.useMemo(() => {
    if (loaded && dynamicList.length > 0) {
      const dynItems = dynamicList
        .filter((r) => r.visible !== 0 && r.path)
        .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
        .map((r) => ({
          href: r.path,
          labelKey: 'dashboard' as const,
          icon: LayoutDashboard,
          dynamicLabel: r.name,
        }))
        .filter((r) => !GROUPED_HREFS.has(r.href))
        .filter((r) => !REDUNDANT_ADMIN_HREFS.has(r.href))
      return dynItems
    }
    return ADMIN_NAV.filter((n) => !GROUPED_HREFS.has(n.href) && !REDUNDANT_ADMIN_HREFS.has(n.href))
  }, [loaded, dynamicList])

  // 常用入口钉在最上面;其余未归组入口收进「更多」。
  const pinnedFlatItems = React.useMemo(
    () => flatItems.filter((i) => PINNED_FLAT_HREFS.has(i.href)),
    [flatItems],
  )
  const moreFlatItems = React.useMemo(
    () => flatItems.filter((i) => !PINNED_FLAT_HREFS.has(i.href)),
    [flatItems],
  )

  const labelOfItem = React.useCallback(
    (item: AdminNavItem) => item.dynamicLabel ?? t(NAV_LABEL_KEY[item.labelKey] ?? 'nav.unknown'),
    [t],
  )
  const visibleMoreFlatItems = React.useMemo(() => {
    const q = flatQuery.trim().toLowerCase()
    if (!q) return moreFlatItems
    return moreFlatItems.filter(
      (item) => labelOfItem(item).toLowerCase().includes(q) || item.href.toLowerCase().includes(q),
    )
  }, [moreFlatItems, flatQuery, labelOfItem])
  // 搜索后同样保留分节，命中的结果按所属模块落位，不再退回一条长列表。
  const visibleMoreSections = React.useMemo(
    () => groupMoreNavItems(visibleMoreFlatItems),
    [visibleMoreFlatItems],
  )

  // 当前页若在收起区里,自动展开一次,避免「打开了页面但侧栏没有高亮项」。
  React.useEffect(() => {
    if (moreFlatItems.some((i) => pathname.startsWith(i.href))) setShowAllFlat(true)
  }, [moreFlatItems, pathname])

  const renderItem = (item: AdminNavItem, active: boolean, compact = false) => {
    const Icon = item.icon
    return (
      <Link
        key={item.href}
        href={item.href}
        className={cn(
          'flex items-center gap-2.5 rounded-md font-medium transition-colors',
          compact ? 'px-3 py-1.5 text-label' : 'px-3 py-2 text-body',
          active
            ? 'bg-primary/10 text-primary'
            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
        )}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <TruncatedText value={labelOfItem(item)} className="min-w-0 flex-1 whitespace-nowrap" />
      </Link>
    )
  }

  const renderGroup = (group: AdminNavGroup) => {
    const GroupIcon = group.icon
    const isCollapsed = collapsed.has(group.groupKey)
    const hasActive = group.items.some((i) => isActive(i.href))
    return (
      <div key={group.groupKey} className="space-y-1">
        <TapTarget
          type="button"
          aria-expanded={!isCollapsed}
          aria-controls={`admin-nav-group-${group.groupKey}`}
          onClick={() => toggleGroup(group.groupKey)}
          className={cn(
            'flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-label font-semibold uppercase tracking-wider transition-colors',
            hasActive
              ? 'text-primary'
              : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
          )}
        >
          <GroupIcon className="h-3.5 w-3.5 shrink-0" />
          <TruncatedText
            value={t(NAV_GROUP_KEY[group.groupKey])}
            className="min-w-0 flex-1 text-left whitespace-nowrap"
          />
          <span className="text-size-badge tabular-nums text-muted-foreground/70">
            {group.items.length}
          </span>
          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 shrink-0 transition-transform duration-200',
              isCollapsed && '-rotate-90',
            )}
          />
        </TapTarget>
        {!isCollapsed && (
          <div
            id={`admin-nav-group-${group.groupKey}`}
            className="ml-2 space-y-1 rounded-md bg-muted/30 p-1.5"
          >
            {group.items.map((item) => renderItem(item, isActive(item.href)))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 min-[1024px]:gap-6 min-[1024px]:flex-row">
      <aside className="hidden w-52 shrink-0 self-start min-[1024px]:sticky min-[1024px]:top-4 min-[1024px]:block">
        <div className="mb-4 flex items-center gap-2 px-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <span className="text-base font-semibold tracking-tight">{t('title')}</span>
        </div>
        <nav className="space-y-3">
          {pinnedFlatItems.length > 0 && (
            <div className="space-y-1">
              {pinnedFlatItems.map((item) => renderItem(item, isActive(item.href)))}
            </div>
          )}
          {moreFlatItems.length > 0 && (
            <div className="space-y-1">
              <TapTarget
                type="button"
                aria-expanded={showAllFlat}
                aria-controls="admin-nav-more"
                onClick={() => setShowAllFlat((v) => !v)}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-label font-semibold uppercase tracking-wider transition-colors',
                  showAllFlat
                    ? 'text-primary'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 flex-1 truncate text-left">{t('common.more')}</span>
                <span className="text-size-badge tabular-nums text-muted-foreground/70">
                  {moreFlatItems.length}
                </span>
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 shrink-0 transition-transform duration-200',
                    !showAllFlat && '-rotate-90',
                  )}
                />
              </TapTarget>
              {showAllFlat && (
                <div id="admin-nav-more" className="ml-2 space-y-1 rounded-md bg-muted/30 p-1.5">
                  <div className="relative px-0.5 pb-1">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="search"
                      value={flatQuery}
                      onChange={(event) => setFlatQuery(event.target.value)}
                      placeholder={t('common.search')}
                      aria-label={t('common.search')}
                      className="h-8 w-full rounded-md border border-stroke-default bg-background pl-8 pr-2 text-label outline-none focus:border-stroke-focus"
                    />
                  </div>
                  {visibleMoreSections.map((section) => (
                    <div key={section.groupKey} className="space-y-0.5">
                      <div className="flex items-center justify-between px-2 pb-0.5 pt-1.5 text-size-badge font-semibold uppercase tracking-wider text-muted-foreground/70">
                        <span>{t(NAV_GROUP_KEY[section.groupKey])}</span>
                        <span className="tabular-nums">{section.items.length}</span>
                      </div>
                      {section.items.map((item) => renderItem(item, isActive(item.href)))}
                    </div>
                  ))}
                  {visibleMoreFlatItems.length === 0 && (
                    <p className="px-2 py-1.5 meta-text">{t('common.empty')}</p>
                  )}
                </div>
              )}
            </div>
          )}
          {VISIBLE_ADMIN_GROUPS.map(renderGroup)}
        </nav>
      </aside>

      <nav className="flex flex-wrap gap-1 rounded-md bg-muted/40 p-2 pb-2 min-[1024px]:hidden">
        {pinnedFlatItems.map((item) => renderItem(item, isActive(item.href), true))}
        {(moreFlatItems.length > 0 || VISIBLE_ADMIN_GROUPS.length > 0) && (
          <Button
            variant="ghost"
            type="button"
            aria-expanded={showAllFlat}
            aria-controls="admin-nav-mobile-more"
            onClick={() => setShowAllFlat((v) => !v)}
            className="gap-1.5 px-3 py-1.5 text-label font-medium text-muted-foreground"
          >
            <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
            {t('common.more')}
            <span className="text-size-badge tabular-nums text-muted-foreground/70">
              {VISIBLE_ADMIN_GROUPS.reduce(
                (sum, group) => sum + group.items.length,
                moreFlatItems.length,
              )}
            </span>
            <ChevronDown
              className={cn(
                'h-3.5 w-3.5 shrink-0 transition-transform duration-200',
                !showAllFlat && '-rotate-90',
              )}
            />
          </Button>
        )}
        {showAllFlat && (
          <div id="admin-nav-mobile-more" className="w-full space-y-2 pt-1">
            {VISIBLE_ADMIN_GROUPS.map((group) => (
              <div key={group.groupKey} className="space-y-1">
                <div className="px-2 pt-1 text-label font-semibold text-muted-foreground">
                  {t(NAV_GROUP_KEY[group.groupKey])}
                </div>
                {group.items.map((item) => renderItem(item, isActive(item.href), true))}
              </div>
            ))}
            {moreFlatItems.map((item) => renderItem(item, isActive(item.href), true))}
          </div>
        )}
      </nav>

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

export default AdminNav
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
