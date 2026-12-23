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
import type { TFunction } from '../../types'
import { resolveMasterT } from './master-i18n'

interface MasterOriginRouteEntry {
  /** 该路由在 Web 端对应的 pathname;能命中的会由共享字典翻成中文 */
  pathname: string
  /** 字典未收录的端专属页词条键;字典能命中的路径不得写(测试对账) */
  pageNameKey?: string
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
  Wallet: { pathname: '/assets' },
  // 2026-12-17:旧 /payment 已删,支付屏的 web 落点归到会员下单页 /vip/details。
  Payment: { pathname: '/vip/details' },
  Settings: { pathname: '/settings' },
  Favorites: { pathname: '/favorites' },
  Subscriptions: { pathname: '/subscriptions' },
  MessageCenter: { pathname: '/notifications' },
  // 2026-12-14:原写 `/profile`(`/user/profile` 才是 web 真页,`/profile` 无此路由),
  // 字典查不到 ⇒ 总管来源条解析不出页名(测试红)。改真路径并显式给名。
  ProfileEdit: { pathname: '/user/profile', pageNameKey: 'master.origin.page.editProfile' },
  Exam: { pathname: '/exam' },
  LiveList: { pathname: '/live' },
  LiveDetail: { pathname: '/live', entityParam: 'id' },
  HrAttendance: { pathname: '/hr', pageNameKey: 'master.origin.page.attendance' },
  Workflows: { pathname: '/workflows' },
  Automations: { pathname: '/automations', entityParam: 'id' },
  Dashboard: { pathname: '/dashboard' },
  Home: { pathname: '/' },
  Certificate: { pathname: '/certificate/verify' },
  Vip: { pathname: '/vip' },
}

/**
 * 小程序页面路由(Taro.getCurrentPages() 的 route,不带前导斜杠)→ 路径。
 *
 * 覆盖口径:**按 `ui-routes.generated.ts` 的 349 条真实路由逐条推导**(2026-12-05),
 * 规则 =「末段(去 index)→ 查字典」为主,父段白名单(`pages/exam` `pages/study` `pages/circle`
 * `pages/ask` `pages/setting` `pages/member` `pages/distribution` `pkg-learn/live` `pkg-shop/vip`)
 * 兜底,`pages/distribution/plan-*` 单独给「分销计划」。共 132 条;详情页按源码 `navigateTo` 的 query 键登记 entityParam(17 条),
 * 取不到参数时自动退化列表页语义,不拼假记录号。
 * Webview、AI 对话页本身(`pkg-ai/ai/chat`)、总管自身(`pages/master/index` `pkg-mirror/master/index`)
 * 等无"来源页"语义的页不登记。
 */
