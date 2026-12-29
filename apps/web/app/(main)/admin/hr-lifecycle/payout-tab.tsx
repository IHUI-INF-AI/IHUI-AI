// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Plus, FileDown } from 'lucide-react'

import { Input, Button } from '@ihui/ui-react'
import { rowsOf } from '@/lib/api-rows'
import {
  api,
  PAYOUT_RESOURCE,
  fmtMoney,
  currentMonth,
  type PayoutBatch,
  type PayoutExport,
  type BankCoverage,
  type PayoutSummary,
} from './types'
import { Card, Empty, Badge, field, btnGhost, downloadText, makeHrlInvalidator } from './ui'
import { DataTable, type Column } from '@/components/data/DataTable'

export function PayoutTab() {
  const t = useTranslations('hrLifecycle')
  const qc = useQueryClient()
  const [periodMonth, setPeriodMonth] = React.useState(currentMonth())
  const [exported, setExported] = React.useState<PayoutExport | null>(null)

  const batchesQ = useQuery({
    queryKey: ['hrl', 'payout', periodMonth],
    queryFn: () =>
      api<unknown>(`${PAYOUT_RESOURCE}/batches${periodMonth ? `?periodMonth=${periodMonth}` : ''}`),
  })
  const coverQ = useQuery({
    queryKey: ['hrl', 'coverage', periodMonth],
    queryFn: () => api<BankCoverage>(`${PAYOUT_RESOURCE}/bank-coverage?periodMonth=${periodMonth}`),
  })
  const batches = rowsOf<PayoutBatch>(batchesQ.data)
  const cover = coverQ.data
  const summaryQ = useQuery({
    queryKey: ['hrl', 'payout-summary', periodMonth],
    enabled: Boolean(periodMonth),
    queryFn: () => api<PayoutSummary>(`${PAYOUT_RESOURCE}/summary?periodMonth=${periodMonth}`),
  })
  const summary = summaryQ.data
  const invalidate = makeHrlInvalidator(qc)

  // ---------- 工资条(2026-11-23 补):生成 → 推送 → 员工签收 ----------
  interface HrPayslip {
    id: string
    periodMonth: string
    employeeId: string
    status: string
    snapshot: Record<string, unknown> | null
    pushedAt: string | null
    acknowledgedAt: string | null
    ackChannel: string | null
  }
  const slipName = (s: HrPayslip) => {
    const snap = s.snapshot ?? {}
    const name = snap.name ?? snap.employeeName
    const no = snap.employeeNo
    return typeof name === 'string'
      ? `${no ? `${String(no)} ` : ''}${name}`
      : s.employeeId.slice(0, 8)
  }
  const slipNet = (s: HrPayslip) => {
    const snap = s.snapshot ?? {}
    const v = snap.netPay ?? snap.net ?? snap.takeHome ?? snap.totalAmount
    return v === undefined || v === null ? '-' : fmtMoney(v as string | number)
  }

  const slipsQ = useQuery({
    queryKey: ['hrl', 'payslips', periodMonth],
    queryFn: () => api<unknown>(`${PAYOUT_RESOURCE}/payslips?periodMonth=${periodMonth}`),
    enabled: !!periodMonth,
  })
  const slips = rowsOf<HrPayslip>(slipsQ.data)

  const generateSlips = useMutation({
    mutationFn: () =>
      api(`${PAYOUT_RESOURCE}/payslips/generate`, {
        method: 'POST',
        body: JSON.stringify({ periodMonth }),
      }),
    onSuccess: () => {
      toast.success(t('slipsGenerated'))
      qc.invalidateQueries({ queryKey: ['hrl', 'payslips', periodMonth] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const pushSlips = useMutation({
    mutationFn: () =>
      api(`${PAYOUT_RESOURCE}/payslips/push`, {
        method: 'POST',
        body: JSON.stringify({ periodMonth, channel: 'inapp' }),
      }),
    onSuccess: () => {
      toast.success(t('slipsPushed'))
      qc.invalidateQueries({ queryKey: ['hrl', 'payslips', periodMonth] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const ackSlip = useMutation({
    mutationFn: (id: string) =>
      api(`${PAYOUT_RESOURCE}/payslips/${id}/acknowledge`, {
        method: 'POST',
        body: JSON.stringify({ channel: 'inapp' }),
      }),
    onSuccess: () => {
      toast.success(t('slipAcknowledged'))
      qc.invalidateQueries({ queryKey: ['hrl', 'payslips', periodMonth] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const build = useMutation({
    mutationFn: () =>
      api(`${PAYOUT_RESOURCE}/batches`, { method: 'POST', body: JSON.stringify({ periodMonth }) }),
    onSuccess: () => {
      toast.success(t('done'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const exportFile = useMutation({
    mutationFn: (id: string) =>
      api<PayoutExport>(`${PAYOUT_RESOURCE}/batches/${id}/export`, { method: 'POST' }),
    onSuccess: (data) => {
      setExported(data)
      toast.success(t('exported'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const mark = useMutation({
    mutationFn: (input: { id: string; to: 'submit' | 'paid' }) =>
      api(`${PAYOUT_RESOURCE}/batches/${input.id}/${input.to}`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(t('done'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const batchColumns: Column<PayoutBatch>[] = [
    { key: 'periodMonth', title: t('periodMonth'), render: (b) => b.periodMonth },
    {
      key: 'headCount',
      title: t('headCount'),
      align: 'right',
      render: (b) => <span className="tabular-nums">{b.headCount}</span>,
    },
    {
      key: 'totalAmount',
      title: t('totalAmount'),
      align: 'right',
      render: (b) => <span className="tabular-nums">{fmtMoney(b.totalAmount)}</span>,
    },
    {
      key: 'fileHash',
      title: t('fileHash'),
      render: (b) => (
        <span className="font-mono text-size-badge">{b.fileHash?.slice(0, 12) ?? '-'}</span>
      ),
    },
    { key: 'status', title: t('status'), render: (b) => <Badge status={b.status} /> },
    {
      key: 'actions',
      title: t('actions'),
      render: (b) => (
        <div className="flex flex-wrap gap-0.5">
          {b.status !== 'paid' && (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              disabled={exportFile.isPending}
              onClick={() => exportFile.mutate(b.id)}
            >
              <FileDown className="h-3 w-3" />
              {t('exportFile')}
            </Button>
          )}
          {b.status === 'exported' && (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              onClick={() => mark.mutate({ id: b.id, to: 'submit' })}
            >
              {t('markSubmitted')}
            </Button>
          )}
          {b.status === 'submitted' && (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              onClick={() => mark.mutate({ id: b.id, to: 'paid' })}
            >
              {t('markPaid')}
            </Button>
          )}
        </div>
      ),
    },
  ]

  const slipColumns: Column<HrPayslip>[] = [
    { key: 'name', title: t('employeeName'), render: (s) => slipName(s) },
    { key: 'periodMonth', title: t('periodMonth'), render: (s) => s.periodMonth },
    {
      key: 'netPay',
      title: t('netPay'),
      align: 'right',
      render: (s) => <span className="tabular-nums">{slipNet(s)}</span>,
    },
    { key: 'status', title: t('status'), render: (s) => <Badge status={s.status} /> },
    { key: 'acknowledgedAt', title: t('acknowledgedAt'), render: (s) => s.acknowledgedAt ?? '-' },
    {
      key: 'actions',
      title: t('actions'),
      render: (s) =>
        s.status !== 'acknowledged' ? (
          <Button
            variant="bare"
            size="auto"
            className={btnGhost}
            disabled={ackSlip.isPending}
            onClick={() => ackSlip.mutate(s.id)}
          >
            {t('acknowledge')}
          </Button>
        ) : null,
    },
  ]

  const missingColumns: Column<{ employeeNo: string; name: string }>[] = [
    { key: 'employeeNo', title: t('employeeNo'), render: (m) => m.employeeNo },
    { key: 'name', title: t('employeeName'), render: (m) => m.name },
  ]

  return (
    <div className="space-y-3">
      <Card
        title={t('payoutSummaryTitle')}
        actions={
          summary ? (
            <span className="text-size-caption text-muted-foreground">{summary.periodMonth}</span>
          ) : null
        }
      >
        {!summary ? (
          <Empty text={t('loading')} />
        ) : (
          <div className="font-[weight:inherit] flex flex-wrap gap-4 text-label tabular-nums">
            <span>
              {t('payoutLatestBatch')}:{' '}
              {summary.batch ? <Badge status={summary.batch.status} /> : t('noneBatch')}
            </span>
            {summary.batch && (
              <>
                <span>
                  {t('headCount')}: <b>{summary.batch.headCount}</b>
                </span>
                <span>
                  {t('totalAmount')}: <b>{fmtMoney(summary.batch.totalAmount)}</b>
                </span>
                <span className={summary.batch.missing > 0 ? 'text-warning' : 'text-success'}>
                  {t('missingCards')}: <b>{summary.batch.missing}</b>
                </span>
              </>
            )}
            <span>
              {t('batchCount')}: {summary.batches}
            </span>
            <span>
              {t('slipTotal')}: {summary.slips.total}
            </span>
            <span>
              {t('generated')}: {summary.slips.generated}
            </span>
            <span>
              {t('pushed')}: {summary.slips.pushed}
            </span>
            <span className="text-success">
              {t('acknowledged')}: {summary.slips.acknowledged}
            </span>
          </div>
        )}
      </Card>

      <Card
        title={t('payoutTitle')}
        actions={
          <div className="flex items-end gap-1">
            <Input
              className={`${field} w-32 h-auto`}
              placeholder={t('periodMonth')}
              value={periodMonth}
              onChange={(e) => setPeriodMonth(e.target.value)}
            />
            <Button
              size="sm"
              disabled={!periodMonth || build.isPending}
              onClick={() => build.mutate()}
            >
              <Plus className="h-3.5 w-3.5" />
              {t('buildBatch')}
            </Button>
          </div>
        }
      >
        <DataTable<PayoutBatch>
          columns={batchColumns}
          data={batches}
          rowKey={(b) => b.id}
          loading={batchesQ.isLoading}
          emptyState={<Empty text={t('noBatches')} />}
          rowClassName="even:bg-muted/30"
        />
      </Card>

      {exported && (
        <Card title={t('exportResult')}>
          <p className="font-[weight:inherit] text-label text-muted-foreground">
            {exported.fileName} · {t('headCount')} {exported.rows} ·{' '}
            {fmtMoney(exported.totalAmount)} · sha256 {exported.fileHash.slice(0, 12)}
          </p>
          <div className="mt-2 flex gap-2">
            <Button
              size="sm"
              onClick={() => downloadText(exported.fileName, exported.content, true)}
            >
              <FileDown className="h-3.5 w-3.5" />
              {t('downloadCsv')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setExported(null)}>
              {t('close')}
            </Button>
          </div>
        </Card>
      )}

      <Card
        title={t('payslipsTitle')}
        actions={
          <div className="flex items-center gap-1">
            <span className="text-size-caption text-muted-foreground">{slips.length}</span>
            <Button
              size="sm"
              variant="outline"
              disabled={!periodMonth || generateSlips.isPending}
              onClick={() => generateSlips.mutate()}
            >
              <Plus className="h-3.5 w-3.5" />
              {t('generateSlips')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!periodMonth || pushSlips.isPending}
              onClick={() => pushSlips.mutate()}
            >
              {t('pushSlips')}
            </Button>
          </div>
        }
      >
        <DataTable<HrPayslip>
          columns={slipColumns}
          data={slips}
          rowKey={(s) => s.id}
          loading={slipsQ.isLoading}
          emptyState={<Empty text={t('noPayslips')} />}
          rowClassName="even:bg-muted/30"
          maxHeight={256}
        />
      </Card>

      <Card title={t('coverageTitle')}>
        {!cover ? (
          <Empty text={t('loading')} />
        ) : (
          <div className="font-[weight:inherit] space-y-1 text-label">
            <p className="text-muted-foreground">
              {t('coverageHint', {
                total: Number(cover.total ?? 0),
                withAccount: Number(cover.covered ?? 0),
                missing: Number(cover.missing ?? 0),
              })}
            </p>
            {(cover.missingList ?? []).length > 0 && (
              <DataTable<{ employeeNo: string; name: string }>
                columns={missingColumns}
                data={cover.missingList ?? []}
                rowKey={(m) => m.employeeNo}
                rowClassName="even:bg-muted/30"
              />
            )}
          </div>
        )}
      </Card>
    </div>
  )
}

/** 文本落盘(BOM 由后端已带,这里只在需要时补) */
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
