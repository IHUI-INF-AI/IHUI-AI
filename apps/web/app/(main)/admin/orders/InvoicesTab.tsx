// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, FileText } from 'lucide-react'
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
import {
  type EduInvoiceApplication,
  type InvoiceAppStatus,
  type PageData,
  api,
  PAGE_SIZE,
  INVOICE_STATUS_CFG,
  INVOICE_STATUS_KEY,
  INVOICE_TAB_LABEL_KEY,
  INVOICE_TYPE_KEY,
  selectClass,
} from './types'
import { ListPager } from '@/components/common'

const INVOICE_STATUS_TABS: { value: string; labelKey: 'all' | InvoiceAppStatus }[] = [
  { value: 'all', labelKey: 'all' },
  { value: 'pending', labelKey: 'pending' },
  { value: 'approved', labelKey: 'approved' },
  { value: 'rejected', labelKey: 'rejected' },
  { value: 'invoicing', labelKey: 'invoicing' },
  { value: 'invoiced', labelKey: 'invoiced' },
  { value: 'canceled', labelKey: 'canceled' },
]

export function InvoicesTab({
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
  const [target, setTarget] = React.useState<EduInvoiceApplication | null>(null)
  const [newStatus, setNewStatus] = React.useState<InvoiceAppStatus>('pending')
  const [err, setErr] = React.useState<string | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'invoices', status, page],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      if (status !== 'all') qs.set('status', status)
      return api<PageData<EduInvoiceApplication>>(
        `/api/admin/invoices/applications?${qs.toString()}`,
      )
    },
  })

  const mut = useMutation({
    mutationFn: () =>
      api(`/api/admin/invoices/applications/${target!.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'invoices'] })
      setTarget(null)
    },
    onError: (e: Error) => setErr(e.message),
  })

  function openStatus(app: EduInvoiceApplication) {
    setTarget(app)
    setNewStatus(app.status)
    setErr(null)
  }
  function close() {
    if (mut.isPending) return
    setTarget(null)
    setErr(null)
  }
  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    mut.mutate()
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const apps = data?.list ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/30 p-1">
        {INVOICE_STATUS_TABS.map((tb) => (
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
            {t(INVOICE_TAB_LABEL_KEY[tb.labelKey] ?? 'invoiceStatus_unknown')}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-body">
          <thead className="bg-muted/50 text-left text-label uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">{t('invoiceType')}</th>
              <th className="px-4 py-2.5 font-medium">{t('amount')}</th>
              <th className="px-4 py-2.5 font-medium">{t('email')}</th>
              <th className="px-4 py-2.5 font-medium">{t('remark')}</th>
              <th className="px-4 py-2.5 font-medium">{t('status')}</th>
              <th className="px-4 py-2.5 font-medium">{t('createdAt')}</th>
              <th className="px-4 py-2.5 text-right font-medium">{t('actions')}</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                  <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                  {t('loading')}
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-destructive">
                  {(error as Error).message}
                </td>
              </tr>
            ) : apps.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                  <FileText className="mx-auto mb-2 h-8 w-8 opacity-40" />
                  {t('noInvoices')}
                </td>
              </tr>
            ) : (
              apps.map((a) => (
                <tr key={a.id} className="transition-colors hover:bg-muted/30">
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-label font-medium">
                      {t(INVOICE_TYPE_KEY[a.invoiceType] ?? 'invoiceType_unknown')}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-medium">
                    {currencyFmt.format(Number(a.amount))}
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">{a.email ?? '-'}</td>
                  <td className="max-w-xs break-words px-4 py-2.5 text-muted-foreground">
                    {a.remark ?? '-'}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
                        INVOICE_STATUS_CFG[a.status].cls,
                      )}
                    >
                      {t(INVOICE_STATUS_KEY[a.status] ?? 'invoiceStatus_unknown')}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {dateFmt.format(new Date(a.createdAt))}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Button size="sm" variant="outline" onClick={() => openStatus(a)}>
                      {t('changeStatus')}
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ListPager
        summary={t('total', { total })}
        page={page}
        totalPages={totalPages}
        pageLabel={t('page', { page, total: totalPages })}
        prevLabel={t('prev')}
        nextLabel={t('next')}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />

      <Dialog open={!!target} onOpenChange={(o) => (!o && !mut.isPending ? close() : null)}>
        <DialogContent>
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{t('changeStatusTitle')}</DialogTitle>
              <DialogDescription>{t('changeStatusDesc')}</DialogDescription>
            </DialogHeader>
            {err && (
              <div className="rounded-md bg-destructive/10 px-3 py-2 text-body text-destructive">
                {err}
              </div>
            )}
            {target && (
              <div className="rounded-md bg-muted/40 px-3 py-2 text-body">
                <div className="font-medium">{currencyFmt.format(Number(target.amount))}</div>
                <div className="mt-0.5 text-label text-muted-foreground">
                  {t(INVOICE_TYPE_KEY[target.invoiceType] ?? 'invoiceType_unknown')} ·{' '}
                  {t(INVOICE_STATUS_KEY[target.status] ?? 'invoiceStatus_unknown')}
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="inv-status">{t('fieldStatus')}</Label>
              <Select value={newStatus} onValueChange={(v) => setNewStatus(v as InvoiceAppStatus)}>
                <SelectTrigger className={selectClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(
                    [
                      'pending',
                      'approved',
                      'rejected',
                      'invoicing',
                      'invoiced',
                      'canceled',
                    ] as const
                  ).map((s) => (
                    <SelectItem key={s} value={s}>
                      {t(INVOICE_STATUS_KEY[s] ?? 'invoiceStatus_unknown')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
