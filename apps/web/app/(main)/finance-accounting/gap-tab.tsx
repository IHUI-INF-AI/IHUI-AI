// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { RefreshCw, Upload, CalendarCheck2 } from 'lucide-react'

import { Input, Button, buttonVariants, NativeSelect } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { api, FIN_RESOURCE, type FinLedger } from './types'
import { Card, Empty, field } from './tabs'
import { DataTable, type Column } from '@/components/data/DataTable'

/**
 * 财务补口页(2026-11-24):账簿四报表 / 年结 / 凭证附件 / 申报取数。
 * 此前这些能力只有后端路由,会计在页面上无处可点。
 */

type Row = Record<string, unknown>

function num(v: unknown): string {
  return v === null || v === undefined || v === '' ? '-' : String(v)
}

function SimpleTable({
  rows,
  cols,
  emptyText,
}: {
  rows: Row[]
  cols: Array<[string, string]>
  emptyText: string
}) {
  const columns: Column<Row>[] = cols.map(([k, label]) => ({
    key: k,
    title: label,
    render: (r) => num(r[k]),
  }))
  return (
    <DataTable<Row>
      columns={columns}
      data={rows.slice(0, 60)}
      rowKey={(r, i) => String(r.id ?? i)}
      emptyState={emptyText}
      rowClassName="even:bg-muted-soft"
    />
  )
}

