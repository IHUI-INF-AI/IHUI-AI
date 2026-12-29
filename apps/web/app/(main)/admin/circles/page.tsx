// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeCloseFormHandler, makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { confirmDialog, confirmDeleteAction } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'

import { CirclesFilter } from './CirclesFilter'
import { CirclesTable } from './CirclesTable'
import { CircleDialog } from './CircleDialog'
import { EMPTY_FORM, PAGE_SIZE, api, circleToForm, fetchCircles, parseCidList } from './helpers'
import { slugify } from '@ihui/shared/utils/slugify'
import type { Circle, CircleForm } from './types'
import { ListPager, AdminPageContainer } from '@/components/common'

export default function AdminCirclesPage() {
  const t = useTranslations('admin.circles')
  const qc = useQueryClient()

  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Circle | null>(null)
  const [form, setForm] = React.useState<CircleForm>(EMPTY_FORM)
  const [err, setErr] = React.useState<string | null>(null)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'circles', debounced, page],
    queryFn: () => fetchCircles({ page, search: debounced }),
    retry: false,
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const cidArr = parseCidList(form.cidList)
      const body = {
        name: form.name.trim(),
        slug: form.slug.trim() || slugify(form.name),
        description: form.description.trim() || null,
        coverImage: form.coverImage.trim() || null,
        cidList: cidArr.length > 0 ? cidArr : null,
        isPublished: form.isPublished,
      }
      return editing
        ? api(`/api/admin/circles/${editing.id}`, { method: 'PUT', body: JSON.stringify(body) })
        : api('/api/admin/circles', { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'circles'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  const toggleMut = useMutation({
    mutationFn: (item: Circle) =>
      api(`/api/admin/circles/${item.id}/show`, {
        method: 'PUT',
        body: JSON.stringify({ isPublished: !item.isPublished }),
      }),
    onSuccess: () => {
      toast.success(t('toggleSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'circles'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => api(`/api/admin/circles/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'circles'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY_FORM, setErr, setOpen })
  function openEdit(item: Circle) {
    openEditFormDialog({
      item: item,
      toForm: circleToForm,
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
    if (!form.name.trim()) return setErr(t('nameRequired'))
    if (!form.slug.trim() && !form.name.trim()) return setErr(t('slugRequired'))
    const cidArr = parseCidList(form.cidList)
    if (cidArr.length > 0) {
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      if (cidArr.some((id) => !uuidRe.test(id))) return setErr(t('cidListInvalidUuid'))
    }
    saveMut.mutate()
  }
  function handleToggle(item: Circle) {
    void confirmDialog({ title: t('toggleConfirm') }).then((ok) => {
      if (ok) toggleMut.mutate(item)
    })
  }
  function handleDelete(item: Circle) {
    confirmDeleteAction(t('deleteConfirm'), () => deleteMut.mutate(item.id))
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const list = data?.list ?? []
  const loadFailed = !!error && list.length === 0

  return (
    <AdminPageContainer>
      <CirclesFilter
        search={search}
        setSearch={setSearch}
        onCreate={openCreate}
        loadFailed={loadFailed}
      />
      <CirclesTable
        list={list}
        isLoading={isLoading}
        togglePending={toggleMut.isPending}
        deletePending={deleteMut.isPending}
        onEdit={openEdit}
        onToggle={handleToggle}
        onDelete={handleDelete}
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
      <CircleDialog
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
