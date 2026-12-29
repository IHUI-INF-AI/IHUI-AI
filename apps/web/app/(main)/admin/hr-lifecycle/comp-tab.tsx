// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'

import { Button, NativeSelect, Input } from '@ihui/ui-react'
import { api, rowsOf, todayStr } from './types'
import { Card, Empty, Badge, field } from './ui'
import { DataTable, type Column } from '@/components/data/DataTable'

/**
 * 人事补口页(2026-11-24):排班 / 社保增减员 / 年终奖 / 经济补偿 / 算薪复核。
 * 全部走 /api/hr-shift 与 /api/hr-comp;缺事实时后端点名缺项,前端不塞默认值。
 */

type Row = Record<string, unknown>
const SHIFT = '/api/hr-shift'
const COMP = '/api/hr-comp'

function Money({ v }: { v: unknown }) {
  return <b>{v === null || v === undefined || v === '' ? '-' : String(v)}</b>
}

type ShiftCell = { key: string } & Record<string, unknown>

function calendarToRows(calendar: Row[]): ShiftCell[] {
  const out: ShiftCell[] = []
  for (const e of calendar.slice(0, 40)) {
    for (const d of (e.days as Row[]) ?? []) {
      out.push({
        key: `${String(e.employeeId)}-${String(d.date)}`,
        employeeName: e.employeeName,
        date: d.date,
        shiftName: d.shiftName,
        startTime: d.startTime,
        endTime: d.endTime,
      })
    }
  }
  return out
}

