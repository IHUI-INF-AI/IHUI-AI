// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 培训 tab(2026-11-24 九波):课程/计划/报名/完成。走 /api/hr-training。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { RefreshCw, BookOpen, CalendarPlus, Trophy, UserMinus, RotateCcw } from 'lucide-react'

import { Button, NativeSelect, Input } from '@ihui/ui-react'
import { api, rowsOf, todayStr } from './types'
import { Card, Empty, Badge, field, btnGhost } from './ui'
import { DataTable, type Column } from '@/components/data/DataTable'

const TR = '/api/hr-training'

type Row = Record<string, unknown>
export function TrainingTab() {
  const t = useTranslations('hrGap')
  const qc = useQueryClient()
  const [courseCode, setCourseCode] = React.useState('')
  const [courseName, setCourseName] = React.useState('')
  const [hours, setHours] = React.useState('1')
  const [planName, setPlanName] = React.useState('')
  const [planStart, setPlanStart] = React.useState(todayStr())
  const [planEnd, setPlanEnd] = React.useState('')
  const [selectedPlan, setSelectedPlan] = React.useState('')
  const [empId, setEmpId] = React.useState('')
  const [courseId, setCourseId] = React.useState('')

  const coursesQ = useQuery({
    queryKey: ['hrt', 'courses'],
    queryFn: () => api<unknown>(`${TR}/courses`),
  })
  const plansQ = useQuery({
    queryKey: ['hrt', 'plans'],
    queryFn: () => api<unknown>(`${TR}/plans`),
  })
  const employeesQ = useQuery({
    queryKey: ['hr', 'employees'],
    queryFn: () => api<unknown>('/api/hr-attendance/employees'),
  })
  const enrQ = useQuery({
    queryKey: ['hrt', 'enrollments', selectedPlan],
    queryFn: () => api<unknown>(`${TR}/plans/${selectedPlan}/enrollments`),
    enabled: Boolean(selectedPlan),
  })
  const progressQ = useQuery({
    queryKey: ['hrt', 'progress', selectedPlan],
    queryFn: () => api<unknown>(`${TR}/plans/${selectedPlan}/progress`),
    enabled: Boolean(selectedPlan),
  })
  const courses = rowsOf(coursesQ.data)
  const plans = rowsOf(plansQ.data)
  const employees = rowsOf(employeesQ.data)
  const enrollments = rowsOf(enrQ.data)
  const progress = (progressQ.data ?? {}) as Record<string, number>
  const invalidate = () => qc.invalidateQueries({ queryKey: ['hrt'] })

  const createCourse = useMutation({
    mutationFn: () =>
      api(`${TR}/courses`, {
        method: 'POST',
        body: JSON.stringify({
          code: courseCode.trim(),
          name: courseName.trim(),
          durationHours: hours || '1',
        }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      setCourseCode('')
      setCourseName('')
      invalidate()
      coursesQ.refetch()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const createPlan = useMutation({
    mutationFn: () =>
      api(`${TR}/plans`, {
        method: 'POST',
        body: JSON.stringify({
          name: planName.trim(),
          startFrom: planStart,
          endTo: planEnd || planStart,
        }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      setPlanName('')
      invalidate()
      plansQ.refetch()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const planStatus = useMutation({
    mutationFn: (input: { id: string; status: 'open' | 'closed' }) =>
      api(`${TR}/plans/${input.id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status: input.status }),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      plansQ.refetch()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const enroll = useMutation({
    mutationFn: () =>
      api<{ created?: number; skipped?: string[] }>(`${TR}/plans/${selectedPlan}/enroll`, {
        method: 'POST',
        body: JSON.stringify({ assignments: [{ employeeId: empId, courseId }] }),
      }),
    onSuccess: (r) => {
      toast.success(
        `${t('done')} created=${r?.created ?? 0} skipped=${(r?.skipped ?? []).join(';')}`,
      )
      invalidate()
      enrQ.refetch()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const act = useMutation({
    mutationFn: (input: { id: string; what: 'complete' | 'drop' | 'reopen' }) =>
      api(`${TR}/enrollments/${input.id}/${input.what}`, {
        method: 'POST',
        body: JSON.stringify({}),
      }),
    onSuccess: () => {
      toast.success(t('done'))
      invalidate()
      enrQ.refetch()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const courseColumns: Column<Row>[] = [
    { key: 'code', title: t('colCode'), render: (c) => String(c.code) },
    {
      key: 'name',
      title: t('colName'),
      render: (c) => (
        <>
          <BookOpen className="mr-1 inline h-3 w-3" />
          {String(c.name)}
        </>
      ),
    },
    {
      key: 'durationHours',
      title: t('trDuration'),
      align: 'right',
      render: (c) => <span className="tabular-nums">{String(c.durationHours)}</span>,
    },
    { key: 'status', title: t('colStatus'), render: (c) => <Badge status={String(c.status)} /> },
  ]

  const planColumns: Column<Row>[] = [
    {
      key: 'name',
      title: t('perfCycleName'),
      render: (p) => (
        <Button
          variant="bare"
          size="auto"
          className={btnGhost}
          onClick={() => setSelectedPlan(String(p.id))}
        >
          {String(p.name)}
        </Button>
      ),
    },
    {
      key: 'range',
      title: t('perfRange'),
      render: (p) => `${String(p.startFrom).slice(0, 10)} ~ ${String(p.endTo).slice(0, 10)}`,
    },
    { key: 'status', title: t('colStatus'), render: (p) => <Badge status={String(p.status)} /> },
    {
      key: 'actions',
      title: t('colActions'),
      render: (p) => (
        <>
          {p.status === 'draft' ? (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              onClick={() => planStatus.mutate({ id: String(p.id), status: 'open' })}
            >
              {t('perfOpenCycle')}
            </Button>
          ) : null}
          {p.status === 'open' ? (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              onClick={() => planStatus.mutate({ id: String(p.id), status: 'closed' })}
            >
              {t('perfCloseCycle')}
            </Button>
          ) : null}
        </>
      ),
    },
  ]

  const enrollmentColumns: Column<Row>[] = [
    { key: 'employeeId', title: t('expEmployee'), render: (e) => String(e.employeeId).slice(0, 8) },
    {
      key: 'course',
      title: t('colName'),
      render: (e) => {
        const course = courses.find((c) => String(c.id) === String(e.courseId))
        return course ? String(course.name) : String(e.courseId).slice(0, 8)
      },
    },
    { key: 'status', title: t('colStatus'), render: (e) => <Badge status={String(e.status)} /> },
    {
      key: 'hours',
      title: t('trTotalHours'),
      align: 'right',
      render: (e) => <span className="tabular-nums">{String(e.hoursAtCompletion ?? '-')}</span>,
    },
    {
      key: 'actions',
      title: t('colActions'),
      render: (e) => (
        <>
          {e.status === 'enrolled' ? (
            <div className="flex gap-0.5">
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                onClick={() => act.mutate({ id: String(e.id), what: 'complete' })}
              >
                <Trophy className="h-3 w-3" />
                {t('trComplete')}
              </Button>
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                onClick={() => act.mutate({ id: String(e.id), what: 'drop' })}
              >
                <UserMinus className="h-3 w-3" />
                {t('trDrop')}
              </Button>
            </div>
          ) : null}
          {e.status === 'dropped' ? (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              onClick={() => act.mutate({ id: String(e.id), what: 'reopen' })}
            >
              <RotateCcw className="h-3 w-3" />
              {t('trReopen')}
            </Button>
          ) : null}
        </>
      ),
    },
  ]

  return (
    <div className="space-y-3">
      <Card
        title={t('trCourseTitle')}
        actions={
          <Button
            variant="bare"
            size="auto"
            className={btnGhost}
            onClick={() => coursesQ.refetch()}
          >
            <RefreshCw className="h-3 w-3" />
            {t('refresh')}
          </Button>
        }
      >
        <div className="mb-2 flex flex-wrap items-end gap-2">
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('colCode')}
            value={courseCode}
            onChange={(e) => setCourseCode(e.target.value)}
          />
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('colName')}
            value={courseName}
            onChange={(e) => setCourseName(e.target.value)}
          />
          <Input
            className={`${field} w-20 h-auto`}
            placeholder={t('trDuration')}
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
          <Button
            size="sm"
            disabled={!courseCode.trim() || !courseName.trim() || createCourse.isPending}
            onClick={() => createCourse.mutate()}
          >
            {t('create')}
          </Button>
        </div>
        <DataTable<Row>
          columns={courseColumns}
          data={courses}
          rowKey={(c) => String(c.id)}
          loading={coursesQ.isLoading}
          emptyState={<Empty text={t('noData')} />}
          rowClassName="even:bg-muted/30"
        />
      </Card>

      <Card title={t('trPlanTitle')}>
        <div className="mb-2 flex flex-wrap items-end gap-2">
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('perfCycleName')}
            value={planName}
            onChange={(e) => setPlanName(e.target.value)}
          />
          <Input
            type="date"
            className={`${field} h-auto w-auto`}
            value={planStart}
            onChange={(e) => setPlanStart(e.target.value)}
          />
          <Input
            type="date"
            className={`${field} h-auto w-auto`}
            value={planEnd}
            onChange={(e) => setPlanEnd(e.target.value)}
          />
          <Button
            size="sm"
            disabled={!planName.trim() || createPlan.isPending}
            onClick={() => createPlan.mutate()}
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            {t('create')}
          </Button>
        </div>
        <DataTable<Row>
          columns={planColumns}
          data={plans}
          rowKey={(p) => String(p.id)}
          loading={plansQ.isLoading}
          emptyState={<Empty text={t('noData')} />}
          rowClassName="even:bg-muted/30"
        />
      </Card>

      {selectedPlan ? (
        <>
          <Card title={t('trEnrollTitle')}>
            <div className="mb-2 flex flex-wrap items-end gap-2">
              <NativeSelect
                className={field}
                value={empId}
                onChange={(e) => setEmpId(e.target.value)}
              >
                <option value="">{t('pickEmployee')}</option>
                {employees.map((emp) => (
                  <option key={String(emp.id)} value={String(emp.id)}>
                    {String(emp.name ?? emp.id)}
                  </option>
                ))}
              </NativeSelect>
              <NativeSelect
                className={field}
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
              >
                <option value="">{t('pickCourse')}</option>
                {courses.map((c) => (
                  <option key={String(c.id)} value={String(c.id)}>
                    {String(c.name)}
                  </option>
                ))}
              </NativeSelect>
              <Button
                size="sm"
                disabled={!empId || !courseId || enroll.isPending}
                onClick={() => enroll.mutate()}
              >
                {t('enrollBtn')}
              </Button>
            </div>
            <p className="text-size-caption text-muted-foreground tabular-nums">
              {`${t('trProgressTitle')}: enrolled=${progress.enrolled ?? 0} completed=${progress.completed ?? 0} dropped=${progress.dropped ?? 0}`}
            </p>
          </Card>
          <Card
            title={`${t('expTitle')} · ${plans.find((p) => String(p.id) === selectedPlan)?.name ?? ''}`}
          >
            <DataTable<Row>
              columns={enrollmentColumns}
              data={enrollments}
              rowKey={(e) => String(e.id)}
              loading={enrQ.isLoading}
              emptyState={<Empty text={t('noData')} />}
              rowClassName="even:bg-muted/30"
            />
          </Card>
        </>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
