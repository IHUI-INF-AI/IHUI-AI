// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { AbstractIntlMessages } from 'next-intl'
import sharedZhCN from '@ihui/i18n/messages/shared/zh-CN.json'
// 路由 → 首屏客户端词库命名空间映射（scripts/gen-route-i18n-map.mjs 机械生成：
// 扫描每个 page 目录及其 import 链上 useTranslations('ns') 的字面量，见 2026-12-14 全路由词库瘦身）。
import routeNsMap from './route-ns-map.json'

/**
 * 首屏词库裁剪（2026-12-13）。
 *
 * 背景：I18nProvider 曾把 shared+web 全量词库静态 import 进客户端，构建出一个
 * ~1.5MB JSON / ~386KB gzip 的公共 chunk；其中绝大多数是 admin、知识库、课程等
 * 当前页面根本不会挂载的命名空间。
 *
 * 这里只做“按顶层命名空间裁剪”，不碰任何 key 结构：
 * - 所有 shared 命名空间全量保留（Sidebar/AI 面板/登录/PWA 等全局壳都从 shared 取词）；
 * - web 只保留全局壳 + 首页营销区真正会用到的命名空间；
 * - 首页（/ 与 /en）下发给客户端的是裁剪后的词库，客户端切页时再补全量；
 * - 非首页仍下发全量，保证现有页面零回归。
 */
const WEB_SHELL_KEYS = [
  'marketing',
  'enterprise',
  'home',
  'layout',
  'nav',
  'auth',
  'chat',
  'common',
  'footer',
  'search',
  'settings',
  'user',
  'pwa',
  'feedback',
  'notificationList',
  'messageCenter',
  'messageDirect',
  'messageGroup',
  'messageSystem',
  'history',
  'a11y',
  'about',
  'agreement',
  'legal',
  'forbidden',
  'help',
  'faq',
  'themeToggle',
  'bookmark',
  'routes',
  // 全局顶栏、侧栏快捷区、标签页与 AI 侧栏在首页即挂载，必须随首屏下发。
  'ide',
  'ecosystem',
  'aiChat',
  'artifacts',
  'tagsview',
  'workspace',
  'workspacePanel',
  'commandPalette',
  'chatHistory',
  'chatSearchBar',
  // AI 侧栏/工作区在首页即挂载的交互层（2026-12-13 实测首屏 console 缺词补入）。
  'contextSelector',
  'slashPalette',
  'aiToolsPanel',
  'agentTaskCenter',
  'dispatchDialog',
  'workPanel',
  'webviewFrame',
  'appearanceSettings',
  'messageDetail',
  'unifiedSuggestion',
  'fileMention',
  // 2026-12-14:首页页脚营业执照卡片(businessLicense.*)是常驻可见区,漏了它
  // next-intl 会抛 MISSING_MESSAGE,触发 Provider 自愈把整本 1.5MB 词库拉回来,
  // 首屏 TBT 直接翻倍 —— 必须随首页裁剪集下发。
  'businessLicense',
  // 2026-12-14 三修:营销区三本词库(marketing 10.8KB / enterprise 5.6KB / home 2.4KB,
  // 原始字节合计 19KB,brotli 后约 6KB)改为**所有路由常备**。
  // 起因:/login 是软路由,挂载即 router.replace('/') 把用户送回首页;客户端切页不会换
  // 服务端下发的切片,于是首页营销区开始抛 MISSING_MESSAGE(marketing.marquee/welcome/
  // features),界面短暂显示「文案暂不可用」,还额外触发一次 1.5MB 整本词库回补。
  // 与其给每个「可能回首页」的路由逐个补 ns,不如把这三本按 6KB 的成本常备,一次性
  // 消掉整类缺键。原先 sliceRouteMessages 里 isHome 特判随之删除。
  'marketing',
  'enterprise',
  'home',
] as const

const SHELL_KEYS = Array.from(
  new Set<string>([...Object.keys(sharedZhCN), ...WEB_SHELL_KEYS]),
)

/** 只保留顶层命名空间；嵌套结构原样复用，避免深拷贝破坏 next-intl 的类型/引用。 */
export function pickMessages(
  messages: AbstractIntlMessages,
  keys: readonly string[],
): AbstractIntlMessages {
  const picked: AbstractIntlMessages = {}
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(messages, key)) {
      const value = messages[key]
      if (value !== undefined) picked[key] = value
    }
  }
  return picked
}

/**
 * 首页专用：以 **shared 词库** 为底，只用 web 词库覆盖真正的全局壳命名空间。
 *
 * 2026-12-13 补(F-053)：此前 `SHELL_KEYS` 是 shared 的全部顶层 key 与 web 全局壳
 * key 的并集，而 `pickMessages` 从合并后的 fullMessages 取值——shared 与 web
 * 同名的 `admin`/`ai`/`chat` 等会被 web 的大命名空间覆盖，首页 RSC 一次下发
 * 174 个命名空间（实测 470KB，`admin` 一项就 121KB）。
 *
 * 首页真正需要的只是 shared 的全局壳（侧栏/登录/通知等）+ web 的营销区，
 * 不能因为 shared 里恰好有同名 key 就把 web 的整页词库带下来。非首页仍走
 * `pickMessages` 全量，零回归。
 */
export function pickHomeMessages(
  fullMessages: AbstractIntlMessages,
  sharedMessages: AbstractIntlMessages,
): AbstractIntlMessages {
  const picked: AbstractIntlMessages = { ...sharedMessages }
  for (const key of WEB_SHELL_KEYS) {
    if (Object.prototype.hasOwnProperty.call(fullMessages, key)) {
      const value = fullMessages[key]
      if (value !== undefined) picked[key] = value
    }
  }
  return picked
}

