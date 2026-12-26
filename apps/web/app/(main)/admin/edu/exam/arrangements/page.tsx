// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeCloseFormHandler, makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import { makeDeleteConfirmHandler } from '@/components/feedback'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { useTranslations } from 'next-intl'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { eduApi, buildQs, fetchAllAdminExamPapers, type PageData } from '@/lib/edu'

import { ArrangementsFilter } from './ArrangementsFilter'
import { ArrangementsTable } from './ArrangementsTable'
import { ArrangementsDialog } from './ArrangementsDialog'
import { PAGE_SIZE, EMPTY, arrangementToForm, toIsoDateOrNull } from './helpers'
import type { AForm, Arrangement, Paper } from './types'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

export default function EduExamArrangementsPage() {
  const t = useTranslations('admin.edu.exam.arrangements')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [paperId, setPaperId] = React.useState('all')
  const debounced = useDebouncedSearch(search, () => setPage(1))
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Arrangement | null>(null)
  const [form, setForm] = React.useState<AForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)

  const { data: papersData } = useQuery({
    queryKey: ['edu', 'exam', 'papers', 'all'],
    queryFn: () => fetchAllAdminExamPapers<Paper>().then((list) => ({ list })),
    retry: false,
  })
  const papers = papersData?.list ?? []

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'exam', 'arrangements', debounced, paperId, page],
    queryFn: () =>
      eduApi<PageData<Arrangement>>(
        `/api/admin/edu/exam/arrangements${buildQs({ page, pageSize: PAGE_SIZE, search: debounced || undefined, paperId: paperId === 'all' ? undefined : paperId })}`,
      ),
    retry: false,
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const startTime = toIsoDateOrNull(form.startTime)
      const endTime = toIsoDateOrNull(form.endTime)
      if (!startTime || !endTime) throw new Error(t('timeRequired'))
      if (new Date(endTime) <= new Date(startTime)) throw new Error(t('timeRangeInvalid'))
      const duration = Math.trunc(Number(form.duration))
      if (!Number.isFinite(duration) || duration < 1) throw new Error(t('durationInvalid'))
      const body = {
        paperId: form.paperId,
        title: form.title.trim(),
        startTime,
        endTime,
        location: form.location.trim() || null,
        invigilator: form.invigilator.trim() || null,
        duration,
        status: form.status,
      }
      if (editing)
        return eduApi(`/api/admin/edu/exam/arrangements/${encodeURIComponent(editing.id)}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      return eduApi(`/api/admin/edu/exam/arrangements`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'exam', 'arrangements'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) =>
      eduApi(`/api/admin/edu/exam/arrangements/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'exam', 'arrangements'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY, setErr, setOpen })
  function openEdit(a: Arrangement) {
    openEditFormDialog({
      item: a,
      toForm: arrangementToForm,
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
    if (!form.paperId) return setErr(t('paperRequired'))
    if (!form.title.trim()) return setErr(t('titleRequired'))
    const startTime = toIsoDateOrNull(form.startTime)
    const endTime = toIsoDateOrNull(form.endTime)
    if (!startTime || !endTime) return setErr(t('timeRequired'))
    if (new Date(endTime) <= new Date(startTime)) return setErr(t('timeRangeInvalid'))
    const duration = Number(form.duration)
    if (!Number.isInteger(duration) || duration < 1) return setErr(t('durationInvalid'))
    saveMut.mutate()
  }
  const handleDelete = makeDeleteConfirmHandler(t('deleteConfirm'), (id) => deleteMut.mutate(id))

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const rows = data?.list ?? []

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <ArrangementsFilter
        onCreate={openCreate}
        search={search}
        onSearchChange={setSearch}
        paperId={paperId}
        onPaperChange={(v) => { setPaperId(v); setPage(1) }}
        papers={papers}
      />
      <ArrangementsTable
        rows={rows}
        isLoading={isLoading}
        error={error}
        papers={papers}
        onEdit={openEdit}
        onDelete={handleDelete}
        deletePending={deleteMut.isPending}
        onRetry={() => void refetch()}
      />
      <ListPager
        summary={t('totalItems', { total })}
        page={page}
        totalPages={totalPages}
        pageLabel={t('pageOf', { page, totalPages })}
        prevLabel={t('prev')}
        nextLabel={t('next')}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
      />
      <ArrangementsDialog
        open={open}
        editing={editing}
        form={form}
        setForm={setForm}
        err={err}
        savePending={saveMut.isPending}
        papers={papers}
        onSubmit={submit}
        onClose={closeDialog}
      />
    </AdminPageContainer>
  )
}