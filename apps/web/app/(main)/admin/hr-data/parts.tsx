// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Calculator, Wallet } from 'lucide-react'

import { HasPermi } from '@/components/auth/HasPermi'
import { Button, Input } from '@ihui/ui-react'

import {
  IMPORT_RESOURCE,
  SETTLE_RESOURCE,
  PAYROLL_RESOURCE,
  IMPORT_PERM,
  PAYROLL_PERM,
} from './helpers'
import type {
  ImportBatchDetail,
  ImportRow,
  DailyBuildResult,
  MonthlyBuildResult,
  MonthlyRow,
  PayrollRow,
  PayrollBuildResult,
} from './types'
import { api } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'

export const inputCls =
  'rounded-md border border-line-container bg-background px-2 py-1 text-sm focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus'

/** Badge 在 page.tsx 里也有,这里需要独立一份(跨文件不复用内部组件) */
export function Badge({ tone, children }: { tone: string; children: React.ReactNode }) {
  const cls =
    tone === 'ok'
      ? 'bg-success/10 text-success'
      : tone === 'danger'
        ? 'bg-destructive/10 text-destructive'
        : tone === 'warn'
          ? 'bg-warning/10 text-warning'
          : 'bg-muted text-muted-foreground'
  return (
    <span className={`inline-flex rounded-md px-1.5 py-0.5 text-label font-medium ${cls}`}>
      {children}
    </span>
  )
}

// =============================================================================
// 批次详情 + 差异裁决
// =============================================================================

