// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { ChevronDown } from '@/components/icons/lucide-safe'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { useTranslations } from 'next-intl'

import { MENU_ITEM_CLASS } from '@/lib/menu-item'
import { cn } from '@/lib/utils'

export interface AdminWorkspaceTab {
  href: string
  /** i18n 键（adminWorkspace 命名空间） */
  labelKey: string
}

/** 定价工作台:总览、治理、价目维护共用一套入口,避免三套页面各挂各的。 */
export const PRICING_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/model-pricing', labelKey: 'modelPricing' },
  { href: '/admin/model-pricing-console', labelKey: 'modelPricingConsole' },
  { href: '/admin/ai-pricing', labelKey: 'aiPricing' },
]

/** 分析中心:经营总览、访问统计、访问趋势、统计快照统一入口。 */
export const ANALYTICS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/bi-dashboard', labelKey: 'biDashboard' },
  { href: '/admin/visit-tracking', labelKey: 'visitTracking' },
  { href: '/admin/visit-trend', labelKey: 'visitTrend' },
  { href: '/admin/statistics', labelKey: 'statistics' },
  { href: '/admin/downloads', labelKey: 'downloads' },
]

/** 用户中心:全部用户、会员、VIP 记录统一入口;组织成员已并入全部用户。 */
export const USER_CENTER_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/users', labelKey: 'users' },
  { href: '/admin/members', labelKey: 'members' },
  { href: '/admin/auth-user-vip', labelKey: 'authUserVip' },
  { href: '/admin/members/levels', labelKey: 'membersLevels' },
]

/** 健康检查:系统后端与 AI 供应商状态统一入口,排障时不用在两页之间猜。 */
export const HEALTH_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/backend-health', labelKey: 'backendHealth' },
  { href: '/admin/providers-health', labelKey: 'providersHealth' },
]

/** 行为分析:事件统计与观看记录统一入口。 */
export const BEHAVIOR_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/behavior-analytics', labelKey: 'behaviorAnalytics' },
  { href: '/admin/behavior', labelKey: 'behavior' },
]

/** 教育中心:教育总览、教育设置、AI 经验学习统一入口。 */
export const EDU_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu', labelKey: 'edu' },
  { href: '/admin/edu-settings', labelKey: 'eduSettings' },
  { href: '/admin/meta-learner', labelKey: 'metaLearner' },
]

/** 学习管理:课程章节、课程分类、报名记录、专题分类统一入口。 */
export const LEARN_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/course/chapters', labelKey: 'eduCourseChapters' },
  { href: '/admin/edu/course/categories', labelKey: 'eduCourseCategories' },
  { href: '/admin/edu/learn/signup-batch', labelKey: 'eduLearnSignupBatch' },
  { href: '/admin/edu/learn/signup-batchlesson', labelKey: 'eduLearnSignupBatchlesson' },
  { href: '/admin/edu/learn/topics', labelKey: 'eduLearnTopics' },
]

/** 学员管理:学员列表与等级配置统一入口。 */
export const STUDENT_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/student', labelKey: 'eduStudent' },
  { href: '/admin/edu/student/levels', labelKey: 'eduStudentLevels' },
]

/** 考试管理:考试主页、场次安排、成绩、排名统一入口。 */
export const EXAM_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/exam', labelKey: 'eduExam' },
  { href: '/admin/edu/exam/arrangements', labelKey: 'eduExamArrangements' },
  { href: '/admin/edu/exam/questions', labelKey: 'eduExamQuestions' },
  { href: '/admin/edu/exam/categories', labelKey: 'eduExamCategories' },
  { href: '/admin/edu/exam/grades', labelKey: 'eduExamGrades' },
  { href: '/admin/edu/exam/records', labelKey: 'eduExamRecords' },
  { href: '/admin/edu/exam/ranking', labelKey: 'eduExamRanking' },
]

/** 教育财务:支付日志、发票管理、财务统计统一入口。 */
export const EDU_FINANCE_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/finance', labelKey: 'eduFinance' },
  { href: '/admin/edu/finance/invoices', labelKey: 'eduFinanceInvoices' },
  { href: '/admin/edu/finance/statistics', labelKey: 'eduFinanceStatistics' },
]

/** 课程管理:课程列表与回收站统一入口。 */
export const COURSE_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/course', labelKey: 'eduCourse' },
  { href: '/admin/edu/course/trash', labelKey: 'eduCourseTrash' },
]

