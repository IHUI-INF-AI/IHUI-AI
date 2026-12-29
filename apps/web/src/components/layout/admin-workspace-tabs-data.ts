// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 后台工作区页签分组数据(纯数据、无 React 依赖):页签条组件与顶栏标签映射(path-labels)共同引用这一份。
export interface AdminWorkspaceTab {
  href: string
  /** i18n 键（默认 adminWorkspace 命名空间；labelNamespace 为 nav 时取主导航词条） */
  labelKey: string
  /** 复用主导航 nav 词条时可显式指定命名空间，避免为同一页面重复造词条 */
  labelNamespace?: 'nav'
}

/** 分析中心:经营总览、访问统计、访问趋势、统计快照、AI 成本/指标、用户毛利统一入口。 */
const ANALYTICS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/bi-dashboard', labelKey: 'biDashboard' },
  { href: '/admin/visit-tracking', labelKey: 'visitTracking' },
  { href: '/admin/visit-trend', labelKey: 'visitTrend' },
  { href: '/admin/statistics', labelKey: 'statistics' },
  { href: '/admin/user-stat', labelKey: 'userStat' },
  { href: '/admin/revenue-stat', labelKey: 'revenueStat' },
  { href: '/admin/downloads', labelKey: 'downloads' },
  // 2026-12-24 全站页面体检:AI 成本、AI 指标、用户毛利三页此前只在侧栏单独露出,
  // 看成本与利润要在多处来回跳,统一收进分析中心页签。
  { href: '/admin/ai-cost', labelKey: 'aiCost' },
  { href: '/admin/ai-metrics', labelKey: 'aiMetrics' },
  { href: '/admin/user-margin', labelKey: 'userMargin' },
  // 2026-12-24 全站页面体检:模型定价看板原无入口,与成本/毛利同属经营分析入口,收进分析中心。
  { href: '/admin/model-pricing', labelKey: 'modelPricingBoard' },
]

/** 用户与会员中心:全部用户、会员、VIP 记录、企业、部门、分组、日志、待审核、黑名单统一入口。 */
const USER_CENTER_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/users', labelKey: 'users' },
  { href: '/admin/members', labelKey: 'members' },
  { href: '/admin/auth-user-vip', labelKey: 'authUserVip' },
  { href: '/admin/members/levels', labelKey: 'membersLevels' },
  // 2026-12-24 全站页面体检(G9):会员管理 6 页(企业 / 类型 / 部门 / 日志 / 待审核 / 黑名单)
  // 原属独立的「会员管理」页签组,与用户中心 4 页互相跳不过去;两组都是「管用户和会员」,
  // 合成一条 10 项页签,从任一页都能直达其余九页。
  { href: '/admin/member/companies', labelKey: 'memberCompanies' },
  { href: '/admin/member/company-types', labelKey: 'memberCompanyTypes' },
  { href: '/admin/member/departments', labelKey: 'memberDepartments' },
  { href: '/admin/member/logs', labelKey: 'memberLogs' },
  { href: '/admin/member/unaudited', labelKey: 'memberUnaudited' },
  { href: '/admin/member/blacklist', labelKey: 'memberBlacklist' },
]

/** 健康检查:系统后端与 AI 供应商状态统一入口,排障时不用在两页之间猜。 */
const HEALTH_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/backend-health', labelKey: 'backendHealth' },
  { href: '/admin/providers-health', labelKey: 'providersHealth' },
]

/** 行为分析:事件统计与观看记录统一入口。 */
const BEHAVIOR_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/behavior-analytics', labelKey: 'behaviorAnalytics' },
  { href: '/admin/behavior', labelKey: 'behavior' },
]

/** 教育中心:教育总览、教育设置、AI 经验学习统一入口。 */
const EDU_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu', labelKey: 'edu' },
  { href: '/admin/edu-settings', labelKey: 'eduSettings' },
  { href: '/admin/meta-learner', labelKey: 'metaLearner' },
]

/** 学习管理:课程章节、课程分类统一入口(「专题」归学习内容的 9 项组,避免同一页出现在两组)。 */
const LEARN_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/course/chapters', labelKey: 'eduCourseChapters' },
  { href: '/admin/edu/course/categories', labelKey: 'eduCourseCategories' },
]

/** 学员管理:学员列表与等级配置统一入口。 */
const STUDENT_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/student', labelKey: 'eduStudent' },
  { href: '/admin/edu/student/levels', labelKey: 'eduStudentLevels' },
]

