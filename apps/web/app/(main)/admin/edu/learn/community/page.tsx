// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import {
  makeOpenEditFormHandler,
  makeCloseFormHandler,
  makeOpenFormHandler,
  createRequiredFormSubmit,
} from '@/lib/form-dialog'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { confirmDialog } from '@/components/feedback'
import { useTranslations } from 'next-intl'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'

import { eduApi, buildQs, fetchAllLearnLessons, type PageData } from '@/lib/edu'
import { isNotFound } from '@/lib/api-error'

import { CommunityFilter } from './CommunityFilter'
import { CommunityTable } from './CommunityTable'
import { CommunityDialog } from './CommunityDialog'
import { PAGE_SIZE, EMPTY, topicToForm } from './helpers'
import type { LessonOption, Topic, TForm } from './types'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

export default function EduLearnCommunityPage() {
  const t = useTranslations('admin.edu.learn.community')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState('all')
  const [lessonId, setLessonId] = React.useState('all')
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Topic | null>(null)
  const [form, setForm] = React.useState<TForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  const params = {
    page,
    pageSize: PAGE_SIZE,
    search: debounced,
    status: status === 'all' ? '' : status,
    lessonId: lessonId === 'all' ? '' : lessonId,
  }
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'learn', 'community', params],
    queryFn: () => eduApi<PageData<Topic>>(`/api/admin/learn/community${buildQs(params)}`),
    retry: false,
  })

  const { data: lessons = [], isLoading: lessonsLoading } = useQuery({
    queryKey: ['edu', 'learn', 'lessons', 'options'],
    queryFn: () => fetchAllLearnLessons<LessonOption>(),
    retry: false,
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        title: form.title.trim(),
        content: form.content.trim() || null,
        lessonId: form.lessonId || null,
        status: form.status,
        isPinned: form.isPinned,
      }
      if (editing)
        return eduApi(`/api/admin/learn/community/${encodeURIComponent(editing.id)}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      return eduApi(`/api/admin/learn/community`, { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'learn', 'community'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => eduApi(`/api/admin/learn/community/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'learn', 'community'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY, setErr, setOpen })
  const openEdit = makeOpenEditFormHandler({ toForm: topicToForm, setEditing, setForm, setErr, setOpen })
  const closeDialog = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing, setErr })
  const submit = createRequiredFormSubmit({
    setErr,
    requiredValue: form.title,
    requiredMessage: t('titleRequired'),
    onSubmit: () => saveMut.mutate(),
  })
  function resetFilters() {
    setSearch('')
    setStatus('all')
    setLessonId('all')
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
      <CommunityFilter
        search={search}
        onSearchChange={setSearch}
        status={status}
        onStatusChange={(v) => {
          setStatus(v)
          setPage(1)
        }}
        lessonId={lessonId}
        onLessonChange={(v) => {
          setLessonId(v)
          setPage(1)
        }}
        lessons={lessons}
        lessonsLoading={lessonsLoading}
        onReset={resetFilters}
        onCreate={openCreate}
      />
      <CommunityTable
        rows={rows}
        isLoading={isLoading}
        error={error as Error | null}
        onRetry={() => void refetch()}
        noEndpoint={noEndpoint}
        onEdit={openEdit}
        onDelete={(r) => {
          void confirmDialog({ title: t('deleteConfirm', { title: r.title }) }).then((ok) => {
            if (ok) deleteMut.mutate(r.id)
          })
        }}
        deletePending={deleteMut.isPending}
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
      <CommunityDialog
        open={open}
        editing={editing}
        form={form}
        lessons={lessons}
        lessonsLoading={lessonsLoading}
        setForm={setForm}
        err={err}
        savePending={saveMut.isPending}
        onSubmit={submit}
        onClose={closeDialog}
      />
    </AdminPageContainer>
  )
}
