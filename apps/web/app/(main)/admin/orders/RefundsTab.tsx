// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, RotateCcw } from 'lucide-react'
import type { useTranslations } from 'next-intl'
import {
  Button,
  Label,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { DataTable, type Column } from '@/components/data'
import {
  type EduRefund,
  type RefundStatus,
  type PageData,
  api,
  PAGE_SIZE,
  REFUND_STATUS_CFG,
  REFUND_STATUS_KEY,
  REFUND_TAB_LABEL_KEY,
  REFUND_TYPE_KEY,
  selectClass,
  textareaClass,
} from './types'

const REFUND_STATUS_TABS: { value: string; labelKey: 'all' | RefundStatus }[] = [
  { value: 'all', labelKey: 'all' },
  { value: 'pending', labelKey: 'pending' },
  { value: 'approved', labelKey: 'approved' },
  { value: 'rejected', labelKey: 'rejected' },
  { value: 'processing', labelKey: 'processing' },
  { value: 'completed', labelKey: 'completed' },
  { value: 'failed', labelKey: 'failed' },
]

export function RefundsTab({
  t,
  tc,
  dateFmt,
  currencyFmt,
}: {
  t: ReturnType<typeof useTranslations<'admin.orders'>>
  tc: ReturnType<typeof useTranslations<'common'>>
  dateFmt: Intl.DateTimeFormat
  currencyFmt: Intl.NumberFormat
}) {
  const qc = useQueryClient()
  const [status, setStatus] = React.useState('all')
  const [page, setPage] = React.useState(1)
  const [action, setAction] = React.useState<{
    refund: EduRefund
    mode: 'process' | 'handle'
  } | null>(null)
  const [form, setForm] = React.useState({ status: '', message: '' })
  const [err, setErr] = React.useState<string | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'refunds', status, page],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      if (status !== 'all') qs.set('status', status)
      return api<PageData<EduRefund>>(`/api/admin/refunds?${qs.toString()}`)
    },
  })

  const mut = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = { status: form.status }
      if (form.message.trim()) body[`${action!.mode}Message`] = form.message.trim()
      const url =
        action!.mode === 'process'
          ? `/api/admin/refunds/${action!.refund.id}/process`
          : `/api/admin/refunds/${action!.refund.id}/handle`
      return api(url, { method: 'PUT', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'refunds'] })
      qc.invalidateQueries({ queryKey: ['admin', 'orders'] })
      setAction(null)
    },
    onError: (e: Error) => setErr(e.message),
  })

  function openProcess(r: EduRefund) {
    setAction({ refund: r, mode: 'process' })
    setForm({
      status: r.status === 'pending' ? 'approved' : r.status,
      message: r.processMessage ?? '',
    })
    setErr(null)
  }
  function openHandle(r: EduRefund) {
    setAction({ refund: r, mode: 'handle' })
    setForm({
      status: r.status === 'approved' ? 'processing' : r.status,
      message: r.handleMessage ?? '',
    })
    setErr(null)
  }
  function close() {
    if (mut.isPending) return
    setAction(null)
    setErr(null)
  }
  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    mut.mutate()
  }

  const total = data?.total ?? 0
  const refunds = data?.list ?? []

  const columns: Column<EduRefund>[] = [
    {
      key: 'orderNo',
      title: t('orderNo'),
      render: (r) => <span className="font-mono text-label">{r.orderNo}</span>,
    },
    {
      key: 'refundAmount',
      title: t('refundAmount'),
      render: (r) => (
        <span className="font-medium">{currencyFmt.format(Number(r.refundAmount))}</span>
      ),
    },
    {
      key: 'refundType',
      title: t('refundType'),
      render: (r) => (
        <span className="text-muted-foreground">
          {t(REFUND_TYPE_KEY[r.refundType] ?? 'refundType_unknown')}
        </span>
      ),
    },
    {
      key: 'reason',
      title: t('reason'),
      render: (r) => (
        <span className="block max-w-xs break-words text-muted-foreground">{r.reason ?? '-'}</span>
      ),
    },
    {
      key: 'status',
      title: t('status'),
      render: (r) => (
        <span
          className={cn(
            'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
            REFUND_STATUS_CFG[r.status].cls,
          )}
        >
          {t(REFUND_STATUS_KEY[r.status] ?? 'refundStatus_unknown')}
        </span>
      ),
    },
    {
      key: 'applyTime',
      title: t('applyTime'),
      render: (r) => (
        <span className="text-muted-foreground">
          {r.applyTime ? dateFmt.format(new Date(r.applyTime)) : '-'}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('actions'),
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          {r.status === 'pending' && (
            <Button size="sm" variant="outline" onClick={() => openProcess(r)}>
              {t('process')}
            </Button>
          )}
          {(r.status === 'approved' || r.status === 'processing') && (
            <Button size="sm" variant="outline" onClick={() => openHandle(r)}>
              {t('handle')}
            </Button>
          )}
          {!['pending', 'approved', 'processing'].includes(r.status) && (
            <span className="text-label text-muted-foreground">{t('noAction')}</span>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/30 p-1">
        {REFUND_STATUS_TABS.map((tb) => (
          <button
            key={tb.value}
            onClick={() => {
              setStatus(tb.value)
              setPage(1)
            }}
            className={cn(
              'rounded-md px-3 py-1.5 text-body font-medium transition-colors',
              status === tb.value
                ? 'bg-background text-foreground shadow-elevation-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t(REFUND_TAB_LABEL_KEY[tb.labelKey] ?? 'refundStatus_unknown')}
          </button>
        ))}
      </div>

      <DataTable
        columns={columns}
        data={error ? [] : refunds}
        rowKey={(r) => r.id}
        loading={isLoading}
        emptyState={
          error ? (
            <div className="text-destructive">{(error as Error).message}</div>
          ) : (
            <div className="py-3">
              <RotateCcw className="mx-auto mb-2 h-8 w-8 opacity-40" />
              {t('noRefunds')}
            </div>
          )
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />

      <Dialog open={!!action} onOpenChange={(o) => (!o && !mut.isPending ? close() : null)}>
        <DialogContent>
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {action?.mode === 'process' ? t('processTitle') : t('handleTitle')}
              </DialogTitle>
              <DialogDescription>
                {action?.mode === 'process' ? t('processDesc') : t('handleDesc')}
              </DialogDescription>
            </DialogHeader>
            {err && (
              <div className="rounded-md bg-destructive/10 px-3 py-2 text-body text-destructive">
                {err}
              </div>
            )}
            {action && (
              <div className="rounded-md bg-muted/40 px-3 py-2 text-body">
                <div className="font-mono text-label">{action.refund.orderNo}</div>
                <div className="mt-0.5 text-label text-muted-foreground">
                  {currencyFmt.format(Number(action.refund.refundAmount))} ·{' '}
                  {t(REFUND_STATUS_KEY[action.refund.status] ?? 'refundStatus_unknown')}
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="r-status">{t('fieldStatus')}</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger className={selectClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {action?.mode === 'process'
                    ? (['approved', 'rejected'] as const).map((s) => (
                        <SelectItem key={s} value={s}>
                          {t(REFUND_STATUS_KEY[s] ?? 'refundStatus_unknown')}
                        </SelectItem>
                      ))
                    : (['processing', 'completed', 'failed'] as const).map((s) => (
                        <SelectItem key={s} value={s}>
                          {t(REFUND_STATUS_KEY[s] ?? 'refundStatus_unknown')}
                        </SelectItem>
                      ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="r-message">{t('fieldMessage')}</Label>
              <textarea
                id="r-message"
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder={t('messagePlaceholder')}
                rows={3}
                className={textareaClass}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close} disabled={mut.isPending}>
                {tc('cancel')}
              </Button>
              <Button type="submit" disabled={mut.isPending}>
                {mut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {tc('save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
