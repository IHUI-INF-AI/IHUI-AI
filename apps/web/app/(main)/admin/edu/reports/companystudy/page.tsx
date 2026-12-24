// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { eduApi } from '@/lib/edu'
import { isNotFound } from '@/lib/api-error'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import {
  BarChart3,
  Building2,
  Button,
  Card,
  CardContent,
  CheckCircle,
  ChevronLeft,
  Clock,
  TrendingUp,
  Users,
} from '@ihui/ui-react'

type TFn = (key: string, values?: Record<string, string | number>) => string
interface CompanyStudySummary {
  totalLessons: number
  totalSignups: number
  completedCount: number
  activeCount: number
  refundedCount: number
  avgProgress: number
  activeMembers: number
}

interface CompanyStudyResponse {
  summary: CompanyStudySummary
  trend: { date: string; signups: number; completed: number }[]
}

export default function EduReportsCompanyStudyPage() {
  const t = useTranslations('admin.companyStudyReportPage') as unknown as TFn
  const { data, isLoading, error } = useQuery({
    queryKey: ['edu', 'reports', 'companystudy'],
    queryFn: () => eduApi<CompanyStudyResponse>('/api/admin/learn/reports/company-study'),
    retry: false,
  })

  const summary = data?.summary
  const noEndpoint = isNotFound(error)

  const cards = [
    {
      label: t('totalLessons'),
      value: summary?.totalLessons ?? 0,
      icon: Building2,
      color: 'bg-primary/10 text-primary',
    },
    {
      label: t('totalSignups'),
      value: summary?.totalSignups ?? 0,
      icon: Users,
      color: 'bg-sky-500/10 text-sky-600',
    },
    {
      label: t('completed'),
      value: summary?.completedCount ?? 0,
      icon: CheckCircle,
      color: 'bg-emerald-500/10 text-emerald-600',
    },
    {
      label: t('activeMembers'),
      value: summary?.activeMembers ?? 0,
      icon: TrendingUp,
      color: 'bg-indigo-500/10 text-indigo-600',
    },
    {
      label: t('avgProgress'),
      value: `${summary?.avgProgress ?? 0}%`,
      icon: Clock,
      color: 'bg-amber-500/10 text-amber-600',
    },
    {
      label: t('refundedCount'),
      value: summary?.refundedCount ?? 0,
      icon: BarChart3,
      color: 'bg-rose-500/10 text-rose-600',
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu">
            <ChevronLeft className="h-4 w-4" />
            {t('back')}
          </Link>
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center rounded-lg py-10 text-muted-foreground">
          {t('loading')}
        </div>
      ) : noEndpoint ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-10 text-muted-foreground">
          <BarChart3 className="h-8 w-8 opacity-40" />
          {t('noEndpoint')}
        </div>
      ) : error ? (
        <div className="rounded-lg bg-destructive/5 p-4 text-destructive">
          {toUserFriendlyMessage(error)}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {cards.map((c) => (
            <Card key={c.label}>
              <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${c.color}`}>
                  <c.icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-body text-muted-foreground">{c.label}</div>
                  <div className="mt-0.5 text-heading font-semibold">{c.value}</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