/** 证书管理:证书、模板、已发放统一入口(模板与已发放此前零入口)。 */
export const CERTIFICATE_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/certificate', labelKey: 'eduCertificate' },
  { href: '/admin/edu/certificate/templates', labelKey: 'eduCertificateTemplates' },
  { href: '/admin/edu/certificate/issued', labelKey: 'eduCertificateIssued' },
]

/** 班级管理:班级、成员、课表统一入口(成员与课表此前零入口)。 */
export const CLASS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/class', labelKey: 'eduClass' },
  { href: '/admin/edu/class/members', labelKey: 'eduClassMembers' },
  { href: '/admin/edu/class/schedule', labelKey: 'eduClassSchedule' },
]

/** 教师管理:教师名单与资格审核统一入口(审核此前零入口)。 */
export const TEACHER_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/teacher', labelKey: 'eduTeacher' },
  { href: '/admin/edu/teacher/review', labelKey: 'eduTeacherReview' },
]

/** 答题卡:在线作答、答题卡、编程题统一入口。 */
export const ANSWER_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/answer/online', labelKey: 'eduAnswerOnline' },
  { href: '/admin/edu/answer/card', labelKey: 'eduAnswerCard' },
  { href: '/admin/edu/answer/programming', labelKey: 'eduAnswerProgramming' },
]

/** 学习报表:报名、课程、会员、企业学习四张报表统一入口。 */
export const REPORTS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/reports/signup', labelKey: 'eduReportsSignup' },
  { href: '/admin/edu/reports/lessonstudy', labelKey: 'eduReportsLessonstudy' },
  { href: '/admin/edu/reports/memberstudy', labelKey: 'eduReportsMemberstudy' },
  { href: '/admin/edu/reports/companystudy', labelKey: 'eduReportsCompanystudy' },
]

/** 会员管理:企业、类型、部门、日志、待审核统一入口(除企业外此前均零入口)。 */
export const MEMBER_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/member/companies', labelKey: 'memberCompanies' },
  { href: '/admin/member/company-types', labelKey: 'memberCompanyTypes' },
  { href: '/admin/member/departments', labelKey: 'memberDepartments' },
  { href: '/admin/member/logs', labelKey: 'memberLogs' },
  { href: '/admin/member/unaudited', labelKey: 'memberUnaudited' },
  { href: '/admin/member/blacklist', labelKey: 'memberBlacklist' },
]

/** 安全中心:安全异常、IP 信誉、威胁看板统一入口。 */
export const SECURITY_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/security/anomalies', labelKey: 'securityAnomalies' },
  { href: '/admin/security/ip-reputation', labelKey: 'securityIpReputation' },
  { href: '/admin/security/threat-dashboard', labelKey: 'securityThreatDashboard' },
]

/** 授权中心:授权应用、授权令牌、授权审计统一入口。 */
export const OAUTH_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/oauth/apps', labelKey: 'oauthApps' },
  { href: '/admin/oauth/tokens', labelKey: 'oauthTokens' },
  { href: '/admin/oauth/audit', labelKey: 'oauthAudit' },
]

/** 监控中心:面板、告警、转化漏斗统一入口。 */
export const MONITOR_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/monitor/panels', labelKey: 'monitorPanels' },
  { href: '/admin/monitor/alerts', labelKey: 'monitorAlerts' },
  { href: '/admin/monitor/funnel', labelKey: 'monitorFunnel' },
]

/** 定时任务:任务列表与执行日志统一入口。 */
export const SCHEDULE_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/schedule', labelKey: 'schedule' },
  { href: '/admin/schedule/logs', labelKey: 'scheduleLogs' },
  { href: '/admin/backup-jobs', labelKey: 'backupJobs' },
]

/** 税务:税务管理与电子税务局会话托管统一入口。 */
export const TAX_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/tax', labelKey: 'tax' },
  { href: '/admin/tax-session', labelKey: 'taxSession' },
]

