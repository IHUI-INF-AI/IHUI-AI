// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import { toast } from 'sonner'
import { Loader2, FileText } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import { AdminPageContainer, AdminPageTitle, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data'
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
  DialogFooter,
  TapTarget,
} from '@ihui/ui-react'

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
const selectClass =
  'h-9 w-full rounded-md border border-stroke-default bg-transparent px-3 py-1 text-sm shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'

const STATUS_CFG: Record<InvoiceAppStatus, { label: string; cls: string }> = {
  pending: { label: '待审核', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-500' },
  approved: { label: '已通过', cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500' },
  rejected: { label: '已拒绝', cls: 'bg-red-500/10 text-red-600 dark:text-red-500' },
  invoicing: { label: '开票中', cls: 'bg-sky-500/10 text-sky-600 dark:text-sky-500' },
  invoiced: { label: '已开票', cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500' },
  canceled: { label: '已取消', cls: 'bg-muted text-muted-foreground' },
}

const STATUS_TABS: { value: 'all' | InvoiceAppStatus; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'pending', label: '待审核' },
  { value: 'approved', label: '已通过' },
  { value: 'rejected', label: '已拒绝' },
  { value: 'invoiced', label: '已开票' },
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
  const qc = useQueryClient()
  const [status, setStatus] = React.useState<'all' | InvoiceAppStatus>('all')
  const [page, setPage] = React.useState(1)
  const [target, setTarget] = React.useState<InvoiceApplication | null>(null)
  const [newStatus, setNewStatus] = React.useState<InvoiceAppStatus>('pending')
  const [err, setErr] = React.useState<string | null>(null)

  const { data, isLoading, error, refetch } = useQuery({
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
      toast.success('状态已更新')
      qc.invalidateQueries({ queryKey: ['admin', 'invoice-apps'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(e.message),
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
  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    mut.mutate()
  }

  const rows = data?.list ?? []
  const total = data?.total ?? 0
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  const currencyFmt = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' })

  const columns: Column<InvoiceApplication>[] = [
    {
      key: 'invoiceType',
      title: '发票类型',
      render: (a) => {
        const typeLabel =
          a.invoiceType === 'company'
            ? '企业'
            : a.invoiceType === 'personal'
              ? '个人'
              : a.invoiceType
        return (
          <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-label font-medium">
            {typeLabel}
          </span>
        )
      },
    },
    {
      key: 'amount',
      title: '金额',
      render: (a) => <span className="font-medium">{currencyFmt.format(Number(a.amount))}</span>,
    },
    {
      key: 'email',
      title: '邮箱',
      render: (a) => <span className="text-muted-foreground">{a.email ?? '—'}</span>,
    },
    {
      key: 'status',
      title: '状态',
      render: (a) => {
        const sc = STATUS_CFG[a.status] ?? STATUS_CFG.pending
        return (
          <span
            className={cn(
              'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
              sc.cls,
            )}
          >
            {sc.label}
          </span>
        )
      },
    },
    {
      key: 'createdAt',
      title: '申请时间',
      render: (a) => (
        <span className="text-label text-muted-foreground">
          {dateFmt.format(new Date(a.createdAt))}
        </span>
      ),
    },
    {
      key: 'actions',
      title: '操作',
      align: 'right',
      render: (a) => (
        <Button size="sm" variant="outline" onClick={() => openStatus(a)}>
          审核
        </Button>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div>
        <AdminPageTitle>发票申请管理</AdminPageTitle>
        <p className="page-subtitle">审核用户发票申请并管理开票流程</p>
      </div>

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
            {tb.label}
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
            <ErrorState
              dense
              message="发票申请加载失败"
              hint={error instanceof Error ? error.message : undefined}
              onRetry={() => void refetch()}
              retryLabel="重试"
            />
          ) : (
            <Empty icon={FileText} title="暂无发票申请" variant="dense" />
          )
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />

      <Dialog open={!!target} onOpenChange={(o) => (!o && !mut.isPending ? closeDialog() : null)}>
        <DialogContent>
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>审核发票申请</DialogTitle>
            </DialogHeader>
            {err && <div className="form-error">{err}</div>}
            {target && (
              <div className="rounded-md bg-muted/40 px-3 py-2 text-body">
                <div className="font-medium">{currencyFmt.format(Number(target.amount))}</div>
                <div className="mt-0.5 text-label text-muted-foreground">
                  {target.invoiceType} · {STATUS_CFG[target.status]?.label}
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="inv-status">状态</Label>
              <Select value={newStatus} onValueChange={(v) => setNewStatus(v as InvoiceAppStatus)}>
                <SelectTrigger className={selectClass} id="inv-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_ORDER.map((s) => (
                    <SelectItem key={s} value={s}>
                      {STATUS_CFG[s].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={closeDialog}
                disabled={mut.isPending}
              >
                取消
              </Button>
              <Button type="submit" disabled={mut.isPending}>
                {mut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}保存
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
