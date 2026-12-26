// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { BadgeCheck, Building2, CalendarDays, Clock, Users } from 'lucide-react'

import { Badge, Card, CardContent } from '@ihui/ui-react'
import { EduAiDirectoryPage } from '../_components/EduAiDirectoryPage'
import { cn } from '@/lib/utils'

interface CertificationItem {
  id: string
  certName: string
  issuingAuthority: string
  targetTeachers?: string | null
  level?: string | null
  trainingHours?: number | null
  trainingContent?: string | null
  assessmentMethod?: string | null
  certificationRequirements?: string | null
  validity?: string | null
  benefits?: string | null
  status?: string | null
}

interface CertDetailData {
  certification: CertificationItem
}

const LEVEL_VALUES = ['primary', 'intermediate', 'advanced'] as const
type LevelValue = (typeof LEVEL_VALUES)[number]

const levelClassMap: Record<LevelValue, string> = {
  primary: 'bg-blue-500/10 text-blue-600 dark:text-blue-500',
  intermediate: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  advanced: 'bg-purple-500/10 text-purple-600 dark:text-purple-500',
}

export default function EduAiCertificationPage() {
  const t = useTranslations('eduAi.cert')

  const levelLabel = (lv?: string | null) => {
    if (lv === 'primary') return t('primary')
    if (lv === 'intermediate') return t('intermediate')
    if (lv === 'advanced') return t('advanced')
    return lv || '-'
  }

  const levelClass = (lv?: string | null) => {
    if (lv === 'primary' || lv === 'intermediate' || lv === 'advanced') return levelClassMap[lv]
    return 'bg-muted text-muted-foreground'
  }

  const hoursText = (hours?: number | null) =>
    hours !== null && hours !== undefined ? `${hours} ${t('hoursSuffix')}` : '-'

  const metaItems = (item: CertificationItem) => [
    { label: t('issuingAuthority'), value: item.issuingAuthority, icon: Building2 },
    { label: t('targetTeachers'), value: item.targetTeachers || '-', icon: Users },
    { label: t('level'), value: levelLabel(item.level), icon: BadgeCheck },
    { label: t('trainingHours'), value: hoursText(item.trainingHours), icon: Clock },
    { label: t('validity'), value: item.validity || '-', icon: CalendarDays },
  ]

  return (
    <EduAiDirectoryPage<CertificationItem, CertDetailData, CertificationItem>
      pageKey="certification"
      apiBase="/api/ai-education/teacher-certification"
      levelParamKey="level"
      icon={BadgeCheck}
      emptyIcon={BadgeCheck}
      errorCode="page.edu-ai.certification.error"
      emptyErrorCode="eduAi.certification_empty"
      listClassName="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3"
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
      selectDetail={(d) => d.certification}
      renderCard={(item, onSelect) => (
        <Card className="cursor-pointer transition-colors hover:bg-accent" onClick={onSelect}>
          <CardContent className="min-[640px]:p-3 flex h-full flex-col space-y-3 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10">
                <BadgeCheck className="h-5 w-5 text-primary" />
              </div>
              <Badge
                variant="outline"
                className={cn(
                  'h-auto border-transparent hover:bg-transparent',
                  cn(
                    'shrink-0 rounded-md px-2 py-0.5 text-label font-medium',
                    levelClass(item.level),
                  ),
                )}
              >
                {levelLabel(item.level)}
              </Badge>
            </div>
            <div className="space-y-1">
              <p className="line-clamp-1 font-medium">{item.certName}</p>
              <p className="line-clamp-1 text-label text-muted-foreground">
                {item.issuingAuthority}
              </p>
            </div>
            <div className="mt-auto space-y-1 pt-2 text-label text-muted-foreground">
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 truncate">{item.targetTeachers || '-'}</span>
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                {hoursText(item.trainingHours)}
              </span>
              <span className="flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 truncate">{item.validity || '-'}</span>
              </span>
            </div>
          </CardContent>
        </Card>
      )}
      renderDetailTitle={(detail) => detail.certName}
      renderDetailDescription={(detail) => detail.issuingAuthority}
      renderDetailBody={(detail) => {
        const contentSections = (
          [
            { label: t('trainingContent'), value: detail.trainingContent },
            { label: t('assessmentMethod'), value: detail.assessmentMethod },
            { label: t('certificationRequirements'), value: detail.certificationRequirements },
            { label: t('benefits'), value: detail.benefits },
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
            {contentSections.map((s) => (
              <section key={s.label} className="space-y-1">
                <h3 className="section-title-sm">{s.label}</h3>
                <p className="whitespace-pre-line text-body leading-relaxed text-muted-foreground">
                  {s.value}
                </p>
              </section>
            ))}
          </div>
        )
      }}
    />
  )
}
