// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeToggleAllHandler, makeToggleOneHandler } from '@/lib/list-selection-handlers'
import { makeCloseFormHandler, makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'

import { eduApi, buildQs, type PageData } from '@/lib/edu'
import { exportAllFromApi } from '@/lib/export-utils'
import { useBatchMutation } from '@/hooks/use-batch-mutation'

import { EMPTY, PAGE_SIZE, API, LIST_API, EXPORT_COLS } from './helpers'
import type { Category, CForm } from './types'
import { CategoryFilter } from './CategoryFilter'
import { CategoryTable } from './CategoryTable'
import { CategoryDialog } from './CategoryDialog'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

function isNonNegativeInt(v: string) {
  const s = v.trim()
  if (!s) return false
  const n = Number(s)
  return Number.isInteger(n) && n >= 0
}

export default function EduCourseCategoriesPage() {
  const t = useTranslations('admin.edu.course.categories')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [q, setQ] = React.useState({ code: '', name: '', prentId: '', status: '' })
  const [settledQ, setSettledQ] = React.useState(q)
  const [ids, setIds] = React.useState<string[]>([])
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Category | null>(null)
  const [form, setForm] = React.useState<CForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (q === settledQ) return
    const timer = setTimeout(() => {
      setSettledQ(q)
      setPage(1)
      setIds([])
    }, 300)
    return () => clearTimeout(timer)
  }, [q, settledQ])

  const params = { page, pageSize: PAGE_SIZE, showAll: '1', ...settledQ }
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'category-dictionary', params],
    queryFn: () => eduApi<PageData<Category>>(`${LIST_API}${buildQs(params)}`),
    retry: false,
  })
  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        code: form.code.trim(),
        name: form.name.trim(),
        prentId: form.prentId.trim() || null,
        typeId: form.typeId.trim() || null,
        isInvalid: Number(form.isInvalid),
        sort: Number(form.sort) || 0,
      }
      return editing
        ? eduApi(`${API}/${encodeURIComponent(editing.id)}`, { method: 'PUT', body: JSON.stringify(body) })
        : eduApi(API, { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'category-dictionary'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => eduApi(`${API}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: (_res, id) => {
      toast.success(t('deleteSuccess'))
      setIds((prev) => prev.filter((x) => x !== id))
      qc.invalidateQueries({ queryKey: ['edu', 'category-dictionary'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const batchDeleteMut = useBatchMutation({
    endpoint: API,
    method: 'DELETE',
    queryKey: ['edu', 'category-dictionary'],
    ids,
    mode: 'url',
    successMessage: t('batchDeleteSuccess'),
    onSuccess: () => setIds([]),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY, setErr, setOpen })
  function openEdit(r: Category) {
    openEditFormDialog({
      item: r,
      toForm: (r) => ({
        code: r.code ?? '',
        name: r.name ?? '',
        prentId: r.prentId !== undefined && r.prentId !== null ? String(r.prentId) : '',
        typeId: r.typeId ?? '',
        isInvalid: String(r.isInvalid ?? 0),
        sort: String(r.sort ?? 0),
      }),
      setEditing,
      setForm,
      setErr,
      setOpen,
    })
  }
  const closeDialog = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing, setErr })
  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.code.trim()) return setErr(t('codeRequired'))
    if (!form.typeId.trim()) return setErr(t('typeIdRequired'))
    if (form.prentId.trim() && !isNonNegativeInt(form.prentId)) return setErr(t('parentIdInvalid'))
    if (!isNonNegativeInt(form.sort)) return setErr(t('sortInvalid'))
    saveMut.mutate()
  }
  function handleExport() {
    exportAllFromApi(LIST_API, `categoryDictionary_${Date.now()}`, EXPORT_COLS, t, {
      params: { showAll: '1', ...settledQ },
    }).then((ok) => toast[ok ? 'success' : 'error'](ok ? t('exportSuccess') : t('exportFailed')))
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const rows = data?.list ?? []
  const allChecked = rows.length > 0 && rows.every((r) => ids.includes(r.id))
  const toggleAll = makeToggleAllHandler(allChecked, rows.map((r) => r.id), setIds)
  const toggleOne = makeToggleOneHandler(setIds)

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <CategoryFilter
        q={q}
        onQChange={(patch) => setQ({ ...q, ...patch })}
        onReset={() => setQ({ code: '', name: '', prentId: '', status: '' })}
        onCreate={openCreate}
        onBatchDelete={() => {
          void confirmDialog({ title: t('confirmBatchDelete', { count: ids.length }) }).then(
            (ok) => {
              if (ok) batchDeleteMut.mutate()
            },
          )
        }}
        onExport={handleExport}
        selectionCount={ids.length}
      />
      <CategoryTable
        rows={rows}
        isLoading={isLoading}
        error={error as Error | null}
        onRetry={() => void refetch()}
        ids={ids}
        allChecked={allChecked}
        onToggleAll={toggleAll}
        onToggleOne={toggleOne}
        onEdit={openEdit}
        onDelete={(r) => {
          void confirmDialog({
            title: t('confirmDelete', { name: r.name || r.code }),
          }).then((ok) => {
            if (ok) deleteMut.mutate(r.id)
          })
        }}
        deletePending={deleteMut.isPending}
      />
      <ListPager
        summary={t('totalItems', { count: total })}
        page={page}
        totalPages={totalPages}
        pageLabel={t('pageInfo', { page, totalPages })}
        prevLabel={t('prevPage')}
        nextLabel={t('nextPage')}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
      />
      <CategoryDialog
        open={open}
        editing={editing}
        form={form}
        onFormChange={(patch) => setForm({ ...form, ...patch })}
        onClose={closeDialog}
        onSubmit={submit}
        pending={saveMut.isPending}
        err={err}
      />
    </AdminPageContainer>
  )
}
