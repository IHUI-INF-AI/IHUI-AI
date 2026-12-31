// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 员工培训自助端(2026-11-24 十波):本人跨计划报名记录 + 累计学时(后端快照聚合,前端只展示)。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Loading } from '@ihui/ui-react'

import { apiOrThrow as api } from '@/lib/api'
import { AuthGatePrompt, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { FeaturePageShell } from '@/components/layout'

const TR = '/api/hr-training'

type Enrollment = {
  id: string
  status: string
  planId: string
  courseId: string
  hoursAtCompletion: string | null
  completedAt: string | null
}

export default function MyTrainingPage() {
  const t = useTranslations('hrGap')
  const tc = useTranslations('common')
  const { ready, allow } = useAuthGate()

  const listQ = useQuery({
    queryKey: ['hrt', 'my'],
    queryFn: () =>
      api<{ list: Enrollment[]; hours: { courses: number; totalHours: string } }>(
        `${TR}/my/enrollments`,
      ),
    enabled: allow,
  })
  const rows = listQ.data?.list ?? []
  const hours = listQ.data?.hours

  if (!ready || listQ.isLoading) {
    return (
      <FeaturePageShell title={t('myTrainingTitle')}>
        <div className="flex items-center justify-center gap-2 py-6 text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {ready ? t('loading') : t('checkingAuth')}
        </div>
      </FeaturePageShell>
    )
  }
  if (!allow) {
    return (
      <FeaturePageShell title={t('myTrainingTitle')}>
        <AuthGatePrompt message={t('loginRequiredTraining')} />
      </FeaturePageShell>
    )
  }
  if (listQ.isError) {
    return (
      <FeaturePageShell title={t('myTrainingTitle')}>
        <ErrorState
          message={t('trainingLoadFailed')}
          hint={toUserFriendlyMessage(listQ.error)}
          onRetry={() => void listQ.refetch()}
          retryLabel={tc('retry')}
        />
      </FeaturePageShell>
    )
  }

  return (
    <FeaturePageShell title={t('myTrainingTitle')}>
      <div className="mb-3 rounded-lg bg-card p-3">
        <p className="text-size-caption text-muted-foreground">{t('trTotalHours')}</p>
        <p className="mt-1 text-display font-semibold tabular-nums">
          {hours?.totalHours ?? '0.0'}
          <span className="ml-1 text-label font-normal text-muted-foreground">
            {t('hoursLabel')}
          </span>
        </p>
        <p className="mt-0.5 text-size-caption text-muted-foreground">
          {t('trCourseTitle')}: {hours?.courses ?? 0}
        </p>
      </div>
      {rows.length === 0 ? (
        <Empty title={t('noData')} variant="dense" />
      ) : (
        <table className="w-full">
          <thead>
            <tr className="text-left text-size-caption text-muted-foreground">
              <th className="px-2 py-1 font-normal">{t('trCourse')}</th>
              <th className="px-2 py-1 font-normal">{t('colStatus')}</th>
              <th className="px-2 py-1 font-normal">{t('trDuration')}</th>
              <th className="px-2 py-1 font-normal">{t('gradeEffective')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id} className="font-[weight:inherit] text-label even:bg-muted-soft">
                <td className="px-2 py-1 font-mono">{e.courseId.slice(0, 8)}</td>
                <td className="px-2 py-1">{e.status}</td>
                <td className="px-2 py-1 tabular-nums">{e.hoursAtCompletion ?? '-'}</td>
                <td className="px-2 py-1">
                  {e.completedAt ? String(e.completedAt).slice(0, 10) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
