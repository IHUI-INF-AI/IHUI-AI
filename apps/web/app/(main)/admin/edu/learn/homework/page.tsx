// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import {
  makeCloseFormHandler,
  makeOpenFormHandler,
  openEditFormDialog,
} from '@/lib/form-dialog'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { confirmDialog } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'

import { eduApi, buildQs, fetchAllLearnLessons, type PageData } from '@/lib/edu'
import { isNotFound } from '@/lib/api-error'

import { EMPTY, PAGE_SIZE, homeworkToForm, toIsoDateOrNull } from './helpers'
import type { Homework, HForm, LessonOption } from './types'
import { HomeworkFilter } from './HomeworkFilter'
import { HomeworkTable } from './HomeworkTable'
import { HomeworkDialog } from './HomeworkDialog'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

export default function EduLearnHomeworkPage() {
  const t = useTranslations('admin.edu.learn.homework')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [lessonId, setLessonId] = React.useState('')
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Homework | null>(null)
  const [form, setForm] = React.useState<HForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  const params = {
    page,
    pageSize: PAGE_SIZE,
    search: debounced,
    lessonId: lessonId || undefined,
  }
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'learn', 'homework', params],
    queryFn: () => eduApi<PageData<Homework>>(`/api/admin/learn/homework${buildQs(params)}`),
    retry: false,
  })

  const {
    data: lessons = [],
    isLoading: lessonsLoading,
    isError: lessonsError,
  } = useQuery({
    queryKey: ['edu', 'learn', 'homework', 'lessons'],
    queryFn: () => fetchAllLearnLessons<LessonOption>(),
    retry: false,
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        lessonId: form.lessonId,
        dueDate: toIsoDateOrNull(form.dueDate),
        status: form.status,
      }
      if (editing)
        return eduApi(`/api/admin/learn/homework/${encodeURIComponent(editing.id)}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      return eduApi(`/api/admin/learn/homework`, { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'learn', 'homework'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => eduApi(`/api/admin/learn/homework/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'learn', 'homework'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY, setErr, setOpen })
  function openEdit(h: Homework) {
    openEditFormDialog({
      item: h,
      toForm: homeworkToForm,
      setEditing,
      setForm,
      setErr,
      setOpen,
    })
  }
  const closeDialog = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing, setErr })
  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim()) {
      setErr(t('titleRequired'))
      return
    }
    if (!form.lessonId) {
      setErr(t('lessonRequired'))
      return
    }
    setErr(null)
    saveMut.mutate()
  }
  function resetFilters() {
    setSearch('')
    setLessonId('')
    setPage(1)
  }
  function changeLesson(value: string) {
    setLessonId(value)
    setPage(1)
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const rows = data?.list ?? []
  const noEndpoint = isNotFound(error)

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <HomeworkFilter
        search={search}
        onSearchChange={setSearch}
        lessonId={lessonId}
        onLessonChange={changeLesson}
        lessons={lessons}
        lessonsLoading={lessonsLoading}
        onReset={resetFilters}
        onCreate={openCreate}
      />
      <HomeworkTable
        rows={rows}
        isLoading={isLoading}
        error={error}
        noEndpoint={noEndpoint}
        onEdit={openEdit}
        onDelete={(h) => {
          void confirmDialog({ title: t('deleteConfirm', { title: h.title }) }).then((ok) => {
            if (ok) deleteMut.mutate(h.id)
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
      <HomeworkDialog
        open={open}
        editing={editing}
        form={form}
        lessons={lessons}
        lessonsLoading={lessonsLoading}
        lessonsError={lessonsError}
        onFormChange={(patch) => setForm({ ...form, ...patch })}
        onClose={closeDialog}
        onSubmit={submit}
        pending={saveMut.isPending}
        err={err}
      />
    </AdminPageContainer>
  )
}
