// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import {
  Users,
  KeyRound,
  Plus,
  Sparkles,
  Mic,
  Newspaper,
  History,
  Calendar,
  BarChart3,
  Library,
  Activity,
  Clapperboard,
} from 'lucide-react'

/**
 * 发布中台统一页签（2026-12-24 全站页面体检 G6 第一步：先互通、不搬地址）。
 *
 * 此前 `/publish` 与 `/self-media` 各挂一条页签条、彼此看不见；`/publish/account-pool`（发布账号池）
 * 与 `/drama`（短剧）两页没有任何页签入口。两条布局共用本表：用户在「多平台一键发布」或
 * 「自媒体工作台」任一页，都能直达发布中台全部 12 个入口。
 * 单一真相源：条目的增删只改这里一处，`publish/layout.tsx` 与 `self-media/layout.tsx` 同源渲染。
 */
export const PUBLISH_TABS = [
  { href: '/publish/accounts', labelKey: 'accounts', icon: Users },
  { href: '/publish/account-pool', labelKey: 'accountPool', icon: KeyRound },
  { href: '/publish/new', labelKey: 'new', icon: Plus },
  { href: '/publish/ai-draft', labelKey: 'aiDraft', icon: Sparkles },
  { href: '/self-media/koubo', labelKey: 'koubo', icon: Mic },
  { href: '/self-media/wechat', labelKey: 'wechat', icon: Newspaper },
  { href: '/publish/history', labelKey: 'history', icon: History },
  { href: '/publish/calendar', labelKey: 'calendar', icon: Calendar },
  { href: '/publish/analytics', labelKey: 'analytics', icon: BarChart3 },
  { href: '/publish/workspace', labelKey: 'workspace', icon: Library },
  { href: '/publish/monitor', labelKey: 'monitor', icon: Activity },
  { href: '/drama', labelKey: 'drama', icon: Clapperboard },
] as const

/**
 * 发布页 tab i18n key 静态映射表:tabs.${labelKey} — 用于消除 `t(\`tabs.${var}\`)` 动态拼接
 */
export const PUBLISH_TAB_KEY: Record<string, string> = Object.fromEntries(
  PUBLISH_TABS.map((tab) => [tab.labelKey, `tabs.${tab.labelKey}`]),
)

/** 当前地址是否命中某个页签（精确或子路径；避免 `/publish/accounts` 误吞 `/publish/account-pool`） */
export function isPublishTabActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}
