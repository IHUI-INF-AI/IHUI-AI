// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Search, Sparkles } from 'lucide-react'

import {
  CHIP,
  HERO_GLOW,
  HERO_SURFACE,
  PAGE_DESCRIPTION,
  PAGE_TITLE,
  SECTION_COUNT,
  SECTION_DOT,
  SECTION_TITLE,
} from '@/components/layout/workspace-tokens'
import { Input } from '@/components/form'
import {
  COMPANY_DEPARTMENTS,
  COMPANY_REGISTERED_PAGES,
  COMPANY_ROUTE_TOTAL,
  COMPANY_TOTAL_CAPABILITIES,
  type CompanyCapability,
} from '@/data/company/departments'
import {
  COMPANY_ADMIN_PAGE_TOTAL,
  COMPANY_EXCLUDED_PAGE_TOTAL,
  COMPANY_USER_PAGE_TOTAL,
  companyDeptRouteCount,
} from '@/data/company/route-catalog'
import { readCapabilityQueryFromHash } from '@/lib/company-search'

import { CapabilityCard } from './capability-card'
import { CompanyAiButton } from './company-ai-button'
import { CompanyPageCatalog } from './company-page-catalog'
import { useCompanyAccess } from './company-access'

interface Entry {
  dept: (typeof COMPANY_DEPARTMENTS)[number]
  sectionTitle: string
  capability: CompanyCapability
}

