// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowRight, Building2, Sparkles } from 'lucide-react'

import { Button, StatusPill } from '@ihui/ui-react'

import {
  HERO_GLOW,
  HERO_SURFACE,
  ICON_BRICK,
  ICON_GLYPH,
  PAGE_DESCRIPTION,
  PAGE_TITLE,
  SECTION_DOT,
  SECTION_TITLE,
} from '@/components/layout/workspace-tokens'
import {
  COMPANY_DEPARTMENTS,
  COMPANY_PUBLIC_ASSETS,
  COMPANY_TOTAL_CAPABILITIES,
} from '@/data/company/departments'
import { COMPANY_USER_PAGE_TOTAL, companyDeptRouteCount } from '@/data/company/route-catalog'

import { CompanyAiButton } from './company-ai-button'
import { CompanyAiWorkflows } from './company-ai-workflows'
import { useCompanyAccess } from './company-access'
import { useCompanyAiFlowBrief } from './use-company-ai-flow'

export function CompanyOverview() {
  const t = useTranslations('nav')
  const tp = useTranslations('companyPage')
  const access = useCompanyAccess()
  const flow = useCompanyAiFlowBrief()
  const companyPrompt = tp('companyPrompt', { count: COMPANY_DEPARTMENTS.length })
  const takeoverPrompt = useMemo(() => {
    if (!flow.context) return companyPrompt
    return `${companyPrompt}\n\n${flow.context}\n\n${tp('aiFlowPromptOutro')}`
  }, [companyPrompt, flow.context, tp])

  return (
    <div className="space-y-6 px-4 py-6 min-[768px]:px-6 min-[768px]:py-8">
      <section className={`${HERO_SURFACE} p-6 min-[768px]:p-8`}>
        <div className={HERO_GLOW} aria-hidden />
        <div className="relative">
          <StatusPill
            toneClassName="border border-line-container bg-background text-muted-foreground"
            className="px-2.5 font-normal"
          >
            <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden />
            <span>{tp('brand')}</span>
          </StatusPill>
          <h1 className={`${PAGE_TITLE} mt-3`}>{tp('myCompany')}</h1>
          <p className={`${PAGE_DESCRIPTION} max-w-2xl`}>
            {tp('heroDesc', { count: COMPANY_DEPARTMENTS.length })}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Button asChild size="sm">
              <Link href="#departments">
                <span>{tp('deptHall')}</span>
                <ArrowRight aria-hidden />
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/company/capabilities">{tp('capabilityLibrary')}</Link>
            </Button>
            <CompanyAiButton prompt={takeoverPrompt} label={tp('aiTakeoverCompany')} />
          </div>
          <p className="mt-2 text-label text-muted-foreground">
            {tp('cantFindPage')}
            <Link
              href="/company/capabilities?tab=pages"
              className="ml-1 font-medium text-foreground underline-offset-4 hover:underline"
            >
              {tp('searchAllPages')}
            </Link>
          </p>
        </div>
      </section>

      <section className="grid grid-cols-3 gap-3">
        {[
          {
            label: tp('statDepartments'),
            value: COMPANY_DEPARTMENTS.length,
            suffix: tp('unitDept'),
          },
          {
            label: tp('statCapabilities'),
            value: COMPANY_TOTAL_CAPABILITIES,
            suffix: tp('unitCapability'),
          },
          { label: tp('statPages'), value: COMPANY_USER_PAGE_TOTAL, suffix: tp('unitPage') },
        ].map((item) => (
          <div key={item.label} className="rounded-lg bg-card p-4 shadow-elevation-sm">
            <p className="text-label text-muted-foreground">{item.label}</p>
            <p className="mt-1 text-heading font-bold tabular-nums text-foreground">
              {item.value}
              <span className="ml-1 text-label font-normal text-muted-foreground">
                {item.suffix}
              </span>
            </p>
          </div>
        ))}
      </section>

      <CompanyAiWorkflows takeoverPrompt={takeoverPrompt} />

      <section className="flex flex-wrap items-center gap-2 rounded-xl bg-muted px-4 py-3">
        <span className="text-label font-semibold text-foreground">{tp('chainTitle')}</span>
        <span className="inline-flex items-center gap-1.5 text-label text-muted-foreground">
          <Building2 className="h-3.5 w-3.5" aria-hidden />
          {tp('chairman')}
        </span>
        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
        <span className="text-label text-muted-foreground">{tp('aiChief')}</span>
        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
        <span className="text-label text-muted-foreground">
          {tp('deptCount', { count: COMPANY_DEPARTMENTS.length })}
        </span>
        <span className="text-label text-muted-foreground">{tp('chainHint')}</span>
      </section>

      <section id="departments" className="scroll-mt-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className={SECTION_DOT} aria-hidden />
              <h2 className={SECTION_TITLE}>{tp('deptHall')}</h2>
              <StatusPill className="font-normal tabular-nums">
                {COMPANY_DEPARTMENTS.length}
              </StatusPill>
            </div>
            <p className="mt-1 text-label text-muted-foreground">{tp('deptHallDesc')}</p>
          </div>
          <Link
            href="/company/capabilities"
            className="inline-flex items-center gap-1 text-label text-muted-foreground transition-colors hover:text-foreground"
          >
            <span>{tp('searchByCapability')}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {COMPANY_DEPARTMENTS.map((dept) => {
            const visibleCaps = dept.sections
              .flatMap((section) => section.capabilities)
              .filter((cap) => access.can(cap)).length
            const Icon = dept.icon
            return (
              <Link
                key={dept.id}
                href={`/company/departments/${dept.id}`}
                className="group flex h-full flex-col rounded-lg border border-line-container bg-card p-5 shadow-elevation-sm transition-colors hover:border-line-container-strong"
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`${ICON_BRICK} border border-line-container border-line-divider bg-primary/10 text-primary`}
                  >
                    <Icon className={ICON_GLYPH} />
                  </span>
                  <StatusPill className="bg-muted tracking-wide text-muted-foreground">
                    {dept.codename}
                  </StatusPill>
                </div>
                <h3 className="mt-4 text-heading font-bold text-foreground">{dept.name}</h3>
                <p className="mt-0.5 text-label text-muted-foreground">{dept.lead}</p>
                <p className="mt-2 line-clamp-2 text-label leading-relaxed text-muted-foreground">
                  {dept.summary}
                </p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-label">
                  <span className="text-muted-foreground">
                    {tp('deptMeta', { caps: visibleCaps, pages: companyDeptRouteCount(dept.id) })}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                    aria-hidden
                  />
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className={SECTION_DOT} aria-hidden />
          <h2 className={SECTION_TITLE}>{tp('publicAssets')}</h2>
          <StatusPill className="font-normal tabular-nums">
            {COMPANY_PUBLIC_ASSETS.length}
          </StatusPill>
        </div>
        <div className="flex flex-wrap gap-2">
          {COMPANY_PUBLIC_ASSETS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line-divider bg-card px-3 py-2 text-label text-foreground shadow-elevation-sm transition-colors hover:border-line-container"
            >
              <span>{t(item.labelKey)}</span>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
            </Link>
          ))}
        </div>
      </section>

      <section className="rounded-xl bg-muted p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-label font-semibold text-foreground">{tp('cantFindEntry')}</h2>
            <p className="mt-1 text-label leading-relaxed text-muted-foreground">
              {tp('cantFindEntryDesc')}
            </p>
          </div>
          <Link
            href="/company/capabilities?tab=pages"
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-line-container bg-background px-3 py-2 text-label text-foreground transition-colors hover:bg-accent"
          >
            <span>{tp('searchAllPagesBtn')}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
