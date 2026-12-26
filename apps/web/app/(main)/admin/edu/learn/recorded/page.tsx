// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeToggleAllHandler, makeToggleOneHandler } from '@/lib/list-selection-handlers'
import {
  makeCloseFormHandler,
  createRequiredFormSubmit,
  openEditFormDialog,
  openFormDialog,
} from '@/lib/form-dialog'
import * as React from 'react'
import { confirmDialog, confirmDeleteAction } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'

import { eduApi, buildQs, type PageData } from '@/lib/edu'
import { exportAllFromApi } from '@/lib/export-utils'
import { useBatchMutation } from '@/hooks/use-batch-mutation'

import { RecordedFilter } from './RecordedFilter'
import { RecordedTable } from './RecordedTable'
import { RecordedDialog } from './RecordedDialog'
import { PAGE_SIZE, API, EMPTY_FORM, videoToForm, LEVEL_KEY, AUDIT_KEY } from './helpers'
import type { Video, CForm, RecordedSearch } from './types'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'


export default function EduLearnRecordedPage() {
  const t = useTranslations('admin.edu.learn.recorded')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [urlCourseId] = React.useState(() =>
    typeof window !== 'undefined'
      ? (new URLSearchParams(window.location.search).get('courseId') ?? '')
      : '',
  )
  const [q, setQ] = React.useState<RecordedSearch>({ title: '', label: '', creator: '' })
  const [ids, setIds] = React.useState<string[]>([])
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Video | null>(null)
  const [form, setForm] = React.useState<CForm>(EMPTY_FORM)
  const [err, setErr] = React.useState<string | null>(null)

  const params = { page, pageSize: PAGE_SIZE, courseId: urlCourseId, ...q }
  const { data, isLoading, error } = useQuery({
    queryKey: ['edu', 'course-video', params],
    queryFn: () => eduApi<PageData<Video>>(`${API}${buildQs(params)}`),
  })
  const saveMut = useMutation({
    mutationFn: () => {
      const courseId = Number(form.courseId.trim())
      const duration = Number(form.duration.trim())
      const amount = Number(form.amount)
      const videoPath = form.videoPath.trim()
      const body = {
        ...(Number.isInteger(courseId) && courseId > 0 ? { courseId } : {}),
        ...(videoPath ? { videoPath } : {}),
        title: form.title.trim(),
        subtitle: form.subtitle.trim() || null,
        content: form.content || null,
        remark: form.remark || null,
        lecturer: form.lecturer.trim() || null,
        duration: Number.isFinite(duration) && duration > 0 ? duration : null,
        adjunctUrl: form.adjunctUrl.trim() || null,
        isPay: Number(form.isPay),
        amount: Number.isFinite(amount) ? amount : 0,
        label: form.label.trim() || null,
        sort: Number(form.sort) || 0,
        creator: form.creator.trim() || null,
        binding: form.binding || null,
        status: Number(form.status),
        auditStatus: Number(form.auditStatus),
      }
      return editing
        ? eduApi(`${API}/${editing.id}`, { method: 'PUT', body: JSON.stringify(body) })
        : eduApi(API, { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'course-video'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => eduApi(`${API}/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'course-video'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const batchDeleteMut = useBatchMutation({
    endpoint: API,
    method: 'DELETE',
    queryKey: ['edu', 'course-video'],
    ids,
    mode: 'url',
    successMessage: t('batchDeleteSuccess'),
    onSuccess: () => setIds([]),
  })

  function openCreate() {
    openFormDialog({
      setEditing,
      setForm,
      form: { ...EMPTY_FORM, courseId: urlCourseId },
      setErr,
      setOpen,
    })
  }
  function openEdit(r: Video) {
    openEditFormDialog({
      item: r,
      toForm: videoToForm,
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
  function handleSearchChange(newQ: RecordedSearch) {
    setQ(newQ)
    setPage(1)
  }
  function handleReset() {
    setQ({ title: '', label: '', creator: '' })
    setPage(1)
  }
  function handleExport() {
    exportAllFromApi(
      API,
      `courseVideo_${Date.now()}`,
      [
        { key: 'id', title: t('colId') },
        { key: 'courseId', title: t('colCourseId') },
        { key: 'title', title: t('colTitle') },
        { key: 'lecturer', title: t('colLecturer') },
        { key: 'duration', title: t('colDuration') },
        {
          key: 'isPay',
          title: t('colPay'),
          formatter: (v) => (Number(v) === 1 ? t('payPaid') : t('payFree')),
        },
        { key: 'amount', title: t('colAmount') },
        { key: 'label', title: t('colLabel') },
        { key: 'hot', title: t('colHot') },
        {
          key: 'status',
          title: t('colLevel'),
          formatter: (v) => t(LEVEL_KEY[Number(v)] ?? 'level.unknown'),
        },
        {
          key: 'auditStatus',
          title: t('colAudit'),
          formatter: (v) => t(AUDIT_KEY[Number(v)] ?? 'audit.unknown'),
        },
        { key: 'creator', title: t('colCreator') },
      ],
      t,
      { params: { ...q, courseId: urlCourseId } },
    ).then((ok) => toast[ok ? 'success' : 'error'](ok ? t('exportSuccess') : t('exportFailed')))
  }
  function handleBatchDelete() {
    void confirmDialog({ title: t('batchDeleteConfirm', { count: ids.length }) }).then((ok) => {
      if (ok) batchDeleteMut.mutate()
    })
  }
  function handleDelete(r: Video) {
    confirmDeleteAction(t('deleteConfirm'), () => deleteMut.mutate(r.id))
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const rows = data?.list ?? []
  const allChecked = rows.length > 0 && rows.every((r) => ids.includes(r.id))
  const toggleAll = makeToggleAllHandler(allChecked, rows.map((r) => r.id), setIds)
  const toggleOne = makeToggleOneHandler(setIds)

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <RecordedFilter
        q={q}
        onSearchChange={handleSearchChange}
        onReset={handleReset}
        onCreate={openCreate}
        onBatchDelete={handleBatchDelete}
        onExport={handleExport}
        idsCount={ids.length}
      />
      <RecordedTable
        rows={rows}
        isLoading={isLoading}
        error={error as Error | null}
        ids={ids}
        allChecked={allChecked}
        onToggleAll={toggleAll}
        onToggleOne={toggleOne}
        onEdit={openEdit}
        onDelete={handleDelete}
        deletePending={deleteMut.isPending}
      />
      <ListPager
        summary={t('total', { total })}
        page={page}
        totalPages={totalPages}
        pageLabel={t('pageOf', { page, totalPages })}
        prevLabel={t('prev')}
        nextLabel={t('next')}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />
      <RecordedDialog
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