const ROUTE_ALIASES: Record<string, readonly string[]> = {
  skills: ['skillMarket', 'aiSkillsPage', 'aiSkillDetail'],
  plugins: ['pluginMarket', 'pluginsStats'],
  marketplace: ['market', 'pluginMarket'],
  connectors: ['connectors', 'integrations'],
  solutions: ['enterprise'],
  settings: ['appearanceSettings'],
}

/**
 * 全路由首屏词库瘦身（2026-12-14）。
 *
 * 事实：此前只有首页裁剪，非首页一律下发 shared+web 全量。生产实测 /vip/details 的
 * HTML 1.41MB，其中 940KB 是内联 RSC payload 里的词库（gzip 后仍 417KB），
 * 服务端序列化与浏览器解析都压在首屏上（TTFB 4.27s，游客首屏 6.8s）。
 *
 * 本函数按 route-ns-map.json 的精确映射给当前路由切片：
 * - 命中映射 → 下发「shared 全量 + web 全局壳 + 本页命名空间」，complete=false；
 * - 未命中（多为纯 server 页面、无客户端取词）→ 返回 null，调用方回退全量，保证零回归。
 *
 * 首页仍走 pickHomeMessages（以 shared 为底，web 只覆盖壳 + 营销区），两者并存不互相踩。
 * 2026-12-14 三修：营销区三本词库已并入 WEB_SHELL_KEYS 常备，这里不再对首页做特判。
 */
const CORE_KEYS = Array.from(new Set<string>([...Object.keys(sharedZhCN), ...WEB_SHELL_KEYS]))

function escapeSeg(seg: string): string {
  return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const ROUTE_PATTERNS: Array<{ re: RegExp; ns: readonly string[] }> = Object.entries(
  routeNsMap as Record<string, readonly string[]>,
)
  .filter(([, ns]) => ns.length > 0)
  .sort((a, b) => b[0].split('/').length - a[0].split('/').length)
  .map(([route, ns]) => ({
    re: new RegExp(
      `^${(route || '/')
        .split('/')
        .map((s) => (s === '*' ? '[^/]+' : escapeSeg(s)))
        .join('/')}$`,
    ),
    ns,
  }))

function normalizeRoutePath(pathname: string): string {
  const raw = (pathname.split('?')[0] ?? '').split('#')[0] || '/'
  const path = raw.replace(/\/+$/, '') || '/'
  return path === '/en' ? '/' : path.startsWith('/en/') ? path.slice(3) : path
}

/** 返回当前路由的首屏词库切片；null = 该路由没有精确映射，调用方应回退全量。 */
export function sliceRouteMessages(
  pathname: string,
  allMessages: AbstractIntlMessages,
): { messages: AbstractIntlMessages; complete: boolean } | null {
  const path = normalizeRoutePath(pathname)
  for (const pattern of ROUTE_PATTERNS) {
    if (!pattern.re.test(path)) continue
    const keys = [...CORE_KEYS, ...pattern.ns]
    return { messages: pickMessages(allMessages, keys), complete: false }
  }
  return null
}

/**
 * 切页补词用切片(2026-12-14 立):只给**本页新增**的命名空间。
 *
 * 与服务端首帧切片(上面的 sliceRouteMessages)的唯一差别:不再重复下发 CORE_KEYS。
 * 立因(线上实测):/pricing 的首帧切片 478KB,里面 admin(118KB)/ai(51KB)/chat(39KB)
 * 这些壳级词库客户端**首帧就已经持有**,再下一遍纯属重复流量 —— 切页只要本页那几本。
 * 调用方(i18n-provider)按 mergeMessages 合并,缺键仍由 MISSING_MESSAGE 兜底整本。
 */
export function sliceNavMessages(
  pathname: string,
  allMessages: AbstractIntlMessages,
): { messages: AbstractIntlMessages; complete: boolean } | null {
  const path = normalizeRoutePath(pathname)
  for (const pattern of ROUTE_PATTERNS) {
    if (!pattern.re.test(path)) continue
    const core = new Set(CORE_KEYS)
    const extra = pattern.ns.filter((key) => !core.has(key))
    if (extra.length === 0) return { messages: {}, complete: false }
    return { messages: pickMessages(allMessages, extra), complete: false }
  }
  return null
}
/**
 * 所有路由的首屏词库裁剪（2026-12-13）。
 *
 * 全局壳固定下发；页面自身命名空间按路径前缀匹配（如 /company → company*、
 * /admin/users → admin*、/ai-world → aiWorld*），避免每个路由都把 1.5MB 全量词库
 * 塞进 RSC payload。匹配不到的页面由客户端空闲补全兜底。
 */
export function routeMessageKeys(
  pathname: string,
  allMessages: AbstractIntlMessages,
): readonly string[] {
  const path = (pathname.split('?')[0]?.split('#')[0] || '/').replace(/\/+$/, '') || '/'
  if (path === '/' || path === '/en') return SHELL_KEYS
  const keys = new Set<string>(SHELL_KEYS)
  const segments = path.split('/').filter(Boolean)
  if (segments[0] === 'en') segments.shift()
  const normalizedSegments = segments
    .slice(0, 2)
    .map((s) => s.toLowerCase().replace(/[^a-z0-9]/g, ''))
    .filter(Boolean)
  if (normalizedSegments.length === 0) return SHELL_KEYS
  const aliases = ROUTE_ALIASES[segments[0] ?? ''] ?? []
  for (const key of Object.keys(allMessages)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (
      normalizedSegments.some((seg) => normalizedKey === seg || normalizedKey.startsWith(seg)) ||
      aliases.includes(key)
    ) {
      keys.add(key)
    }
  }
  return Array.from(keys)
}
