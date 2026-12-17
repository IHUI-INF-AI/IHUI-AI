// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useParams } from 'next/navigation'
import { BookOpen, Loader2, Clock, MapPin } from 'lucide-react'

import { eduParentChildCourses } from '@ihui/api-client'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { CHART_BLUE } from '@ihui/design-tokens'

import { AuthGatePrompt, PageShell } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AiAlert } from '@/components/ai/ai-assist'

interface CourseItem {
  id: string
  courseName: string
  teacher: string | null
  weekday: number
  startTime: string
  endTime: string
  classroom: string | null
  color: string | null
}

/** 周序(数组下标 +1 = weekday,1=周一 … 7=周日)→ eduParent 取词键;渲染处 tParent(key) 取词 */
const WEEKDAY_KEYS = [
  'weekdayMon',
  'weekdayTue',
  'weekdayWed',
  'weekdayThu',
  'weekdayFri',
  'weekdaySat',
  'weekdaySun',
]

export default function ChildCoursesPage() {
  const t = useTranslations('parentPortal')
  const tc = useTranslations('common')
  const tParent = useTranslations('eduParent')
  const params = useParams()
  const childId = params.childId as string

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['parent', 'children', childId, 'courses'],
    queryFn: async () => {
      const r = await eduParentChildCourses<{ list: CourseItem[] }>(childId)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  const courses = data?.list ?? []
  const grouped = courses.reduce<Record<number, CourseItem[]>>((acc, c) => {
    ;(acc[c.weekday] ??= []).push(c)
    return acc
  }, {})

  return (
    <PageShell className="space-y-4">
      <header className="space-y-1">
        <h1 className="page-title">{t('child.courses')}</h1>
        <p className="text-label text-muted-foreground">{t('child.coursesHint')}</p>
      </header>

      {!allow ? (
        <AuthGatePrompt message={t('child.coursesNeedLogin')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {tc('loading')}
        </div>
      ) : error ? (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.[childId].courses.error' }}
          variant="danger"
          description={tc('loadFailed')}
        />
      ) : courses.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-stroke-default border-dashed py-8">
          <BookOpen className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('child.empty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {WEEKDAY_KEYS.map((dayKey, idx) => {
            const dayCourses = grouped[idx + 1]
            if (!dayCourses) return null
            return (
              <Card key={idx}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-body font-medium">{tParent(dayKey)}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {dayCourses.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border-l-2 bg-card px-3 py-2"
                      style={{
                        borderLeftColor:
                          c.color ??
                          CHART_BLUE /* stroke-exempt: 课程分类色条(数据驱动内容色,非主题语义描边) */,
                      }}
                    >
                      <p className="text-body font-medium">{c.courseName}</p>
                      <div className="mt-1 space-y-0.5 text-label text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {c.startTime} - {c.endTime}
                        </div>
                        {c.teacher && (
                          <div className="flex items-center gap-1">
                            <span>{c.teacher}</span>
                          </div>
                        )}
                        {c.classroom && (
                          <div className="flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {c.classroom}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
