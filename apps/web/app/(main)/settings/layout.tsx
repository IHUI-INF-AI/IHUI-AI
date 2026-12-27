// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { usePathname } from 'next/navigation'
import { Building2, Settings2 } from 'lucide-react'
import { CategoryShell, type CategoryNavGroup } from '@/components/layout'
import { canSeeTenantAdminEntry } from '@/components/sidebar/use-nav-visibility'
import { useMyTenantRoles } from '@/hooks/use-my-tenant-roles'
import { useAuthStore } from '@/stores/auth'
import { NAV_GROUPS } from './helpers'

/** 设置中心各子页标题词条(与侧栏菜单同一套翻译键),未列出的段回落为「设置」。 */
const SETTINGS_PAGE_TITLE_KEYS: Record<string, string> = {
  'account-deletion': 'accountDeletionTitle',
  'agent-security': 'agentSecurityTitle',
  'api-keys': 'apiKeysNavTitle',
  authorizations: 'authorizationsTitle',
  billing: 'billingTitle',
  'connected-accounts': 'connectedAccountsTitle',
  'data-export': 'dataExportTitle',
  'data-rights': 'dataRightsTitle',
  devices: 'devices.navTitle',
  gateway: 'gateway.navLabel',
  'icp-record': 'icpRecordTitle',
  import: 'cliImportTitle',
  llm: 'llmConfigsTitle',
  'login-security': 'loginSecurityTitle',
  'model-record': 'modelRecordTitle',
  notifications: 'notificationsTitle',
  preferences: 'preferencesTitle',
  privacy: 'privacyTitle',
  'security-log': 'securityLogTitle',
}

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('settings')
  const tTenantApps = useTranslations('tenantApps')
  const pathname = usePathname()
  const ownsTitleRef = useRef(false)
  const roleId = useAuthStore((s) => s.user?.roleId)
  const { roles, loaded } = useMyTenantRoles()
  const canManageTenantApps = canSeeTenantAdminEntry({
    isSystemAdmin: (roleId ?? 0) >= 1,
    tenantRoles: loaded ? roles : undefined,
  })

  const segment = pathname.replace(/^\/settings\/?/, '').split('/')[0] ?? ''
  const titleKey = SETTINGS_PAGE_TITLE_KEYS[segment]
  const pageTitle =
    segment === ''
      ? t('title')
      : segment === 'tenant-apps'
        ? tTenantApps('title')
        : titleKey
          ? t(titleKey)
          : t('title')

  // 2026-12-07 标签标题收敛:本布局是客户端组件(不能导出 metadata),/settings 下 22 页原先
  // 全部继承 (main) 的默认标题「工作区 — AI 对话 / Agent / RAG / 内容创作」,与设置中心无关。
  // 这里按二级路由落准确标题;设置页不进 sitemap、不被索引,故无须为拆 server/client 动结构。
  useEffect(() => {
    // 页面自带 metadata 时 Next 已写好标题,这里不能覆盖(设置中心当前 0 页,留作护栏)。
    // 本布局一旦接管过标题,之后切换语言/子页时即使标题已不是「工作区」也要继续刷新。
    if (!ownsTitleRef.current && !document.title.startsWith('工作区')) return
    document.title =
      segment && pageTitle !== t('title')
        ? `${pageTitle} · ${t('title')} | IHUI AI`
        : `${t('title')} | IHUI AI`
    ownsTitleRef.current = true
  }, [segment, pageTitle, t])

  // 2026-12-06:子页统一单 H1。正文自带主题 <h1> 的页面,容器标题降级为 <p>;
  // 只有正文没有主题标题的页面,才继续由容器标题充当该页唯一 H1。
  // 新增子页时:正文有 <h1> 就不要加进本清单;正文没有,才加进来。
  const shellTitledPaths = new Set([
    '/settings',
    '/settings/account-deletion',
    '/settings/authorizations',
    '/settings/billing',
    '/settings/connected-accounts',
    '/settings/data-export',
    '/settings/devices',
    '/settings/icp-record',
    '/settings/login-security',
    '/settings/model-record',
  ])
  const cleanPath = pathname.replace(/\/+$/, '')
  const shellOwnsHeading = shellTitledPaths.has(cleanPath)
  const navGroups: CategoryNavGroup[] = NAV_GROUPS.map((group) => {
    const items = group.items.map((item) => ({
      href: item.href,
      label: t(item.labelKey),
      icon: item.icon,
    }))
    // 企业应用凭据是管理员专属页:与设置总览同一套可见性谓词,只在有权时补进开发者分组。
    if (canManageTenantApps && group.labelKey === 'navDeveloper') {
      items.push({
        href: '/settings/tenant-apps',
        label: tTenantApps('title'),
        icon: Building2,
      })
    }
    return {
      label: group.labelKey ? t(group.labelKey) : undefined,
      items,
    }
  })

  return (
    <CategoryShell
      title={shellOwnsHeading ? pageTitle : t('title')}
      description={t('subtitle')}
      icon={Settings2}
      navGroups={navGroups}
      contentOwnsH1={!shellOwnsHeading}
    >
      {children}
    </CategoryShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