/** 网关:全部运营子页统一入口，避免侧栏收敛后子页失去导航入口。 */
export const RELAY_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/relay', labelKey: 'relay' },
  { href: '/admin/relay/overview', labelKey: 'relayOverview' },
  { href: '/admin/relay/models', labelKey: 'relayModels' },
  { href: '/admin/relay/channels', labelKey: 'relayChannels' },
  { href: '/admin/relay/key-pool', labelKey: 'relayKeyPool' },
  { href: '/admin/relay/account-pool', labelKey: 'relayAccountPool' },
  { href: '/admin/relay/key-scheduling', labelKey: 'relayKeyScheduling' },
  { href: '/admin/relay/auth-sessions', labelKey: 'relayAuthSessions' },
  { href: '/admin/relay/tasks', labelKey: 'relayTasks' },
  { href: '/admin/relay/discovery', labelKey: 'relayDiscovery' },
  { href: '/admin/relay/logs', labelKey: 'relayLogs' },
  { href: '/admin/relay/alert-rules', labelKey: 'relayAlertRules' },
  { href: '/admin/relay/error-rules', labelKey: 'relayErrorRules' },
  { href: '/admin/relay/capacity', labelKey: 'relayCapacity' },
  { href: '/admin/relay/insights', labelKey: 'relayInsights' },
  { href: '/admin/relay/enterprise', labelKey: 'relayEnterprise' },
  { href: '/admin/relay/plugins', labelKey: 'relayPlugins' },
  { href: '/admin/relay/peak-pricing', labelKey: 'relayPeakPricing' },
  { href: '/admin/relay/prompt-audit', labelKey: 'relayPromptAudit' },
  { href: '/admin/relay/user-attributes', labelKey: 'relayUserAttributes' },
  { href: '/admin/relay/data-management', labelKey: 'relayDataManagement' },
  { href: '/admin/relay-param-ops', labelKey: 'relayParamOps' },
]

/** 内容审核:评论、日志与应用举报统一入口。 */
export const MODERATION_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/comments', labelKey: 'comments' },
  { href: '/admin/comment-logs', labelKey: 'commentLogs' },
  { href: '/admin/video-logs', labelKey: 'videoLogs' },
  { href: '/admin/gen-apps/reports', labelKey: 'genAppsReports' },
  { href: '/admin/demand-audit', labelKey: 'demandAudit' },
]

/** 直播管理:直播、分类、讲师统一入口。 */
export const LIVE_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/live', labelKey: 'live' },
  { href: '/admin/live/categories', labelKey: 'liveCategories' },
  { href: '/admin/live/lecturers', labelKey: 'liveLecturers' },
]

/** 圈子管理:圈子与动态统一入口。 */
export const CIRCLES_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/circles', labelKey: 'circles' },
  { href: '/admin/circles/dynamics', labelKey: 'circlesDynamics' },
]

/** 资讯管理:资讯与分类统一入口。 */
export const NEWS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/news', labelKey: 'news' },
  { href: '/admin/news/categories', labelKey: 'newsCategories' },
]

/** 营销运营:规则、变现、热词与会员转化统一入口。 */
export const MARKETING_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/promotion-rule', labelKey: 'promotionRule' },
  { href: '/admin/monetization', labelKey: 'monetization' },
  { href: '/admin/search-hot-words', labelKey: 'searchHotWords' },
  { href: '/admin/vip-enterprise-leads', labelKey: 'vipEnterpriseLeads' },
  { href: '/admin/vip-funnel', labelKey: 'vipFunnel' },
]

/** 渠道与集成配置:基础配置、配额、充值与消息渠道统一入口。 */
export const CONFIG_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/configs', labelKey: 'configs' },
  { href: '/admin/channel-quota', labelKey: 'channelQuota' },
  { href: '/admin/topup-config', labelKey: 'topupConfig' },
  { href: '/admin/im-channels', labelKey: 'imChannels' },
  { href: '/admin/wechat-hub', labelKey: 'wechatHub' },
]

/** 客户支持:客服、工单、工单回复与私信统一入口。 */
export const SUPPORT_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/customer-service', labelKey: 'customerService' },
  { href: '/admin/ticket', labelKey: 'ticket' },
  { href: '/admin/ticket-reply', labelKey: 'ticketReply' },
  { href: '/admin/private-letters', labelKey: 'privateLetters' },
]

/** 分销中心:总览、订单、结算、规则、提现统一入口。 */
export const DISTRIBUTION_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/distribution', labelKey: 'distribution' },
  { href: '/admin/distribution/orders', labelKey: 'distributionOrders' },
  { href: '/admin/distribution/settlements', labelKey: 'distributionSettlements' },
  { href: '/admin/distribution/rules', labelKey: 'distributionRules' },
]

