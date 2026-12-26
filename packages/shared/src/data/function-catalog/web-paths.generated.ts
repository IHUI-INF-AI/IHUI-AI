// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// GENERATED FILE — DO NOT EDIT. 由 scripts/generate-rn-linking.mjs 生成。
// 数据源: linking.screens.generated.ts 同名路由 + function-catalog-web-path-overrides.json
// inputSha256: catalog=a43c067a1d6510c66a1a1c0e1523488f1194cd5044697a3ca84433422459a919 routes=56 mapped=54 rnOnly=2

/** 功能目录路由 → Web 页面路径(以单个 / 开头);无限画布功能界面节点据此同源内嵌。 */
export const FUNCTION_CATALOG_WEB_PATHS: Readonly<Record<string, string>> = {
  AiAssistant: '/agents',
  Assets: '/assets',
  AvailableChannels: '/available-channels',
  CapabilityMarket: '/capability-market',
  ChannelStatus: '/channel-status',
  ChatWorkbench: '/chat/workbench',
  CloudRun: '/cloud-run',
  Community: '/community',
  Dashboard: '/dashboard',
  DeveloperWebhooks: '/hooks',
  DouyinWorkspace: '/publish/workspace',
  Drama: '/drama',
  EduAi: '/edu-ai/policy',
  EduAiVideoCompose: '/edu-ai/video-compose',
  EduAttendance: '/edu/edu-management/attendance',
  EduEnrollment: '/edu/edu-management/enrollment',
  EduFinance: '/edu/edu-management/finance',
  EduMeal: '/edu/edu-management/meal',
  EduOutbound: '/edu-ai/outbound',
  EduParentBind: '/edu/parent/bind',
  EduSchedule: '/edu/schedule',
  EduScheduling: '/edu/edu-management/scheduling',
  EduShop: '/edu/shop',
  EduTbox: '/edu-ai/tbox',
  Enterprise: '/enterprise',
  ExchangeRates: '/tools/exchange-rates',
  Favorites: '/favorites',
  FundData: '/fund-data',
  HrSelfService: '/hr/my-perf',
  Invitations: '/invitations',
  LegalDoc: '/legal/terms',
  Letters: '/letters',
  ModelsPrompts: '/models/prompts',
  MyApps: '/apps',
  MyComments: '/comments',
  MyResources: '/learn/me/my-resources',
  Plan: '/plan',
  ReferralCenter: '/vip/referral',
  ScheduleTasks: '/schedule',
  SearchHistory: '/search/history',
  SettingsActivity: '/settings/security-log',
  SignUp: '/user/sign-up',
  SkillEarnings: '/skills/market/earnings',
  StockAnalysis: '/stock',
  Student: '/learn/me',
  Support: '/support',
  Tags: '/tags',
  Teams: '/teams',
  Tools: '/tools',
  Traders: '/traders',
  VipCredits: '/assets?tab=credits',
  VipRefund: '/vip/refund',
  WorkflowList: '/workflows',
  Workflows: '/workflows',
}

/** 明确无同路径 Web 页面的移动端专属路由(由 overrides 文件显式声明)。 */
export const FUNCTION_CATALOG_RN_ONLY_ROUTES: readonly string[] = ['Share', 'StudyPublish']
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
