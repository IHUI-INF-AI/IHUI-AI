// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'

import { makeCloseFormHandler, makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import { formatShortDateWithYear } from '@/lib/date-utils'
import { confirmDialog } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Plus, Edit, FileText } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Badge, Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'

import { TitleDialog } from './TitleDialog'
import { AdminPageContainer, Empty } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data/DataTable'
import {
  api,
  EMPTY_FORM,
  PAGE_SIZE,
  type InvoiceTitle,
  type TitleForm,
  type TitlesData,
} from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

export default function AdminInvoiceTitlesPage() {
  const t = useTranslations('admin.invoiceTitlesPage')
  const locale = useLocale()
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<InvoiceTitle | null>(null)
  const [form, setForm] = React.useState<TitleForm>(EMPTY_FORM)
  const [err, setErr] = React.useState<string | null>(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'invoice-titles', page],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      return api<TitlesData>(`/api/admin/invoices/titles?${qs.toString()}`)
    },
    retry: false,
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const body = { ...form }
      return editing
        ? api<InvoiceTitle>(`/api/admin/invoices/titles/${editing.id}`, {
            method: 'PUT',
            body: JSON.stringify(body),
          })
        : api<InvoiceTitle>(`/api/admin/invoices/titles`, {
            method: 'POST',
            body: JSON.stringify(body),
          })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'invoice-titles'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => api(`/api/admin/invoices/titles/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'invoice-titles'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY_FORM, setErr, setOpen })
  function openEdit(t: InvoiceTitle) {
    openEditFormDialog({
      item: t,
      toForm: (t) => ({
        titleName: t.titleName,
        taxNo: t.taxNo,
        titleType: t.titleType,
        bankName: t.bankName ?? '',
        bankAccount: t.bankAccount ?? '',
        address: t.address ?? '',
        phone: t.phone ?? '',
        isDefault: t.isDefault,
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
    if (!form.titleName.trim()) {
      setErr(t('titleRequired'))
      return
    }
    saveMut.mutate()
  }
  function handleDelete(row: InvoiceTitle) {
    void confirmDialog({ title: t('confirmDelete') }).then((ok) => {
      if (ok) deleteMut.mutate(row.id)
    })
  }

  const rows = data?.list ?? []
  const total = data?.total ?? 0
  const columns: Column<InvoiceTitle>[] = [
    {
      key: 'titleName',
      title: t('colTitle'),
      render: (row) => <span className="font-medium">{row.titleName}</span>,
    },
    {
      key: 'titleType',
      title: t('colType'),
      render: (row) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
              row.titleType === 'company'
                ? 'bg-primary/10 text-primary'
                : 'bg-muted text-muted-foreground',
            ),
          )}
        >
          {row.titleType === 'company' ? t('company') : t('individual')}
        </Badge>
      ),
    },
    {
      key: 'taxNo',
      title: t('colTaxNo'),
      render: (row) => (
        <span className="font-mono text-label text-muted-foreground">{row.taxNo || '—'}</span>
      ),
    },
    {
      key: 'isDefault',
      title: t('colDefault'),
      render: (row) =>
        row.isDefault ? (
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              'inline-flex items-center rounded-md bg-emerald-500/10 px-2 py-0.5 text-label font-medium text-emerald-600',
            )}
          >
            {t('isDefault')}
          </Badge>
        ) : (
          <span className="text-label text-muted-foreground">—</span>
        ),
    },
    {
      key: 'createdAt',
      title: t('colCreatedAt'),
      render: (row) => (
        <span className="text-label text-muted-foreground">
          {formatShortDateWithYear(row.createdAt, locale)}
        </span>
      ),
    },
    {
      key: 'action',
      title: t('actions'),
      align: 'right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <Tooltip content={t('edit')}>
            <Button variant="ghost" size="icon-sm" onClick={() => openEdit(row)}>
              <Edit className="h-4 w-4" />
            </Button>
          </Tooltip>
          <Tooltip content={t('delete')}>
            <span className="inline-flex">
              <RowDeleteButton onClick={() => handleDelete(row)} disabled={deleteMut.isPending} />
            </span>
          </Tooltip>
        </div>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <AdminPageHeading title={t('pageTitle')} subtitle={t('subtitle')} />
        <Button onClick={openCreate} size="sm">
          <Plus className="h-4 w-4" />
          {t('create')}
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        rowKey={(row) => row.id}
        loading={isLoading}
        // 接口未配置与“暂无抬头”分开：前者是功能没接上。
        emptyState={
          error ? (
            <ErrorState
              dense
              message={t('loadFailed')}
              hint={toFriendlyOr(error, '')}
              onRetry={() => void refetch()}
              retryLabel={t('retry')}
            />
          ) : (
            <Empty icon={FileText} title={t('empty')} variant="dense" />
          )
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />

      {/* 新建/编辑弹窗：open/editing/form/submit 都已就位，只差把它渲染出来 */}
      <TitleDialog
        open={open}
        setOpen={setOpen}
        editing={editing !== null}
        form={form}
        setForm={setForm}
        err={err}
        saving={saveMut.isPending}
        onClose={closeDialog}
        onSubmit={submit}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
