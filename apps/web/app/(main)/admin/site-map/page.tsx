// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowLeft, ExternalLink, Search } from 'lucide-react'

import { knownPageNameFromPath } from '@ihui/shared/chat/page-names'
import { UI_ROUTES as ALL_UI_ROUTES } from '@/lib/ui-routes.generated'
import { vueToNextRedirects } from '@/config/redirects.config'
import { siteMapBucket, siteMapDepth, siteMapDepthLabel, type SiteMapBucket } from '@/lib/site-map'

const BUCKETS: { id: SiteMapBucket; label: string }[] = [
  { id: 'all', label: '全部页面' },
  { id: 'admin', label: '管理后台' },
  { id: 'company', label: '我的公司' },
  { id: 'user', label: '其他用户页' },
]

/** 课程分类/章节旧页已 308 归并到 /admin/learn 唯一实现,索引页不再列重复路由。 */
const DUPLICATE_ADMIN_ROUTES = new Set([
  '/admin/edu/course/categories',
  '/admin/edu/course/chapters',
])

/** 内部 POC 工具在生产环境直接 404,索引页不再列出,避免用户点开即报错。 */
const POC_ADMIN_PREFIXES = ['/admin/configs-spec', '/admin/gen-ui']

/** 已配置 308/307 的旧地址不再当作独立页面展示,避免索引里出现点了就跳走的重复项。 */
const REDIRECT_SOURCES = new Set(vueToNextRedirects.map((route) => route.source))

function isHiddenAdminRoute(pathname: string): boolean {
  return (
    DUPLICATE_ADMIN_ROUTES.has(pathname) ||
    POC_ADMIN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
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
        label: siteMapDepthLabel(depth),
        items: filtered.filter((route) => {
          const d = siteMapDepth(route.path)
          return depth === 4 ? d >= 4 : d === depth
        }),
      })),
    [filtered],
  )

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <Link
        href="/admin"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-label transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        <span>返回管理后台</span>
      </Link>

      <header className="mt-4">
        <h1 className="text-display font-semibold tracking-tight">全站页面索引</h1>
        <p className="text-muted-foreground mt-1 max-w-3xl text-body">
          只登记已有页面，不复制、不移动、不改
          URL。按路径深度分组，搜中文页名或路径都能直接跳到原页面； 动态页需要实际业务
          ID，所以只展示、不挂链接。
        </p>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: '全部页面', value: UI_ROUTES.length },
          { label: '管理后台', value: counts.admin },
          { label: '我的公司', value: counts.company },
          { label: '动态页面', value: dynamicCount },
        ].map((item) => (
          <div key={item.label} className="border-border bg-card rounded-xl border p-4">
            <p className="text-muted-foreground text-label">{item.label}</p>
            <p className="mt-1 text-display font-semibold tabular-nums">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-md">
          <Search className="text-muted-foreground pointer-events-none absolute top-3 left-3 h-4 w-4" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜页面名或路径，例如 人事、/admin/edu"
            aria-label="搜索页面名称或路径"
            className="border-border bg-background focus:border-foreground w-full rounded-md border py-2.5 pr-3 pl-9 text-body outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {BUCKETS.map((item) => {
            const active = bucket === item.id
            const count = item.id === 'all' ? UI_ROUTES.length : counts[item.id]
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setBucket(item.id)}
                aria-pressed={active}
                className={`rounded-full border px-3 py-1.5 text-label transition-colors ${
                  active
                    ? 'border-transparent bg-primary text-primary-foreground'
                    : 'border-stroke-default bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                {item.label}
                <span className="ml-1 tabular-nums opacity-80">{count}</span>
              </button>
            )
          })}
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="mt-6 space-y-7">
          {depthGroups
            .filter((group) => group.items.length > 0)
            .map((group) => (
              <section key={group.depth}>
                <h2 className="text-muted-foreground mb-2 text-label font-medium tracking-wide">
                  {group.label}
                  <span className="ml-1 tabular-nums opacity-70">{group.items.length}</span>
                </h2>
                <div className="border-border divide-border overflow-hidden rounded-xl border">
                  {group.items.map((route) => (
                    <div
                      key={`${route.path}-${route.group}`}
                      className="border-border flex items-center justify-between gap-3 border-b px-3 py-2.5 last:border-b-0"
                    >
                      <div className="min-w-0">
                        {siteMapPageName(route.path) ? (
                          <p className="truncate text-body font-medium">
                            {siteMapPageName(route.path)}
                          </p>
                        ) : null}
                        <p className="truncate font-mono text-label">{route.path}</p>
                        {route.param ? (
                          <p className="text-muted-foreground mt-0.5 text-[11px]">
                            动态页，需要实际业务 ID
                          </p>
                        ) : null}
                      </div>
                      {route.param ? (
                        <span className="text-muted-foreground shrink-0 rounded bg-muted px-2 py-0.5 text-[11px]">
                          动态
                        </span>
                      ) : (
                        <Link
                          href={route.path}
                          className="text-muted-foreground hover:text-foreground inline-flex shrink-0 items-center gap-1 text-label transition-colors"
                        >
                          <span>打开</span>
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
        <div className="border-border bg-card mt-6 rounded-xl border p-8 text-center">
          <p className="text-body font-medium">没有匹配的页面</p>
          <p className="text-muted-foreground mt-1 text-label">
            换个中文页名或路径关键词，或切回「全部页面」。
          </p>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
