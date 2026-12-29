// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button } from '@ihui/ui-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowRight, FileText, Search } from 'lucide-react'
import { useState } from 'react'

import { COMPANY_DEPARTMENTS } from '@/data/company/departments'
import { COMPANY_ROUTE_CATALOG, companyDeptRouteCount } from '@/data/company/route-catalog'
import { matchesKeywordQuery } from '@/lib/company-search'

const PAGE_LIMIT = 12

interface CompanyPageCatalogProps {
  deptId: string
  query: string
}

export function CompanyPageCatalog({ deptId, query }: CompanyPageCatalogProps) {
  const t = useTranslations('companyPage')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const groups = COMPANY_DEPARTMENTS.map((dept) => {
    const items = COMPANY_ROUTE_CATALOG.filter((entry) => {
      if (deptId !== 'all' && entry.deptId !== dept.id) return false
      return matchesKeywordQuery([dept.name, entry.name, entry.path], query)
    })
    return { dept, items }
  }).filter((group) => group.items.length > 0)

  if (groups.length === 0) {
    return (
      <section className="rounded-lg bg-card p-8 text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Search className="h-5 w-5" aria-hidden />
        </span>
        <h2 className="mt-3 text-heading font-bold text-foreground">{t('noMatchingPages')}</h2>
        <p className="mx-auto mt-1 max-w-md text-label text-muted-foreground">
          {t('noMatchingPagesDesc')}
        </p>
      </section>
    )
  }

  return (
    <div className="space-y-6">
      {groups.map((group) => {
        const isExpanded = Boolean(expanded[group.dept.id])
        const limit = query || isExpanded ? group.items.length : PAGE_LIMIT
        const visible = group.items.slice(0, limit)
        const rest = group.items.length - visible.length
        return (
          <section key={group.dept.id} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" aria-hidden />
                <h2 className="text-heading font-bold text-foreground">{group.dept.name}</h2>
                <span className="text-label tabular-nums text-muted-foreground">
                  {t('pageCount', {
                    shown: group.items.length,
                    total: companyDeptRouteCount(group.dept.id),
                  })}
                </span>
              </div>
              <Link
                href={`/company/departments/${group.dept.id}`}
                className="inline-flex items-center gap-1 text-label text-muted-foreground transition-colors hover:text-foreground"
              >
                <span>{t('goDepartment')}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>

            <div className="overflow-hidden rounded-lg bg-card">
              {visible.map((entry) => (
                <div
                  key={entry.path}
                  className="flex items-center justify-between gap-3 border-line-divider px-3 py-2.5 last:border-b-0"
                >
                  <div className="min-w-0">
                    {entry.param ? (
                      <span className="text-label font-medium text-foreground">{entry.name}</span>
                    ) : (
                      <Link
                        href={entry.path}
                        className="text-label font-medium text-foreground transition-colors hover:text-primary"
                      >
                        {entry.name}
                      </Link>
                    )}
                    <p className="mt-0.5 truncate font-mono text-size-caption text-muted-foreground">
                      {entry.path}
                    </p>
                  </div>
                  {entry.param ? (
                    <span className="shrink-0 rounded bg-muted px-2 py-0.5 text-size-caption text-muted-foreground">
                      {t('dynamicPage')}
                    </span>
                  ) : (
                    <Link
                      href={entry.path}
                      className="inline-flex shrink-0 items-center gap-1 text-label text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <span>{t('open')}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                  )}
                </div>
              ))}
            </div>

            {rest > 0 ? (
              <Button
                variant="bare"
                size="auto"
                type="button"
                onClick={() => setExpanded((current) => ({ ...current, [group.dept.id]: true }))}
                className="inline-flex items-center gap-1 text-label text-muted-foreground transition-colors hover:text-foreground"
              >
                <span>{t('expandRest', { count: rest })}</span>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden />
              </Button>
            ) : null}
          </section>
        )
      })}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
