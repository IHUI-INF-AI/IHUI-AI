// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全部功能目录（App 内功能索引）。
 *
 * 为什么存在（2026-12-14 第 23 批）：台账里有一批屏「注册了路由、但全仓没有任何入口指向它」——
 * 屏在、数据对，用户却点不到，等于没交付。本目录把这些屏一次性挂上可见入口，
 * 端壳只渲染一个「全部功能」屏，点条目即进对应原生屏。
 *
 * 三类清单的分工（单测逐条钉住死屏集合，任一边漂移即红）：
 *  - `FUNCTION_CATALOG`：可无参直接进入的功能屏，按域分组；
 *  - `FUNCTION_CATALOG_DEEPLINK_ONLY`：必须带参才能渲染的屏（分享落地、孩子子页、协议详情），
 *    入口由父屏或系统深链给，不进目录（点进去必然空态）；
 *  - `FUNCTION_CATALOG_NON_MENU`：错误页与首次引导，不是功能入口。
 */

export type FunctionCatalogGroupId = 'edu' | 'work' | 'content' | 'trade' | 'account' | 'developer'

export interface FunctionCatalogGroup {
  id: FunctionCatalogGroupId
  labelKey: string
}

export const FUNCTION_CATALOG_GROUPS: readonly FunctionCatalogGroup[] = [
  { id: 'edu', labelKey: 'functionCatalog.groupEdu' },
  { id: 'work', labelKey: 'functionCatalog.groupWork' },
  { id: 'content', labelKey: 'functionCatalog.groupContent' },
  { id: 'trade', labelKey: 'functionCatalog.groupTrade' },
  { id: 'account', labelKey: 'functionCatalog.groupAccount' },
  { id: 'developer', labelKey: 'functionCatalog.groupDeveloper' },
]

export interface FunctionCatalogItem {
  /** 路由名（RootNavigator 已注册） */
  route: string
  labelKey: string
  group: FunctionCatalogGroupId
  /** 检索用关键字（中英混合，输入即过滤） */
  keywords: string
}

