// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { Building2, ChevronRight, Palette } from 'lucide-react'

import { Tabs, TabsList, TabsTrigger, TabsContent } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'

/** 安全中心各面板只在切到「安全中心」标签时挂载:按需异步加载,外观首屏不再下载全部安全组件。 */
const DeviceManager = dynamic(
  () => import('@/components/settings/DeviceManager').then((m) => m.DeviceManager),
  { loading: () => null },
)
const IpWhitelist = dynamic(
  () => import('@/components/settings/IpWhitelist').then((m) => m.IpWhitelist),
  { loading: () => null },
)
const LoginHistory = dynamic(
  () => import('@/components/settings/LoginHistory').then((m) => m.LoginHistory),
  { loading: () => null },
)
const SecurityScore = dynamic(
  () => import('@/components/settings/SecurityScore').then((m) => m.SecurityScore),
  { loading: () => null },
)
const SessionManager = dynamic(
  () => import('@/components/settings/SessionManager').then((m) => m.SessionManager),
  { loading: () => null },
)
const TwoFactorAuth = dynamic(
  () => import('@/components/settings/TwoFactorAuth').then((m) => m.TwoFactorAuth),
  { loading: () => null },
)
const ThemeBackupSync = dynamic(
  () => import('@/components/settings/ThemeBackupSync').then((m) => m.ThemeBackupSync),
  { loading: () => null },
)

import { LanguageCard } from './LanguageCard'
import { SidebarCard } from './SidebarCard'
import { MiniappQrCard } from './MiniappQrCard'
import { DesktopSettingsCard } from './DesktopSettingsCard'
import { NetAccelCard } from '@/components/settings/net-accel-card'
import { SUB_PAGES, SUB_PAGE_GROUP_KEYS } from './helpers'
import { useSidebarCollapsed } from '@/hooks/use-sidebar-collapsed'

import { useAuthStore } from '@/stores/auth'
import { canSeeTenantAdminEntry } from '@/components/sidebar/use-nav-visibility'
import { useMyTenantRoles } from '@/hooks/use-my-tenant-roles'
import { PageShell } from '@/components/common'
import { useLanguageStore, type Language } from '@/stores/language'