export function GapTab({ ledgers }: { ledgers: FinLedger[] }) {
  const t = useTranslations('finGap')
  const qc = useQueryClient()
  const [ledgerId, setLedgerId] = React.useState('')
  const [period, setPeriod] = React.useState('')
  const ledger = ledgers.find((l) => l.id === ledgerId)
  const p = period || ledger?.currentPeriod || ''
  const [view, setView] = React.useState<'detail' | 'general' | 'journal'>('detail')
  const [voucherId, setVoucherId] = React.useState('')

  const q = useQuery({
    queryKey: ['fin', 'gap', view, ledgerId, p],
    queryFn: () =>
      api<unknown>(
        `${FIN_RESOURCE}/ledgers/${ledgerId}/${view === 'detail' ? 'detail-ledger' : view === 'general' ? 'general-ledger' : 'journal'}?period=${p}&limit=100`,
      ),
    enabled: !!ledgerId && !!p,
  })
  const cashQ = useQuery({
    queryKey: ['fin', 'cashflow', ledgerId, p],
    queryFn: () =>
      api<{ rows?: Row[]; netChange?: string; reconciled?: boolean; warnings?: string[] }>(
        `${FIN_RESOURCE}/ledgers/${ledgerId}/cash-flow?period=${p}`,
      ),
    enabled: !!ledgerId && !!p,
  })
  const vouchersQ = useQuery({
    queryKey: ['fin', 'gap-vouchers', ledgerId],
    queryFn: () => api<unknown>(`${FIN_RESOURCE}/ledgers/${ledgerId}/vouchers?limit=100`),
    enabled: !!ledgerId,
  })
  const attQ = useQuery({
    queryKey: ['fin', 'attachments', voucherId],
    queryFn: () => api<unknown>(`${FIN_RESOURCE}/vouchers/${voucherId}/attachments`),
    enabled: !!voucherId,
  })

  const rows = Array.isArray(q.data)
    ? (q.data as Row[])
    : ((q.data as { rows?: Row[] })?.rows ?? [])
  const vouchers = (vouchersQ.data as { rows?: Row[] })?.rows ?? []
  const attachments = (attQ.data as { rows?: Row[] })?.rows ?? []

  const yearEndMut = useMutation({
    mutationFn: () =>
      api(`${FIN_RESOURCE}/year-end`, {
        method: 'POST',
        body: JSON.stringify({ year: Number(p.slice(0, 4)) }),
      }),
    onSuccess: () => {
      toast.success(t('yearEndDone'))
      qc.invalidateQueries({ queryKey: ['fin'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const uploadMut = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData()
      form.append('file', file)
      const up = await api<{
        id: string
        name: string
        size: number
        mimeType: string
        path: string
      }>('/api/files/upload/form', { method: 'POST', body: form })
      return api(`${FIN_RESOURCE}/vouchers/${voucherId}/attachments`, {
        method: 'POST',
        body: JSON.stringify({
          fileId: up.id,
          name: up.name,
          url: up.path,
          size: up.size,
          mimeType: up.mimeType,
        }),
      })
    },
    onSuccess: () => {
      toast.success(t('attached'))
      qc.invalidateQueries({ queryKey: ['fin', 'attachments', voucherId] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deriveMut = useMutation({
    mutationFn: (taskId: string) =>
      api(`${FIN_RESOURCE}/filing-tasks/${taskId}/derive`, { method: 'POST', body: '{}' }),
    onSuccess: () => {
      toast.success(t('derived'))
      qc.invalidateQueries({ queryKey: ['fin', 'filing'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const filingQ = useQuery({
    queryKey: ['fin', 'gap-filing'],
    queryFn: () => api<unknown>(`${FIN_RESOURCE}/filing-tasks?limit=20`),
  })
  const filing = (filingQ.data as { rows?: Row[] })?.rows ?? []

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          className={`${field} shadow-none`}
          value={ledgerId}
          onChange={(e) => setLedgerId(e.target.value)}
        >
          <option value="">{t('selectLedger')}</option>
          {ledgers.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </NativeSelect>
        <Input
          className={field}
          placeholder={t('periodPlaceholder')}
          value={p}
          onChange={(e) => setPeriod(e.target.value)}
          disabled={!ledgerId}
        />
        <NativeSelect
          className={field}
          value={view}
          onChange={(e) => setView(e.target.value as typeof view)}
        >
          <option value="detail">{t('detail')}</option>
          <option value="general">{t('general')}</option>
          <option value="journal">{t('journal')}</option>
        </NativeSelect>
        <Button size="sm" variant="outline" disabled={!ledgerId} onClick={() => q.refetch()}>
          <RefreshCw className="h-3.5 w-3.5" />
          {t('refresh')}
        </Button>
      </div>

      {!ledgerId ? (
        <Empty text={t('pickLedger')} />
      ) : (
        <>
          <Card
            title={
              view === 'detail' ? t('detail') : view === 'general' ? t('general') : t('journal')
            }
          >
            <SimpleTable
              rows={rows}
              emptyText={t('noData')}
              cols={
                view === 'journal'
                  ? [
                      ['voucherDate', t('date')],
                      ['voucherNo', t('voucherNo')],
                      ['summary', t('summary')],
                      ['accountCode', t('accountCode')],
                      ['debit', t('debit')],
                      ['credit', t('credit')],
                    ]
                  : [
                      ['accountCode', t('accountCode')],
                      ['accountName', t('accountName')],
                      ['openingBalance', t('opening')],
                      ['debit', t('debit')],
                      ['credit', t('credit')],
                      ['closingBalance', t('closing')],
                      ['direction', t('direction')],
                    ]
              }
            />
          </Card>

          <Card title={t('cashflowTitle')}>
            {!cashQ.data ? (
              <Empty text={t('loading')} />
            ) : (
              <div className="space-y-2">
                <div className="font-[weight:inherit] flex flex-wrap gap-4 text-label">
                  <span>
                    {t('netCash')} <b>{num(cashQ.data.netChange)}</b>
                  </span>
                  <span className={cashQ.data.reconciled ? 'text-success' : 'text-warning'}>
                    {cashQ.data.reconciled ? t('reconciled') : t('reconcileDiff')}
                  </span>
                  {(cashQ.data.warnings ?? []).map((w) => (
                    <span key={w} className="text-size-caption text-muted-foreground">
                      {w}
                    </span>
                  ))}
                </div>
                <SimpleTable
                  rows={cashQ.data.rows ?? []}
                  emptyText={t('noData')}
                  cols={[
                    ['section', t('section')],
                    ['accountCode', t('counterAccount')],
                    ['amount', t('amount')],
                  ]}
                />
              </div>
            )}
          </Card>

          <Card
            title={t('yearEndTitle')}
            actions={
              <Button
                size="sm"
                variant="outline"
                disabled={!p || yearEndMut.isPending}
                onClick={() => yearEndMut.mutate()}
              >
                <CalendarCheck2 className="h-3.5 w-3.5" />
                {t('yearClose')} {p.slice(0, 4)}
              </Button>
            }
          >
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              {t('yearEndNote')}
            </p>
          </Card>

          <Card title={t('attachmentsTitle')}>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <NativeSelect
                className={field}
                value={voucherId}
                onChange={(e) => setVoucherId(e.target.value)}
              >
                <option value="">{t('selectVoucher')}</option>
                {vouchers.map((v) => (
                  <option key={String(v.id)} value={String(v.id)}>
                    {String(v.voucherNo)} {String(v.summary ?? '')}
                  </option>
                ))}
              </NativeSelect>
              <label className={cn(buttonVariants({ variant: 'outline', size: 'xs' }), 'cursor-pointer font-[weight:inherit] gap-1 text-label')}>
                <Upload className="h-3.5 w-3.5" />
                {t('uploadAttachment')}
                <Input
                  type="file"
                  className="hidden"
                  disabled={!voucherId || uploadMut.isPending}
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) uploadMut.mutate(f)
                  }}
                />
              </label>
            </div>
            {!voucherId ? (
              <Empty text={t('pickVoucher')} />
            ) : (
              <SimpleTable
                rows={attachments}
                emptyText={t('noData')}
                cols={[
                  ['name', t('fileName')],
                  ['size', t('bytes')],
                  ['mimeType', t('type')],
                  ['createdAt', t('uploadedAt')],
                ]}
              />
            )}
          </Card>

          <Card title={t('filingTitle')}>
            {filing.length === 0 ? (
              <Empty text={t('noFiling')} />
            ) : (
              <ul className="space-y-1">
                {filing.slice(0, 12).map((task) => (
                  <li
                    key={String(task.id)}
                    className="font-[weight:inherit] flex flex-wrap items-center gap-2 text-label"
                  >
                    <span>{String(task.taxType)}</span>
                    <span className="text-muted-foreground">{String(task.period)}</span>
                    <b>{num(task.taxAmount)}</b>
                    <Button
                      variant="link"
                      size="auto"
                      className="text-size-caption"
                      disabled={deriveMut.isPending}
                      onClick={() => deriveMut.mutate(String(task.id))}
                    >
                      {t('derive')}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
