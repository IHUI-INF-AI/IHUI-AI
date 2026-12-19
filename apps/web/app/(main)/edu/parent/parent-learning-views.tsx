// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  Award,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  Clock,
  Loader2,
  LogOut,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import { eduParentChildAttendance, eduParentChildGrades, eduParentChildStudyPlans } from '@ihui/api-client'

import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@ihui/ui-react'
import { Badge } from '@/components/data'
import { AiAlert } from '@/components/ai/ai-assist'

import {
  type StudyPlanItem,
  type AttendanceRecord,
  type GradeItem,
  STUDY_PLAN_STATUS_KEYS,
  STUDY_PLAN_STATUS_STYLES,
  ATTENDANCE_STATUS_KEYS,
  ATTENDANCE_STATUS_STYLES,
  codeLabel,
} from './parent-shared'

export function StudyPlansView({ childId }: { childId: string }) {
  const t = useTranslations('eduParent')
  const { allow } = useAuthGate()
  const { data, isLoading, error } = useQuery({
    queryKey: ['parent', 'children', childId, 'study-plans'],
    queryFn: async () => {
      const r = await eduParentChildStudyPlans<{ list: StudyPlanItem[] }>(childId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  const plans = data?.list ?? []

  if (isLoading) {
    return (
      <Card>
        <CardContent className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loadingStudyPlans')}
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <AiAlert
        ctx={{ channel: 'list', errorCode: 'page.edu.parent.error' }}
        variant="danger"
        description={t('studyPlansLoadFailed')}
      />
    )
  }

  if (plans.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8">
        <ClipboardList className="h-8 w-8 text-muted-foreground" />
        <p className="text-body text-muted-foreground">{t('emptyNoStudyPlans')}</p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
      {plans.map((p) => (
        <Card key={p.id}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-body">
                {p.planType === 'monthly' ? (
                  <CalendarDays className="h-4 w-4 text-primary" />
                ) : (
                  <Clock className="h-4 w-4 text-primary" />
                )}
                {p.title}
              </CardTitle>
              <Badge className={STUDY_PLAN_STATUS_STYLES[p.status] ?? ''}>
                {codeLabel(t, STUDY_PLAN_STATUS_KEYS, p.status)}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-body">
            <div className="flex items-center gap-1 text-muted-foreground">
              <CalendarDays className="h-3.5 w-3.5" />
              <span>
                {p.startDate} ~ {p.endDate}
              </span>
            </div>
            {p.description && <p className="line-clamp-2 text-muted-foreground">{p.description}</p>}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

/* ─── Grades View ─── */

export function GradesView({ childId }: { childId: string }) {
  const t = useTranslations('eduParent')
  const { allow } = useAuthGate()
  const { data, isLoading, error } = useQuery({
    queryKey: ['parent', 'children', childId, 'grades'],
    queryFn: async () => {
      const r = await eduParentChildGrades<{ list: GradeItem[] }>(childId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  const grades = data?.list ?? []

  const grouped = grades.reduce<Record<string, GradeItem[]>>((acc, g) => {
    ;(acc[g.subject] ??= []).push(g)
    return acc
  }, {})

  const subjectAvgs = Object.entries(grouped).flatMap(([subject, items]) => {
    // 分母为零 ⇒ 这一档「没有读数」:不渲染该档,而不是用 0/NaN 冒充平均分
    if (items.length === 0) return []
    const avg = Math.round(items.reduce((s, i) => s + i.score, 0) / items.length)
    const totalScore = items[0]?.totalScore ?? 100
    const percentage = Math.round((avg / totalScore) * 100)
    return [{ subject, avg, percentage, totalScore, count: items.length }]
  })

  if (isLoading) {
    return (
      <Card>
        <CardContent className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loadingGrades')}
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <AiAlert
        ctx={{ channel: 'list', errorCode: 'page.edu.parent.error' }}
        variant="danger"
        description={t('gradesLoadFailed')}
      />
    )
  }

  if (grades.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8">
        <Award className="h-8 w-8 text-muted-foreground" />
        <p className="text-body text-muted-foreground">{t('emptyNoGrades')}</p>
      </div>
    )
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
        {subjectAvgs.map((s) => (
          <Card key={s.subject}>
            <CardHeader className="pb-2">
              <CardTitle className="text-body font-medium">{s.subject}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-display font-bold">{s.avg}</span>
                <span className="text-body text-muted-foreground">/ {s.totalScore}</span>
                {s.percentage >= 80 ? (
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-red-500" />
                )}
              </div>
              <div className="h-2 overflow-hidden rounded-xs bg-muted">
                <div
                  className={cn(
                    'h-full rounded transition-all',
                    s.percentage >= 80
                      ? 'bg-emerald-500'
                      : s.percentage >= 60
                        ? 'bg-amber-500'
                        : 'bg-red-500',
                  )}
                  style={{ width: `${s.percentage}%` }}
                />
              </div>
              <p className="text-label text-muted-foreground">
                {t('examCount', { count: s.count })}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-body font-medium">{t('gradeDetails')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {grades.map((g) => {
              const percentage = Math.round((g.score / g.totalScore) * 100)
              return (
                <div
                  key={g.id}
                  className="flex items-center justify-between rounded-lg bg-card px-4 py-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-body font-medium">{g.subject}</span>
                      <span className="text-label text-muted-foreground">{g.examName}</span>
                    </div>
                    <p className="text-label text-muted-foreground">{g.examDate}</p>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'text-lg font-bold',
                          percentage >= 80
                            ? 'text-emerald-600'
                            : percentage >= 60
                              ? 'text-amber-600'
                              : 'text-red-600',
                        )}
                      >
                        {g.score}
                      </span>
                      <span className="text-label text-muted-foreground">/ {g.totalScore}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </>
  )
}

/* ─── Attendance View ─── */

export function AttendanceView({ childId }: { childId: string }) {
  const t = useTranslations('eduParent')
  const { allow } = useAuthGate()
  const { data, isLoading, error } = useQuery({
    queryKey: ['parent', 'children', childId, 'attendance'],
    queryFn: async () => {
      const r = await eduParentChildAttendance<{ list: AttendanceRecord[] }>(childId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  const records = data?.list ?? []

  const stats = {
    total: records.length,
    present: records.filter((r) => r.status === 'present').length,
    late: records.filter((r) => r.status === 'late').length,
    absent: records.filter((r) => r.status === 'absent').length,
    leave: records.filter((r) => r.status === 'leave').length,
  }
  const attendanceRate = stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0

  if (isLoading) {
    return (
      <Card>
        <CardContent className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loadingAttendance')}
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <AiAlert
        ctx={{ channel: 'list', errorCode: 'page.edu.parent.error' }}
        variant="danger"
        description={t('attendanceLoadFailed')}
      />
    )
  }

  if (records.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8">
        <CalendarCheck className="h-8 w-8 text-muted-foreground" />
        <p className="text-body text-muted-foreground">{t('emptyNoAttendance')}</p>
      </div>
    )
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-4 min-[640px]:grid-cols-5">
        <Card>
          <CardContent className="min-[640px]:p-3 p-3 text-center">
            <p className="text-display font-bold">{attendanceRate}%</p>
            <p className="text-label text-muted-foreground">{t('attendanceRate')}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 p-3 text-center">
            <p className="text-display font-bold text-emerald-600">{stats.present}</p>
            <p className="text-label text-muted-foreground">{t('attendancePresent')}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 p-3 text-center">
            <p className="text-display font-bold text-amber-600">{stats.late}</p>
            <p className="text-label text-muted-foreground">{t('attendanceLate')}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 p-3 text-center">
            <p className="text-display font-bold text-red-600">{stats.absent}</p>
            <p className="text-label text-muted-foreground">{t('attendanceAbsent')}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 p-3 text-center">
            <p className="text-display font-bold text-blue-600">{stats.leave}</p>
            <p className="text-label text-muted-foreground">{t('attendanceLeave')}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-body font-medium">{t('checkInRecords')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {records.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-lg bg-card px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <div className="text-body font-medium">{r.date}</div>
                  <Badge className={ATTENDANCE_STATUS_STYLES[r.status] ?? ''}>
                    {codeLabel(t, ATTENDANCE_STATUS_KEYS, r.status)}
                  </Badge>
                </div>
                <div className="flex items-center gap-3 text-label text-muted-foreground">
                  {r.checkInTime && (
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(r.checkInTime).toLocaleTimeString('zh-CN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  )}
                  {r.checkOutTime && (
                    <div className="flex items-center gap-1">
                      <LogOut className="h-3 w-3" />
                      {new Date(r.checkOutTime).toLocaleTimeString('zh-CN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </>
  )
}

/* ─── Bindings Management ─── */
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