export default function SettingsPage() {
  const t = useTranslations('settings')
  const tTenantApps = useTranslations('tenantApps')
  const preference = useLanguageStore((s) => s.preference)
  const setLocalePreference = useLanguageStore((s) => s.setLocale)
  const setSystemPreference = useLanguageStore((s) => s.setSystemPreference)
  const [collapsed, setCollapsed] = useSidebarCollapsed()

  const roleId = useAuthStore((s) => s.user?.roleId)
  const { roles, loaded } = useMyTenantRoles()
  // 企业应用凭据属租户管理入口:仅平台管理员或任一租户的 owner/admin 可见(与后端守卫对齐);
  // 租户角色未加载完成期间保守隐藏,避免首帧把入口泄漏给无权用户。
  const canManageTenantApps = canSeeTenantAdminEntry({
    isSystemAdmin: (roleId ?? 0) >= 1,
    tenantRoles: loaded ? roles : undefined,
  })

  // 2026-12-30:语言改由 store 统一落盘(localStorage + 带 locale_source 的 cookie),
  // 不再手写裸 cookie 后整页 reload;旧版裸 locale 由 store 启动迁移自动跟随系统纠正。
  const switchLocale = (next: string) => {
    if (next === 'system') {
      if (preference !== 'system') setSystemPreference()
      return
    }
    if (next === preference) return
    setLocalePreference(next as Language)
  }

  return (
    <PageShell className="space-y-3">
      <Tabs defaultValue="appearance" className="flex w-full flex-col gap-3">
        <TabsList className="grid w-full shrink-0 grid-cols-3 self-start">
          <TabsTrigger value="appearance">{t('appearance')}</TabsTrigger>
          <TabsTrigger value="security">{t('securityCenter')}</TabsTrigger>
          <TabsTrigger value="all">{t('allSettings')}</TabsTrigger>
        </TabsList>

        <TabsContent value="appearance" className="min-h-0">
          <div className="space-y-3">
            {/* 2026-12-17:外观与排版已并入偏好设置统一入口 */}
            <Link
              href="/settings/preferences"
              data-testid="settings-appearance-entry"
              className="group flex items-center gap-3 rounded-xs border border-line-container p-4 transition-colors hover:bg-accent"
            >
              <Palette className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="text-body font-medium">{t('preferencesTitle')}</div>
                <p className="mt-0.5 meta-text">{t('preferencesDesc')}</p>
              </div>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>

            {/* 2026-12-29:外观页改为主次分栏——左侧先放网络加速与常用偏好,右侧放客户端设置。
                原两列等宽栅格会把小程序码卡拉到和超长客户端卡同高,产生整屏空白,并把网络加速压到页底。
                2026-12-30:按内容区自身宽度(@container)分栏,不再按浏览器视口宽度;桌面侧栏/工作区展开后
                内容区可能只有 480px,按视口断成两列会把小程序码卡挤到只剩一条竖排文字。 */}
            <div className="@container">
              <div className="grid grid-cols-1 items-start gap-3 @[1200px]:grid-cols-12">
                <div className="min-w-0 space-y-3 @container @[1200px]:col-span-7">
                  {/* 2026-12-26「网络加速 · 8K」：桌面端独占（浏览器里卡片自己不渲染） */}
                  <NetAccelCard />
                  <div className="grid grid-cols-1 items-start gap-3 @[680px]:grid-cols-2">
                    <LanguageCard t={t} locale={preference} onSelect={switchLocale} />
                    <SidebarCard t={t} collapsed={collapsed} onToggle={setCollapsed} />
                  </div>
                  <div className="grid grid-cols-1 items-start gap-3 @[680px]:grid-cols-2">
                    <MiniappQrCard t={t} />
                    <ThemeBackupSync />
                  </div>
                </div>
                <div className="min-w-0 @[1200px]:col-span-5">
                  <DesktopSettingsCard />
                </div>
              </div>
            </div>

            {canManageTenantApps && (
              <Link
                href="/settings/tenant-apps"
                data-testid="tenant-apps-entry"
                className="group flex items-center gap-3 rounded-xs border border-line-container p-4 transition-colors hover:bg-accent"
              >
                <Building2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="text-body font-medium">{tTenantApps('title')}</div>
                  <p className="mt-0.5 meta-text">{tTenantApps('entryDesc')}</p>
                </div>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            )}
          </div>
        </TabsContent>

        <TabsContent value="security" className="min-h-0">
          <Alert variant="info" title={t('securityCenter')} closable />
          <div className="mt-2 grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
            <SecurityScore />
            <TwoFactorAuth />
            <DeviceManager />
            <SessionManager />
            <IpWhitelist />
            <LoginHistory />
          </div>
        </TabsContent>

        {/* 全部设置:直接消费 helpers 的 SUB_PAGES(唯一事实源),按侧栏既有分组展示,
            原 /settings/dashboard 的索引并入本页,旧页已删除。 */}
        <TabsContent value="all" className="min-h-0">
          <div className="space-y-5">
            {SUB_PAGE_GROUP_KEYS.map((groupKey) => {
              const items = SUB_PAGES.filter(
                (item) =>
                  item.groupKey === groupKey &&
                  (!('adminOnly' in item && item.adminOnly) || canManageTenantApps),
              )
              if (items.length === 0) return null
              return (
                <section key={groupKey} aria-labelledby={`settings-group-${groupKey}`}>
                  <h2 id={`settings-group-${groupKey}`} className="mb-2 meta-text font-medium">
                    {t(groupKey)}
                  </h2>
                  <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
                    {items.map((item) => {
                      const Icon = item.icon
                      const isTenantApps = 'namespace' in item && item.namespace === 'tenantApps'
                      const title = isTenantApps ? tTenantApps(item.titleKey) : t(item.titleKey)
                      const desc =
                        'descKey' in item && item.descKey
                          ? isTenantApps
                            ? tTenantApps(item.descKey)
                            : t(item.descKey)
                          : null
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className="group flex items-center gap-3 rounded-xs border border-line-container p-4 transition-colors hover:bg-accent"
                        >
                          <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                          <div className="min-w-0 flex-1">
                            <div className="text-body font-medium">{title}</div>
                            {desc && <p className="mt-0.5 line-clamp-2 meta-text">{desc}</p>}
                          </div>
                          <ChevronRight
                            className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </Link>
                      )
                    })}
                  </div>
                </section>
              )
            })}
          </div>
        </TabsContent>
      </Tabs>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