/** 学习内容:学习主页、直播、录播、资料、作业、记录、计划、地图、专题、提醒、社区统一入口。 */
export const LEARN_CONTENT_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/learn', labelKey: 'eduLearn' },
  { href: '/admin/edu/learn/recorded', labelKey: 'eduLearnRecorded' },
  { href: '/admin/edu/learn/materials', labelKey: 'eduLearnMaterials' },
  { href: '/admin/edu/learn/homework', labelKey: 'eduLearnHomework' },
  { href: '/admin/edu/learn/records', labelKey: 'eduLearnRecords' },
  { href: '/admin/edu/learn/plan', labelKey: 'eduLearnPlan' },
  { href: '/admin/edu/learn/maps', labelKey: 'eduLearnMaps' },
  { href: '/admin/edu/learn/topics', labelKey: 'eduLearnTopics' },
  { href: '/admin/edu/learn/remind', labelKey: 'eduLearnRemind' },
  { href: '/admin/edu/learn/community', labelKey: 'eduLearnCommunity' },
]

/** 生成式 UI 管理台:总览、AI 生成、审计台账、漂移检测、页面预览统一入口。 */
export const GEN_UI_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/gen-ui', labelKey: 'genUi' },
  { href: '/admin/gen-ui/ai', labelKey: 'genUiAi' },
  { href: '/admin/gen-ui/audit-ledger', labelKey: 'genUiAuditLedger' },
  { href: '/admin/gen-ui/drift', labelKey: 'genUiDrift' },
  { href: '/admin/gen-ui/preview', labelKey: 'genUiPreview' },
]

/** 多语言看板:看板、语言对比、缺失 Key 统一入口。 */
export const I18N_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/i18n-dashboard', labelKey: 'i18nDashboard' },
  { href: '/admin/i18n-dashboard/compare', labelKey: 'i18nDashboardCompare' },
  { href: '/admin/i18n-dashboard/missing', labelKey: 'i18nDashboardMissing' },
]

/** 积分中心:积分渠道、发放记录、积分规则统一入口。 */
export const POINT_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/point', labelKey: 'point' },
  { href: '/admin/point/records', labelKey: 'pointRecords' },
  { href: '/admin/point/rules', labelKey: 'pointRules' },
]

/** 资源管理:资源总览、资源分类、商品分类、商品、标签统一入口。 */
export const RESOURCES_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/resources', labelKey: 'resources' },
  { href: '/admin/resources/categories', labelKey: 'resourcesCategories' },
  { href: '/admin/resources/product-categories', labelKey: 'resourcesProductCategories' },
  { href: '/admin/resources/products', labelKey: 'resourcesProducts' },
  { href: '/admin/resources/tags', labelKey: 'resourcesTags' },
]

/** SaaS 租户:租户列表、租户证书、运营指标统一入口。 */
export const SAAS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/saas', labelKey: 'saas' },
  { href: '/admin/saas/certificates', labelKey: 'saasCertificates' },
  { href: '/admin/saas/metrics', labelKey: 'saasMetrics' },
]

/** 短信中心:短信模板、发送运维、短信接收统一入口。 */
export const SMS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/sms', labelKey: 'sms' },
  { href: '/admin/sms/operations', labelKey: 'smsOperations' },
  { href: '/admin/sms-receive', labelKey: 'smsReceive' },
]

/** 主题中心:主题列表、新建、配色、字体、暗色模式、资源、预设、导出统一入口。 */
export const THEME_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/theme', labelKey: 'theme' },
  { href: '/admin/theme/create', labelKey: 'themeCreate' },
  { href: '/admin/theme/colors', labelKey: 'themeColors' },
  { href: '/admin/theme/fonts', labelKey: 'themeFonts' },
  { href: '/admin/theme/dark-mode', labelKey: 'themeDarkMode' },
  { href: '/admin/theme/assets', labelKey: 'themeAssets' },
  { href: '/admin/theme/presets', labelKey: 'themePresets' },
  { href: '/admin/theme/export', labelKey: 'themeExport' },
]

