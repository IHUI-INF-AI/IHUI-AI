// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeCloseFormHandler, makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { confirmDialog, Tooltip } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { Edit, Building2 } from 'lucide-react'

import { CompanyTypeFilter } from './CompanyTypeFilter'
import { CompanyTypeDialog } from './CompanyTypeDialog'
import { PAGE_SIZE, fetchCompanyTypes, EMPTY_FORM, companyTypeToForm } from './helpers'
import { apiOrThrow } from '@/lib/api'
import type { CompanyType, CompanyTypeForm } from './types'
import { AdminPageContainer } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { formatDateOnly } from '@/lib/date-utils'
import { Badge, Button } from '@ihui/ui-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'

export default function AdminMemberCompanyTypesPage() {
  const t = useTranslations('admin.companyTypesPage')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<CompanyType | null>(null)
  const [form, setForm] = React.useState<CompanyTypeForm>(EMPTY_FORM)
  const [err, setErr] = React.useState<string | null>(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'member', 'company-types', page],
    queryFn: () => fetchCompanyTypes({ page }),
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        sort: Number(form.sort) || 0,
        status: form.status ? 1 : 0,
      }
      if (editing) {
        return apiOrThrow<{ type: CompanyType }>(`/api/admin/members/company-types/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      }
      return apiOrThrow<{ type: CompanyType }>(`/api/admin/members/company-types`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'member', 'company-types'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow(`/api/admin/members/company-types/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'member', 'company-types'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY_FORM, setErr, setOpen })
  function openEdit(type: CompanyType) {
    openEditFormDialog({
      item: type,
      toForm: companyTypeToForm,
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
    if (!form.name.trim()) {
      setErr(t('nameRequired'))
      return
    }
    saveMut.mutate()
  }
  function handleDelete(type: CompanyType) {
    void confirmDialog({ title: t('confirmDelete', { name: type.name }) }).then((ok) => {
      if (ok) deleteMut.mutate(type.id)
    })
  }

  const total = data?.total ?? 0
  const types = data?.list ?? []

  const columns: Column<CompanyType>[] = [
    {
      key: 'name',
      title: t('colName'),
      render: (row) => <span className="font-medium">{row.name}</span>,
    },
    { key: 'description', title: t('colDesc'), render: (row) => row.description ?? '—' },
    { key: 'sort', title: t('colSort'), render: (row) => row.sort },
    {
      key: 'status',
      title: t('colStatus'),
      render: (row) => {
        const enabled = row.status === 1
        return (
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                enabled
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                  : 'bg-muted text-muted-foreground',
              ),
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                enabled ? 'bg-emerald-500' : 'bg-muted-foreground',
              )}
            />
            {enabled ? t('active') : t('disabled')}
          </Badge>
        )
      },
    },
    {
      key: 'createdAt',
      title: t('colCreatedAt'),
      render: (row) => (
        <span className="text-label text-muted-foreground">
          {row.createdAt ? formatDateOnly(row.createdAt) : '-'}
        </span>
      ),
    },
    {
      key: 'actions',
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
      <CompanyTypeFilter onCreate={openCreate} />
      <DataTable
        columns={columns}
        data={types}
        rowKey={(t) => t.id}
        loading={isLoading}
        emptyState={
          error ? (
            <ErrorState
              dense
              message={t('loadFailed')}
              hint={toUserFriendlyMessage(error)}
              onRetry={() => void refetch()}
            />
          ) : (
            <div className="empty-state">
              <Building2 className="empty-state-icon" />
              {t('empty')}
            </div>
          )
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
      <CompanyTypeDialog
        open={open}
        editing={editing}
        form={form}
        setForm={setForm}
        err={err}
        savePending={saveMut.isPending}
        onSubmit={submit}
        onClose={closeDialog}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
