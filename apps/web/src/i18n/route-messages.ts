// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { AbstractIntlMessages } from 'next-intl';



import { mergeNamespace } from './merge-namespace';

// 路由 → 首屏客户端词库命名空间映射（scripts/gen-route-i18n-map.mjs 机械生成：
// 扫描每个 page 目录及其 import 链上 useTranslations('ns') 的字面量，见 2026-12-14 全路由词库瘦身）。
import routeNsMap from './route-ns-map.json';

import shellNs from './shell-ns.json';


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
  // 全站侧栏与货币切换条在每条路由都取汇率状态文案（CurrencySwitcher / SidebarUserRow）。
  'fxStatus',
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
  // 页脚/售卖页的增值电信许可证与软著证书公示入口及弹层（全站壳件，首页裁剪与非首页切片都要带）。
  'telecomLicense',
  'softwareCopyright',
  'forbidden',
  'help',
  'faq',
  'themeToggle',
  'bookmark',
  'routes',
  // 全局顶栏、侧栏快捷区、标签页与 AI 侧栏在首页即挂载，必须随首屏下发。
  'ide',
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
] as const



/**
 * shared 与 web 两本词库里**同名但子键不同**的命名空间（2026-12-15 立）。
 *
 * 事实：`businessLicense` 在两本里各占一半 —— shared 有 footer / label0-6 /
 * scopeTitle / scopeValue / title（页脚等底盘件文案），web 有 creditCode / address /
 * legalRep / viewScan 等（营业执照公示弹层字段）。首页裁剪以 shared 为底、web 只覆盖
 * 壳级命名空间，于是弹层一挂载就抛 MISSING_MESSAGE，触发整本词库兜底下载 ——
 * 生产实测首屏因此多背 970KB 解码体积（console 一次性 26 条 businessLicense.* 缺键）。
 *
 * 口径：这些命名空间在两本之间必须**并集**（web 覆盖同名子键，shared 独有子键保留）。
 */
export const DUAL_SOURCE_KEYS = ['businessLicense'] as const

export { mergeNamespace } from './merge-namespace'

