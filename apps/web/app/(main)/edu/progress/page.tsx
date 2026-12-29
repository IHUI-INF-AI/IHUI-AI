// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { formatIntlDate } from '@/lib/format'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { BarChart3, Clock, BookOpen, Award, TrendingUp } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { FeaturePageShell } from '@/components/layout'
import { useAuthGate } from '@/hooks/use-auth-gate'

interface ProgressData {
  totalStudyHours: number
  totalCourses: number
  completedCourses: number
  avgProgress: number
  weeklyHours: { date: string; hours: number }[]
  categoryProgress: { name: string; total: number; completed: number; progress: number }[]
  recentMilestones: { id: string; title: string; type: string; achievedAt: string }[]
}

export default function EduProgressPage() {
  const locale = useLocale()
  const t = useTranslations('eduProgressPage')
  const tc = useTranslations('common')
  // 登录态门：确认中先显加载，确未登录显登录引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'progress'],
    queryFn: () => apiOrThrow<ProgressData>('/api/edu/progress'),
    enabled: allow,
  })

  const fmt = (v: string) => formatIntlDate(v, locale, { month: '2-digit', day: '2-digit' })

  const maxHours = Math.max(1, ...(data?.weeklyHours ?? []).map((w) => w.hours))

  const stats = [
    { label: t('stats.totalStudy'), value: `${data?.totalStudyHours ?? 0}h`, icon: Clock },
    { label: t('stats.enrolled'), value: data?.totalCourses ?? 0, icon: BookOpen },
    { label: t('stats.completed'), value: data?.completedCourses ?? 0, icon: Award },
    { label: t('stats.avgProgress'), value: `${data?.avgProgress ?? 0}%`, icon: TrendingUp },
  ]

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 自动带上「教育」返回 chip(取 eduHub.title,与域入口页大标题恒等)。
    <FeaturePageShell title={t('title')} description={t('subtitle')} icon={BarChart3} domain="edu">
      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('checkingAuth')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : !data ? null : (
        <>
          <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
            {stats.map(({ label, value, icon: Icon }) => (
              <Card key={label}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-body font-medium">{label}</CardTitle>
                  <Icon className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-display font-bold">{value}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-body">{t('weeklyHours')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex h-40 items-end justify-between gap-2">
                {(data.weeklyHours ?? []).map((w) => (
                  <div key={w.date} className="flex flex-1 flex-col items-center gap-1">
                    <div className="flex w-full flex-1 items-end">
                      <Tooltip content={`${w.hours}h`}>
                        <div
                          className="w-full rounded-t bg-primary/80 transition-all hover:bg-primary"
                          style={{ height: `${(w.hours / maxHours) * 100}%`, minHeight: '2px' }}
                        />
                      </Tooltip>
                    </div>
                    <span className="text-label text-muted-foreground">{fmt(w.date)}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-body">{t('categoryProgress')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {(data.categoryProgress ?? []).length === 0 ? (
                  <p className="py-4 text-center text-body text-muted-foreground">{t('noData')}</p>
                ) : (
                  (data.categoryProgress ?? []).map((cat) => (
                    <div key={cat.name} className="space-y-1">
                      <div className="flex items-center justify-between text-body">
                        <span>{cat.name}</span>
                        <span className="text-muted-foreground">
                          {cat.completed}/{cat.total}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-xs bg-muted">
                        <div
                          className="h-full rounded-md bg-primary transition-all"
                          style={{ width: `${cat.progress}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-body">{t('recentMilestones')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(data.recentMilestones ?? []).length === 0 ? (
                  <p className="py-4 text-center text-body text-muted-foreground">
                    {t('noMilestones')}
                  </p>
                ) : (
                  (data.recentMilestones ?? []).map((m) => (
                    <div
                      key={m.id}
                      className={cn(
                        'flex items-center gap-3 rounded-md p-2 text-body transition-colors hover:bg-accent',
                      )}
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                        <Award className="h-4 w-4 text-primary" />
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{m.title}</p>
                        <p className="text-label text-muted-foreground">{fmt(m.achievedAt)}</p>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
