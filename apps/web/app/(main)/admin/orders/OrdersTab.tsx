// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { selectClassCompact } from '@/lib/form-styles'

import { makeCloseFormHandler, makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { ShoppingCart, Download, Plus, Edit, Truck } from 'lucide-react'
import type { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { exportToExcel } from '@/lib/export-utils'
import { HasPermi } from '@/components/auth/HasPermi'
import { Tooltip } from '@/components/feedback'
import {
  type EduOrder,
  type PageData,
  api,
  PAGE_SIZE,
  ORDER_STATUS_CFG,
  ORDER_STATUS_KEY,
  ORDER_TAB_LABEL_KEY,
  ORDER_TYPE_KEY,
} from './types'
import { DataTable, type Column } from '@/components/data'
import {
  Loading,
  Badge,
  Button,
  Input,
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
import { RowDeleteButton } from '@/components/common/row-delete-button'

const inputSm = 'h-8 text-xs'

const ORDER_STATUS_TABS: {
  value: string
  labelKey: 'all' | 'pending' | 'paid' | 'cancelled' | 'refunded'
}[] = [
  { value: 'all', labelKey: 'all' },
  { value: 'pending', labelKey: 'pending' },
  { value: 'paid', labelKey: 'paid' },
  { value: 'cancelled', labelKey: 'cancelled' },
  { value: 'refunded', labelKey: 'refunded' },
]

const PAYMENT_STATUS_KEY: Record<number, string> = {
  0: 'payStatusPending',
  1: 'payStatusPaid',
  2: 'payStatusRefunding',
  3: 'payStatusEnded',
}

interface OrderForm {
  userId: string
  outTradeNo: string
  openId: string
  amount: string
  productId: string
  refundReason: string
}

const EMPTY_FORM: OrderForm = {
  userId: '',
  outTradeNo: '',
  openId: '',
  amount: '',
  productId: '',
  refundReason: '',
}

export function OrdersTab({
  t,
  dateFmt,
  currencyFmt,
}: {
  t: ReturnType<typeof useTranslations<'admin.orders'>>
  dateFmt: Intl.DateTimeFormat
  currencyFmt: Intl.NumberFormat
}) {
  const qc = useQueryClient()
  const [status, setStatus] = React.useState('all')
  const [page, setPage] = React.useState(1)
  const [paymentStatus, setPaymentStatus] = React.useState('all')
  const [search, setSearch] = React.useState({
    userId: '',
    outTradeNo: '',
    openId: '',
    amount: '',
    productId: '',
    createdAt: '',
    paidAt: '',
    refundTime: '',
  })
  const [debounced, setDebounced] = React.useState(search)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<EduOrder | null>(null)
  const [form, setForm] = React.useState<OrderForm>(EMPTY_FORM)
  const [err, setErr] = React.useState<string | null>(null)

  React.useEffect(() => {
    const tm = setTimeout(() => {
      setDebounced(search)
      setPage(1)
    }, 300)
    return () => clearTimeout(tm)
  }, [search])

  const qs = React.useMemo(() => {
    const q = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
    if (status !== 'all') q.set('status', status)
    if (paymentStatus !== 'all') q.set('paymentStatus', paymentStatus)
    if (debounced.userId) q.set('userId', debounced.userId)
    if (debounced.outTradeNo) q.set('outTradeNo', debounced.outTradeNo)
    if (debounced.openId) q.set('openId', debounced.openId)
    if (debounced.amount) q.set('amount', debounced.amount)
    if (debounced.productId) q.set('productId', debounced.productId)
    if (debounced.createdAt) q.set('createdAt', debounced.createdAt)
    if (debounced.paidAt) q.set('paidAt', debounced.paidAt)
    if (debounced.refundTime) q.set('refundTime', debounced.refundTime)
    return q.toString()
  }, [status, paymentStatus, debounced, page])

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'orders', status, paymentStatus, debounced, page],
    queryFn: () => api<PageData<EduOrder>>(`/api/admin/orders?${qs}`),
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        userId: form.userId.trim(),
        outTradeNo: form.outTradeNo.trim(),
        openId: form.openId.trim(),
        amount: Number(form.amount) || 0,
        productId: form.productId.trim() || undefined,
        refundReason: form.refundReason.trim() || undefined,
      }
      if (editing) {
        return api(`/api/admin/orders/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      }
      return api(`/api/admin/orders`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    onSuccess: () => {
      toast.success(editing ? t('updated') : t('created'))
      qc.invalidateQueries({ queryKey: ['admin', 'orders'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => api(`/api/admin/orders/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleted'))
      qc.invalidateQueries({ queryKey: ['admin', 'orders'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // 发货原挂在 /admin/shop/payments(该页列表接口不存在,永远 404);后端口径本就写 eduOrders,
  // 与订单管理同一张表,故把唯一有效动作并回订单页,避免第二套支付订单界面。
  const shipMut = useMutation({
    mutationFn: (id: string) => api(`/api/admin/shop/payments/${id}/ship`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(t('markedShipped'))
      qc.invalidateQueries({ queryKey: ['admin', 'orders'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY_FORM, setErr, setOpen })

  function openEdit(o: EduOrder) {
    openEditFormDialog({
      item: o,
      toForm: (o) => ({
        userId: o.userId ?? '',
        outTradeNo: o.orderNo ?? '',
        openId: '',
        amount: o.payAmount ?? '',
        productId: o.targetId ?? '',
        refundReason: o.remark ?? '',
      }),
      setEditing,
      setForm,
      setErr,
      setOpen,
    })
  }

  const closeDialog = makeCloseFormHandler({
    pending: saveMut.isPending,
    setOpen,
    setEditing,
    setErr,
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.userId.trim()) return setErr(t('userIdRequired'))
    if (!form.outTradeNo.trim()) return setErr(t('orderNoRequired'))
    saveMut.mutate()
  }

  function handleDelete(o: EduOrder) {
    void confirmDialog({ title: t('confirmDeleteOrder', { orderNo: o.orderNo }) }).then((ok) => {
      if (ok) deleteMut.mutate(o.id)
    })
  }

  function handleExport() {
    const list = (data?.list ?? []) as unknown as Record<string, unknown>[]
    exportToExcel(
      t('exportFileName'),
      [
        { key: 'id', title: 'ID' },
        { key: 'userId', title: t('userId') },
        { key: 'orderNo', title: t('orderNo') },
        { key: 'payAmount', title: t('amount') },
        { key: 'status', title: t('status') },
        { key: 'payType', title: t('payType') },
        { key: 'targetTitle', title: t('target') },
        { key: 'orderType', title: t('orderType') },
        { key: 'createdAt', title: t('createdAt') },
        { key: 'payTime', title: t('paidAt') },
      ],
      list,
    )
  }

  const total = data?.total ?? 0
  const orders = data?.list ?? []

  const columns: Column<EduOrder>[] = [
    {
      key: 'orderNo',
      title: t('orderNo'),
      render: (o) => <span className="font-mono text-label">{o.orderNo}</span>,
    },
    {
      key: 'orderType',
      title: t('orderType'),
      render: (o) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            'inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-label font-medium',
          )}
        >
          {t(ORDER_TYPE_KEY[o.orderType === 'course' ? 'course' : 'card'] ?? o.orderType)}
        </Badge>
      ),
    },
    {
      key: 'target',
      title: t('target'),
      render: (o) => <span className="block max-w-xs break-words">{o.targetTitle ?? '-'}</span>,
    },
    {
      key: 'amount',
      title: t('amount'),
      render: (o) => <span className="font-medium">{currencyFmt.format(Number(o.payAmount))}</span>,
    },
    {
      key: 'payType',
      title: t('payType'),
      render: (o) => <span className="text-muted-foreground">{o.payType ?? '-'}</span>,
    },
    {
      key: 'status',
      title: t('status'),
      render: (o) => {
        const sc = ORDER_STATUS_CFG[o.status]
        return (
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                sc.cls,
              ),
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', sc.dot)} />
            {t(ORDER_STATUS_KEY[o.status] ?? 'status_unknown')}
          </Badge>
        )
      },
    },
    {
      key: 'createdAt',
      title: t('createdAt'),
      render: (o) => (
        <span className="text-muted-foreground">{dateFmt.format(new Date(o.createdAt))}</span>
      ),
    },
    {
      key: 'actions',
      title: t('actions'),
      align: 'right',
      render: (o) => (
        <div className="flex items-center justify-end gap-1">
          {o.status === 'paid' && !o.remark?.startsWith('\u5df2\u53d1\u8d27') && (
            <HasPermi code="ai:order:edit">
              <Tooltip content={t('ship')}>
                <span className="inline-flex">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => shipMut.mutate(o.id)}
                    disabled={shipMut.isPending}
                  >
                    <Truck className="h-4 w-4" />
                  </Button>
                </span>
              </Tooltip>
            </HasPermi>
          )}
          <HasPermi code="ai:order:edit">
            <Tooltip content={t('edit')}>
              <Button variant="ghost" size="icon-sm" onClick={() => openEdit(o)}>
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
          </HasPermi>
          <HasPermi code="ai:order:remove">
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton onClick={() => handleDelete(o)} disabled={deleteMut.isPending} />
              </span>
            </Tooltip>
          </HasPermi>
        </div>
      ),
    },
  ]

  const hasSearch =
    search.userId ||
    search.outTradeNo ||
    search.openId ||
    search.amount ||
    search.productId ||
    search.createdAt ||
    search.paidAt ||
    search.refundTime

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <HasPermi code="ai:order:export">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4" />
            {t('export')}
          </Button>
        </HasPermi>
        <HasPermi code="ai:order:add">
          <Button size="sm" onClick={openCreate} className="ml-auto">
            <Plus className="h-4 w-4" />
            {t('newOrder')}
          </Button>
        </HasPermi>
      </div>

      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-muted/30 p-1">
        {ORDER_STATUS_TABS.map((tb) => (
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
            {t(ORDER_TAB_LABEL_KEY[tb.labelKey] ?? 'status_unknown')}
          </TapTarget>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={search.userId}
          onChange={(e) => setSearch({ ...search, userId: e.target.value })}
          placeholder={t('userId')}
          className={cn('w-28', inputSm)}
        />
        <Input
          value={search.outTradeNo}
          onChange={(e) => setSearch({ ...search, outTradeNo: e.target.value })}
          placeholder={t('orderNo')}
          className={cn('w-32', inputSm)}
        />
        <Input
          value={search.openId}
          onChange={(e) => setSearch({ ...search, openId: e.target.value })}
          placeholder="openId"
          className={cn('w-28', inputSm)}
        />
        <Input
          value={search.amount}
          onChange={(e) => setSearch({ ...search, amount: e.target.value })}
          placeholder={t('amount')}
          className={cn('w-24', inputSm)}
        />
        <Input
          value={search.productId}
          onChange={(e) => setSearch({ ...search, productId: e.target.value })}
          placeholder={t('productId')}
          className={cn('w-28', inputSm)}
        />
        <Input
          type="date"
          value={search.createdAt}
          onChange={(e) => setSearch({ ...search, createdAt: e.target.value })}
          className={cn('w-36', inputSm)}
          aria-label={t('createdAt')}
        />
        <Input
          type="date"
          value={search.paidAt}
          onChange={(e) => setSearch({ ...search, paidAt: e.target.value })}
          className={cn('w-36', inputSm)}
          aria-label={t('paidAt')}
        />
        <Input
          type="date"
          value={search.refundTime}
          onChange={(e) => setSearch({ ...search, refundTime: e.target.value })}
          className={cn('w-36', inputSm)}
          aria-label={t('refundTime')}
        />
        <Select
          value={paymentStatus}
          onValueChange={(v) => {
            setPaymentStatus(v)
            setPage(1)
          }}
        >
          <SelectTrigger className={cn('w-28', selectClassCompact)} aria-label={t('paymentStatus')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allPayments')}</SelectItem>
            {Object.entries(PAYMENT_STATUS_KEY).map(([k, key]) => (
              <SelectItem key={k} value={k}>
                {t(key)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hasSearch && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              setSearch({
                userId: '',
                outTradeNo: '',
                openId: '',
                amount: '',
                productId: '',
                createdAt: '',
                paidAt: '',
                refundTime: '',
              })
            }
            className="text-label"
          >
            {t('reset')}
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={error ? [] : orders}
        rowKey={(o) => o.id}
        loading={isLoading}
        emptyState={
          error ? (
            <div className="text-destructive">{toUserFriendlyMessage(error)}</div>
          ) : (
            <div className="py-3">
              <ShoppingCart className="empty-state-icon" />
              {t('noData')}
            </div>
          )
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />

      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : closeDialog())}>
        <DialogContent className="max-w-lg">
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{editing ? t('editOrder') : t('createOrder')}</DialogTitle>
            </DialogHeader>
            {err && <div className="form-error">{err}</div>}
            <div className="grid grid-cols-1 gap-3 min-[768px]:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="o-userId">{t('userId')} *</Label>
                <Input
                  id="o-userId"
                  value={form.userId}
                  onChange={(e) => setForm({ ...form, userId: e.target.value })}
                  placeholder={t('enterUserId')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="o-outTradeNo">{t('orderNo')} *</Label>
                <Input
                  id="o-outTradeNo"
                  value={form.outTradeNo}
                  onChange={(e) => setForm({ ...form, outTradeNo: e.target.value })}
                  placeholder={t('enterOrderNo')}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="o-openId">{t('openId')}</Label>
                <Input
                  id="o-openId"
                  value={form.openId}
                  onChange={(e) => setForm({ ...form, openId: e.target.value })}
                  placeholder={t('enterOpenId')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="o-amount">{t('amount')}</Label>
                <Input
                  id="o-amount"
                  type="number"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  placeholder={t('enterAmount')}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="o-productId">{t('productId')}</Label>
                <Input
                  id="o-productId"
                  value={form.productId}
                  onChange={(e) => setForm({ ...form, productId: e.target.value })}
                  placeholder={t('enterProductId')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="o-refundReason">{t('refundReason')}</Label>
                <Input
                  id="o-refundReason"
                  value={form.refundReason}
                  onChange={(e) => setForm({ ...form, refundReason: e.target.value })}
                  placeholder={t('enterRefundReason')}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="tertiary"
                onClick={closeDialog}
                disabled={saveMut.isPending}
              >
                {t('cancel')}
              </Button>
              <Button type="submit" disabled={saveMut.isPending}>
                {saveMut.isPending && <Loading iconOnly size="md" className="h-4 w-4" />}
                {t('confirm')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
