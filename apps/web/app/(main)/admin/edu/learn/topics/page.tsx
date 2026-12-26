// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeOpenFormHandler, makeCloseFormHandler, makeOpenEditFormHandler } from '@/lib/form-dialog'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { makeDeleteConfirmHandler } from '@/components/feedback'
import { useTranslations } from 'next-intl'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'

import { eduApi, buildQs, type PageData } from '@/lib/edu'

import { TopicsFilter } from './TopicsFilter'
import { TopicsTable } from './TopicsTable'
import { TopicsDialog } from './TopicsDialog'
import { PAGE_SIZE, EMPTY, PRICE_RE, topicToForm } from './helpers'
import type { Topic, TForm } from './types'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

export default function EduLearnTopicsPage() {
  const t = useTranslations('admin.edu.learn.topics')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState('all')
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Topic | null>(null)
  const [form, setForm] = React.useState<TForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)

  const debounced = useDebouncedSearch(search, () => setPage(1))

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'learn', 'topics', debounced, status, page],
    queryFn: () =>
      eduApi<PageData<Topic>>(
        `/api/admin/learn/premium-topics${buildQs({
          page,
          pageSize: PAGE_SIZE,
          ...(debounced ? { search: debounced } : {}),
          ...(status !== 'all' ? { status } : {}),
        })}`,
      ),
    retry: false,
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const slug = form.slug.trim()
      const body = {
        title: form.title.trim(),
        image: form.image.trim(),
        description: form.description,
        price: form.price.trim() || '0',
        originalPrice: form.originalPrice.trim() || null,
        status: form.status,
        sort: form.sort,
        isShowIndex: form.isShowIndex,
        ...(slug ? { slug } : editing ? { slug: null } : {}),
      }
      if (editing)
        return eduApi(`/api/admin/learn/premium-topics/${encodeURIComponent(editing.id)}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      return eduApi('/api/admin/learn/premium-topics', {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      void qc.invalidateQueries({ queryKey: ['edu', 'learn', 'topics'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) =>
      eduApi(`/api/admin/learn/premium-topics/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      void qc.invalidateQueries({ queryKey: ['edu', 'learn', 'topics'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY, setErr, setOpen })
  const openEdit = makeOpenEditFormHandler({ toForm: topicToForm, setEditing, setForm, setErr, setOpen })
  const closeDialog = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing, setErr })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.title.trim()) return setErr(t('titleRequired'))
    if (!PRICE_RE.test(form.price.trim() || '0')) return setErr(t('priceInvalid'))
    const originalPrice = form.originalPrice.trim()
    if (originalPrice && !PRICE_RE.test(originalPrice)) return setErr(t('originalPriceInvalid'))
    if (!Number.isInteger(form.sort) || form.sort < 0) return setErr(t('sortInvalid'))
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
      <TopicsFilter
        search={search}
        onSearchChange={setSearch}
        status={status}
        onStatusChange={(v) => {
          setStatus(v)
          setPage(1)
        }}
        onCreate={openCreate}
      />
      <TopicsTable
        rows={rows}
        isLoading={isLoading}
        error={error}
        onRetry={() => void refetch()}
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
        onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
      />
      <TopicsDialog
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