/** 考试管理:考试主页、场次安排、成绩、排名统一入口。 */
const EXAM_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/exam', labelKey: 'eduExam' },
  { href: '/admin/edu/exam/arrangements', labelKey: 'eduExamArrangements' },
  { href: '/admin/edu/exam/questions', labelKey: 'eduExamQuestions' },
  { href: '/admin/edu/exam/categories', labelKey: 'eduExamCategories' },
  { href: '/admin/edu/exam/grades', labelKey: 'eduExamGrades' },
  { href: '/admin/edu/exam/records', labelKey: 'eduExamRecords' },
  { href: '/admin/edu/exam/ranking', labelKey: 'eduExamRanking' },
]

/** 教育财务:支付日志、发票管理、财务统计、课程付费统一入口。 */
const EDU_FINANCE_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/finance', labelKey: 'eduFinance' },
  { href: '/admin/edu/finance/invoices', labelKey: 'eduFinanceInvoices' },
  { href: '/admin/edu/finance/statistics', labelKey: 'eduFinanceStatistics' },
  { href: '/admin/edu/course/pay', labelKey: 'eduCoursePay' },
]

/** 课程管理:课程列表与回收站统一入口。 */
const COURSE_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/course', labelKey: 'eduCourse' },
  { href: '/admin/edu/course/trash', labelKey: 'eduCourseTrash' },
]

/** 证书管理:证书、模板、已发放统一入口(模板与已发放此前零入口)。 */
const CERTIFICATE_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/certificate', labelKey: 'eduCertificate' },
  { href: '/admin/edu/certificate/templates', labelKey: 'eduCertificateTemplates' },
  { href: '/admin/edu/certificate/issued', labelKey: 'eduCertificateIssued' },
]

/** 班级管理:班级、成员、课表统一入口(成员与课表此前零入口)。 */
const CLASS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/class', labelKey: 'eduClass' },
  { href: '/admin/edu/class/members', labelKey: 'eduClassMembers' },
  { href: '/admin/edu/class/schedule', labelKey: 'eduClassSchedule' },
]

/** 教师管理:教师名单与资格审核统一入口(审核此前零入口)。 */
const TEACHER_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/teacher', labelKey: 'eduTeacher' },
  { href: '/admin/edu/teacher/review', labelKey: 'eduTeacherReview' },
]

/** 答题卡:在线作答、答题卡、编程题统一入口。 */
const ANSWER_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/answer/online', labelKey: 'eduAnswerOnline' },
  { href: '/admin/edu/answer/card', labelKey: 'eduAnswerCard' },
  { href: '/admin/edu/answer/programming', labelKey: 'eduAnswerProgramming' },
]

/** 学习报表:报名、课程、会员、企业学习四张报表统一入口。 */
const REPORTS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/reports/signup', labelKey: 'eduReportsSignup' },
  { href: '/admin/edu/reports/lessonstudy', labelKey: 'eduReportsLessonstudy' },
  { href: '/admin/edu/reports/memberstudy', labelKey: 'eduReportsMemberstudy' },
  { href: '/admin/edu/reports/companystudy', labelKey: 'eduReportsCompanystudy' },
]

/** 安全中心:安全异常、IP 信誉、威胁看板统一入口。 */
const SECURITY_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/security/anomalies', labelKey: 'securityAnomalies' },
  { href: '/admin/security/ip-reputation', labelKey: 'securityIpReputation' },
  { href: '/admin/security/threat-dashboard', labelKey: 'securityThreatDashboard' },
]

/** 授权中心:授权应用、授权令牌、授权审计统一入口。 */
const OAUTH_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/oauth/apps', labelKey: 'oauthApps' },
  { href: '/admin/oauth/tokens', labelKey: 'oauthTokens' },
  { href: '/admin/oauth/audit', labelKey: 'oauthAudit' },
]

/** 监控中心:面板、告警、转化漏斗统一入口。 */
const MONITOR_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/monitor/panels', labelKey: 'monitorPanels' },
  { href: '/admin/monitor/alerts', labelKey: 'monitorAlerts' },
  { href: '/admin/monitor/funnel', labelKey: 'monitorFunnel' },
]

/** 定时任务:任务列表与执行日志统一入口。 */
const SCHEDULE_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/schedule', labelKey: 'schedule' },
  { href: '/admin/schedule/logs', labelKey: 'scheduleLogs' },
  { href: '/admin/backup-jobs', labelKey: 'backupJobs' },
]

