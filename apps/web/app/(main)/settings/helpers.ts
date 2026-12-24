// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ComponentType } from 'react'
import {
  User,
  Receipt,
  Link2,
  Key,
  Settings,
  UserX,
  Shield,
  Download,
  FileText,
  Bell,
  Building2,
  PackagePlus,
  Network,
  KeyRound,
  Bot,
  Lock,
  Monitor,
  ShieldCheck,
  UserShield,
} from 'lucide-react'

/**
 * 登录安全导航图标(内联 SVG,不走 lucide-react)。
 *
 * 2026-12-16 实测事故:lucide 的 `LogIn` 在 Next 桶优化(optimizePackageImports)下被解析成
 * undefined,设置中心导航渲染到这一项就抛 `Element type is invalid`,整页被 loading 骨架永久兜住
 * (HTTP 仍是 200,服务端日志每次请求新增一条 digest 1059497589)。冒烟实测命中
 * /settings/preferences,其余设置子页被未登录重定向挡住才没暴露。
 * 同一坑 2026-12-15 已在 auth-gate-prompt 撞过(6 个页面崩),此处按同一口径内联。
 * 本文件是 .ts 不能写 JSX,故用 createElement 构造。
 */
function LogInGlyph({ className }: { className?: string }) {
  return createElement(
    'svg',
    {
      className,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 2,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': true,
    },
    createElement('path', { d: 'M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4', key: 'door' }),
    createElement('polyline', { points: '10 17 15 12 10 7', key: 'arrow' }),
    createElement('line', { x1: 15, x2: 3, y1: 12, y2: 12, key: 'bar' }),
  )
}

/* ========== 侧边栏分组导航(CategoryShell 用) ========== */

interface SettingsNavItem {
  href: string
  labelKey: string
  icon: ComponentType<{ className?: string }>
}

interface SettingsNavGroup {
  labelKey?: string
  items: SettingsNavItem[]
}

export const NAV_GROUPS: readonly SettingsNavGroup[] = [
  {
    labelKey: 'navOverview',
    items: [{ href: '/settings', labelKey: 'title', icon: Settings }],
  },
  {
    labelKey: 'navAccount',
    items: [
      { href: '/settings/connected-accounts', labelKey: 'connectedAccountsTitle', icon: Link2 },
      { href: '/settings/login-security', labelKey: 'loginSecurityTitle', icon: LogInGlyph },
      { href: '/settings/account-deletion', labelKey: 'accountDeletionTitle', icon: UserX },
    ],
  },
  {
    labelKey: 'navSecurity',
    items: [
      { href: '/settings/authorizations', labelKey: 'authorizationsTitle', icon: Lock },
      { href: '/settings/security-log', labelKey: 'securityLogTitle', icon: FileText },
      { href: '/settings/privacy', labelKey: 'privacyTitle', icon: Shield },
      { href: '/settings/data-rights', labelKey: 'dataRightsTitle', icon: UserShield },
      { href: '/settings/agent-security', labelKey: 'agentSecurityTitle', icon: ShieldCheck },
      { href: '/settings/devices', labelKey: 'devices.navTitle', icon: Monitor },
    ],
  },
  {
    labelKey: 'navPreferences',
    items: [
      { href: '/settings/notifications', labelKey: 'notificationsTitle', icon: Bell },
      { href: '/settings/preferences', labelKey: 'preferencesTitle', icon: Settings },
      // 2026-12-17:外观与排版已并入 /settings/preferences,不再保留独立入口。
    ],
  },
  {
    labelKey: 'navDeveloper',
    items: [
      { href: '/settings/api-keys', labelKey: 'apiKeysNavTitle', icon: KeyRound },
      { href: '/settings/llm', labelKey: 'llmConfigsTitle', icon: Bot },
      { href: '/settings/gateway', labelKey: 'gateway.navLabel', icon: Network },
      { href: '/settings/model-record', labelKey: 'modelRecordTitle', icon: Bot },
      { href: '/settings/import', labelKey: 'cliImportTitle', icon: PackagePlus },
      { href: '/settings/icp-record', labelKey: 'icpRecordTitle', icon: FileText },
    ],
  },
  {
    labelKey: 'navBilling',
    items: [
      { href: '/settings/billing', labelKey: 'billingTitle', icon: Receipt },
      // 2026-12-17:独立用量页 /settings/usage 已删,全站唯一用量页是 /models/usage。
      { href: '/settings/data-export', labelKey: 'dataExportTitle', icon: Download },
      // 2026-12-11:/settings/dashboard 的索引已并入 /settings「全部设置」,
      // 旧页已删除;此处不再重复挂「总览」入口。
    ],
  },
]