export const TARO_ORIGIN_ROUTES: Record<string, MasterOriginRouteEntry> = {
  'pages/agent-market/index': { pathname: '/agents' },
  'pages/ask/create': { pathname: '/community/asks' },
  'pages/ask/detail': { pathname: '/community/asks' },
  'pages/ask/list': { pathname: '/community/asks' },
  'pages/circle/create': { pathname: '/circle', pageNameKey: 'master.origin.page.circle' },
  'pages/circle/detail': { pathname: '/circle', pageNameKey: 'master.origin.page.circle' },
  'pages/circle/index': { pathname: '/circle', pageNameKey: 'master.origin.page.circle' },
  'pages/community/index': { pathname: '/community' },
  'pages/company/index': { pathname: '/company', pageNameKey: 'master.origin.page.company' },
  'pages/distribution/company/index': { pathname: '/distribution' },
  'pages/distribution/index': { pathname: '/distribution' },
  'pages/distribution/member-detail/index': { pathname: '/distribution', entityParam: 'id' },
  'pages/distribution/order-list/index': { pathname: '/distribution' },
  'pages/distribution/plan-detail/index': { pathname: '/distribution' },
  'pages/distribution/plan-form/index': { pathname: '/distribution' },
  'pages/distribution/plan-list/index': { pathname: '/distribution' },
  'pages/distribution/plan/index': { pathname: '/plan' },
  'pages/distribution/rank': { pathname: '/distribution' },
  'pages/distribution/team': { pathname: '/distribution' },
  'pages/distribution/withdraw': { pathname: '/distribution' },
  'pages/exam/answer': { pathname: '/exam', entityParam: 'id' },
  'pages/exam/detail': { pathname: '/exam', entityParam: 'id' },
  'pages/exam/list': { pathname: '/exam' },
  'pages/exam/result': { pathname: '/exam', entityParam: 'id' },
  'pages/exam/wrong-list/index': { pathname: '/exam' },
  'pages/forgot-password/index': { pathname: '/forgot-password', pageNameKey: 'master.origin.page.forgotPassword' },
  'pages/index/index': { pathname: '/' },
  'pages/member/benefits': { pathname: '/member/dashboard', pageNameKey: 'master.origin.page.memberCenter' },
  'pages/member/coupon': { pathname: '/member/dashboard', pageNameKey: 'master.origin.page.memberCenter' },
  'pages/member/coupon-list': { pathname: '/member/dashboard', pageNameKey: 'master.origin.page.memberCenter' },
  'pages/news/index': { pathname: '/news' },
  'pages/plaza/index/index': { pathname: '/community/plaza' },
  'pages/register/index': { pathname: '/register', pageNameKey: 'master.origin.page.register' },
  'pages/setting/cache': { pathname: '/settings' },
  'pages/setting/index': { pathname: '/settings' },
  'pages/setting/language': { pathname: '/settings' },
  'pages/setting/notification': { pathname: '/settings' },
  'pages/setting/notification-list/index': { pathname: '/settings' },
  'pages/setting/privacy': { pathname: '/settings' },
  'pages/setting/theme': { pathname: '/settings' },
  'pages/study/ai-tutor/index': { pathname: '/study', pageNameKey: 'master.origin.page.study' },
  'pages/study/index': { pathname: '/study', pageNameKey: 'master.origin.page.study' },
  'pages/study/my-study/index': { pathname: '/study', pageNameKey: 'master.origin.page.study' },
  'pages/study/plan': { pathname: '/plan' },
  'pages/study/publish/index': { pathname: '/publish/history' },
  'pages/study/rank': { pathname: '/study', pageNameKey: 'master.origin.page.study' },
  'pages/study/record': { pathname: '/study', pageNameKey: 'master.origin.page.study' },
  'pages/study/video-detail/index': { pathname: '/study', pageNameKey: 'master.origin.page.study', entityParam: 'id' },
  'pages/user/index': { pathname: '/user', pageNameKey: 'master.origin.page.mine' },
  'pkg-about/about/agreement/index': { pathname: '/agreement', pageNameKey: 'master.origin.page.agreement' },
  'pkg-about/about/business-license/index': { pathname: '/business-license' },
  'pkg-about/about/contact': { pathname: '/contact' },
  'pkg-about/about/help': { pathname: '/help' },
  'pkg-about/about/index': { pathname: '/about' },
  'pkg-ai/agent-dialogue/index': { pathname: '/agents', entityParam: 'id' },
  'pkg-ai/ai-career/index': { pathname: '/ai-career' },
  'pkg-ai/ai/agent-detail': { pathname: '/agents', entityParam: 'id' },
  'pkg-ai/aigc/publish': { pathname: '/publish/history' },
  'pkg-ai/business-card/index': { pathname: '/business-card' },
  'pkg-ai/deep-research/index': { pathname: '/deep-research' },
  'pkg-ai/developer/index': { pathname: '/developer' },
  'pkg-ai/ranking/detail': { pathname: '/ranking', entityParam: 'id' },
  'pkg-ai/ranking/index': { pathname: '/ranking' },
  'pkg-ai/sag2/index': { pathname: '/sag2' },
  'pkg-content/carte/index': { pathname: '/carte' },
  'pkg-content/invitations/index': { pathname: '/invitations' },
  'pkg-content/letters/index': { pathname: '/letters' },
  'pkg-content/news/detail': { pathname: '/news', entityParam: 'id' },
  'pkg-content/plaza/detail/index': { pathname: '/community/plaza', entityParam: 'id' },
  'pkg-content/search/index': { pathname: '/search' },
  'pkg-content/topic/detail': { pathname: '/community', entityParam: 'id' },
  'pkg-learn/course/detail': { pathname: '/learn', entityParam: 'id' },
  'pkg-learn/learn/index': { pathname: '/learn' },
  'pkg-learn/live/calendar': { pathname: '/live' },
  'pkg-learn/live/detail': { pathname: '/live', entityParam: 'id' },
  'pkg-learn/live/history': { pathname: '/live' },
  'pkg-learn/live/host/index': { pathname: '/live' },
  'pkg-learn/live/index': { pathname: '/live' },
  'pkg-learn/live/list': { pathname: '/live' },
  'pkg-learn/live/subscribe': { pathname: '/live' },
  'pkg-mirror/favorites/index': { pathname: '/favorites' },
  'pkg-mirror/knowledge-base/index': { pathname: '/knowledge-base' },
  'pkg-mirror/publish/index': { pathname: '/publish/history' },
  'pkg-mirror/ranking/index': { pathname: '/ranking' },
  'pkg-mirror2/home/index': { pathname: '/' },
  'pkg-mirror2/memory/index': { pathname: '/memory' },
  'pkg-mirror3/payment/index': { pathname: '/vip/details' },
  'pkg-mirror3/promote/index': { pathname: '/promote', pageNameKey: 'master.origin.page.promote' },
  'pkg-mirror3/self-media/index': { pathname: '/self-media', pageNameKey: 'master.origin.page.selfMedia' },
  'pkg-mirror3/spec/index': { pathname: '/spec' },
  // 2026-12-17:设置里的用量页已并入「模型用量」。
  'pkg-mirror3/usage/index': { pathname: '/models/usage' },
  'pkg-mirror3/workflows/index': { pathname: '/workflows' },
  'pkg-share/share/index': { pathname: '/' },
  'pkg-shop/order/detail': { pathname: '/orders', entityParam: 'id' },
  'pkg-shop/order/refund': { pathname: '/refund' },
  'pkg-shop/pay/index': { pathname: '/orders', entityParam: 'orderNo' },
  'pkg-shop/pay/result/index': { pathname: '/orders', entityParam: 'orderNo' },
  'pkg-shop/vip/details': { pathname: '/vip' },
  'pkg-shop/vip/index': { pathname: '/vip' },
  'pkg-shop/vip/privilege': { pathname: '/vip' },
  'pkg-shop/vip/success': { pathname: '/vip' },
  'pkg-shop/vip/upgrade': { pathname: '/vip' },
  'pkg-shop/wallet/commission/index': { pathname: '/distribution/commission' },
  'pkg-shop/wallet/index': { pathname: '/assets' },
  'pkg-user/account-pool/index': { pathname: '/account-pool' },
  'pkg-user/ai-world/index': { pathname: '/news/ai-world' },
  'pkg-user/automations/index': { pathname: '/automations' },
  'pkg-user/certificate/index': { pathname: '/certificate/verify' },
  'pkg-user/circle-detail/index': { pathname: '/circle', pageNameKey: 'master.origin.page.circle', entityParam: 'id' },
  'pkg-user/connectors/index': { pathname: '/connectors' },
  'pkg-user/context/index': { pathname: '/context' },
  'pkg-user/devices/index': { pathname: '/settings/devices' },
  'pkg-user/edu-child/schedule/index': { pathname: '/schedule' },
  'pkg-user/following/index': { pathname: '/following' },
  'pkg-user/invoices/index': { pathname: '/settings/billing' },
  'pkg-user/subagents/index': { pathname: '/subagents' },
  'pkg-user/subscriptions/index': { pathname: '/subscriptions' },
  'pkg-user/support/index': { pathname: '/support' },
  'pkg-user/tags/index': { pathname: '/tags' },
  'pkg-user/task-center/index': { pathname: '/task-center', pageNameKey: 'master.origin.page.taskCenter' },
  'pkg-user/teams/index': { pathname: '/teams' },
  'pkg-user/tools/index': { pathname: '/tools' },
  'pkg-user/user/feedback': { pathname: '/feedback' },
  'pkg-user/user/orders': { pathname: '/orders' },
  'pkg-user/user/profile': { pathname: '/user/profile', pageNameKey: 'master.origin.page.editProfile' },
  'pkg-user/user/settings': { pathname: '/settings' },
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
  t?: TFunction,
): MasterOrigin | null {
  const normalized = routeName.replace(/^\/+/, '')
  const entry = table[normalized]
  if (!entry) return null
  const pageName =
    knownPageNameFromPath(entry.pathname) ??
    (entry.pageNameKey ? resolveMasterT(t)(entry.pageNameKey) : null)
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