export function CompTab() {
  const t = useTranslations('admin.hrLifecycleComp')
  const qc = useQueryClient()
  const [employeeId, setEmployeeId] = React.useState('')
  const [month, setMonth] = React.useState(new Date().toISOString().slice(0, 7))
  const [shiftId, setShiftId] = React.useState('')
  const [workDate, setWorkDate] = React.useState(todayStr())
  const [bonus, setBonus] = React.useState('')
  const [lastBonus, setLastBonus] = React.useState<Row | null>(null)
  const [hireDate, setHireDate] = React.useState('')
  const [lastWorkDate, setLastWorkDate] = React.useState('')
  const [avgWage, setAvgWage] = React.useState('')
  const [localWage, setLocalWage] = React.useState('')
  const [lastSeverance, setLastSeverance] = React.useState<Row | null>(null)
  const [refRow, setRefRow] = React.useState('')
  const [platformRef, setPlatformRef] = React.useState('')
  const [note, setNote] = React.useState('')

  const employeesQ = useQuery({
    queryKey: ['hr', 'employees'],
    queryFn: () => api<unknown>('/api/hr-attendance/employees'),
  })
  const shiftsQ = useQuery({
    queryKey: ['hr', 'shifts'],
    queryFn: () => api<unknown>(`${SHIFT}/shifts`),
  })
  const calendarQ = useQuery({
    queryKey: ['hr', 'calendar', month],
    queryFn: () => api<unknown>(`${SHIFT}/calendar?month=${month}`),
  })
  const socialQ = useQuery({
    queryKey: ['hr', 'social', month],
    queryFn: () => api<unknown>(`${SHIFT}/social-changes?effectiveMonth=${month}`),
  })
  const periodsQ = useQuery({
    queryKey: ['hr', 'periods'],
    queryFn: () => api<unknown>('/api/hr-payroll/periods'),
  })

  const employees = rowsOf(employeesQ.data)
  const shifts = rowsOf(shiftsQ.data)
  const calendar = (calendarQ.data as { employees?: Row[] })?.employees ?? []
  const social = rowsOf(socialQ.data)
  const periods = rowsOf(periodsQ.data)

  const assignMut = useMutation({
    mutationFn: () =>
      api(`${SHIFT}/assignments`, {
        method: 'POST',
        body: JSON.stringify({ employeeId, shiftId, workDates: [workDate] }),
      }),
    onSuccess: () => {
      toast.success(t('toastAssigned'))
      qc.invalidateQueries({ queryKey: ['hr', 'calendar'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const socialSubmitMut = useMutation({
    mutationFn: () =>
      api(`${SHIFT}/social-changes/${refRow}/submit`, {
        method: 'POST',
        body: JSON.stringify({ platformRef }),
      }),
    onSuccess: () => {
      toast.success(t('toastSocial'))
      setPlatformRef('')
      qc.invalidateQueries({ queryKey: ['hr', 'social'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const bonusMut = useMutation({
    mutationFn: () =>
      api<Row>(`${COMP}/bonus-payments`, {
        method: 'POST',
        body: JSON.stringify({
          employeeId,
          periodMonth: month,
          bonusAmount: Number(bonus),
        }),
      }),
    onSuccess: (r) => {
      setLastBonus(r)
      toast.success(t('toastBonus'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const severanceMut = useMutation({
    mutationFn: () =>
      api<{ record: Row; calc: Row }>(`${COMP}/severance-records`, {
        method: 'POST',
        body: JSON.stringify({
          employeeId,
          hireDate,
          lastWorkDate,
          monthlyAvgWage: Number(avgWage),
          localAvgMonthlyWage: Number(localWage),
        }),
      }),
    onSuccess: (r) => {
      setLastSeverance(r.calc)
      toast.success(t('toastSeverance'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const reviewMut = useMutation({
    mutationFn: (p: { periodMonth: string; decision: 'approve' | 'reject' }) =>
      api(`${COMP}/payroll/review`, {
        method: 'POST',
        body: JSON.stringify({ ...p, note: note || undefined }),
      }),
    onSuccess: () => {
      toast.success(t('toastReviewed'))
      qc.invalidateQueries({ queryKey: ['hr', 'periods'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const submitMut = useMutation({
    mutationFn: (periodMonth: string) =>
      api(`${COMP}/payroll/submit`, { method: 'POST', body: JSON.stringify({ periodMonth }) }),
    onSuccess: () => {
      toast.success(t('toastSubmitted'))
      qc.invalidateQueries({ queryKey: ['hr', 'periods'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const shiftRows = calendarToRows(calendar)
  const shiftColumns: Column<ShiftCell>[] = [
    { key: 'employeeName', title: t('colEmployee'), render: (r) => String(r.employeeName) },
    { key: 'date', title: t('colDate'), render: (r) => String(r.date) },
    { key: 'shiftName', title: t('colShift'), render: (r) => String(r.shiftName) },
    {
      key: 'range',
      title: t('colTime'),
      render: (r) => `${String(r.startTime)}-${String(r.endTime)}`,
    },
  ]

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          className={field}
          value={employeeId}
          onChange={(e) => setEmployeeId(e.target.value)}
        >
          <option value="">{t('selectEmployee')}</option>
          {employees.map((e) => (
            <option key={String(e.id)} value={String(e.id)}>
              {t('employeeOption', { name: String(e.name), no: String(e.employeeNo) })}
            </option>
          ))}
        </NativeSelect>
        <Input
          className={`${field} h-auto w-auto`}
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          placeholder="YYYY-MM"
        />
      </div>

      <Card title={t('shiftCard')}>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <NativeSelect
            className={field}
            value={shiftId}
            onChange={(e) => setShiftId(e.target.value)}
          >
            <option value="">{t('selectShift')}</option>
            {shifts.map((s) => (
              <option key={String(s.id)} value={String(s.id)}>
                {String(s.name)} {String(s.startTime)}-{String(s.endTime)}
              </option>
            ))}
          </NativeSelect>
          <Input
            className={`${field} h-auto w-auto`}
            value={workDate}
            onChange={(e) => setWorkDate(e.target.value)}
          />
          <Button
            size="sm"
            disabled={!employeeId || !shiftId || assignMut.isPending}
            onClick={() => assignMut.mutate()}
          >
            {t('assign')}
          </Button>
        </div>
        <DataTable<ShiftCell>
          columns={shiftColumns}
          data={shiftRows}
          rowKey={(r) => r.key}
          loading={calendarQ.isLoading}
          emptyState={<Empty text={t('noShifts')} />}
          rowClassName="even:bg-muted/30"
        />
      </Card>

      <Card title={t('socialCard')}>
        {social.length === 0 ? (
          <Empty text={t('noSocial')} />
        ) : (
          <div className="space-y-2">
            {social.slice(0, 15).map((c) => (
              <div
                key={String(c.id)}
                className="font-[weight:inherit] flex flex-wrap items-center gap-2 text-label"
              >
                <span>{String(c.changeType)}</span>
                <span className="text-muted-foreground">{String(c.effectiveMonth)}</span>
                <Badge status={String(c.status)} />
                <Button
                  variant="bare"
                  size="auto"
                  className="text-size-caption underline"
                  onClick={() => setRefRow(String(c.id))}
                >
                  {t('selectForBackfill')}
                </Button>
              </div>
            ))}
            {refRow && (
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  className={`${field} h-auto w-auto`}
                  placeholder={t('platformRefPlaceholder')}
                  value={platformRef}
                  onChange={(e) => setPlatformRef(e.target.value)}
                />
                <Button
                  size="sm"
                  disabled={!platformRef.trim() || socialSubmitMut.isPending}
                  onClick={() => socialSubmitMut.mutate()}
                >
                  {t('markReported')}
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>

      <Card title={t('bonusCard')}>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('bonusPlaceholder')}
            value={bonus}
            onChange={(e) => setBonus(e.target.value)}
          />
          <Button
            size="sm"
            disabled={!employeeId || !bonus || bonusMut.isPending}
            onClick={() => bonusMut.mutate()}
          >
            {t('registerBonus')}
          </Button>
        </div>
        {lastBonus && (
          <p className="font-[weight:inherit] mt-2 text-label">
            {t('bonusTaxLabel')} <Money v={lastBonus.taxAmount} /> / {t('bonusNetLabel')}{' '}
            <Money v={lastBonus.netAmount} />
            {t('bonusRate', { rate: String((lastBonus.calcDetail as Row)?.rate ?? '-') })}
          </p>
        )}
      </Card>

      <Card title={t('severanceCard')}>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('hireDatePlaceholder')}
            value={hireDate}
            onChange={(e) => setHireDate(e.target.value)}
          />
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('lastWorkDatePlaceholder')}
            value={lastWorkDate}
            onChange={(e) => setLastWorkDate(e.target.value)}
          />
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('avgWagePlaceholder')}
            value={avgWage}
            onChange={(e) => setAvgWage(e.target.value)}
          />
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('localWagePlaceholder')}
            value={localWage}
            onChange={(e) => setLocalWage(e.target.value)}
          />
          <Button
            size="sm"
            disabled={
              !employeeId ||
              !hireDate ||
              !lastWorkDate ||
              !avgWage ||
              !localWage ||
              severanceMut.isPending
            }
            onClick={() => severanceMut.mutate()}
          >
            {t('runSeverance')}
          </Button>
        </div>
        {lastSeverance && (
          <p className="font-[weight:inherit] text-label">
            {t('severanceCompLabel')} <Money v={lastSeverance.compensationAmount} /> /{' '}
            {t('severanceExemptLabel')} <Money v={lastSeverance.exemptAmount} /> /{' '}
            {t('severanceTaxLabel')} <Money v={lastSeverance.taxAmount} /> /{t('severanceNetLabel')}{' '}
            <Money v={lastSeverance.netAmount} />
          </p>
        )}
      </Card>

      <Card title={t('reviewCard')}>
        <Input
          className={`${field} h-auto w-auto`}
          placeholder={t('notePlaceholder')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        {periods.length === 0 ? (
          <Empty text={t('noPeriods')} />
        ) : (
          <ul className="mt-2 space-y-1">
            {periods.slice(0, 12).map((p) => (
              <li
                key={String(p.periodMonth)}
                className="font-[weight:inherit] flex flex-wrap items-center gap-2 text-label"
              >
                <span className="font-mono">{String(p.periodMonth)}</span>
                <Badge status={String(p.status)} />
                {String(p.status) === 'calculated' && (
                  <>
                    <Button
                      variant="bare"
                      size="auto"
                      className="text-size-caption underline"
                      onClick={() => submitMut.mutate(String(p.periodMonth))}
                    >
                      {t('submitReview')}
                    </Button>
                    <Button
                      variant="bare"
                      size="auto"
                      className="text-size-caption text-success underline"
                      onClick={() =>
                        reviewMut.mutate({
                          periodMonth: String(p.periodMonth),
                          decision: 'approve',
                        })
                      }
                    >
                      {t('approve')}
                    </Button>
                    <Button
                      variant="bare"
                      size="auto"
                      className="text-size-caption text-destructive underline"
                      onClick={() =>
                        reviewMut.mutate({ periodMonth: String(p.periodMonth), decision: 'reject' })
                      }
                    >
                      {t('reject')}
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