function matches(entry: Entry, query: string): boolean {
  if (!query) return true
  const haystack = [
    entry.dept.name,
    entry.dept.codename,
    entry.sectionTitle,
    entry.capability.name,
    entry.capability.summary,
    entry.capability.href,
    ...(entry.capability.pages ?? []).map((page) => `${page.name} ${page.href}`),
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(query.toLowerCase())
}

/**
 * 同一入口出现在多个部门时合并为一张卡：保留首个部门作为归属，同时把各部门登记的
 * 子页面并集带过来，避免去重时丢掉任何已开发页面。
 */
function mergeByHref(entries: Entry[]): Entry[] {
  const map = new Map<string, Entry>()
  for (const entry of entries) {
    const existing = map.get(entry.capability.href)
    if (!existing) {
      map.set(entry.capability.href, {
        ...entry,
        capability: {
          ...entry.capability,
          ...(entry.capability.pages ? { pages: [...entry.capability.pages] } : {}),
        },
      })
      continue
    }
    const pages = [...(existing.capability.pages ?? [])]
    for (const page of entry.capability.pages ?? []) {
      if (!pages.some((item) => item.href === page.href)) pages.push(page)
    }
    if (pages.length > 0) existing.capability = { ...existing.capability, pages }
  }
  return [...map.values()]
}

export function CapabilityLibrary() {
  const access = useCompanyAccess()
  const [query, setQuery] = useState('')
  const [deptId, setDeptId] = useState<string>('all')
  const [view, setView] = useState<'capabilities' | 'pages'>('capabilities')

  useEffect(() => {
    const initialQuery = readCapabilityQueryFromHash(window.location.hash)
    if (initialQuery) setQuery(initialQuery)

    const params = new URLSearchParams(window.location.search)
    if (params.get('tab') === 'pages') setView('pages')
    const initialDept = params.get('dept')
    if (initialDept && COMPANY_DEPARTMENTS.some((dept) => dept.id === initialDept)) {
      setDeptId(initialDept)
    }
  }, [])

  const entries: Entry[] = COMPANY_DEPARTMENTS.flatMap((dept) =>
    dept.sections.flatMap((section) =>
      section.capabilities.map((capability) => ({
        dept,
        sectionTitle: section.title,
        capability,
      })),
    ),
  )
  const accessible = entries.filter((entry) => access.can(entry.capability))
  const visible = accessible.filter(
    (entry) =>
      (deptId === 'all' || entry.dept.id === deptId) && matches(entry, query.trim()),
  )
  const uniqueAccessible = mergeByHref(accessible)
  const uniqueVisible = mergeByHref(visible)

  // 共用入口：按 href 汇总实际可见（已过权限）的归属部门，卡上如实标出，不丢部门关系。
  const departmentNamesByHref = new Map<string, string[]>()
  for (const entry of accessible) {
    const names = departmentNamesByHref.get(entry.capability.href) ?? []
    if (!names.includes(entry.dept.name)) names.push(entry.dept.name)
    departmentNamesByHref.set(entry.capability.href, names)
  }

  const groups = COMPANY_DEPARTMENTS.map((dept) => ({
    dept,
    items: uniqueVisible.filter((entry) => entry.dept.id === dept.id),
  })).filter((group) => group.items.length > 0)
  const activeDept = deptId === 'all' ? null : COMPANY_DEPARTMENTS.find((dept) => dept.id === deptId)

  return (
    <div className="space-y-6 px-4 py-6 min-[768px]:px-6 min-[768px]:py-8">
      <Link
        href="/company"
        className="inline-flex items-center gap-1 text-label text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        <span>返回我的公司</span>
      </Link>

      <section className={`${HERO_SURFACE} p-6 min-[768px]:p-8`}>
        <div className={HERO_GLOW} aria-hidden />
        <div className="relative flex flex-col gap-5 min-[768px]:flex-row min-[768px]:items-end min-[768px]:justify-between">
          <div>
            <span className={CHIP}>
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden />
              <span>能力库</span>
            </span>
            <h1 className={`${PAGE_TITLE} mt-3`}>全公司能力库</h1>
            <p className={`${PAGE_DESCRIPTION} max-w-2xl`}>
              {COMPANY_TOTAL_CAPABILITIES} 项能力按部门归口，搜索能力名、页面名或关键词都能直达；
              跨部门共用入口合并展示并标出归属，每项能力下保留的页面一个不少。
            </p>
          </div>
          <div className="w-full max-w-md">
            <Input
              icon={Search}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜能力或页面，例如：批改 / 退款 / 发票"
              aria-label="搜索公司能力"
            />
          </div>
        </div>
      </section>

      <div
        role="tablist"
        aria-label="能力库视图"
        className="flex w-fit gap-1 rounded-lg border border-stroke-default bg-card p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={view === 'capabilities'}
          onClick={() => setView('capabilities')}
          className={`rounded-md px-3 py-1.5 text-label transition-colors ${
            view === 'capabilities'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          按能力
          <span className="ml-1 tabular-nums opacity-80">{uniqueAccessible.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'pages'}
          onClick={() => setView('pages')}
          className={`rounded-md px-3 py-1.5 text-label transition-colors ${
            view === 'pages'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          全部页面
          <span className="ml-1 tabular-nums opacity-80">{COMPANY_USER_PAGE_TOTAL}</span>
        </button>
      </div>

      <section aria-label="按部门筛选能力" className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setDeptId('all')}
          aria-pressed={deptId === 'all'}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-label transition-colors ${
            deptId === 'all'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-stroke-default bg-card text-muted-foreground hover:text-foreground'
          }`}
        >
          <span>全部部门</span>
          <span className="tabular-nums opacity-80">
            {view === 'pages' ? COMPANY_USER_PAGE_TOTAL : uniqueAccessible.length}
          </span>
        </button>
        {COMPANY_DEPARTMENTS.map((dept) => {
          const count =
            view === 'pages'
              ? companyDeptRouteCount(dept.id)
              : uniqueAccessible.filter((entry) => entry.dept.id === dept.id).length
          const active = deptId === dept.id
          return (
            <button
              key={dept.id}
              type="button"
              onClick={() => setDeptId(dept.id)}
              aria-pressed={active}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-label transition-colors ${
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-stroke-default bg-card text-muted-foreground hover:text-foreground'
              }`}
            >
              <span>{dept.name}</span>
              <span className="tabular-nums opacity-80">{count}</span>
            </button>
          )
        })}
      </section>

      {view === 'pages' ? (
        <CompanyPageCatalog deptId={deptId} query={query} />
      ) : groups.length > 0 ? (
        groups.map((group) => (
          <section key={group.dept.id} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={SECTION_DOT} aria-hidden />
                <h2 className={SECTION_TITLE}>{group.dept.name}</h2>
                <span className={SECTION_COUNT}>{group.items.length}</span>
              </div>
              <Link
                href={`/company/departments/${group.dept.id}`}
                className="inline-flex items-center gap-1 text-label text-muted-foreground transition-colors hover:text-foreground"
              >
                <span>进入部门</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {group.items.map((entry) => (
                <CapabilityCard
                  key={`${entry.dept.id}-${entry.sectionTitle}-${entry.capability.name}`}
                  capability={entry.capability}
                  fallbackIcon={entry.dept.icon}
                  departmentNames={departmentNamesByHref.get(entry.capability.href)}
                />
              ))}
            </div>
          </section>
        ))
      ) : (
        <section className="rounded-2xl border border-stroke-default bg-card p-8 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Search className="h-5 w-5" aria-hidden />
          </span>
          <h2 className="mt-3 text-heading font-bold text-foreground">
            {activeDept ? `「${activeDept.name}」没有匹配的能力` : '没有匹配的能力'}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-label text-muted-foreground">
            {activeDept
              ? `当前筛选在「${activeDept.name}」内。可以切回全部部门，或换个关键词再搜。`
              : '换个关键词，或让 AI 按你的目标反查该去哪个部门、用哪项能力。'}
          </p>
          <div className="mt-4 flex justify-center">
            {activeDept ? (
              <button
                type="button"
                onClick={() => setDeptId('all')}
                className="inline-flex items-center gap-1 rounded-md border border-stroke-default bg-background px-3 py-2 text-label text-foreground transition-colors hover:bg-accent"
              >
                <span>切回全部部门</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </button>
            ) : (
              <CompanyAiButton
                prompt={`我在公司能力库里没搜到「${query.trim() || '目标能力'}」。请按我的目标反查应该去哪个部门、用哪项能力，并直接给出下一步操作。`}
                label="让 AI 帮我找"
                variant="default"
                size="sm"
              />
            )}
          </div>
        </section>
      )}

      <section className="rounded-xl border border-stroke-subtle bg-muted/40 p-4">
        <p className="text-label leading-relaxed text-muted-foreground">
          能力库是索引，不是另一套页面：点「进入主页面」到该能力的主入口，点「另有 N
          个页面」展开保留页面。 全站 {COMPANY_ROUTE_TOTAL} 页均有原入口；本库归口{' '}
          {COMPANY_TOTAL_CAPABILITIES} 项能力、{COMPANY_REGISTERED_PAGES} 个关键入口。
          跨部门共用的入口只展示一次，卡上标出共用部门；各部门详情页仍完整保留。
          「全部页面」已逐项收录 {COMPANY_USER_PAGE_TOTAL} 个用户页面；{COMPANY_ADMIN_PAGE_TOTAL}{' '}
          个后台页面由管理后台页面索引单独承载；其余 {COMPANY_EXCLUDED_PAGE_TOTAL}{' '}
          条登录、镜像、短链与内部调试页不属于业务能力。
        </p>
        <Link
          href="/all"
          className="mt-2 inline-flex items-center gap-1 text-label text-muted-foreground transition-colors hover:text-foreground"
        >
          <span>到全站功能索引继续找</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
