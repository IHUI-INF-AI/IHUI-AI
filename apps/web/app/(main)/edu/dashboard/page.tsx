// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import {
  BookOpen,
  Award,
  BarChart3,
  Loader2,
  PlayCircle,
  ArrowRight,
  TrendingUp,
  CheckCircle2,
} from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'

import { AuthGatePrompt } from '@/components/common'
import { FeaturePageShell } from '@/components/layout'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AiAlert } from '@/components/ai/ai-assist'

interface DashboardData {
  studyHours: number
  totalCourses: number
  completedCourses: number
  inProgressCourses: number
  avgProgress: number
  totalExams: number
  passedExams: number
  totalCerts: number
  recentCourses: RecentCourse[]
}
interface RecentCourse {
  id: string
  title: string
  cover?: string
  progress: number
  lastLearnAt?: string
}

export default function EduDashboardPage() {
  const t = useTranslations('eduDashboardPage')
  const tc = useTranslations('common')
  const locale = useLocale()
  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()
  const { data, isLoading, error } = useQuery({
    queryKey: ['edu', 'dashboard'],
    queryFn: () => apiOrThrow<DashboardData>('/api/edu/dashboard'),
    enabled: allow,
  })

  const dateFmt = new Intl.DateTimeFormat(locale, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  const fmt = (v?: string) => {
    if (!v) return '-'
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? '-' : dateFmt.format(d)
  }

  const stats = [
    { label: t('stats.totalCourses'), value: data?.totalCourses ?? 0, icon: BookOpen },
    { label: t('stats.completedCourses'), value: data?.completedCourses ?? 0, icon: CheckCircle2 },
    { label: t('stats.passedExams'), value: data?.passedExams ?? 0, icon: Award },
    { label: t('stats.totalCerts'), value: data?.totalCerts ?? 0, icon: TrendingUp },
  ]

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 自动带上「教育」返回 chip(取 eduHub.title,与域入口页大标题恒等)。
    <FeaturePageShell title={t('title')} description={t('subtitle')} icon={BarChart3} domain="edu">
      {!allow ? (
        <AuthGatePrompt message="请先登录后查看学习面板" />
      ) : isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      ) : error ? (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.edu.dashboard.error' }}
          variant="danger"
          description={tc('loadFailed')}
        />
      ) : (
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

          <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-body">
                  <BookOpen className="h-4 w-4 text-primary" />
                  {t('coursesCard.title')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-body">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('coursesCard.total')}</span>
                  <span className="font-medium">{data?.totalCourses ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('coursesCard.completed')}</span>
                  <span className="font-medium text-emerald-600">
                    {data?.completedCourses ?? 0}
                  </span>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-body">
                  <Award className="h-4 w-4 text-primary" />
                  {t('examsCard.title')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-body">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('examsCard.totalExams')}</span>
                  <span className="font-medium">{data?.totalExams ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('examsCard.totalCerts')}</span>
                  <span className="font-medium">{data?.totalCerts ?? 0}</span>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-body">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  {t('progressCard.title')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-display font-bold">{data?.avgProgress ?? 0}%</div>
                <div className="mt-2 h-2 overflow-hidden rounded-xs bg-muted">
                  <div
                    className="h-full rounded-md bg-primary transition-all"
                    style={{ width: `${data?.avgProgress ?? 0}%` }}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">{t('recentSection.title')}</h2>
              <Link
                href="/edu/courses"
                className="flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
              >
                {t('recentSection.viewAll')}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            {(data?.recentCourses ?? []).length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
                <PlayCircle className="h-8 w-8 text-muted-foreground" />
                <p className="text-body text-muted-foreground">{t('recentSection.empty')}</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
                {(data?.recentCourses ?? []).map((c) => (
                  <Link key={c.id} href={`/edu/courses/${c.id}`}>
                    <Card className="transition-colors hover:bg-accent">
                      <CardContent className="min-[640px]:p-3 p-3">
                        <p className="line-clamp-1 font-medium">{c.title}</p>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-xs bg-muted">
                          <div
                            className="h-full rounded-md bg-primary"
                            style={{ width: `${c.progress}%` }}
                          />
                        </div>
                        <div className="mt-2 flex items-center justify-between text-label text-muted-foreground">
                          <span>{t('recentSection.progressLabel', { n: c.progress })}</span>
                          <span>{fmt(c.lastLearnAt)}</span>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
