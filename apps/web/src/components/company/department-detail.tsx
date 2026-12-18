// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowLeft, ArrowRight, LayoutGrid, Sparkles } from 'lucide-react'

import {
  CHIP,
  HERO_GLOW,
  HERO_ICON_GLYPH,
  HERO_ICON_TILE,
  HERO_SURFACE,
  PAGE_DESCRIPTION,
  PAGE_TITLE,
  SECTION_COUNT,
  SECTION_DOT,
  SECTION_TITLE,
} from '@/components/layout/workspace-tokens'
import { companyDepartment, COMPANY_DEPARTMENTS } from '@/data/company/departments'
import { companyDeptRouteCount } from '@/data/company/route-catalog'

import { CapabilityCard } from './capability-card'
import { CompanyAiButton } from './company-ai-button'
import { useCompanyAccess } from './company-access'

interface DepartmentDetailProps {
  deptId: string
}

export function DepartmentDetail({ deptId }: DepartmentDetailProps) {
  const t = useTranslations('company')
  const access = useCompanyAccess()
  const dept = companyDepartment(deptId)
  if (!dept) return null

  const sections = dept.sections
    .map((section) => ({
      ...section,
      capabilities: section.capabilities.filter((cap) => access.can(cap)),
    }))
    .filter((section) => section.capabilities.length > 0)
  const visibleCount = sections.reduce((n, section) => n + section.capabilities.length, 0)
  const allPageCount = companyDeptRouteCount(dept.id)
  const Icon = dept.icon
  const prompt = t('deptPrompt', { dept: dept.name, count: visibleCount })

  return (
    <div className="space-y-6 px-4 py-6 min-[768px]:px-6 min-[768px]:py-8">
      <Link
        href="/company"
        className="inline-flex items-center gap-1 text-label text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        <span>{t('back')}</span>
      </Link>

      <nav aria-label={t('switchDeptAria')} className="flex gap-2 overflow-x-auto pb-1">
        {COMPANY_DEPARTMENTS.map((item) => {
          const active = item.id === dept.id
          return (
            <Link
              key={item.id}
              href={`/company/departments/${item.id}`}
              aria-current={active ? 'page' : undefined}
              className={`shrink-0 rounded-md border border-stroke-default px-3 py-1.5 text-label transition-colors ${
                active
                  ? 'border-transparent bg-cta text-cta-foreground'
                  : 'border-stroke-default bg-card text-muted-foreground hover:text-foreground'
              }`}
            >
              {item.name}
            </Link>
          )
        })}
      </nav>

      <section className={`${HERO_SURFACE} p-6 min-[768px]:p-8`}>
        <div className={HERO_GLOW} aria-hidden />
        <div className="relative flex flex-col gap-5 min-[768px]:flex-row min-[768px]:items-start min-[768px]:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span className={HERO_ICON_TILE}>
              <Icon className={HERO_ICON_GLYPH} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className={PAGE_TITLE}>{dept.name}</h1>
                <span className={CHIP}>{dept.codename}</span>
              </div>
              <p className={`${PAGE_DESCRIPTION} max-w-2xl`}>{dept.summary}</p>
              <p className="mt-2 text-label text-muted-foreground">
                {t('leadLine', {
                  lead: dept.lead,
                  caps: visibleCount,
                  pages: allPageCount,
                })}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <CompanyAiButton
              prompt={prompt}
              label={t('aiTakeoverDept')}
              variant="default"
              size="sm"
            />
            <Link
              href={`/company/capabilities?tab=pages&dept=${dept.id}`}
              className="inline-flex items-center gap-1 rounded-md border border-stroke-default bg-background px-3 py-2 text-label text-foreground transition-colors hover:bg-accent"
            >
              <span>{t('allPages', { count: allPageCount })}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
            {dept.domainHref && (
              <Link
                href={dept.domainHref}
                className="inline-flex items-center gap-1 rounded-md border border-stroke-default bg-background px-3 py-2 text-label text-foreground transition-colors hover:bg-accent"
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
                <span>{t('domainWorkbench', { domain: dept.domainName ?? '' })}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            )}
            <Link
              href="/company/capabilities"
              className="inline-flex items-center gap-1 rounded-md border border-stroke-default bg-background px-3 py-2 text-label text-foreground transition-colors hover:bg-accent"
            >
              <span>{t('libraryTitle')}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {sections.length > 0 ? (
        sections.map((section) => (
          <section key={section.id} className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className={SECTION_DOT} aria-hidden />
                  <h2 className={SECTION_TITLE}>{section.title}</h2>
                  <span className={SECTION_COUNT}>{section.capabilities.length}</span>
                </div>
                <p className="mt-1 text-label text-muted-foreground">{section.summary}</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {section.capabilities.map((cap) => (
                <CapabilityCard
                  key={`${cap.name}-${cap.href}`}
                  capability={cap}
                  fallbackIcon={dept.icon}
                />
              ))}
            </div>
          </section>
        ))
      ) : (
        <section className="rounded-2xl bg-card p-8 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="h-5 w-5" aria-hidden />
          </span>
          <h2 className="mt-3 text-heading font-bold text-foreground">{t('emptyDeptTitle')}</h2>
          <p className="mx-auto mt-1 max-w-md text-label text-muted-foreground">
            {t('emptyDesc')}
          </p>
          <div className="mt-4 flex justify-center">
            <CompanyAiButton prompt={prompt} label={t('aiTakeover')} variant="default" size="sm" />
          </div>
        </section>
      )}

      <section className="rounded-xl bg-muted/40 p-4">
        <p className="text-label leading-relaxed text-muted-foreground">
          {t('footerNote')}
        </p>
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
