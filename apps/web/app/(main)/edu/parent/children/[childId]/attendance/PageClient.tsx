// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useParams } from 'next/navigation'
import { CalendarCheck, Loader2, Clock, LogOut } from 'lucide-react'

import { eduParentChildrenAttendance } from '@ihui/api-client'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'

import { BackButton, AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Badge } from '@/components/data'
import { AiAlert } from '@/components/ai/ai-assist'

interface AttendanceRecord {
  id: string
  date: string
  status: string
  checkInTime: string | null
  checkOutTime: string | null
  checkInMethod: string | null
  checkOutMethod: string | null
}

/** 考勤状态码 → eduParent 取词键;未知码回退原码(与后端比对的全是英文码) */
const ATTENDANCE_STATUS_KEYS: Record<string, string> = {
  present: 'attendancePresent',
  late: 'attendanceLate',
  early: 'attendanceEarly',
  absent: 'attendanceAbsent',
  leave: 'attendanceLeave',
}

const STATUS_VARIANTS: Record<string, string> = {
  // 2026-11-28:补 dark: 变体(parent/page.tsx 同源映射同批对齐)
  present: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  late: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  early: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
  absent: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
  leave: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
}

type Translator = (key: string) => string

/** 码 → 取词键 → 本地化文案;未知码回退原码 */
function codeLabel(t: Translator, keys: Record<string, string>, code: string): string {
  const key = keys[code]
  return key ? t(key) : code
}

export default function ChildAttendancePage() {
  const t = useTranslations('parentPortal')
  const tc = useTranslations('common')
  const tParent = useTranslations('eduParent')
  const params = useParams()
  const childId = params.childId as string

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['parent', 'children', childId, 'attendance'],
    queryFn: async () => {
      const r = await eduParentChildrenAttendance<{ list: AttendanceRecord[] }>(childId)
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

  return (
    <div className="space-y-4">
      <BackButton />
      <header className="space-y-1">
        <h1 className="text-display font-bold tracking-tight">{t('child.attendance')}</h1>
        <p className="text-label text-muted-foreground">{t('child.attendanceHint')}</p>
      </header>

      {!allow ? (
        <AuthGatePrompt message={t('attendance.needLogin')} />
      ) : isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {tc('loading')}
        </div>
      ) : error ? (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.[childId].attendance.error' }}
          variant="danger"
          description={tc('loadFailed')}
        />
      ) : records.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
          <CalendarCheck className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('child.empty')}</p>
        </div>
      ) : (
        <>
          {/* 统计概览 */}
          <div className="grid grid-cols-2 gap-4 min-[640px]:grid-cols-5">
            <Card>
              <CardContent className="min-[640px]:p-3 p-3 text-center">
                <p className="text-display font-bold">{attendanceRate}%</p>
                <p className="text-label text-muted-foreground">{t('attendance.rate')}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="min-[640px]:p-3 p-3 text-center">
                <p className="text-display font-bold text-emerald-600">{stats.present}</p>
                <p className="text-label text-muted-foreground">{tParent('attendancePresent')}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="min-[640px]:p-3 p-3 text-center">
                <p className="text-display font-bold text-amber-600">{stats.late}</p>
                <p className="text-label text-muted-foreground">{tParent('attendanceLate')}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="min-[640px]:p-3 p-3 text-center">
                <p className="text-display font-bold text-red-600">{stats.absent}</p>
                <p className="text-label text-muted-foreground">{tParent('attendanceAbsent')}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="min-[640px]:p-3 p-3 text-center">
                <p className="text-display font-bold text-blue-600">{stats.leave}</p>
                <p className="text-label text-muted-foreground">{tParent('attendanceLeave')}</p>
              </CardContent>
            </Card>
          </div>

          {/* 签到记录列表 */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-body font-medium">{t('attendance.records')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {records.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-lg border bg-card px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="text-body font-medium">{r.date}</div>
                      <Badge className={STATUS_VARIANTS[r.status] ?? ''}>
                        {codeLabel(tParent, ATTENDANCE_STATUS_KEYS, r.status)}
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
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
