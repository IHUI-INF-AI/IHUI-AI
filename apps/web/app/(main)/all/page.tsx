// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import * as React from 'react'
import { Search } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { PageIndexSwitcher } from '@/components/common/page-index-switcher'
import { DOMAIN_HUB_GROUPS, NAV_GROUPS } from '@/components/sidebar/nav-data'
import { useNavVisibilityFilter } from '@/components/sidebar/use-nav-visibility'
import type { NavItem } from '@/components/sidebar/types'

/**
 * 全部功能(2026-11-28 立,入口收敛第二批)
 *
 * 五项主导航之外的旧页都从这里进:按 nav 分组平铺 + 关键词过滤。
 * 可见性完全复用 useNavVisibilityFilter —— 与 Sidebar 同一判据(role + tier),
 * 不另写一套,避免"目录里看得见、点进去 403"的 fail-open 观感。
 */
export default function AllFeaturesPage() {
  const t = useTranslations('nav')
  const filterNav = useNavVisibilityFilter()
  const [q, setQ] = React.useState('')

  const groups = React.useMemo(() => {
    // 域收敛后 NAV_GROUPS 顶层只剩 13 枚域入口,真正的 175 个页面在各域清单里
    // (DOMAIN_HUB_GROUPS)。只列前者,「全部功能」就退化成"域入口目录" ——
    // 用户还得再点一层。这里把两份都展开,并按 href 全局去重(先到先得:
    // 顶层入口优先,子项里同 href 不再重复出现)。
    const seen = new Set<string>()
    const source: { label: string; items: NavItem[]; suffixKey?: string }[] = [
      // 纯域入口组(如「人事部」只有一枚 /domains/hr)不在这里再列一遍:
      // 下面 DOMAIN_HUB_GROUPS 会以「域 · 功能明细」列出该域全部页面。
      // 只跳过 href=/domains/* 的单入口组,财务部这类真实功能组照常保留。
      ...NAV_GROUPS.filter(
        (g) => !(g.items.length === 1 && g.items[0]?.href.startsWith('/domains/')),
      ).map((g) => ({ label: g.label, items: g.items })),
      ...DOMAIN_HUB_GROUPS.map((g) => ({
        label: g.labelKey,
        items: g.items,
        suffixKey: 'domainDetail',
      })),
    ]
    const out: { label: string; items: NavItem[]; suffixKey?: string }[] = []
    for (const g of source) {
      // 先收顶层项,保证父项一定优先于它自己的子项出现。
      const topLevel: NavItem[] = []
      for (const item of filterNav(g.items)) {
        if (seen.has(item.href)) continue
        seen.add(item.href)
        topLevel.push(item)
      }
      if (topLevel.length === 0) continue
      // 再收子项:同 href(父项自己)、跨父项、跨分组一律只留第一份。
      const items = topLevel.map((item) => {
        if (!item.children?.length) return item
        const children = item.children.filter((child) => {
          if (seen.has(child.href)) return false
          seen.add(child.href)
          return true
        })
        return { ...item, children: children.length > 0 ? children : undefined }
      })
      out.push(g.suffixKey ? { ...g, items } : { label: g.label, items })
    }
    return out
  }, [filterNav])

  const query = q.trim().toLowerCase()
  const companySearchHref = q.trim()
    ? `/company/capabilities#q=${encodeURIComponent(q.trim())}`
    : '/company/capabilities'

  const filtered = React.useMemo(() => {
    if (!query) return groups
    const hit = (text: string) => text.toLowerCase().includes(query)
    const matches = (item: NavItem) =>
      hit(`${t(item.labelKey)} ${item.dynamicLabel ?? ''} ${item.href}`)
    return groups
      .map((g) => {
        // 2026-12-17 找功能体验:输入分组名(如「教育」「AI 域」)时整组展示,
        // 不必先猜中某个条目名才能看到该域的全部入口。
        if (hit(t(g.label))) return g
        return {
          ...g,
          items: g.items
            .map((item) => {
              if (matches(item)) return item
              if (!item.children?.length) return null
              const children = item.children.filter(matches)
              return children.length > 0 ? { ...item, children } : null
            })
            .filter((item): item is NavItem => item !== null),
        }
      })
      .filter((g) => g.items.length > 0)
  }, [groups, query, t])

  const total = React.useMemo(
    () =>
      groups.reduce(
        (n, g) => n + g.items.reduce((m, item) => m + 1 + (item.children?.length ?? 0), 0),
        0,
      ),
    [groups],
  )

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <header className="mb-5">
        <div className="mb-3">
          <PageIndexSwitcher active="all" />
        </div>
        <h1 className="text-display font-semibold tracking-tight">全部功能</h1>
        <p className="font-[weight:inherit] text-muted-foreground mt-1 text-body">
          共 {total}{' '}
          个入口。常用入口在侧栏,其余按分类放这;子页面名也能搜,搜不到就直接去{' '}
          <Link href="/master" className="text-primary underline underline-offset-4">
            AI 总管
          </Link>{' '}
          说一句话。
        </p>
        <div className="relative mt-4 max-w-md">
          <Search className="text-muted-foreground pointer-events-none absolute top-2.5 left-3 h-4 w-4" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="搜功能名、子页面名或路径,如 素材 / image-gen"
            className="font-[weight:inherit] border-stroke-default bg-background focus:border-stroke-focus w-full rounded-md border py-2 pr-3 pl-9 text-body outline-none"
          />
        </div>
      </header>

      {filtered.length === 0 ? (
        <div className="py-10">
          <p className="font-[weight:inherit] text-muted-foreground text-body">
            没有匹配的入口。换个词，或去{' '}
            <Link href="/master" className="text-primary underline underline-offset-4">
              AI 总管
            </Link>{' '}
            直接说你要做什么。
          </p>
          <Link
            href={companySearchHref}
            className="text-foreground mt-3 inline-flex items-center gap-1 text-body font-medium underline underline-offset-4"
          >
            到「我的公司」能力库按部门、能力或页面路径再搜
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {filtered.map((group, idx) => (
            <section key={`${group.label}-${idx}`}>
              <h2 className="text-muted-foreground mb-3 text-label font-medium tracking-wide uppercase">
                {t(group.label)}
                {group.suffixKey ? ` · ${t(group.suffixKey)}` : ''}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map((item) => {
                  const Icon = item.icon
                  return (
                    <div key={item.href} className="border-stroke-default rounded-lg border p-3">
                      <Link href={item.href} className="group flex items-start gap-2.5">
                        <Icon className="text-muted-foreground mt-0.5 h-4 w-4 shrink-0" />
                        <span className="min-w-0">
                          <span className="block truncate text-body font-medium">
                            {item.dynamicLabel ?? t(item.labelKey)}
                          </span>
                          <span className="font-[weight:inherit] text-muted-foreground block truncate text-label">
                            {item.href}
                          </span>
                        </span>
                      </Link>
                      {item.children && item.children.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5 pl-7">
                          {item.children.map((child) => (
                            <Link
                              key={child.href}
                              href={child.href}
                              className="font-[weight:inherit] bg-muted text-muted-foreground hover:text-foreground rounded px-2 py-0.5 text-label"
                            >
                              {child.dynamicLabel ?? t(child.labelKey)}
                            </Link>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {filtered.length > 0 ? (
        <div className="border-stroke-default mt-8 rounded-lg border p-4">
          <p className="font-[weight:inherit] text-muted-foreground text-label">
            按业务找功能：公司能力库按部门、能力归口，适合不知道功能名时逐层找。
          </p>
          <Link
            href={companySearchHref}
            className="text-foreground mt-2 inline-flex items-center gap-1 text-body font-medium underline underline-offset-4"
          >
            去「我的公司」能力库
          </Link>
        </div>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