export const FUNCTION_CATALOG: readonly FunctionCatalogItem[] = [
  // 教育
  {
    route: 'EduEnrollment',
    labelKey: 'functionCatalog.eduEnrollment',
    group: 'edu',
    keywords: '报名 enrollment',
  },
  {
    route: 'EduFinance',
    labelKey: 'functionCatalog.eduFinance',
    group: 'edu',
    keywords: '缴费 finance',
  },
  { route: 'EduMeal', labelKey: 'functionCatalog.eduMeal', group: 'edu', keywords: '餐次 meal' },
  {
    route: 'EduSchedule',
    labelKey: 'functionCatalog.eduSchedule',
    group: 'edu',
    keywords: '课表 schedule',
  },
  {
    route: 'EduScheduling',
    labelKey: 'functionCatalog.eduScheduling',
    group: 'edu',
    keywords: '排课 scheduling',
  },
  {
    route: 'EduParentBind',
    labelKey: 'functionCatalog.eduParentBind',
    group: 'edu',
    keywords: '家长绑定 parent',
  },
  {
    route: 'EduShop',
    labelKey: 'functionCatalog.eduShop',
    group: 'edu',
    keywords: '教育商城 shop',
  },
  {
    route: 'EduAi',
    labelKey: 'functionCatalog.eduAi',
    group: 'edu',
    keywords: '教育 ai 认证 课程 政策',
  },
  {
    route: 'EduAiVideoCompose',
    labelKey: 'functionCatalog.eduAiVideo',
    group: 'edu',
    keywords: '视频合成 video',
  },
  {
    route: 'EduOutbound',
    labelKey: 'functionCatalog.eduOutbound',
    group: 'edu',
    keywords: '外呼 outbound',
  },
  { route: 'EduTbox', labelKey: 'functionCatalog.eduTbox', group: 'edu', keywords: '工具箱 tbox' },
  {
    route: 'Student',
    labelKey: 'functionCatalog.student',
    group: 'edu',
    keywords: '学生中心 student',
  },
  {
    route: 'MyResources',
    labelKey: 'functionCatalog.myResources',
    group: 'edu',
    keywords: '我的资源 resources',
  },
  {
    route: 'SignUp',
    labelKey: 'functionCatalog.signUp',
    group: 'edu',
    keywords: '我的报名 sign-up',
  },
  {
    route: 'StudyPublish',
    labelKey: 'functionCatalog.studyPublish',
    group: 'edu',
    keywords: '学习成果发布 publish',
  },
  {
    route: 'EduAttendance',
    labelKey: 'functionCatalog.eduAttendance',
    group: 'edu',
    keywords: '考勤 attendance',
  },
  // 工作与协作
  {
    route: 'HrSelfService',
    labelKey: 'functionCatalog.hrSelf',
    group: 'work',
    keywords: '人事 薪资 请假 绩效 培训 报销',
  },
  {
    route: 'ChatWorkbench',
    labelKey: 'functionCatalog.chatWorkbench',
    group: 'work',
    keywords: '工作台 会话 workbench',
  },
  {
    route: 'MyComments',
    labelKey: 'functionCatalog.myComments',
    group: 'work',
    keywords: '评论 comments',
  },
  {
    route: 'Letters',
    labelKey: 'functionCatalog.letters',
    group: 'work',
    keywords: '信件 letters',
  },
  {
    route: 'WorkflowList',
    labelKey: 'functionCatalog.workflows',
    group: 'work',
    keywords: '工作流 workflow',
  },
  {
    route: 'ScheduleTasks',
    labelKey: 'functionCatalog.scheduleTasks',
    group: 'work',
    keywords: '定时任务 schedule',
  },
  { route: 'Assets', labelKey: 'functionCatalog.assets', group: 'work', keywords: '资产 assets' },
  { route: 'MyApps', labelKey: 'functionCatalog.myApps', group: 'work', keywords: '我的应用 apps' },
  { route: 'Tags', labelKey: 'functionCatalog.tags', group: 'work', keywords: '标签 tags' },
  { route: 'Teams', labelKey: 'functionCatalog.teams', group: 'work', keywords: '团队 teams' },
  { route: 'Plan', labelKey: 'functionCatalog.plan', group: 'work', keywords: '计划 plan' },
  { route: 'Tools', labelKey: 'functionCatalog.tools', group: 'work', keywords: '工具中心 tools' },
  {
    route: 'Workflows',
    labelKey: 'functionCatalog.workflowsScreen',
    group: 'work',
    keywords: '工作流 workflows',
  },
  {
    route: 'AiAssistant',
    labelKey: 'functionCatalog.aiAssistant',
    group: 'work',
    keywords: 'AI 助手 assistant',
  },
  // 内容与创作
  {
    route: 'Community',
    labelKey: 'functionCatalog.community',
    group: 'content',
    keywords: '社区 community',
  },
  {
    route: 'Favorites',
    labelKey: 'functionCatalog.favorite',
    group: 'content',
    keywords: '收藏 favorite',
  },
  {
    route: 'DouyinWorkspace',
    labelKey: 'functionCatalog.douyinWorkspace',
    group: 'content',
    keywords: '抖音 发布 publish',
  },
  {
    route: 'VoiceLibrary',
    labelKey: 'functionCatalog.voiceLibrary',
    group: 'content',
    keywords: '音色 voices',
  },
  { route: 'Drama', labelKey: 'functionCatalog.drama', group: 'content', keywords: '短剧 drama' },
  {
    route: 'SearchHistory',
    labelKey: 'functionCatalog.searchHistory',
    group: 'content',
    keywords: '搜索历史 search',
  },
  // 交易与金融
  {
    route: 'FundData',
    labelKey: 'functionCatalog.fundData',
    group: 'trade',
    keywords: '基金 fund',
  },
  {
    route: 'StockAnalysis',
    labelKey: 'functionCatalog.stock',
    group: 'trade',
    keywords: '股票 stock',
  },
  {
    route: 'ExchangeRates',
    labelKey: 'functionCatalog.exchangeRates',
    group: 'trade',
    keywords: '汇率 exchange',
  },
  {
    route: 'SkillEarnings',
    labelKey: 'functionCatalog.skillEarnings',
    group: 'trade',
    keywords: '技能收益 earnings',
  },
  {
    route: 'ReferralCenter',
    labelKey: 'functionCatalog.referral',
    group: 'trade',
    keywords: '邀请 referral',
  },
  {
    route: 'Traders',
    labelKey: 'functionCatalog.traders',
    group: 'trade',
    keywords: '交易员 操盘手 trader',
  },
  {
    route: 'Invitations',
    labelKey: 'functionCatalog.invitations',
    group: 'trade',
    keywords: '成员邀请 invitations',
  },
  {
    route: 'VipCredits',
    labelKey: 'functionCatalog.vipCredits',
    group: 'trade',
    keywords: '智汇值 credits',
  },
  {
    route: 'VipRefund',
    labelKey: 'functionCatalog.vipRefund',
    group: 'trade',
    keywords: '退款 refund',
  },
  // 账号与服务
  {
    route: 'SettingsActivity',
    labelKey: 'functionCatalog.settingsActivity',
    group: 'account',
    keywords: '账号动态 activity',
  },
  {
    route: 'Support',
    labelKey: 'functionCatalog.support',
    group: 'account',
    keywords: '客服 support',
  },
  {
    route: 'Share',
    labelKey: 'functionCatalog.share',
    group: 'account',
    keywords: '分享 share',
  },
  {
    // 2026-12-15：企业服务介绍屏此前只从公司能力库的卡片进，属于「屏在但目录里点不到」。
    route: 'Enterprise',
    labelKey: 'functionCatalog.enterprise',
    group: 'account',
    keywords: '企业服务 私有化 定制 enterprise b2b',
  },
  {
    route: 'LegalDoc',
    labelKey: 'functionCatalog.legalDoc',
    group: 'account',
    keywords: '协议 条款 政策 legal',
  },
  // 开发者
  {
    route: 'DeveloperWebhooks',
    labelKey: 'functionCatalog.webhooks',
    group: 'developer',
    keywords: 'webhook 回调',
  },
  {
    route: 'AvailableChannels',
    labelKey: 'functionCatalog.availableChannels',
    group: 'developer',
    keywords: '通道 channels',
  },
  {
    route: 'ChannelStatus',
    labelKey: 'functionCatalog.channelStatus',
    group: 'developer',
    keywords: '通道状态 status',
  },
  {
    route: 'CloudRun',
    labelKey: 'functionCatalog.cloudRun',
    group: 'developer',
    keywords: '云端运行 cloud',
  },
  {
    route: 'ModelsPrompts',
    labelKey: 'functionCatalog.prompts',
    group: 'developer',
    keywords: '提示词 prompts',
  },
  {
    route: 'Dashboard',
    labelKey: 'functionCatalog.dashboard',
    group: 'developer',
    keywords: '数据看板 dashboard',
  },
  {
    route: 'CapabilityMarket',
    labelKey: 'functionCatalog.capabilityMarket',
    group: 'developer',
    keywords: 'MCP 能力市场 capability market',
  },
]

/** 必须带参才能渲染的屏：入口由父屏或系统深链给，不进目录 */
export const FUNCTION_CATALOG_DEEPLINK_ONLY: readonly string[] = [
  'EduChildSchedule',
  'EduChildAttendance',
  'EduChildGrades',
  'EduChildMeals',
  'EduChildStudyPlans',
  'AgreementByType',
  'AiWorldEdit',
  'ShareLanding',
  'ChatShare',
  'NewsCategory',
  'RecruitmentDetail',
  'GenAppData',
  'VipUpgrade',
]

/** 非功能入口：错误页、首次引导、内部组件验证页 */
export const FUNCTION_CATALOG_NON_MENU: readonly string[] = [
  'Forbidden',
  'Onboarding',
  'SharedDemo',
]
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
