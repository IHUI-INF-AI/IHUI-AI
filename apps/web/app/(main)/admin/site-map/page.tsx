// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import * as React from 'react'
import Link from 'next/link'

import { useTranslations } from 'next-intl'

import { knownPageNameFromPath } from '@ihui/shared/chat/page-names'
import { UI_ROUTES as ALL_UI_ROUTES } from '@/lib/ui-routes.generated'
import { vueToNextRedirects } from '@/config/redirects.config'
import { siteMapBucket, siteMapDepth, type SiteMapBucket } from '@/lib/site-map'
import { SelectableChip } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { AdminPageContainer } from '@/components/common'
import { AdminPageTitle } from '@/components/common/AdminPageTitle'

const BUCKETS: {
  id: SiteMapBucket
  labelKey: 'bucketAll' | 'bucketAdmin' | 'bucketCompany' | 'bucketUser'
}[] = [
  { id: 'all', labelKey: 'bucketAll' },
  { id: 'admin', labelKey: 'bucketAdmin' },
  { id: 'company', labelKey: 'bucketCompany' },
  { id: 'user', labelKey: 'bucketUser' },
]

/** 内部 POC 工具在生产环境直接 404,索引页不再列出,避免用户点开即报错。 */
const POC_ADMIN_PREFIXES = ['/admin/gen-ui']

/** 已配置 308/307 的旧地址不再当作独立页面展示,避免索引里出现点了就跳走的重复项。 */
const REDIRECT_SOURCES = new Set(vueToNextRedirects.map((route) => route.source))

function isHiddenAdminRoute(pathname: string): boolean {
  return POC_ADMIN_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

const UI_ROUTES = ALL_UI_ROUTES.filter(
  (route) => !isHiddenAdminRoute(route.path) && !REDIRECT_SOURCES.has(route.path),
)

function siteMapPageName(pathname: string): string | null {
  return knownPageNameFromPath(pathname)
}

/**
 * 后台全站页面索引（2026-12-09 立）。
 *
 * 只读索引：链接全部指回原页面，不复制页面、不改 URL、不删入口。
 * 动态路由（:id / :slug）需要实际业务 ID，直接点开只会 404，所以只展示不挂链接。
 */
export default function AdminSiteMapPage() {
  const t = useTranslations('admin.siteMapPage')
  const [query, setQuery] = React.useState('')
  const [bucket, setBucket] = React.useState<SiteMapBucket>('all')

  const counts = React.useMemo(() => {
    const out = { admin: 0, company: 0, user: 0 }
    for (const route of UI_ROUTES) out[siteMapBucket(route.path)] += 1
    return out
  }, [])

  const dynamicCount = React.useMemo(() => UI_ROUTES.filter((route) => route.param).length, [])

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    return UI_ROUTES.filter((route) => {
      if (bucket !== 'all' && siteMapBucket(route.path) !== bucket) return false
      if (!q) return true
      const pageName = knownPageNameFromPath(route.path)?.toLowerCase() ?? ''
      return route.path.toLowerCase().includes(q) || pageName.includes(q)
    })
  }, [bucket, query])

  const depthGroups = React.useMemo(
    () =>
      [1, 2, 3, 4].map((depth) => ({
        depth,
        label:
          depth === 1
            ? t('depth1')
            : depth === 2
              ? t('depth2')
              : depth === 3
                ? t('depth3')
                : t('depth4'),
        items: filtered.filter((route) => {
          const d = siteMapDepth(route.path)
          return depth === 4 ? d >= 4 : d === depth
        }),
      })),
    [filtered, t],
  )

  return (
    <AdminPageContainer padded={false}>
      <Link
        href="/admin"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-label transition-colors"
      >
        <span>{t('backToAdmin')}</span>
      </Link>

      <header>
        <AdminPageTitle>{t('pageTitle')}</AdminPageTitle>
        <p className="text-muted-foreground mt-1 max-w-3xl text-body">{t('intro')}</p>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: t('bucketAll'), value: UI_ROUTES.length },
          { label: t('bucketAdmin'), value: counts.admin },
          { label: t('bucketCompany'), value: counts.company },
          { label: t('dynamicPages'), value: dynamicCount },
        ].map((item) => (
          <div key={item.label} className="bg-card rounded-lg p-4">
            <p className="text-muted-foreground text-label">{item.label}</p>
            <p className="mt-1 text-display font-semibold tabular-nums">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-md">
          <SearchInput
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchAria')}
            wrapperClassName="w-full"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {BUCKETS.map((item) => {
            const active = bucket === item.id
            const count = item.id === 'all' ? UI_ROUTES.length : counts[item.id]
            return (
              <SelectableChip
                key={item.id}
                variant="cta"
                selected={active}
                onClick={() => setBucket(item.id)}
                className="rounded-md text-label"
              >
                {t(item.labelKey)}
                <span className="ml-1 tabular-nums opacity-80">{count}</span>
              </SelectableChip>
            )
          })}
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="space-y-sm">
          {depthGroups
            .filter((group) => group.items.length > 0)
            .map((group) => (
              <section key={group.depth}>
                <h2 className="text-muted-foreground mb-2 text-label font-medium tracking-wide">
                  {group.label}
                  <span className="ml-1 tabular-nums opacity-70">{group.items.length}</span>
                </h2>
                <div className="border-line-container divide-line-divider overflow-hidden rounded-xl border">
                  {group.items.map((route) => (
                    <div
                      key={`${route.path}-${route.group}`}
                      className="border-line-container flex items-center justify-between gap-3 px-3 py-2.5 last:border-b-0"
                    >
                      <div className="min-w-0">
                        {siteMapPageName(route.path) ? (
                          <p className="truncate text-body font-medium">
                            {siteMapPageName(route.path)}
                          </p>
                        ) : null}
                        <p className="truncate font-mono text-label">{route.path}</p>
                        {route.param ? (
                          <p className="text-muted-foreground mt-0.5 text-size-caption">
                            {t('dynamicHint')}
                          </p>
                        ) : null}
                      </div>
                      {route.param ? (
                        <span className="text-muted-foreground shrink-0 rounded bg-muted px-2 py-0.5 text-size-caption">
                          {t('dynamicBadge')}
                        </span>
                      ) : (
                        <Link
                          href={route.path}
                          className="text-muted-foreground hover:text-foreground inline-flex shrink-0 items-center gap-1 text-label transition-colors"
                        >
                          <span>{t('open')}</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))}
        </div>
      ) : (
        <div className="bg-card rounded-lg p-8 text-center">
          <p className="text-body font-medium">{t('emptyTitle')}</p>
          <p className="text-muted-foreground mt-1 text-label">{t('emptyHint')}</p>
        </div>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
