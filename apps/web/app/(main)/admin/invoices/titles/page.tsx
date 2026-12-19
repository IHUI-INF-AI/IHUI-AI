// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { closeFormDialog, openFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import { toast } from 'sonner'
import { Plus, Edit, Trash2, FileText } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'

import { TitleDialog } from './TitleDialog'
import { AdminPageContainer, AdminPageTitle, Empty } from '@/components/common'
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

export default function AdminInvoiceTitlesPage() {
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
      toast.success(editing ? '更新成功' : '创建成功')
      qc.invalidateQueries({ queryKey: ['admin', 'invoice-titles'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(e.message),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => api(`/api/admin/invoices/titles/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('删除成功')
      qc.invalidateQueries({ queryKey: ['admin', 'invoice-titles'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  function openCreate() {
    openFormDialog({ setEditing, setForm, form: EMPTY_FORM, setErr, setOpen })
  }
  function openEdit(t: InvoiceTitle) {
    setEditing(t)
    setForm({
      titleName: t.titleName,
      taxNo: t.taxNo,
      titleType: t.titleType,
      bankName: t.bankName ?? '',
      bankAccount: t.bankAccount ?? '',
      address: t.address ?? '',
      phone: t.phone ?? '',
      isDefault: t.isDefault,
    })
    setErr(null)
    setOpen(true)
  }
  function closeDialog() {
    closeFormDialog({ pending: saveMut.isPending, setOpen, setEditing, setErr })
  }
  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.titleName.trim()) {
      setErr('请输入抬头名称')
      return
    }
    saveMut.mutate()
  }
  function handleDelete(t: InvoiceTitle) {
    void confirmDialog({ title: '确认删除该发票抬头?' }).then((ok) => {
      if (ok) deleteMut.mutate(t.id)
    })
  }

  const rows = data?.list ?? []
  const total = data?.total ?? 0
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })

  const columns: Column<InvoiceTitle>[] = [
    {
      key: 'titleName',
      title: '抬头名称',
      render: (t) => <span className="font-medium">{t.titleName}</span>,
    },
    {
      key: 'titleType',
      title: '类型',
      render: (t) => (
        <span
          className={cn(
            'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
            t.titleType === 'company'
              ? 'bg-primary/10 text-primary'
              : 'bg-muted text-muted-foreground',
          )}
        >
          {t.titleType === 'company' ? '企业' : '个人'}
        </span>
      ),
    },
    {
      key: 'taxNo',
      title: '税号',
      render: (t) => (
        <span className="font-mono text-label text-muted-foreground">{t.taxNo || '—'}</span>
      ),
    },
    {
      key: 'isDefault',
      title: '默认',
      render: (t) =>
        t.isDefault ? (
          <span className="inline-flex items-center rounded-md bg-emerald-500/10 px-2 py-0.5 text-label font-medium text-emerald-600">
            默认
          </span>
        ) : (
          <span className="text-label text-muted-foreground">—</span>
        ),
    },
    {
      key: 'createdAt',
      title: '创建时间',
      render: (t) => (
        <span className="text-label text-muted-foreground">
          {dateFmt.format(new Date(t.createdAt))}
        </span>
      ),
    },
    {
      key: 'action',
      title: '操作',
      align: 'right',
      render: (t) => (
        <div className="flex items-center justify-end gap-1">
          <Tooltip content="编辑">
            <Button variant="ghost" size="sm" onClick={() => openEdit(t)}>
              <Edit className="h-4 w-4" />
            </Button>
          </Tooltip>
          <Tooltip content="删除">
            <span className="inline-flex">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleDelete(t)}
                className="text-destructive hover:text-destructive"
                disabled={deleteMut.isPending}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </span>
          </Tooltip>
        </div>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <div>
          <AdminPageTitle>发票抬头管理</AdminPageTitle>
          <p className="page-subtitle">管理用户与企业发票抬头信息</p>
        </div>
        <Button onClick={openCreate} size="sm">
          <Plus className="h-4 w-4" />
          新建抬头
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        rowKey={(t) => t.id}
        loading={isLoading}
        // 接口未配置与“暂无抬头”分开：前者是功能没接上。
        emptyState={
          error ? (
            <ErrorState
              dense
              message="发票抬头加载失败"
              hint={error instanceof Error ? error.message : undefined}
              onRetry={() => void refetch()}
              retryLabel="重试"
            />
          ) : (
            <Empty icon={FileText} title="暂无发票抬头" variant="dense" />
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
