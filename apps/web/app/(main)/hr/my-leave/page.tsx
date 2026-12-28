// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 员工自助 · 我的请假(2026-11-15 立)。
 * 仅需登录(requireAuth):后端按登录 userId 解析本人员工档案并强制改写 employeeId,
 * 客户端传别人的 id 也无效。列表只返回本人请假单,审批仍在 admin/hr-attendance。
 */

import { ChevronDown } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { CalendarDays, Send } from 'lucide-react'

import { Loading, Card, CardContent, Button, Textarea, Input } from '@ihui/ui-react'
import { apiOrThrow as api } from '@/lib/api'
import { bizTodayKey } from '@/lib/biz-day'
import { AuthGatePrompt, toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { FeaturePageShell } from '@/components/layout'
import { HrSelfLinkPanel } from '@/components/hr/hr-self-link-panel'
import { useAuthGate } from '@/hooks/use-auth-gate'

interface SelfEmployee {
  id: string
  employeeNo: string
  name: string
  departmentId: string
  departmentName: string | null
}

interface LeaveRow {
  id: string
  leaveType: string
  startDate: string
  endDate: string
  totalDays: number
  reason: string
  status: string
}

const STATUS_KEY = {
  pending: 'statusPending',
  approved: 'statusApproved',
  rejected: 'statusRejected',
} as const

/** 请假单对应的审批实例(后端 GET /leave/:id/approval 的 instance 形态;null = 未挂链)。 */
interface ApprovalInstanceRow {
  id: string
  currentStep: number
  chainSnapshot: string[]
  status: string
  dueAt: string | null
  reviewRemark?: string | null
  steps?: Array<{ approverId?: string; action?: string; remark?: string | null; at?: string }>
}

/** 单行审批进度:点开才查(避免列表 N+1),展开后显示第几级 / 链长 / 驳回理由。 */
function LeaveApproval({ leaveId }: { leaveId: string }) {
  const t = useTranslations('hrAttendance')
  const tc = useTranslations('common')
  const [open, setOpen] = React.useState(false)
  const q = useQuery({
    queryKey: ['hr', 'self', 'leave-approval', leaveId],
    queryFn: () =>
      api<{ instance: ApprovalInstanceRow | null }>(`/api/hr-attendance/leave/${leaveId}/approval`),
    enabled: open,
  })
  const inst = q.data?.instance ?? null

  return (
    <div className="space-y-1">
      <Button
        variant="outline"
        type="button"
        className="inline-flex items-center gap-1 rounded-md border border-line-divider px-2 py-0.5 text-label hover:bg-muted"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <ChevronDown className={open ? 'h-3.5 w-3.5 rotate-180' : 'h-3.5 w-3.5'} />
        {t('approvalOpen')}
      </Button>
      {open && q.isLoading ? (
        <span className="block text-label text-muted-foreground">{t('loading')}</span>
      ) : open && q.error ? (
        <ErrorState
          dense
          message={t('approvalLoadFailed')}
          hint={toUserFriendlyMessage(q.error)}
          onRetry={() => void q.refetch()}
          retryLabel={tc('retry')}
        />
      ) : open && !inst ? (
        <span className="block text-label text-muted-foreground">{t('approvalNone')}</span>
      ) : open && inst ? (
        <div className="space-y-0.5 text-label">
          <span className="block">
            {t('approvalStep', { current: inst.currentStep + 1, total: inst.chainSnapshot.length })}{' '}
            · {inst.status}
          </span>
          {inst.reviewRemark ? (
            <span className="block text-muted-foreground">
              {t('approvalReason')}: {inst.reviewRemark}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/** 请假天数(含首尾;UTC 解析避免时区少算一天)。 */
function daysBetween(start: string, end: string): number {
  if (!start || !end) return 0
  const a = Date.parse(`${start}T00:00:00Z`)
  const b = Date.parse(`${end}T00:00:00Z`)
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 0
  return Math.round((b - a) / 86_400_000) + 1
}

export default function MyLeavePage() {
  const t = useTranslations('hrAttendance')
  const tc = useTranslations('common')
  const tn = useTranslations('nav')
  const { ready, allow } = useAuthGate()
  const qc = useQueryClient()

  const today = bizTodayKey()
  const [leaveType, setLeaveType] = React.useState('')
  const [startDate, setStartDate] = React.useState(today)
  const [endDate, setEndDate] = React.useState(today)
  const [reason, setReason] = React.useState('')

  const meQuery = useQuery({
    queryKey: ['hr', 'self', 'me'],
    queryFn: () => api<{ employee: SelfEmployee | null }>('/api/hr-attendance/me'),
    enabled: allow,
  })
  const employee = meQuery.data?.employee ?? null

  const leavesQuery = useQuery({
    queryKey: ['hr', 'self', 'leaves'],
    queryFn: () => api<{ list: LeaveRow[] }>('/api/hr-attendance/my-leaves'),
    enabled: allow && employee !== null,
  })

  const submit = useMutation({
    mutationFn: () => {
      if (!employee) throw new Error(t('noEmployeeHint'))
      const totalDays = daysBetween(startDate, endDate)
      if (!leaveType.trim()) throw new Error(t('leaveTypeLabel'))
      if (totalDays <= 0) throw new Error(t('colEnd'))
      if (!reason.trim()) throw new Error(t('leaveReasonPh'))
      return api('/api/hr-attendance/leave', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: employee.id,
          departmentId: employee.departmentId,
          leaveType: leaveType.trim(),
          startDate,
          endDate,
          totalDays,
          reason: reason.trim(),
        }),
      })
    },
    onSuccess: () => {
      toast.success(t('leaveSubmitted'))
      setLeaveType('')
      setReason('')
      void qc.invalidateQueries({ queryKey: ['hr', 'self'] })
    },
    onError: (e) => toast.error(toUserFriendlyMessage(e) || t('actionFailed')),
  })

  const rows = leavesQuery.data?.list ?? []
  const totalDays = daysBetween(startDate, endDate)

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 自动带上「人事部」返回 chip(取 hrHub.title,与域入口页大标题恒等)。
    <FeaturePageShell
      title={tn('hrMyLeave')}
      description={t('myLeaveSubtitle')}
      icon={CalendarDays}
      domain="hr"
    >
      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('checkingAuth')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequiredLeave')} />
      ) : meQuery.isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : meQuery.error ? (
        <ErrorState
          message={t('leaveProfileLoadFailed')}
          hint={toUserFriendlyMessage(meQuery.error)}
          onRetry={() => void meQuery.refetch()}
          retryLabel={tc('retry')}
        />
      ) : !employee ? (
        // 未绑定:只展示待确认关联(HR 邀请 + 本人同意)或"联系 HR"提示
        <HrSelfLinkPanel />
      ) : (
        <>
          <Card>
            <CardContent className="space-y-3 p-3 min-[640px]:p-3">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-heading font-semibold">{employee.name}</span>
                <span className="text-label text-muted-foreground">{employee.employeeNo}</span>
                <span className="text-label text-muted-foreground">
                  · {employee.departmentName ?? '—'}
                </span>
              </div>
              <div className="grid gap-3 min-[640px]:grid-cols-3">
                <label className="space-y-1 text-body">
                  <span className="block text-label text-muted-foreground">
                    {t('leaveTypeLabel')}
                  </span>
                  <Input
                    className="w-full rounded-md border border-line-container bg-background px-2 py-1 text-body focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus h-auto"
                    placeholder={t('leaveTypePh')}
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value)}
                  />
                </label>
                <label className="space-y-1 text-body">
                  <span className="block text-label text-muted-foreground">{t('colStart')}</span>
                  <Input
                    className="w-full rounded-md border border-line-container bg-background px-2 py-1 text-body focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus h-auto"
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value)
                      if (e.target.value > endDate) setEndDate(e.target.value)
                    }}
                  />
                </label>
                <label className="space-y-1 text-body">
                  <span className="block text-label text-muted-foreground">{t('colEnd')}</span>
                  <Input
                    className="w-full rounded-md border border-line-container bg-background px-2 py-1 text-body focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus h-auto"
                    type="date"
                    min={startDate}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </label>
              </div>
              <label className="block space-y-1 text-body">
                <span className="block text-label text-muted-foreground">{t('colReason')}</span>
                <Textarea
                  className="min-h-[72px] w-full rounded-md border border-line-container bg-background px-2 py-1 text-body focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
                  placeholder={t('leaveReasonPh')}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-label text-muted-foreground">
                  {t('totalDaysLabel')}: {totalDays}
                </span>
                <Button size="sm" disabled={submit.isPending} onClick={() => submit.mutate()}>
                  {submit.isPending ? (
                    <Loading iconOnly size="md" className="mr-1 h-4 w-4" />
                  ) : (
                    <Send className="mr-1 h-4 w-4" />
                  )}
                  {t('submitLeave')}
                </Button>
              </div>
            </CardContent>
          </Card>

          <section className="space-y-2">
            <h2 className="text-label font-semibold text-muted-foreground">{t('myLeavesTitle')}</h2>
            {leavesQuery.isLoading ? (
              <div className="flex items-center justify-center py-6 text-muted-foreground">
                <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
                {t('loading')}
              </div>
            ) : leavesQuery.error ? (
              <ErrorState
                dense
                message={t('leaveLoadFailed')}
                hint={toUserFriendlyMessage(leavesQuery.error)}
                onRetry={() => void leavesQuery.refetch()}
                retryLabel={tc('retry')}
              />
            ) : rows.length === 0 ? (
              <div className="flex items-center justify-center rounded-lg py-6 text-body text-muted-foreground">
                {t('noData')}
              </div>
            ) : (
              <div className="table-shell">
                <table className="w-full text-body">
                  <thead className="bg-muted/50 text-label text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">{t('leaveTypeLabel')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('colStart')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('colEnd')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('totalDaysLabel')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('colReason')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('colStatus')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('colApproval')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className="even:bg-muted/30">
                        <td className="px-3 py-2">{r.leaveType}</td>
                        <td className="px-3 py-2">{r.startDate}</td>
                        <td className="px-3 py-2">{r.endDate}</td>
                        <td className="px-3 py-2">{r.totalDays}</td>
                        <td className="max-w-[240px] break-words px-3 py-2 align-top">
                          {r.reason}
                        </td>
                        <td className="px-3 py-2 align-top">
                          {t(STATUS_KEY[r.status as keyof typeof STATUS_KEY] ?? 'colStatus')}
                        </td>
                        <td className="px-3 py-2 align-top">
                          <LeaveApproval leaveId={r.id} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </FeaturePageShell>
  )
}
