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
import { confirmDeleteAction } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'

import { eduApi, buildQs, type PageData } from '@/lib/edu'

import { EMPTY, PAGE_SIZE } from './helpers'
import type { Teacher, TForm } from './types'
import { TeacherFilter } from './TeacherFilter'
import { TeacherTable } from './TeacherTable'
import { TeacherDialog } from './TeacherDialog'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

export default function EduTeacherPage() {
  const t = useTranslations('admin.edu.teacher')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Teacher | null>(null)
  const [form, setForm] = React.useState<TForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'teacher', debounced, page],
    queryFn: () =>
      eduApi<PageData<Teacher>>(
        `/api/admin/edu/teachers${buildQs({ page, pageSize: PAGE_SIZE, search: debounced })}`,
      ),
    retry: false,
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        nickname: form.nickname.trim(),
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        bio: form.bio.trim() || null,
        status: form.status,
      }
      if (editing)
        return eduApi(`/api/admin/edu/teachers/${encodeURIComponent(editing.id)}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      return eduApi(`/api/admin/edu/teachers`, {
        method: 'POST',
        body: JSON.stringify({ ...body, password: form.password }),
      })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'teacher'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) =>
      eduApi(`/api/admin/edu/teachers/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'teacher'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY, setErr, setOpen })
  function openEdit(tc: Teacher) {
    openEditFormDialog({
      item: tc,
      toForm: (tc) => ({
        nickname: tc.nickname,
        phone: tc.phone ?? '',
        email: tc.email ?? '',
        bio: tc.bio ?? '',
        password: '',
        status: tc.status,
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
    if (!form.nickname.trim()) return setErr(t('nicknameRequired'))
    if (!form.phone.trim() && !form.email.trim()) return setErr(t('contactRequired'))
    if (!editing && form.password.length < 6) return setErr(t('passwordMin'))
    saveMut.mutate()
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const rows = data?.list ?? []

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <TeacherFilter search={search} onSearchChange={setSearch} onCreate={openCreate} />
      <TeacherTable
        rows={rows}
        isLoading={isLoading}
        error={error}
        onRetry={() => void refetch()}
        onEdit={openEdit}
        onDelete={(tc) => {
          confirmDeleteAction(t('deleteConfirm'), () => deleteMut.mutate(tc.id))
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
      <TeacherDialog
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