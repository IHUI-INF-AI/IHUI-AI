// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeToggleAllHandler, makeToggleOneHandler } from '@/lib/list-selection-handlers'
import {
  makeCloseFormHandler,
  openEditFormDialog,
  openFormDialog,
} from '@/lib/form-dialog'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { confirmDialog } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'

import { eduApi, buildQs, type PageData } from '@/lib/edu'
import { isNotFound } from '@/lib/api-error'
import { exportAllFromApi } from '@/lib/export-utils'
import { useBatchMutation } from '@/hooks/use-batch-mutation'

import { RecordedFilter } from './RecordedFilter'
import { RecordedTable } from './RecordedTable'
import { RecordedDialog } from './RecordedDialog'
import { PAGE_SIZE, API, EMPTY_FORM, videoToForm, LEVEL_KEY, AUDIT_KEY } from './helpers'
import type { Video, CForm, RecordedSearch } from './types'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

const EMPTY_SEARCH: RecordedSearch = { title: '', label: '', creator: '' }

export default function EduLearnRecordedPage() {
  const t = useTranslations('admin.edu.learn.recorded')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [courseId, setCourseId] = React.useState(() =>
    typeof window !== 'undefined'
      ? (new URLSearchParams(window.location.search).get('courseId') ?? '')
      : '',
  )
  const [q, setQ] = React.useState<RecordedSearch>(EMPTY_SEARCH)
  const [ids, setIds] = React.useState<string[]>([])
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Video | null>(null)
  const [form, setForm] = React.useState<CForm>(EMPTY_FORM)
  const [err, setErr] = React.useState<string | null>(null)

  const debouncedQ = useDebouncedSearch(q, () => setPage(1))
  const params = { page, pageSize: PAGE_SIZE, courseId: courseId || undefined, ...debouncedQ }
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'course-video', params],
    queryFn: () => eduApi<PageData<Video>>(`${API}${buildQs(params)}`),
    retry: false,
  })
  const saveMut = useMutation({
    mutationFn: () => {
      const courseIdNum = Number(form.courseId.trim())
      const duration = Number(form.duration.trim())
      const amount = Number(form.amount)
      const videoPath = form.videoPath.trim()
      const body = {
        ...(Number.isInteger(courseIdNum) && courseIdNum > 0 ? { courseId: courseIdNum } : {}),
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
        sort: Number(form.sort.trim()),
        creator: form.creator.trim() || null,
        binding: form.binding || null,
        status: Number(form.status),
        auditStatus: Number(form.auditStatus),
      }
      return editing
        ? eduApi(`${API}/${encodeURIComponent(editing.id)}`, { method: 'PUT', body: JSON.stringify(body) })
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
    mutationFn: (id: string) => eduApi(`${API}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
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
      form: { ...EMPTY_FORM, courseId },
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
  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim()) return setErr(t('titleRequired'))
    if (form.courseId.trim() && !/^[1-9]\d*$/.test(form.courseId.trim())) {
      return setErr(t('courseIdInvalid'))
    }
    if (form.duration.trim() && !/^[1-9]\d*$/.test(form.duration.trim())) {
      return setErr(t('durationInvalid'))
    }
    if (!/^\d+$/.test(form.sort.trim())) return setErr(t('sortInvalid'))
    setErr(null)
    saveMut.mutate()
  }
  function handleSearchChange(newQ: RecordedSearch) {
    setQ(newQ)
  }
  function handleReset() {
    setQ(EMPTY_SEARCH)
  }
  function handleClearCourse() {
    setCourseId('')
    setPage(1)
    if (typeof window !== 'undefined') {
      const u = new URL(window.location.href)
      u.searchParams.delete('courseId')
      window.history.replaceState(null, '', u.toString())
    }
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
      { params: { ...debouncedQ, courseId: courseId || undefined } },
    ).then((ok) => toast[ok ? 'success' : 'error'](ok ? t('exportSuccess') : t('exportFailed')))
  }
  function handleBatchDelete() {
    void confirmDialog({ title: t('batchDeleteConfirm', { count: ids.length }) }).then((ok) => {
      if (ok) batchDeleteMut.mutate()
    })
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const rows = data?.list ?? []
  const noEndpoint = isNotFound(error)
  const allChecked = rows.length > 0 && rows.every((r) => ids.includes(r.id))
  const toggleAll = makeToggleAllHandler(allChecked, rows.map((r) => r.id), setIds)
  const toggleOne = makeToggleOneHandler(setIds)

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])
  React.useEffect(() => {
    setIds([])
  }, [debouncedQ, page, courseId])

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <RecordedFilter
        q={q}
        onSearchChange={handleSearchChange}
        onReset={handleReset}
        courseId={courseId}
        onClearCourse={handleClearCourse}
        onCreate={openCreate}
        onBatchDelete={handleBatchDelete}
        onExport={handleExport}
        idsCount={ids.length}
      />
      <RecordedTable
        rows={rows}
        isLoading={isLoading}
        error={error as Error | null}
        noEndpoint={noEndpoint}
        ids={ids}
        allChecked={allChecked}
        onToggleAll={toggleAll}
        onToggleOne={toggleOne}
        onEdit={openEdit}
        onDelete={(r) => {
          void confirmDialog({ title: t('deleteConfirm', { title: r.title ?? r.id }) }).then((ok) => {
            if (ok) deleteMut.mutate(r.id)
          })
        }}
        deletePending={deleteMut.isPending}
        onRetry={() => void refetch()}
      />
      <ListPager
        summary={t('total', { total })}
        page={page}
        totalPages={totalPages}
        pageLabel={t('pageOf', { page, totalPages })}
        prevLabel={t('prev')}
        nextLabel={t('next')}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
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
