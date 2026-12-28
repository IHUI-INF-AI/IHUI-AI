// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { selectClass } from '@/lib/form-styles'

import * as React from 'react'
import { createRequiredFormSubmit } from '@/lib/form-dialog'
import { formatLocalDateTime } from '@/lib/date-utils'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { FileText } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data'
import {
  Loading,
  Badge,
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
  DialogFooter,
  TapTarget,
} from '@ihui/ui-react'

import { createCurrencyFormatter } from '@/lib/format'

type InvoiceAppStatus = 'pending' | 'approved' | 'rejected' | 'invoicing' | 'invoiced' | 'canceled'

interface InvoiceApplication {
  id: string
  orderId?: string | null
  userId: string
  invoiceType: string
  amount: string
  email?: string | null
  status: InvoiceAppStatus
  remark?: string | null
  createdAt: string
}

interface AppsData {
  list: InvoiceApplication[]
  total: number
}

const PAGE_SIZE = 10

const STATUS_CFG: Record<InvoiceAppStatus, { labelKey: string; cls: string }> = {
  pending: { labelKey: 'statusPending', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-500' },
  approved: {
    labelKey: 'statusApproved',
    cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  },
  rejected: { labelKey: 'statusRejected', cls: 'bg-red-500/10 text-red-600 dark:text-red-500' },
  invoicing: { labelKey: 'statusInvoicing', cls: 'bg-sky-500/10 text-sky-600 dark:text-sky-500' },
  invoiced: {
    labelKey: 'statusInvoiced',
    cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  },
  canceled: { labelKey: 'statusCanceled', cls: 'bg-muted text-muted-foreground' },
}

const STATUS_TABS: { value: 'all' | InvoiceAppStatus; labelKey: string }[] = [
  { value: 'all', labelKey: 'statusAll' },
  { value: 'pending', labelKey: 'statusPending' },
  { value: 'approved', labelKey: 'statusApproved' },
  { value: 'rejected', labelKey: 'statusRejected' },
  { value: 'invoiced', labelKey: 'statusInvoiced' },
]

const STATUS_ORDER: InvoiceAppStatus[] = [
  'pending',
  'approved',
  'rejected',
  'invoicing',
  'invoiced',
  'canceled',
]

export default function AdminInvoiceApplicationsPage() {
  const locale = useLocale()
  const t = useTranslations('admin.invoiceApplicationsPage')
  const qc = useQueryClient()
  const [status, setStatus] = React.useState<'all' | InvoiceAppStatus>('all')
  const [page, setPage] = React.useState(1)
  const [target, setTarget] = React.useState<InvoiceApplication | null>(null)
  const [newStatus, setNewStatus] = React.useState<InvoiceAppStatus>('pending')
  const [err, setErr] = React.useState<string | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'invoice-apps', status, page],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      if (status !== 'all') qs.set('status', status)
      return apiOrThrow<AppsData>(`/api/admin/invoices/applications?${qs.toString()}`)
    },
    retry: false,
  })

  const mut = useMutation({
    mutationFn: () =>
      apiOrThrow(`/api/admin/invoices/applications/${target!.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus }),
      }),
    onSuccess: () => {
      toast.success(t('updated'))
      qc.invalidateQueries({ queryKey: ['admin', 'invoice-apps'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  function openStatus(app: InvoiceApplication) {
    setTarget(app)
    setNewStatus(app.status)
    setErr(null)
  }
  function closeDialog() {
    if (mut.isPending) return
    setTarget(null)
    setErr(null)
  }
  const submit = createRequiredFormSubmit({
    setErr,
    onSubmit: () => mut.mutate(),
  })

  const typeLabelOf = (v: string) =>
    v === 'company' ? t('typeCompany') : v === 'personal' ? t('typePersonal') : v

  const rows = data?.list ?? []
  const total = data?.total ?? 0
  const currencyFmt = createCurrencyFormatter()

  const columns: Column<InvoiceApplication>[] = [
    {
      key: 'invoiceType',
      title: t('colInvoiceType'),
      render: (a) => {
        const typeLabel = typeLabelOf(a.invoiceType)
        return (
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              'inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-label font-medium',
            )}
          >
            {typeLabel}
          </Badge>
        )
      },
    },
    {
      key: 'amount',
      title: t('colAmount'),
      render: (a) => <span className="font-medium">{currencyFmt.format(Number(a.amount))}</span>,
    },
    {
      key: 'email',
      title: t('colEmail'),
      render: (a) => <span className="text-muted-foreground">{a.email ?? '—'}</span>,
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (a) => {
        const sc = STATUS_CFG[a.status] ?? STATUS_CFG.pending
        return (
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn('inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium', sc.cls),
            )}
          >
            {t(sc.labelKey)}
          </Badge>
        )
      },
    },
    {
      key: 'createdAt',
      title: t('colCreatedAt'),
      render: (a) => (
        <span className="text-label text-muted-foreground">
          {formatLocalDateTime(a.createdAt, locale)}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (a) => (
        <Button size="sm" variant="outline" onClick={() => openStatus(a)}>
          {t('review')}
        </Button>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />

      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-muted/30 p-1">
        {STATUS_TABS.map((tb) => (
          <TapTarget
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
            {t(tb.labelKey)}
          </TapTarget>
        ))}
      </div>

      <DataTable
        columns={columns}
        data={error ? [] : rows}
        rowKey={(a) => a.id}
        loading={isLoading}
        emptyState={
          error ? (
            <div className="text-destructive">{t('loadFailed')}</div>
          ) : (
            <div className="py-3">
              <FileText className="empty-state-icon" />
              {t('empty')}
            </div>
          )
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />

      <Dialog open={!!target} onOpenChange={(o) => (!o && !mut.isPending ? closeDialog() : null)}>
        <DialogContent>
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{t('dialogTitle')}</DialogTitle>
            </DialogHeader>
            {err && <div className="form-error">{err}</div>}
            {target && (
              <div className="rounded-md bg-muted/40 px-3 py-2 text-body">
                <div className="font-medium">{currencyFmt.format(Number(target.amount))}</div>
                <div className="mt-0.5 text-label text-muted-foreground">
                  {typeLabelOf(target.invoiceType)} ·{' '}
                  {t((STATUS_CFG[target.status] ?? STATUS_CFG.pending).labelKey)}
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="inv-status">{t('statusLabel')}</Label>
              <Select value={newStatus} onValueChange={(v) => setNewStatus(v as InvoiceAppStatus)}>
                <SelectTrigger className={selectClass} id="inv-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_ORDER.map((s) => (
                    <SelectItem key={s} value={s}>
                      {t(STATUS_CFG[s].labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="tertiary"
                onClick={closeDialog}
                disabled={mut.isPending}
              >
                {t('cancel')}
              </Button>
              <Button type="submit" disabled={mut.isPending}>
                {mut.isPending && <Loading iconOnly size="md" className="h-4 w-4" />}
                {t('save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