export function BatchDetail({
  t,
  batchId,
  onConfirm,
  confirming,
  onClose,
}: {
  t: ReturnType<typeof useTranslations>
  batchId: string
  onConfirm: () => void
  confirming: boolean
  onClose: () => void
}) {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['hr-data', 'batch', batchId],
    queryFn: () => api<ImportBatchDetail>(`${IMPORT_RESOURCE}/batches/${batchId}`),
  })

  const resolveMut = useMutation({
    mutationFn: (p: { rowId: string; resolution: 'adopt_import' | 'keep_system' }) =>
      api(`${IMPORT_RESOURCE}/rows/${p.rowId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ resolution: p.resolution }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr-data', 'batch', batchId] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const rows = data?.rows ?? []
  const unresolved = rows.filter((r) => r.matchStatus === 'conflict' && !r.resolved)

  const columns: Column<ImportRow>[] = [
    { key: 'rowNumber', title: t('colRow'), render: (r) => r.rowNumber },
    { key: 'employeeNo', title: t('colEmployeeNo'), render: (r) => r.employeeNo ?? '-' },
    {
      key: 'matchStatus',
      title: t('colMatchStatus'),
      render: (r) => {
        const tone =
          r.matchStatus === 'matched' ? 'ok' : r.matchStatus === 'conflict' ? 'danger' : 'warn'
        return (
          <>
            <Badge tone={tone}>{t(`row_${r.matchStatus}` as 'row_matched')}</Badge>
            {r.resolved && <span className="ml-1 text-label text-success">{t('resolved')}</span>}
          </>
        )
      },
    },
    {
      key: 'diff',
      title: t('colDiff'),
      render: (r) => {
        const diffs = r.diffDetail ?? []
        if (diffs.length === 0) return <span className="text-label">-</span>
        return (
          <ul className="space-y-0.5 text-label">
            {diffs.map((d, i) => (
              <li key={i}>
                <span className="text-muted-foreground">{d.field}:</span>{' '}
                <span className="text-destructive">{d.systemValue ?? t('emptyValue')}</span>
                {' → '}
                <span className="text-primary">{d.importValue ?? t('emptyValue')}</span>
              </li>
            ))}
          </ul>
        )
      },
    },
    {
      key: 'actions',
      title: t('colActions'),
      render: (r) =>
        r.matchStatus === 'conflict' && !r.resolved ? (
          <div className="flex gap-1">
            <Button
              variant="bare"
              size="auto"
              className="text-primary underline"
              disabled={resolveMut.isPending}
              onClick={() => resolveMut.mutate({ rowId: r.id, resolution: 'adopt_import' })}
            >
              {t('adoptImport')}
            </Button>
            <Button
              variant="bare"
              size="auto"
              className="text-muted-foreground underline"
              disabled={resolveMut.isPending}
              onClick={() => resolveMut.mutate({ rowId: r.id, resolution: 'keep_system' })}
            >
              {t('keepSystem')}
            </Button>
          </div>
        ) : (
          '-'
        ),
    },
  ]

  return (
    <div className="space-y-3 rounded-lg p-3">
      <div className="flex items-center justify-between">
        <h3 className="section-title">{t('detailTitle')}</h3>
        <Button
          variant="bare"
          size="auto"
          className="text-label text-muted-foreground underline"
          onClick={onClose}
        >
          {t('close')}
        </Button>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">{t('loading')}</p>
      ) : rows.length === 0 ? (
        <p className="text-muted-foreground">{t('noData')}</p>
      ) : (
        <>
          <p className="text-label text-muted-foreground">
            {t('rowSummary', {
              total: rows.length,
              conflict: rows.filter((r) => r.matchStatus === 'conflict').length,
              notFound: rows.filter((r) => r.matchStatus === 'not_found').length,
              duplicate: rows.filter((r) => r.matchStatus === 'duplicate').length,
            })}
          </p>

          <DataTable<ImportRow>
            columns={columns}
            data={rows}
            rowKey={(r) => r.id}
            loading={isLoading}
            emptyState={t('noData')}
            rowClassName="align-top even:bg-muted/30"
            maxHeight={384}
          />

          <div className="flex items-center gap-2 pt-2">
            <HasPermi code={IMPORT_PERM}>
              <Button size="sm" disabled={confirming || unresolved.length > 0} onClick={onConfirm}>
                {t('confirmWrite')}
              </Button>
            </HasPermi>
            {unresolved.length > 0 && (
              <span className="text-label text-destructive">
                {t('unresolvedHint', { count: unresolved.length })}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  )
}

// =============================================================================
// 结算
// =============================================================================

export function SettleTab({
  t,
  periodMonth,
}: {
  t: ReturnType<typeof useTranslations>
  periodMonth: string
}) {
  const qc = useQueryClient()

  const dailyMut = useMutation({
    mutationFn: () =>
      api<DailyBuildResult>(`${SETTLE_RESOURCE}/daily`, {
        method: 'POST',
        body: JSON.stringify({ periodMonth }),
      }),
    onSuccess: (d) => {
      toast.success(t('dailyDone', { days: d.employeeDays, inserted: d.inserted }))
      qc.invalidateQueries({ queryKey: ['hr-data', 'monthly'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const monthlyMut = useMutation({
    mutationFn: () =>
      api<MonthlyBuildResult>(`${SETTLE_RESOURCE}/monthly`, {
        method: 'POST',
        body: JSON.stringify({ periodMonth }),
      }),
    onSuccess: (d) => {
      toast.success(t('monthlyDone', { employees: d.employees, inserted: d.inserted }))
      qc.invalidateQueries({ queryKey: ['hr-data', 'monthly'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const monthlyQuery = useQuery({
    queryKey: ['hr-data', 'monthly', periodMonth],
    queryFn: () =>
      api<{ rows: MonthlyRow[] }>(`${SETTLE_RESOURCE}/monthly?periodMonth=${periodMonth}`),
  })
  const rows = monthlyQuery.data?.rows ?? []

  const columns: Column<MonthlyRow>[] = [
    { key: 'employeeNo', title: t('colEmployeeNo'), render: (r) => r.employeeNo ?? '-' },
    { key: 'employeeName', title: t('colName'), render: (r) => r.employeeName ?? '-' },
    { key: 'scheduledDays', title: t('colScheduledDays'), render: (r) => r.scheduledDays },
    { key: 'actualDays', title: t('colActualDays'), render: (r) => r.actualDays },
    { key: 'lateCount', title: t('colLate'), render: (r) => r.lateCount },
    { key: 'earlyCount', title: t('colEarly'), render: (r) => r.earlyCount },
    { key: 'absentDays', title: t('colAbsent'), render: (r) => r.absentDays },
    { key: 'otHours', title: t('colOtHours'), render: (r) => r.otHours },
    {
      key: 'signed',
      title: t('colSigned'),
      render: (r) =>
        r.signed ? (
          <Badge tone="ok">{t('yes')}</Badge>
        ) : (
          <span className="text-muted-foreground">-</span>
        ),
    },
  ]

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <HasPermi code={IMPORT_PERM}>
          <Button size="sm" disabled={dailyMut.isPending} onClick={() => dailyMut.mutate()}>
            <Calculator className="h-4 w-4" />
            {t('buildDaily')}
          </Button>
        </HasPermi>
        <HasPermi code={IMPORT_PERM}>
          <Button
            size="sm"
            variant="outline"
            disabled={monthlyMut.isPending}
            onClick={() => monthlyMut.mutate()}
          >
            {t('buildMonthly')}
          </Button>
        </HasPermi>
      </div>
      <p className="text-label text-muted-foreground">{t('settleHint')}</p>

      <DataTable<MonthlyRow>
        columns={columns}
        data={rows}
        rowKey={(r) => r.id}
        loading={monthlyQuery.isLoading}
        emptyState={t('noMonthly')}
        rowClassName="even:bg-muted/30"
      />
    </section>
  )
}

// =============================================================================
// 薪资
// =============================================================================

export function PayrollTab({
  t,
  periodMonth,
}: {
  t: ReturnType<typeof useTranslations>
  periodMonth: string
}) {
  const qc = useQueryClient()
  const [region, setRegion] = React.useState('')

  const calcMut = useMutation({
    mutationFn: () =>
      api<PayrollBuildResult>(`${PAYROLL_RESOURCE}/calculate`, {
        method: 'POST',
        body: JSON.stringify({
          periodMonth,
          regionName: region || undefined,
        }),
      }),
    onSuccess: (d) => {
      toast.success(
        t('calcDone', {
          employees: d.employees,
          gross: d.totalGross.toFixed(2),
          net: d.totalNet.toFixed(2),
        }),
      )
      qc.invalidateQueries({ queryKey: ['hr-data', 'payroll'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const itemsQuery = useQuery({
    queryKey: ['hr-data', 'payroll', periodMonth],
    queryFn: () =>
      api<{ rows: PayrollRow[]; totalGross: number; totalNet: number }>(
        `${PAYROLL_RESOURCE}/items?periodMonth=${periodMonth}`,
      ),
  })
  const rows = itemsQuery.data?.rows ?? []

  const columns: Column<PayrollRow>[] = [
    { key: 'employeeNo', title: t('colEmployeeNo'), render: (r) => r.employeeNo ?? '-' },
    { key: 'employeeName', title: t('colName'), render: (r) => r.employeeName ?? '-' },
    { key: 'grossPay', title: t('colGrossPay'), render: (r) => r.grossPay },
    { key: 'otAmount', title: t('colOtAmount'), render: (r) => r.otAmount },
    {
      key: 'attendanceDeduction',
      title: t('colAbsenceDeduction'),
      render: (r) => (
        <span className="text-destructive">
          {Number(r.attendanceDeduction) > 0 ? `-${r.attendanceDeduction}` : '0.00'}
        </span>
      ),
    },
    {
      key: 'insurance',
      title: t('colInsurance'),
      render: (r) => (Number(r.insurancePersonal) + Number(r.housingFundPersonal)).toFixed(2),
    },
    { key: 'incomeTax', title: t('colTax'), render: (r) => r.incomeTax },
    {
      key: 'netPay',
      title: t('colNetPay'),
      render: (r) => <span className="font-medium text-success">{r.netPay}</span>,
    },
    {
      key: 'note',
      title: t('colNote'),
      render: (r) => (
        <span className="text-label text-warning">
          {r.breakdown?.warnings?.length ? r.breakdown.warnings[0] : '-'}
        </span>
      ),
    },
  ]

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-body">
          {t('region')}
          <Input
            className={`${inputCls} h-auto w-auto`}
            value={region}
            placeholder={t('regionPlaceholder')}
            onChange={(e) => setRegion(e.target.value)}
          />
        </label>
        <HasPermi code={PAYROLL_PERM}>
          <Button size="sm" disabled={calcMut.isPending} onClick={() => calcMut.mutate()}>
            <Wallet className="h-4 w-4" />
            {t('calculate')}
          </Button>
        </HasPermi>
      </div>
      <p className="text-label text-muted-foreground">{t('payrollHint')}</p>

      {itemsQuery.isLoading ? (
        <p className="text-muted-foreground">{t('loading')}</p>
      ) : rows.length === 0 ? (
        <p className="text-muted-foreground">{t('noPayroll')}</p>
      ) : (
        <>
          <div className="flex gap-4 text-body">
            <span>
              {t('totalGross')}:{' '}
              <strong className="text-foreground">
                {(itemsQuery.data?.totalGross ?? 0).toFixed(2)}
              </strong>
            </span>
            <span>
              {t('totalNet')}:{' '}
              <strong className="text-success">
                {(itemsQuery.data?.totalNet ?? 0).toFixed(2)}
              </strong>
            </span>
          </div>
          <DataTable<PayrollRow>
            columns={columns}
            data={rows}
            rowKey={(_, i) => String(i)}
            emptyState={t('noPayroll')}
            rowClassName="even:bg-muted/30"
          />
        </>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
