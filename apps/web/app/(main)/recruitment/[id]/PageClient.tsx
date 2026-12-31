// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  ArrowLeft,
  CheckCircle2,
  TrendingUp,
  Users,
  Award,
  Target,
} from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface Requirement {
  title: string
  detail: string
}

interface Benefit {
  title: string
  detail: string
}

interface RecruitmentPlan {
  title: string
  subtitle: string
  description: string
  requirements: Requirement[]
  benefits: Benefit[]
  stats: { label: string; value: string }[]
}

export default function RecruitmentDetailPage() {
  const params = useParams<{ id: string }>()
  const t = useTranslations('recruitmentDetailPage')
  const tc = useTranslations('common')

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['recruitment', params.id],
    queryFn: () => apiOrThrow<RecruitmentPlan>('/api/recruitment'),
  })

  const highlightIdx = (() => {
    const n = Number(params.id)
    return Number.isFinite(n) && n >= 0 ? n : -1
  })()

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
        <Link
          href="/recruitment"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('back')}
        </Link>
        {error ? (
          <ErrorState
            message={toFriendlyOr(error, tc('loadFailed'))}
            onRetry={() => void refetch()}
            retryLabel={tc('retry')}
          />
        ) : (
          <Empty icon={Target} title={t('notExist')} />
        )}
      </div>
    )
  }

  const requirements = Array.isArray(data.requirements) ? data.requirements : []
  const benefits = Array.isArray(data.benefits) ? data.benefits : []
  const stats = Array.isArray(data.stats) ? data.stats : []
  const statIcons = [TrendingUp, Users, Award]
  const statColors = ['text-primary', 'text-emerald-600', 'text-amber-500']

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-4xl space-y-4">
      <Link
        href="/recruitment"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('back')}
      </Link>

      <header className="space-y-3">
        <div className="inline-flex items-center gap-2 rounded-md bg-muted-soft px-3 py-1 text-body text-primary">
          <Target className="h-4 w-4" />
          {data.subtitle ?? t('defaultSubtitle')}
        </div>
        <h1 className="page-heading">
          {data.title}
        </h1>
        <p className="text-label text-muted-foreground min-[768px]:text-base">{data.description}</p>
      </header>

      {stats.length > 0 && (
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-3">
          {stats.slice(0, 3).map((s, i) => {
            const Icon = statIcons[i] ?? TrendingUp
            const color = statColors[i] ?? 'text-primary'
            return (
              <Card key={s.label}>
                <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
                  <div
                    className={cn(
                      'flex h-10 w-10 items-center justify-center rounded-lg bg-muted',
                      color,
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-lg font-bold">{s.value}</div>
                    <div className="text-label text-muted-foreground">{s.label}</div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="h-5 w-5 text-primary" />
              {t('requirementsTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {requirements.length > 0 ? (
              <ul className="space-y-3">
                {requirements.map((r, i) => (
                  <li
                    key={r.title}
                    className={cn(
                      'flex items-start gap-2 rounded-md p-2 text-body transition-colors',
                      highlightIdx === i && 'bg-muted-soft',
                    )}
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-muted-soft text-label font-medium text-primary">
                      {i + 1}
                    </span>
                    <div>
                      <div className="font-medium">{r.title}</div>
                      <div className="text-muted-foreground">{r.detail}</div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body text-muted-foreground">{t('emptyRequirements')}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="h-5 w-5 text-amber-500" />
              {t('benefitsTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {benefits.length > 0 ? (
              <ul className="space-y-3">
                {benefits.map((b) => (
                  <li key={b.title} className="flex items-start gap-2 text-body">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <div>
                      <div className="font-medium">{b.title}</div>
                      <div className="text-muted-foreground">{b.detail}</div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body text-muted-foreground">{t('emptyBenefits')}</p>
            )}
          </CardContent>
        </Card>
      </div>

      </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