const WORKSPACES: AdminWorkspaceTab[][] = [
  PRICING_TABS,
  ANALYTICS_TABS,
  USER_CENTER_TABS,
  HEALTH_TABS,
  BEHAVIOR_TABS,
  EDU_TABS,
  LEARN_TABS,
  STUDENT_TABS,
  EXAM_TABS,
  EDU_FINANCE_TABS,
  COURSE_TABS,
  CERTIFICATE_TABS,
  CLASS_TABS,
  TEACHER_TABS,
  ANSWER_TABS,
  REPORTS_TABS,
  MEMBER_TABS,
  SECURITY_TABS,
  OAUTH_TABS,
  MONITOR_TABS,
  SCHEDULE_TABS,
  TAX_TABS,
  RELAY_TABS,
  DISTRIBUTION_TABS,
  LEARN_CONTENT_TABS,
  GEN_UI_TABS,
  I18N_TABS,
  POINT_TABS,
  RESOURCES_TABS,
  SAAS_TABS,
  SMS_TABS,
  THEME_TABS,
  MODERATION_TABS,
  LIVE_TABS,
  CIRCLES_TABS,
  NEWS_TABS,
  MARKETING_TABS,
  CONFIG_TABS,
  SUPPORT_TABS,
]

/** 页签超过该数量时折叠：直显前 N 项，其余收进「更多」下拉，避免 20+ 项横向长条滚动找不着北。 */
const MAX_VISIBLE_TABS = 9

const TAB_CLASS = 'rounded-md px-3 py-1.5 text-label transition-colors'
const TAB_ACTIVE_CLASS = 'bg-cta text-cta-foreground'
const TAB_IDLE_CLASS = 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'

export function AdminWorkspaceTabs({ items }: { items?: AdminWorkspaceTab[] }) {
  const rawT = useTranslations('adminWorkspace')
  const t = rawT as unknown as (key: string, values?: Record<string, string | number>) => string
  const pathname = usePathname()
  const tabs = items ?? WORKSPACES.find((group) => group.some((item) => item.href === pathname))
  if (!tabs) return null

  // 超过阈值才折叠（10 项及以内原样平铺）；当前页若落在折叠区，提到可见区末尾，保证用户始终看得见自己在哪一页。
  let visible = tabs
  let hidden: AdminWorkspaceTab[] = []
  if (tabs.length > MAX_VISIBLE_TABS + 1) {
    const activeIndex = tabs.findIndex((item) => item.href === pathname)
    if (activeIndex >= MAX_VISIBLE_TABS) {
      visible = [...tabs.slice(0, MAX_VISIBLE_TABS - 1), tabs[activeIndex]!]
      hidden = tabs.filter((tab) => !visible.some((item) => item.href === tab.href))
    } else {
      visible = tabs.slice(0, MAX_VISIBLE_TABS)
      hidden = tabs.slice(MAX_VISIBLE_TABS)
    }
  }

  // 工作区页签条随主容器滚动吸顶:底色必须与工作区卡片同面(bg-shell-panel),不能写全站页面灰底 bg-background,否则露出灰条。
  return (
    <nav
      aria-label={t('workspaceNav')}
      className="border-line-container bg-shell-panel sticky top-0 z-20 -mx-4 mb-4 overflow-x-auto border-b px-4"
    >
      <div className="flex min-w-max items-center gap-1 py-2">
        {visible.map((item) => {
          const active = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(TAB_CLASS, active ? TAB_ACTIVE_CLASS : TAB_IDLE_CLASS)}
            >
              {t(item.labelKey)}
            </Link>
          )
        })}
        {hidden.length > 0 && (
          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label={t('moreAria', { count: hidden.length })}
                className={cn(TAB_CLASS, TAB_IDLE_CLASS, 'inline-flex items-center gap-1')}
              >
                {t('more')}
                <ChevronDown className="size-3.5" aria-hidden />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="start"
                sideOffset={6}
                className="z-[2200] max-h-[60vh] min-w-[10rem] overflow-y-auto rounded-md border border-line-container-strong bg-popover p-1 text-popover-foreground shadow-elevation-md"
              >
                {hidden.map((item) => (
                  <DropdownMenu.Item key={item.href} asChild>
                    <Link
                      href={item.href}
                      aria-current={pathname === item.href ? 'page' : undefined}
                      className={MENU_ITEM_CLASS}
                    >
                      {t(item.labelKey)}
                    </Link>
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        )}
      </div>
    </nav>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