/** 税务:税务管理与电子税务局会话托管统一入口。 */
const TAX_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/tax', labelKey: 'tax' },
  { href: '/admin/tax-session', labelKey: 'taxSession' },
]

/** 订单与退款:平台订单管理、退款审核统一入口(两页此前均无任何入口)。 */
const ORDER_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/orders', labelKey: 'ordersManage' },
  { href: '/admin/refund', labelKey: 'refundAudit' },
]

/** 网关:全部运营子页统一入口，避免侧栏收敛后子页失去导航入口。 */
const RELAY_TABS: AdminWorkspaceTab[] = [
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
  { href: '/admin/relay/routing-groups', labelKey: 'relayRoutingGroups' },
  { href: '/admin/relay/privacy', labelKey: 'relayPrivacy' },
  { href: '/admin/relay/enterprise', labelKey: 'relayEnterprise' },
  { href: '/admin/relay/peak-pricing', labelKey: 'relayPeakPricing' },
  { href: '/admin/relay/prompt-audit', labelKey: 'relayPromptAudit' },
  { href: '/admin/relay/user-attributes', labelKey: 'relayUserAttributes' },
  { href: '/admin/relay/data-management', labelKey: 'relayDataManagement' },
  { href: '/admin/relay-param-ops', labelKey: 'relayParamOps' },
]

/**
 * 插件:插件市场(含已安装插件的提示词预设配置)、声明式插件、插件搜索、插件登录态、插件运行时统一入口。
 * 2026-12-29 从运营洞察页拆出——原先插件五块堆在 2 万像素的洞察页底部,选提示词要翻 20 屏。
 */
const PLUGIN_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/relay/plugins/market', labelKey: 'relayPluginsMarket' },
  { href: '/admin/relay/plugins', labelKey: 'relayPlugins' },
  { href: '/admin/relay/plugins/search', labelKey: 'relayPluginsSearch' },
  { href: '/admin/relay/plugins/auth', labelKey: 'relayPluginsAuth' },
  { href: '/admin/relay/plugins/runtime', labelKey: 'relayPluginsRuntime' },
]

/**
 * Agent 工具链:指令库、制品管理、Coding Agent CLI 统一入口。
 * 2026-12-29 从运营洞察页拆出——构建 Agent 用的三块配置此前和网关诊断混在一页。
 */
const AGENT_TOOL_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/relay/agent-library', labelKey: 'relayAgentLibrary' },
  { href: '/admin/relay/artifacts', labelKey: 'relayArtifacts' },
  { href: '/admin/relay/agent-cli', labelKey: 'relayAgentCli' },
]

/**
 * 网关枢纽页 `/admin/relay` 的「全部分区」入口。
 * 单一来源 = 上方 RELAY_TABS + PLUGIN_TABS + AGENT_TOOL_TABS：此前枢纽页手工维护 19 项（漏了运行总览与参数运维，
 * 文案还另抄一份中文），现在直接排除自身后派生，新增子页不会再从枢纽页漏掉。
 */
export const ADMIN_RELAY_SUB_TABS: AdminWorkspaceTab[] = [
  ...RELAY_TABS,
  ...PLUGIN_TABS,
  ...AGENT_TOOL_TABS,
].filter((tab) => tab.href !== '/admin/relay')

/** 内容审核:评论、日志与应用举报统一入口。 */
const MODERATION_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/comments', labelKey: 'comments' },
  { href: '/admin/comment-logs', labelKey: 'commentLogs' },
  { href: '/admin/video-logs', labelKey: 'videoLogs' },
  { href: '/admin/gen-apps/reports', labelKey: 'genAppsReports' },
  { href: '/admin/demand-audit', labelKey: 'demandAudit' },
]

/** 直播管理:直播、分类、讲师统一入口。 */
const LIVE_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/live', labelKey: 'live' },
  { href: '/admin/live/categories', labelKey: 'liveCategories' },
  { href: '/admin/live/lecturers', labelKey: 'liveLecturers' },
]

/** 圈子管理:圈子与动态统一入口。 */
const CIRCLES_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/circles', labelKey: 'circles' },
  { href: '/admin/circles/dynamics', labelKey: 'circlesDynamics' },
]

/** 资讯管理:资讯与分类统一入口。 */
const NEWS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/news', labelKey: 'news' },
  { href: '/admin/news/categories', labelKey: 'newsCategories' },
]

