// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import {
  makeCloseFormHandler,
  makeOpenFormHandler,
  createRequiredFormSubmit,
  openEditFormDialog,
} from '@/lib/form-dialog'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { Plus, Download, Network } from 'lucide-react'
import { exportAllFromApi, stripPagingParams } from '@/lib/export-utils'
import { HasPermi } from '@/components/auth/HasPermi'
import { Button } from '@ihui/ui-react'

import { DepartmentFilter } from './DepartmentFilter'
import { DepartmentTable } from './DepartmentTable'
import { DepartmentDialog, DepartmentDeleteDialog } from './DepartmentDialog'
import {
  PAGE_SIZE,
  RESOURCE,
  PERM,
  EMPTY,
  buildExportCols,
  SEARCH_FIELDS,
  FIELDS,
  itemToForm,
} from './helpers'
import { apiOrThrow } from '@/lib/api'
import type { Department, FormState, ListData } from './types'
import { ListPager, AdminPageContainer, AdminPageTitle } from '@/components/common'

type TFn = (key: string, values?: Record<string, string | number>) => string
import { finishMutationSave, finishMutationDelete } from '@/lib/mutation-feedback'

export default function UserDeptPage() {
  const t = useTranslations('admin.userDeptPage') as unknown as TFn
  const tf = useTranslations('admin.departmentFields') as unknown as TFn
  const qc = useQueryClient()
  const [search, setSearch] = React.useState<FormState>(
    Object.fromEntries(SEARCH_FIELDS.map((f) => [f.key, ''])),
  )
  const [page, setPage] = React.useState(1)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Department | null>(null)
  const [form, setForm] = React.useState<FormState>(EMPTY)
  const [delId, setDelId] = React.useState<string | null>(null)

  const params = React.useMemo(() => {
    const p: Record<string, string> = { pageNum: String(page), pageSize: String(PAGE_SIZE) }
    for (const f of SEARCH_FIELDS) {
      const v = search[f.key]?.trim()
      if (v) p[f.key] = v
    }
    return p
  }, [search, page])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', PERM, params],
    queryFn: () => apiOrThrow<ListData>(`${RESOURCE}?${new URLSearchParams(params)}`),
  })
  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const saveMut = useMutation({
    mutationFn: () =>
      editing
        ? apiOrThrow(`${RESOURCE}/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) })
        : apiOrThrow(RESOURCE, { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () =>
      finishMutationSave({
        invalidate: () => qc.invalidateQueries({ queryKey: ['admin', PERM] }),
        close,
        edited: Boolean(editing),
        toast,
        updatedText: t('updated'),
        createdText: t('created'),
      }),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const delMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`${RESOURCE}/${id}`, { method: 'DELETE' }),
    onSuccess: () =>
      finishMutationDelete({
        invalidate: () => qc.invalidateQueries({ queryKey: ['admin', PERM] }),
        clearSelection: () => setDelId(null),
        toast,
      }),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY, setOpen })
  function openEdit(item: Department) {
    openEditFormDialog({
      item: item,
      toForm: itemToForm,
      setEditing,
      setForm,
      setOpen,
    })
  }
  const close = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing })
  const submit = createRequiredFormSubmit({
    setErr: (message) => {
      if (message) toast.error(message)
    },
    validate: () => {
      const missing = FIELDS.find((f) => f.required && !form[f.key]?.trim())
      return missing ? t('required', { label: tf(missing.label) }) : null
    },
    onSubmit: () => saveMut.mutate(),
  })
  function handleReset() {
    setSearch(Object.fromEntries(SEARCH_FIELDS.map((f) => [f.key, ''])))
    setPage(1)
  }
  async function handleExport() {
    const ok = await exportAllFromApi(
      RESOURCE,
      t('exportName'),
      buildExportCols((k) => tf(k)),
      undefined,
      { pageParam: 'pageNum', params: stripPagingParams(params) },
    )
    if (!ok) toast.error(t('exportFailed'))
  }

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <AdminPageTitle className="flex items-center gap-2">
          <Network className="h-6 w-6 text-primary" />
          {t('title')}
        </AdminPageTitle>
        <div className="flex gap-2">
          <HasPermi code={`${PERM}:export`}>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-4 w-4" />
              {t('exportBtn')}
            </Button>
          </HasPermi>
          <HasPermi code={`${PERM}:add`}>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              {t('addBtn')}
            </Button>
          </HasPermi>
        </div>
      </div>

      <DepartmentFilter
        search={search}
        onSearchChange={(key, value) => setSearch({ ...search, [key]: value })}
        onSearch={() => setPage(1)}
        onReset={handleReset}
      />

      <DepartmentTable
        list={list}
        isLoading={isLoading}
        onEdit={openEdit}
        onDelete={(id) => setDelId(id)}
      />

      {total > 0 && (
        <ListPager
          summary={t('summary', { total, page, totalPages })}
          page={page}
          totalPages={totalPages}
          prevLabel={t('prev')}
          nextLabel={t('next')}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => p + 1)}
        />
      )}

      <DepartmentDialog
        open={open}
        editing={editing}
        form={form}
        setForm={setForm}
        savePending={saveMut.isPending}
        onSubmit={submit}
        onClose={close}
      />

      <DepartmentDeleteDialog
        open={delId !== null}
        delPending={delMut.isPending}
        onConfirm={() => delId && delMut.mutate(delId)}
        onCancel={() => setDelId(null)}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