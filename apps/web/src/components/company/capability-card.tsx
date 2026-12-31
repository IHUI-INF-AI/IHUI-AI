// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowRight } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { ICON_BRICK, ICON_GLYPH } from '@/components/layout/workspace-tokens'
import { companyIcon, type CompanyCapability, type CompanyIcon } from '@/data/company/departments'

import { useCompanyAccess } from './company-access'

interface CapabilityCardProps {
  capability: CompanyCapability
  fallbackIcon: CompanyIcon
  /** 跨部门共用同一入口时，标注全部归属部门；不传或只有 1 个时不显示。 */
  departmentNames?: readonly string[]
  className?: string
}

export function CapabilityCard({
  capability,
  fallbackIcon,
  departmentNames,
  className,
}: CapabilityCardProps) {
  const t = useTranslations('companyPage')
  const access = useCompanyAccess()
  if (!access.can(capability)) return null

  const Icon = companyIcon(capability.href, fallbackIcon)
  const pages = (capability.pages ?? []).filter((page) => access.can(page))

  return (
    <article
      className={cn(
        'flex h-full flex-col rounded-lg border border-line-container bg-card p-4 shadow-elevation-sm transition-colors hover:border-line-container-strong',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span className={cn(ICON_BRICK, 'bg-muted-soft text-foreground')}>
          <Icon className={ICON_GLYPH} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-label font-semibold text-foreground">{capability.name}</h3>
          <p className="mt-1 text-label leading-relaxed text-muted-foreground">
            {capability.summary}
          </p>
          {departmentNames && departmentNames.length > 1 ? (
            <p className="mt-2 text-label leading-relaxed text-muted-foreground/80">
              {t('sharedAcross')} {departmentNames.join('、')}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        <Button asChild size="sm">
          <Link href={capability.href}>
            <span>{t('enterMain')}</span>
            <ArrowRight aria-hidden />
          </Link>
        </Button>

        {pages.length > 0 ? (
          <details className="group text-label [&[open]>summary>svg]:rotate-180">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-md border border-line-divider bg-background px-2.5 py-1.5 text-muted-foreground transition-colors hover:border-line-container hover:text-foreground [&::-webkit-details-marker]:hidden">
              <span>{t('morePages', { count: pages.length })}</span>
              <ChevronDown className="h-3.5 w-3.5 transition-transform" aria-hidden />
            </summary>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {pages.map((page) => (
                <Link
                  key={page.href}
                  href={page.href}
                  className="inline-flex items-center rounded-md border border-line-divider bg-muted-soft px-2 py-1 text-label text-muted-foreground transition-colors hover:border-line-container hover:text-foreground"
                >
                  {page.name}
                </Link>
              ))}
            </div>
          </details>
        ) : null}
      </div>
    </article>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