/** 营销运营:规则、变现、热词与会员转化统一入口。 */
const MARKETING_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/promotion-rule', labelKey: 'promotionRule' },
  { href: '/admin/monetization', labelKey: 'monetization' },
  { href: '/admin/search-hot-words', labelKey: 'searchHotWords' },
  { href: '/admin/vip-enterprise-leads', labelKey: 'vipEnterpriseLeads' },
  { href: '/admin/vip-funnel', labelKey: 'vipFunnel' },
]

/** 渠道与集成配置:基础配置、配额、充值与消息渠道统一入口。 */
const CONFIG_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/configs', labelKey: 'configs' },
  { href: '/admin/channel-quota', labelKey: 'channelQuota' },
  { href: '/admin/topup-config', labelKey: 'topupConfig' },
  { href: '/admin/im-channels', labelKey: 'imChannels' },
  { href: '/admin/wechat-hub', labelKey: 'wechatHub' },
  // 2026-12-24 全站页面体检(G11):菜单管理与存储管理两对页面语义独立、不合并,
  // 此前只能在侧栏分别点开，收进配置页签让同组四页一键互达；文案直接复用 nav 既有词条。
  { href: '/admin/menu', labelKey: 'adminNavMenu', labelNamespace: 'nav' },
  { href: '/admin/menu-permission', labelKey: 'adminNavMenuPermission', labelNamespace: 'nav' },
  { href: '/admin/oss', labelKey: 'adminNavOss', labelNamespace: 'nav' },
  { href: '/admin/oss-config', labelKey: 'adminNavOssConfig', labelNamespace: 'nav' },
]

/** 客户支持:客服、工单、工单回复与私信统一入口。 */
const SUPPORT_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/customer-service', labelKey: 'customerService' },
  { href: '/admin/ticket', labelKey: 'ticket' },
  { href: '/admin/ticket-reply', labelKey: 'ticketReply' },
  { href: '/admin/private-letters', labelKey: 'privateLetters' },
]

/** 分销中心:总览、订单、结算、规则、提现统一入口。 */
const DISTRIBUTION_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/distribution', labelKey: 'distribution' },
  { href: '/admin/distribution/orders', labelKey: 'distributionOrders' },
  { href: '/admin/distribution/settlements', labelKey: 'distributionSettlements' },
  { href: '/admin/distribution/rules', labelKey: 'distributionRules' },
]

/** 学习内容:学习主页、直播、录播、资料、作业、记录、地图、专题、提醒、社区统一入口。 */
const LEARN_CONTENT_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu/learn', labelKey: 'eduLearn' },
  { href: '/admin/edu/learn/recorded', labelKey: 'eduLearnRecorded' },
  { href: '/admin/edu/learn/materials', labelKey: 'eduLearnMaterials' },
  { href: '/admin/edu/learn/homework', labelKey: 'eduLearnHomework' },
  { href: '/admin/edu/learn/records', labelKey: 'eduLearnRecords' },
  { href: '/admin/edu/learn/maps', labelKey: 'eduLearnMaps' },
  { href: '/admin/edu/learn/topics', labelKey: 'eduLearnTopics' },
  { href: '/admin/edu/learn/remind', labelKey: 'eduLearnRemind' },
  { href: '/admin/edu/learn/community', labelKey: 'eduLearnCommunity' },
]

/** 生成式 UI 管理台:总览、AI 生成、审计台账、漂移检测、页面预览统一入口。 */
const GEN_UI_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/gen-ui', labelKey: 'genUi' },
  { href: '/admin/gen-ui/ai', labelKey: 'genUiAi' },
  { href: '/admin/gen-ui/audit-ledger', labelKey: 'genUiAuditLedger' },
  { href: '/admin/gen-ui/drift', labelKey: 'genUiDrift' },
  { href: '/admin/gen-ui/preview', labelKey: 'genUiPreview' },
]

/** 多语言看板:看板、语言对比、缺失 Key 统一入口。 */
const I18N_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/i18n-dashboard', labelKey: 'i18nDashboard' },
  { href: '/admin/i18n-dashboard/compare', labelKey: 'i18nDashboardCompare' },
  { href: '/admin/i18n-dashboard/missing', labelKey: 'i18nDashboardMissing' },
]

/** 积分中心:积分渠道、发放记录、积分规则统一入口。 */
const POINT_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/point', labelKey: 'point' },
  { href: '/admin/point/records', labelKey: 'pointRecords' },
  { href: '/admin/point/rules', labelKey: 'pointRules' },
]

