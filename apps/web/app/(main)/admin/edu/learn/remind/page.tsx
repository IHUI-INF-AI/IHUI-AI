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

import { eduApi, buildQs, type PageData } from '@/lib/edu'
import { isNotFound } from '@/lib/api-error'

import { LearnRemindFilter } from './LearnRemindFilter'
import { LearnRemindTable } from './LearnRemindTable'
import { LearnRemindDialog } from './LearnRemindDialog'
import { PAGE_SIZE, EMPTY, remindToForm } from './helpers'
import type { Remind, RForm } from './types'
import { ListPager, AdminPageContainer } from '@/components/common'

export default function EduLearnRemindPage() {
  const t = useTranslations('admin.edu.learn.remind')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Remind | null>(null)
  const [form, setForm] = React.useState<RForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  const params = { page, pageSize: PAGE_SIZE, search: debounced }
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'learn', 'remind', params],
    queryFn: () => eduApi<PageData<Remind>>(`/api/admin/learn/reminds${buildQs(params)}`),
    retry: false,
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        title: form.title.trim(),
        userId: Number(form.userId || 0),
        content: form.content.trim() || null,
        remindAt: form.remindAt || undefined,
        type: form.type,
        isRead: form.isRead,
      }
      if (editing)
        return eduApi(`/api/admin/learn/reminds/${encodeURIComponent(editing.id)}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      return eduApi(`/api/admin/learn/reminds`, { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'learn', 'remind'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => eduApi(`/api/admin/learn/reminds/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'learn', 'remind'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY, setErr, setOpen })
  function openEdit(r: Remind) {
    openEditFormDialog({
      item: r,
      toForm: remindToForm,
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
    if (!/^\d+$/.test(form.userId.trim())) return setErr(t('userIdInvalid'))
    setErr(null)
    saveMut.mutate()
  }
  function resetFilters() {
    setSearch('')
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
      <LearnRemindFilter
        search={search}
        onSearchChange={setSearch}
        onReset={resetFilters}
        onCreate={openCreate}
      />

      <LearnRemindTable
        list={rows}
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
        summary={t('total', { total })}
        page={page}
        totalPages={totalPages}
        pageLabel={t('pageOf', { page, totalPages })}
        prevLabel={t('prev')}
        nextLabel={t('next')}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
      />

      <LearnRemindDialog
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