/** 只保留顶层命名空间；嵌套结构原样复用，避免深拷贝破坏 next-intl 的类型/引用。 */
function pickMessages(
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
 * 壳级 CORE 词库（全站所有路由首帧都应完整持有）。
 * 2026-12-20：改用 scripts/gen-route-i18n-map.mjs 扫描出的 shell-ns.json（根布局 + GlobalShell
 * 静态/动态 import 闭包真正取词的命名空间），不再把 shared 全量 187 个命名空间整本当壳；
 * WEB_SHELL_KEYS 里壳扫描没覆盖到的兜底项仍并进来（多为全站弹层/提示的小词典）。
 */
const CORE_WEB_KEYS = WEB_SHELL_KEYS.filter(
  (k) => k !== 'marketing' && k !== 'enterprise' && k !== 'home',
)
const CORE_KEYS = Array.from(new Set<string>([...shellNs, ...CORE_WEB_KEYS]))
const CORE_KEYS_SET = new Set<string>(CORE_KEYS)
const HOME_KEYS = ['marketing', 'enterprise', 'home'] as const
// 首页路由映射（route-ns-map 的 `/`）里还有 agentStatus/masterQuickLinks/taskMonitor 等
// 只在首页取词的命名空间；此前 pickHomeMessages 只认 CORE+HOME，漏了它们（挂载缺词会
// 触发定向补词请求 + setMessages 重渲染）。统一从同一张映射表取，杜绝第二份清单。
const HOME_ROUTE_KEYS = Array.from(new Set<string>(routeNsMap['/'] ?? []))
// 首页静态闭包只需上式并集；shared 剩余 ~89KB 命名空间（master/知识库/管理等）只在
// 切页或动态面板才用，不再整本随首页 RSC 下发。admin 保留 shared 壳级小词典（既有守门）。
const HOME_SHARED_ONLY_KEYS = ['admin'] as const

/**
 * 首页专用：shared 只留 admin 壳级小词典，CORE + 营销区 + 首页路由映射从 full 深合并词库取值。
 *
 * 2026-12-13 补(F-053)：此前 `SHELL_KEYS` 是 shared 的全部顶层 key 与 web 全局壳
 * key 的并集，而 `pickMessages` 从合并后的 fullMessages 取值——shared 与 web
 * 同名的 `admin`/`ai`/`chat` 等会被 web 的大命名空间覆盖，首页 RSC 一次下发
 * 174 个命名空间（实测 470KB，`admin` 一项就 121KB）。
 *
 * 2026-12-22 修：此前这里只把 WEB_SHELL_KEYS 从 full 覆盖，漏掉了 shellNs 里不在
 * WEB_SHELL_KEYS 的壳级命名空间（ai/aiAssist/docs/points 等）以及 route-ns-map 首页
 * 映射项（agentStatus/masterQuickLinks/taskMonitor/visualAnnotation）——首页首帧只拿到
 * shared 旧版，挂载即缺键，触发 `/i18n-messages?ns=ai`(78KB) + setMessages 全树重渲染
 * （生产实测首页水合期一次 1493ms 长任务）。现在统一按 CORE_KEYS + HOME_KEYS +
 * HOME_ROUTE_KEYS 从 full 取完整深合并版本，保证首页首帧零缺口；同时只保留 shared
 * 壳级小词典 admin，不再铺底整本 shared（实测少下发约 89KB 无关词条）。
 */
export function pickHomeMessages(
  fullMessages: AbstractIntlMessages,
  sharedMessages: AbstractIntlMessages,
): AbstractIntlMessages {
  const picked: AbstractIntlMessages = pickMessages(sharedMessages, HOME_SHARED_ONLY_KEYS)
  const homeKeys = Array.from(
    new Set<string>([...CORE_KEYS, ...HOME_KEYS, ...HOME_ROUTE_KEYS]),
  )
  for (const key of homeKeys) {
    if (Object.prototype.hasOwnProperty.call(fullMessages, key)) {
      const value = fullMessages[key]
      if (value !== undefined) picked[key] = value
    }
  }
  // 双源命名空间必须并集（见 DUAL_SOURCE_KEYS 注释）：只取 shared 会缺 web 侧字段，
  // 执照弹层一挂载就抛 MISSING_MESSAGE，又把整本词库拉回首屏。
  for (const key of DUAL_SOURCE_KEYS) {
    const fromShared = sharedMessages[key]
    const fromFull = fullMessages[key]
    if (fromShared === undefined && fromFull === undefined) continue
    const merged = mergeNamespace(fromShared, fromFull)
    if (merged !== undefined) picked[key] = merged as AbstractIntlMessages[string]
  }
  return picked
}



/**
 * 全路由首屏词库瘦身（2026-12-14）。
 *
 * 事实：此前只有首页裁剪，非首页一律下发 shared+web 全量。生产实测 /vip/details 的
 * HTML 1.41MB，其中 940KB 是内联 RSC payload 里的词库（gzip 后仍 417KB），
 * 服务端序列化与浏览器解析都压在首屏上（TTFB 4.27s，游客首屏 6.8s）。
 *
 * 本函数按 route-ns-map.json 的精确映射给当前路由切片：
 * - 命中映射 → 下发「shared 壳 + web 全局壳（去掉营销区）+ 本页命名空间」，complete=false；
 * - 未命中（404、纯 server 页面等无客户端取词路由）→ 仅下发壳级 CORE，complete=false；
 * - 首页仍走 pickHomeMessages（以 shared 为底，web 只覆盖壳），两者并存不互相踩。
 *
 * 2026-12-22：未命中路由不再回退全量词库。实测任意 404 路径回退全量时
 * RSC payload 约 1.19MB，Brotli 后仍 493KB；404 页面只依赖壳词库（common/aiAssist 等均在
 * CORE 内），按 CORE 下发后客户端缺词仍由缺键定向补丁兜底，既零功能损失又去掉大包。
 */

/**
 * 登录页最小词库白名单（2026-12-17 立）。
 *
 * `/login` 是公开直达页，但根 layout 此前把它按 CORE 切片下发（shared 全量 187 个命名空间 +
 * web 全局壳），原始 HTML 854KB / Brotli 201KB，而登录组件静态扫描只取 `auth`，全局宿主
 * 也用这 4 个命名空间（a11y=GlobalShell、settings=CloseChoiceDialog、commandPalette=命令面板、
 * common=通用兜底）。切成这 5 项后 HTML 130KB / Brotli 29KB；后续切页仍由
 * `/i18n-messages` 按路径补词 + 缺键定向补丁兜底。
 */
const LOGIN_KEYS = ['auth', 'a11y', 'common', 'settings', 'commandPalette'] as const

function escapeSeg(seg: string): string {
  return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// 精确路由必须排在通配路由前面：`/news/*` 与 `/news/ai-news` 段数相同，旧排序只比段数后
// 依赖字典序，结果 `*` 先命中，`/news/ai-news` 被切到通用 `news/*` 词库，首屏缺 aiNewsFeed
// 直接触发 React 水合报错整页崩溃。逐段比较，先比段数，再比首个“字面量 vs 通配符”的段。
function compareRoutePatterns(a: string, b: string): number {
  const sa = a.split('/').filter(Boolean)
  const sb = b.split('/').filter(Boolean)
  if (sa.length !== sb.length) return sb.length - sa.length
  for (let i = 0; i < sa.length; i += 1) {
    const aw = sa[i] === '*'
    const bw = sb[i] === '*'
    if (aw !== bw) return aw ? 1 : -1
  }
  return a.length - b.length
}

// 2026-12-20：不再过滤空命名空间路由 —— 旧版把 ns 为空的路由踢出匹配表，导致 /i18n-messages
// 命中不了只能回落整本；现在空 ns 路由也命中，只下发 CORE 壳词库。
const ROUTE_PATTERNS: Array<{ re: RegExp; ns: readonly string[] }> = Object.entries(
  routeNsMap as Record<string, readonly string[]>,
)
  .sort((a, b) => compareRoutePatterns(a[0], b[0]))
  .map(([route, ns]) => ({
    re: new RegExp(
      `^${(route || '/')
        .split('/')
        .map((s) => (s === '*' ? '[^/]+' : escapeSeg(s)))
        .join('/')}$`,
    ),
    ns,
  }))

/**
 * 必须下发全量词库的路由（2026-12-16 立）。
 *
 * `/agent-canvas` 通过动态 import 内嵌全部 27 个 AI 面板组件（再加 AI 对话节点），
 * 这些组件的取词命名空间远超静态 import 链能扫到的范围；若仍按 route-ns-map 切片，
 * 首屏只拿到 3 个命名空间，面板组件一加载就整屏显示「文案暂不可用」。
 * 只有这一条路由此豁免切片，其余路由仍按精确映射瘦身。
 */
const FULL_MESSAGES_ROUTES = new Set(['/agent-canvas'])

function normalizeRoutePath(pathname: string): string {
  const raw = (pathname.split('?')[0] ?? '').split('#')[0] || '/'
  const path = raw.replace(/\/+$/, '') || '/'
  return path === '/en' ? '/' : path.startsWith('/en/') ? path.slice(3) : path
}

/** 返回当前路由的首屏词库切片；仅 FULL_MESSAGES_ROUTES 返回 null（需要整本下发）。 */
export function sliceRouteMessages(
  pathname: string,
  allMessages: AbstractIntlMessages,
): { messages: AbstractIntlMessages; complete: boolean } | null {
  const path = normalizeRoutePath(pathname)
  if (FULL_MESSAGES_ROUTES.has(path)) return null
  if (path === '/login') {
    return { messages: pickMessages(allMessages, LOGIN_KEYS), complete: false }
  }
  const isHome = path === '/'
  for (const pattern of ROUTE_PATTERNS) {
    if (!pattern.re.test(path)) continue
    const keys = [...CORE_KEYS, ...(isHome ? HOME_KEYS : []), ...pattern.ns]
    return { messages: pickMessages(allMessages, keys), complete: false }
  }
  // 未命中映射（404 / 纯服务端页面）：只发壳级 CORE；客户端缺词由缺键定向补丁兜底。
  return { messages: pickMessages(allMessages, CORE_KEYS), complete: false }
}

/**
 * 切页补词切片（2026-12-14）：给 `/i18n-messages` 用的「只发本页新增」版本。
 *
 * 与 `sliceRouteMessages` 的唯一差别是**不含 CORE**：壳级词库（shared 全量 + web 全局壳）
 * 客户端首帧已持有，切页再发一遍纯属重复下载。首页把 marketing/enterprise/home 一起带上，
 * 因为那三个命名空间正是被 CORE 特意剔除的营销区词条。
 *
 * 复用同一份 `ROUTE_PATTERNS` / `normalizeRoutePath` / `pickMessages`，不复制第二张映射表。
 * 映射不到的路由返回 null，由调用方回落整本（行为不退化）。
 * 2026-12-20：`mapped` 区分「路由在映射里但本页切片为空」与「未命中映射」——
 * 前者是合法的空切片（空 ns 路由），调用方不应因此回落整本。
 */
export function sliceNavMessages(
  pathname: string,
  allMessages: AbstractIntlMessages,
  options: { includeCore?: boolean } = {},
): { messages: AbstractIntlMessages; complete: boolean; mapped: boolean } | null {
  const path = normalizeRoutePath(pathname)
  if (FULL_MESSAGES_ROUTES.has(path)) return null
  const isHome = path === '/'
  for (const pattern of ROUTE_PATTERNS) {
    if (!pattern.re.test(path)) continue
    const keys = Array.from(new Set<string>([...(isHome ? HOME_KEYS : []), ...pattern.ns]))
    // 2026-12-22：route-ns-map 扫描时把 CORE（ai/chat/settings/nav 等全局壳）也算进了本页命名空间，
    // 切页切片曾把客户端首帧已经持有的 300KB 壳词库重发一遍（/pricing 实测 338KB，真正本页新增仅 26KB），
    // 既拖慢接口序列化与传输，又让 merge 替换掉正在使用的命名空间触发整树重渲染。
    // 客户端首帧已拿到完整 CORE 时只发非 CORE 增量；从 /login 等最小词库入口进来时由客户端带 core=1 兜底。
    const picked = options.includeCore ? keys : keys.filter((k) => !CORE_KEYS_SET.has(k))
    return { messages: pickMessages(allMessages, picked), complete: false, mapped: true }
  }
  return null
}

/**
 * 所有路由的首屏词库裁剪（2026-12-13）。
 *
 * 全局壳固定下发；页面自身命名空间按路径前缀匹配（如 /company → company*、
 * /admin/users → admin*、/news/ai-world → aiWorld*），避免每个路由都把 1.5MB 全量词库
 * 塞进 RSC payload。匹配不到的页面由客户端空闲补全兜底。
 */
