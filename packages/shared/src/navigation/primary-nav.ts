// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 三端一级导航单一源（2026-12-09 李总定稿）。
 *
 * 统一口径：AI应用 / 社区 / 公司 / 资讯 / 我的。
 * - 手机端（RN / 小程序）底栏五格：AI应用、社区、公司、资讯、我的。
 * - Web 侧栏：公司、AI应用、社区、资讯四格常驻；「我的」由左下角账户行承载，
 *   不再在侧栏顶部重复一枚。
 * - 「广场」不再是独立一级入口，保留 `/plaza` 页面与 URL，作为社区里的广场页签。
 *
 * 这里只放“语义槽位 + 路由锚点”，不放任何端内组件或 i18n 实现：
 * 端内文案仍走各自词库，避免共享层反向依赖 UI 框架。
 */
export type PrimaryNavId = 'ai' | 'community' | 'company' | 'news' | 'me'

export interface PrimaryNavSlot {
  readonly id: PrimaryNavId
  /** 中文短名，端内词库缺失时的只读对照值 */
  readonly labelZh: string
  /** Web 规范路径 */
  readonly webPath: string
  /** RN MainTabs 路由名（我的另见 profile 路由） */
  readonly rnScreen: string
  /** 小程序主包页面路径 */
  readonly miniPage: string
}

export const PRIMARY_NAV_SLOTS: readonly PrimaryNavSlot[] = [
  {
    id: 'ai',
    labelZh: 'AI应用',
    webPath: '/agents',
    rnScreen: 'AiMain',
    miniPage: 'pages/agent-market/index',
  },
  {
    id: 'community',
    labelZh: '社区',
    webPath: '/community',
    rnScreen: 'HomeMain',
    miniPage: 'pages/community/index',
  },
  {
    id: 'company',
    labelZh: '公司',
    webPath: '/company',
    rnScreen: 'CompanyMain',
    miniPage: 'pages/company/index',
  },
  {
    id: 'news',
    labelZh: '资讯',
    webPath: '/news',
    rnScreen: 'NewsMain',
    miniPage: 'pages/news/index',
  },
  {
    id: 'me',
    labelZh: '我的',
    webPath: '/user/profile',
    rnScreen: 'ProfileMain',
    miniPage: 'pages/user/index',
  },
]

export const PRIMARY_NAV_BY_ID: Readonly<Record<PrimaryNavId, PrimaryNavSlot>> =
  Object.fromEntries(PRIMARY_NAV_SLOTS.map((slot) => [slot.id, slot])) as Record<
    PrimaryNavId,
    PrimaryNavSlot
  >

/** 手机端底栏顺序：AI应用 → 社区 → 公司 → 资讯 → 我的。 */
export const PRIMARY_NAV_MOBILE_ORDER: readonly PrimaryNavId[] = [
  'ai',
  'community',
  'company',
  'news',
  'me',
]

/** Web 侧栏常驻顺序：公司 → AI应用 → 社区 → 资讯；我的走账户行。 */
export const PRIMARY_NAV_WEB_ORDER: readonly PrimaryNavId[] = [
  'company',
  'ai',
  'community',
  'news',
]

/**
 * 社区内的广场页签（不是一级槽位）。
 * 页面与 URL 永久保留；只改变入口层级，不删除任何广场能力。
 */
export const PRIMARY_NAV_PLAZA = {
  id: 'plaza',
  labelZh: '广场',
  webPath: '/plaza',
  miniPage: 'pages/plaza/index/index',
} as const

export function primaryNavSlot(id: PrimaryNavId): PrimaryNavSlot {
  return PRIMARY_NAV_BY_ID[id]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
