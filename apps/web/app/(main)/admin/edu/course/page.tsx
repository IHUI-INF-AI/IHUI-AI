// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeToggleAllHandler, makeToggleOneHandler } from '@/lib/list-selection-handlers'
import {
  makeCloseFormHandler,
  makeOpenFormHandler,
  createRequiredFormSubmit,
  openEditFormDialog,
} from '@/lib/form-dialog'
import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'

import { eduApi, buildQs, type PageData } from '@/lib/edu'
import { exportAllFromApi } from '@/lib/export-utils'
import { useBatchMutation } from '@/hooks/use-batch-mutation'

import { EMPTY, PAGE_SIZE, API, EXPORT_COLS } from './helpers'
import type { Course, CForm } from './types'
import { CourseFilter } from './CourseFilter'
import { CourseTable } from './CourseTable'
import { CourseDialog } from './CourseDialog'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

export default function EduCoursePage() {
  const t = useTranslations('admin.edu.course.index')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [q, setQ] = React.useState({ title: '', stage: '', label: '', creator: '' })
  const [settledQ, setSettledQ] = React.useState(q)
  const [ids, setIds] = React.useState<string[]>([])
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Course | null>(null)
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

  const params = { page, pageSize: PAGE_SIZE, ...settledQ }
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'course', params],
    queryFn: () => eduApi<PageData<Course>>(`${API}${buildQs(params)}`),
    retry: false,
  })
  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        title: form.title.trim(),
        subtitle: form.subtitle.trim() || null,
        content: form.content,
        remark: form.remark.trim() || null,
        remarkFile: form.remarkFile.trim() || null,
        binding: form.binding || null,
        stage: form.stage.trim() || null,
        label: form.label.trim() || null,
        creator: form.creator.trim() || null,
      }
      return editing
        ? eduApi(`${API}/${encodeURIComponent(editing.id)}`, { method: 'PUT', body: JSON.stringify(body) })
        : eduApi(API, { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'course'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => eduApi(`${API}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: (_res, id) => {
      toast.success(t('deleteSuccess'))
      setIds((prev) => prev.filter((x) => x !== id))
      qc.invalidateQueries({ queryKey: ['edu', 'course'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const batchDeleteMut = useBatchMutation({
    endpoint: API,
    method: 'DELETE',
    queryKey: ['edu', 'course'],
    ids,
    mode: 'url',
    successMessage: t('batchDeleteSuccess'),
    onSuccess: () => setIds([]),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY, setErr, setOpen })
  function openEdit(r: Course) {
    openEditFormDialog({
      item: r,
      toForm: (r) => ({
        title: r.title ?? '',
        subtitle: r.subtitle ?? '',
        content: r.content ?? '',
        remark: r.remark ?? '',
        remarkFile: r.remarkFile ?? '',
        binding: r.binding ?? '',
        stage: String(r.stage ?? 0),
        label: r.label ?? '',
        creator: r.creator ?? '',
      }),
      setEditing,
      setForm,
      setErr,
      setOpen,
    })
  }
  const closeDialog = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing, setErr })
  const submit = createRequiredFormSubmit({
    setErr,
    requiredValue: form.title,
    requiredMessage: t('titleRequired'),
    onSubmit: () => saveMut.mutate(),
  })
  function handleExport() {
    exportAllFromApi(API, `course_${Date.now()}`, EXPORT_COLS, t, { params: settledQ }).then((ok) =>
      toast[ok ? 'success' : 'error'](ok ? t('exportSuccess') : t('exportFailed')),
    )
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
      <CourseFilter
        q={q}
        onQChange={(patch) => setQ({ ...q, ...patch })}
        onReset={() => setQ({ title: '', stage: '', label: '', creator: '' })}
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
      <CourseTable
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
          void confirmDialog({ title: t('confirmDelete', { title: r.title }) }).then((ok) => {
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
      <CourseDialog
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
