// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { AbstractIntlMessages } from 'next-intl'
import sharedZhCN from '@ihui/i18n/messages/shared/zh-CN.json'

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
 * - 首页（/ 与 /en）下发给客户端的是裁剪后的词库，客户端空闲时再补全量；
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
      picked[key] = messages[key]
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
 * 所有路由的首屏词库裁剪（2026-12-13）。
 *
 * 全局壳固定下发；页面自身命名空间按路径前缀匹配（如 /company → company*、
 * /admin/users → admin*、/ai-world → aiWorld*），避免每个路由都把 1.5MB 全量词库
 * 塞进 RSC payload。匹配不到的页面由客户端 3s 空闲补全兜底。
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
