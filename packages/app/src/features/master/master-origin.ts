// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」来源页解析(RN 与小程序共用,2026-12-05)。
 *
 * 移动端没有 Web 那种常驻侧栏,用户的真实路径是"从某一页跳进总管问这一页的事"。
 * 总管屏只需要「页名 + 记录号」两样东西,而页名字典三端只有一份
 * (@ihui/shared/chat/page-names,380 条路由)——所以这里只做「端路由名 → 路径」的
 * 薄映射,再交给字典翻成中文,不在本端另养一张中文表(§22c 单一真相源)。
 *
 * 登记口径:**只收路径语义确凿的路由**。未登记的路由宁可返回 null 不显示感知条,
 * 也不猜 —— 错误页名会让 AI 认错现场,比没有上下文更糟。
 * 端专属页(小程序"圈子/学习"、RN 未收录路由)在条目上显式写 pageName;
 * 凡是字典能命中的路径**不得**重复写 pageName —— 测试会对账,覆盖即红。
 * 带参数的路由(详情页)把 id 作为 entityId 传出去,AI 才能直接查这一条记录。
 */
import { knownPageNameFromPath } from '@ihui/shared/chat/page-names'

export interface MasterOriginRouteEntry {
  /** 该路由在 Web 端对应的 pathname;能命中的会由共享字典翻成中文 */
  pathname: string
  /** 字典未收录的端专属页中文名;字典能命中的路径不得写(测试对账) */
  pageName?: string
  /** 从路由参数里取哪个键当记录号(详情页) */
  entityParam?: string
}

/**
 * RN 路由名(RootStackParamList 的键)→ 路径。
 * 加新条目之前先确认 `pageNameFromPath(pathname)` 有结果,或显式给 pageName。
 */
export const RN_ORIGIN_ROUTES: Record<string, MasterOriginRouteEntry> = {
  Order: { pathname: '/orders' },
  OrderRefund: { pathname: '/refund' },
  Wallet: { pathname: '/wallet' },
  Payment: { pathname: '/payment' },
  Settings: { pathname: '/settings' },
  Favorites: { pathname: '/favorites' },
  Subscriptions: { pathname: '/subscriptions' },
  MessageCenter: { pathname: '/messages' },
  ProfileEdit: { pathname: '/profile' },
  Exam: { pathname: '/exam' },
  LiveList: { pathname: '/live' },
  LiveDetail: { pathname: '/live', entityParam: 'id' },
  HrAttendance: { pathname: '/hr' },
  Workflows: { pathname: '/workflows' },
  Automations: { pathname: '/automations', entityParam: 'id' },
  Dashboard: { pathname: '/dashboard' },
  Home: { pathname: '/home' },
  Certificate: { pathname: '/certificate' },
  Vip: { pathname: '/vip' },
}

/**
 * 小程序页面路由(Taro.getCurrentPages() 的 route,不带前导斜杠)→ 路径。
 * 只收主包/高频分包页;webview、登录等无业务上下文的页不登记。
 */
export const TARO_ORIGIN_ROUTES: Record<string, MasterOriginRouteEntry> = {
  'pages/index/index': { pathname: '/home' },
  'pages/exam': { pathname: '/exam' },
  'pages/setting': { pathname: '/settings' },
  'pages/distribution': { pathname: '/distribution' },
  'pages/member': { pathname: '/member' },
  'pages/circle': { pathname: '/circle', pageName: '圈子' },
  'pages/ask': { pathname: '/ask' },
  'pages/news/index': { pathname: '/news' },
  'pages/community/index': { pathname: '/community' },
  'pages/agent-market/index': { pathname: '/agent-market' },
  'pages/plaza/index/index': { pathname: '/plaza' },
  'pages/user/index': { pathname: '/user' },
  'pages/study': { pathname: '/study', pageName: '学习' },
  'pages/register': { pathname: '/register', pageName: '注册' },
  'pages/forgot-password': { pathname: '/forgot-password', pageName: '找回密码' },
}

export interface MasterOrigin {
  /** 中文页名(如「订单」),优先来自三端共享字典 */
  pageName: string
  /** 给 AI 定位用的路由,详情页会拼上记录号 */
  pathname: string
  /** 记录号(如订单号);渲染层负责显示成「订单 #12345」 */
  entityId?: string
}

/**
 * 把一条端路由解析成总管可用的来源上下文。
 * 未登记的端路由、或既无字典页名也无显式页名的条目,一律返回 null(不显示感知条)。
 */
export function originFromRoute(
  table: Record<string, MasterOriginRouteEntry>,
  routeName: string,
  params?: Record<string, unknown>,
): MasterOrigin | null {
  const normalized = routeName.replace(/^\/+/, '')
  const entry = table[normalized]
  if (!entry) return null
  const pageName = knownPageNameFromPath(entry.pathname) ?? entry.pageName ?? null
  if (!pageName) return null
  const rawId = entry.entityParam ? params?.[entry.entityParam] : undefined
  const entityId = typeof rawId === 'string' && rawId.length > 0 ? rawId : undefined
  return {
    pageName,
    pathname: entityId ? `${entry.pathname}/${entityId}` : entry.pathname,
    entityId,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
