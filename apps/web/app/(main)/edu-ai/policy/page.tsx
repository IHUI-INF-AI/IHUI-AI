// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import { useLocale, useTranslations } from 'next-intl'
import { Building2, CalendarDays, Landmark, ScrollText, Users } from 'lucide-react'

import { formatWithDateFormatterOrRaw, createDateFormatter } from '@/lib/date-format'
import { Badge, Card, CardContent } from '@ihui/ui-react'
import { EduAiDirectoryPage } from '../_components/EduAiDirectoryPage'
import { cn } from '@/lib/utils'

interface PolicyItem {
  id: string
  policyName: string
  issuingAuthority: string
  issueDate?: string | null
  effectiveDate?: string | null
  policyLevel?: string | null
  targetGroup?: string | null
  summary?: string | null
  keyPoints?: string | null
  implementation?: string | null
  goals?: string | null
  sourceUrl?: string | null
  status?: string | null
}

interface PolicyDetailData {
  policy: PolicyItem
}

const LEVEL_VALUES = ['national', 'ministerial', 'local'] as const
type LevelValue = (typeof LEVEL_VALUES)[number]

const levelClassMap: Record<LevelValue, string> = {
  national: 'bg-primary/10 text-primary',
  ministerial: 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
  local: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
}

export default function EduAiPolicyPage() {
  const locale = useLocale()
  const t = useTranslations('eduAi.policy')

  const dateFmt = createDateFormatter(locale, 'yearMonthDay')
  const fmtDate = (v?: string | null) => formatWithDateFormatterOrRaw(v, dateFmt, '-')

  const levelLabel = (lv?: string | null) => {
    if (lv === 'national') return t('national')
    if (lv === 'ministerial') return t('ministerial')
    if (lv === 'local') return t('local')
    return lv || '-'
  }

  const levelClass = (lv?: string | null) => {
    if (lv === 'national' || lv === 'ministerial' || lv === 'local') return levelClassMap[lv]
    return 'bg-muted text-muted-foreground'
  }

  const metaItems = (item: PolicyItem) => [
    { label: t('issuingAuthority'), value: item.issuingAuthority, icon: Building2 },
    { label: t('policyLevel'), value: levelLabel(item.policyLevel), icon: Landmark },
    { label: t('issueDate'), value: fmtDate(item.issueDate), icon: CalendarDays },
    { label: t('effectiveDate'), value: fmtDate(item.effectiveDate), icon: CalendarDays },
    { label: t('targetGroup'), value: item.targetGroup || '-', icon: Users },
  ]

  return (
    <EduAiDirectoryPage<PolicyItem, PolicyDetailData, PolicyItem>
      pageKey="policy"
      apiBase="/api/ai-education/policy"
      levelParamKey="policyLevel"
      icon={Landmark}
      emptyIcon={ScrollText}
      errorCode="page.edu-ai.policy.error"
      emptyErrorCode="eduAi.policy_empty"
      listClassName="space-y-3"
      levels={LEVEL_VALUES.map((lv) => ({ value: lv, label: levelLabel(lv) }))}
      labels={{
        title: t('title'),
        subtitle: t('subtitle'),
        search: t('search'),
        allLevels: t('allLevels'),
        loading: t('loading'),
        empty: t('empty'),
        prev: t('prev'),
        next: t('next'),
        viewDetail: t('viewDetail'),
        pageSummary: (page, total) => t('page', { page, total }),
      }}
      selectDetail={(d) => d.policy}
      renderCard={(item, onSelect) => (
        <Card className="cursor-pointer transition-colors hover:bg-accent" onClick={onSelect}>
          <CardContent className="min-[640px]:p-3 space-y-2 p-3">
            <div className="flex items-start justify-between gap-2">
              <p className="flex items-start gap-2 font-medium">
                <ScrollText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                {item.policyName}
              </p>
              <Badge
                variant="outline"
                className={cn(
                  'h-auto border-transparent hover:bg-transparent',
                  cn(
                    'shrink-0 rounded-md px-2 py-0.5 text-label font-medium',
                    levelClass(item.policyLevel),
                  ),
                )}
              >
                {levelLabel(item.policyLevel)}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
              <span className="flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5" />
                {item.issuingAuthority}
              </span>
              <span className="flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5" />
                {fmtDate(item.issueDate)}
              </span>
            </div>
            {item.summary && (
              <p className="line-clamp-2 text-body text-muted-foreground">{item.summary}</p>
            )}
          </CardContent>
        </Card>
      )}
      renderDetailTitle={(detail) => detail.policyName}
      renderDetailDescription={(detail) =>
        detail.issuingAuthority
          ? `${detail.issuingAuthority} · ${fmtDate(detail.issueDate)}`
          : t('viewDetail')
      }
      renderDetailBody={(detail) => {
        const contentSections = (
          [
            { label: t('summary'), value: detail.summary },
            { label: t('keyPoints'), value: detail.keyPoints },
            { label: t('implementation'), value: detail.implementation },
            { label: t('goals'), value: detail.goals },
          ] as const
        ).filter((s) => !!s.value)
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {metaItems(detail).map((m) => (
                <div key={m.label} className="flex items-center gap-2 text-body">
                  <m.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="shrink-0 text-muted-foreground">{m.label}</span>
                  <span className="min-w-0 truncate">{m.value}</span>
                </div>
              ))}
            </div>
            {contentSections.length === 0 ? (
              <p className="text-body text-muted-foreground">{t('noDetail')}</p>
            ) : (
              contentSections.map((s) => (
                <section key={s.label} className="space-y-1">
                  <h3 className="section-title-sm">{s.label}</h3>
                  <p className="whitespace-pre-line text-body leading-relaxed text-muted-foreground">
                    {s.value}
                  </p>
                </section>
              ))
            )}
            {detail.sourceUrl && (
              <a
                href={detail.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-body text-primary hover:underline"
              >
                <ExternalLink className="h-4 w-4" />
                {t('sourceUrl')}
              </a>
            )}
          </div>
        )
      }}
    />
  )
}