export const SUB_PAGE_GROUP_KEYS = [
  'navAccount',
  'navSecurity',
  'navPreferences',
  'navDeveloper',
  'navBilling',
] as const

export type SettingsSubPageGroupKey = (typeof SUB_PAGE_GROUP_KEYS)[number]

/** 全部设置卡片:按侧栏既有分组归类,包含 NAV_GROUPS 里的全部设置页，避免漏项与平铺难找。 */
export const SUB_PAGES = [
  {
    href: '/user/profile',
    icon: User,
    titleKey: 'profileTitle',
    descKey: 'profileDesc',
    groupKey: 'navAccount',
  },
  {
    href: '/settings/connected-accounts',
    icon: Link2,
    titleKey: 'connectedAccountsTitle',
    descKey: 'connectedAccountsDesc',
    groupKey: 'navAccount',
  },
  {
    href: '/settings/login-security',
    icon: LogInGlyph,
    titleKey: 'loginSecurityTitle',
    descKey: 'loginSecurityDesc',
    groupKey: 'navAccount',
  },
  {
    href: '/settings/account-deletion',
    icon: UserX,
    titleKey: 'accountDeletionTitle',
    descKey: 'accountDeletionDesc',
    groupKey: 'navAccount',
  },
  {
    href: '/settings/tenant-apps',
    icon: Building2,
    titleKey: 'title',
    descKey: 'entryDesc',
    groupKey: 'navAccount',
    namespace: 'tenantApps',
    adminOnly: true,
  },
  {
    href: '/settings/authorizations',
    icon: Key,
    titleKey: 'authorizationsTitle',
    descKey: 'authorizationsDesc',
    groupKey: 'navSecurity',
  },
  {
    href: '/settings/security-log',
    icon: FileText,
    titleKey: 'securityLogTitle',
    descKey: 'securityLogDesc',
    groupKey: 'navSecurity',
  },
  {
    href: '/settings/privacy',
    icon: Shield,
    titleKey: 'privacyTitle',
    descKey: 'privacyDesc',
    groupKey: 'navSecurity',
  },
  {
    href: '/settings/data-rights',
    icon: UserShield,
    titleKey: 'dataRightsTitle',
    groupKey: 'navSecurity',
  },
  {
    href: '/settings/agent-security',
    icon: ShieldCheck,
    titleKey: 'agentSecurityTitle',
    descKey: 'agentSecurityDesc',
    groupKey: 'navSecurity',
  },
  {
    href: '/settings/devices',
    icon: Monitor,
    titleKey: 'devices.navTitle',
    descKey: 'devices.navDesc',
    groupKey: 'navSecurity',
  },
  {
    href: '/settings/preferences',
    icon: Settings,
    titleKey: 'preferencesTitle',
    descKey: 'preferencesDesc',
    groupKey: 'navPreferences',
  },
  {
    href: '/settings/notifications',
    icon: Bell,
    titleKey: 'notificationsTitle',
    descKey: 'notificationsDesc',
    groupKey: 'navPreferences',
  },
  {
    href: '/settings/api-keys',
    icon: KeyRound,
    titleKey: 'apiKeysNavTitle',
    groupKey: 'navDeveloper',
  },
  {
    href: '/settings/llm',
    icon: Key,
    titleKey: 'llmConfigsTitle',
    descKey: 'llmConfigsDesc',
    groupKey: 'navDeveloper',
  },
  {
    href: '/settings/gateway',
    icon: Network,
    titleKey: 'gateway.navLabel',
    descKey: 'gateway.subtitle',
    groupKey: 'navDeveloper',
  },
  {
    href: '/settings/model-record',
    icon: Bot,
    titleKey: 'modelRecordTitle',
    descKey: 'modelRecordDesc',
    groupKey: 'navDeveloper',
  },
  {
    href: '/settings/import',
    icon: PackagePlus,
    titleKey: 'cliImportTitle',
    descKey: 'cliImportDesc',
    groupKey: 'navDeveloper',
  },
  {
    href: '/settings/icp-record',
    icon: FileText,
    titleKey: 'icpRecordTitle',
    descKey: 'icpRecordDesc',
    groupKey: 'navDeveloper',
  },
  {
    href: '/settings/billing',
    icon: Receipt,
    titleKey: 'billingTitle',
    descKey: 'billingDesc',
    groupKey: 'navBilling',
  },
  {
    href: '/settings/data-export',
    icon: Download,
    titleKey: 'dataExportTitle',
    descKey: 'dataExportDesc',
    groupKey: 'navBilling',
  },
] as const
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