/** 资源管理:资源总览、资源分类、商品分类、商品、标签统一入口。 */
const RESOURCES_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/resources', labelKey: 'resources' },
  { href: '/admin/resources/categories', labelKey: 'resourcesCategories' },
  { href: '/admin/resources/product-categories', labelKey: 'resourcesProductCategories' },
  { href: '/admin/resources/products', labelKey: 'resourcesProducts' },
  { href: '/admin/resources/tags', labelKey: 'resourcesTags' },
]

/** SaaS 租户:租户列表、租户证书、运营指标统一入口。 */
const SAAS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/saas', labelKey: 'saas' },
  { href: '/admin/saas/certificates', labelKey: 'saasCertificates' },
  { href: '/admin/saas/metrics', labelKey: 'saasMetrics' },
]

/** 短信中心:短信模板、发送运维、短信接收统一入口。 */
const SMS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/sms', labelKey: 'sms' },
  { href: '/admin/sms/operations', labelKey: 'smsOperations' },
  { href: '/admin/sms-receive', labelKey: 'smsReceive' },
]

/** 主题中心:主题列表、新建、配色、字体、暗色模式、资源、预设、导出统一入口。 */
const THEME_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/theme', labelKey: 'theme' },
  { href: '/admin/theme/create', labelKey: 'themeCreate' },
  { href: '/admin/theme/colors', labelKey: 'themeColors' },
  { href: '/admin/theme/fonts', labelKey: 'themeFonts' },
  { href: '/admin/theme/dark-mode', labelKey: 'themeDarkMode' },
  { href: '/admin/theme/assets', labelKey: 'themeAssets' },
  { href: '/admin/theme/presets', labelKey: 'themePresets' },
  { href: '/admin/theme/export', labelKey: 'themeExport' },
]

export const ADMIN_WORKSPACE_GROUPS: AdminWorkspaceTab[][] = [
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
  SECURITY_TABS,
  OAUTH_TABS,
  MONITOR_TABS,
  SCHEDULE_TABS,
  TAX_TABS,
  ORDER_TABS,
  RELAY_TABS,
  PLUGIN_TABS,
  AGENT_TOOL_TABS,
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

/** 全部页签扁平表(按 href 去重,保留首次出现的顺序) */
export const ADMIN_WORKSPACE_TABS: AdminWorkspaceTab[] = [
  ...new Map(ADMIN_WORKSPACE_GROUPS.flat().map((t) => [t.href, t])).values(),
]

/**
 * 后台总览页「更多管理模块」快捷入口。
 * 这 5 组页签此前只存在于页签表里,侧栏、后台总览页和任何枢纽页都没有入口,
 * 组内页面互相跳转却没人能第一次走到它们。这里每组取首页作为落地根,点进去后由
 * AdminWorkspaceTabs 接管同组全部子页;旧地址与页面本身一个不删。
 * 守护测试会校验这 5 个根链接确实渲染在总览页上,防止以后再次掉出入。
 */
export const ADMIN_DASHBOARD_MODULE_SHORTCUTS: AdminWorkspaceTab[] = [
  ORDER_TABS[0],
  OAUTH_TABS[0],
  POINT_TABS[0],
  SMS_TABS[0],
  SECURITY_TABS[0],
].filter((tab): tab is AdminWorkspaceTab => Boolean(tab))

/** 按当前后台路径解析应展示的页签组：精确命中优先，否则按最长父路径归属，详情页也能保留所在分组页签条。 */
export function resolveAdminWorkspaceTabs(
  pathname: string,
  groups: readonly (readonly AdminWorkspaceTab[])[] = ADMIN_WORKSPACE_GROUPS,
): readonly AdminWorkspaceTab[] | undefined {
  let byPrefix: readonly AdminWorkspaceTab[] | undefined
  let bestPrefixLength = -1
  for (const group of groups) {
    for (const tab of group) {
      if (tab.href === pathname) return group
      if (
        tab.href !== '/admin' &&
        pathname.startsWith(`${tab.href}/`) &&
        tab.href.length > bestPrefixLength
      ) {
        byPrefix = group
        bestPrefixLength = tab.href.length
      }
    }
  }
  return byPrefix
}

/** 当前页签组中应高亮的页签：精确命中优先，否则取最长父路径。 */
export function resolveActiveAdminWorkspaceTab(
  pathname: string,
  tabs: readonly AdminWorkspaceTab[],
): AdminWorkspaceTab | undefined {
  const exact = tabs.find((tab) => tab.href === pathname)
  if (exact) return exact
  return tabs
    .filter((tab) => tab.href !== '/admin' && pathname.startsWith(`${tab.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]
}
