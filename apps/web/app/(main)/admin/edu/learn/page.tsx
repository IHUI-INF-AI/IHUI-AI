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
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { BookOpen, FolderTree, GraduationCap } from 'lucide-react'
import { eduApi, buildQs, type PageData } from '@/lib/edu'
import { Card, CardContent } from '@ihui/ui-react'

import { LearnFilter } from './LearnFilter'
import { LearnTable } from './LearnTable'
import { LearnDialog } from './LearnDialog'
import { PAGE_SIZE, EMPTY, SUB_LINKS, lessonToForm } from './helpers'
import type { Category, Lesson, LForm } from './types'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

export default function EduLearnPage() {
  const t = useTranslations('admin.edu.learn.index')
  const qc = useQueryClient()
  const [search, setSearch] = React.useState('')
  const [categoryId, setCategoryId] = React.useState('all')
  const [page, setPage] = React.useState(1)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Lesson | null>(null)
  const [form, setForm] = React.useState<LForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  React.useEffect(() => {
    setPage(1)
  }, [categoryId])

  const { data: categoriesData, isLoading: categoriesLoading, isError: categoriesError } = useQuery({
    queryKey: ['edu', 'learn', 'categories'],
    queryFn: () =>
      eduApi<{ list: Category[] }>(`/api/admin/learn/categories`).then((d) => d.list ?? []),
    retry: false,
  })
  const categories = categoriesData ?? []

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'learn', 'lessons', debounced, categoryId, page],
    queryFn: () =>
      eduApi<PageData<Lesson> & { totalSignups?: number }>(
        `/api/admin/learn/lessons${buildQs({ page, pageSize: PAGE_SIZE, search: debounced, categoryId: categoryId === 'all' ? '' : categoryId })}`,
      ),
    retry: false,
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        title: form.title.trim(),
        categoryId: form.categoryId || null,
        intro: form.intro.trim() || null,
        coverImage: form.coverImage.trim() || null,
        lecturerName: form.lecturerName.trim() || null,
        difficulty: form.difficulty || null,
        price: form.price.trim() || '0',
        originalPrice: form.originalPrice.trim() || null,
        isFree: form.isFree,
        isPublished: form.isPublished,
        sort: Number(form.sort),
      }
      if (editing)
        return eduApi(`/api/admin/learn/lessons/${encodeURIComponent(editing.id)}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      return eduApi(`/api/admin/learn/lessons`, { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'learn', 'lessons'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => eduApi(`/api/admin/learn/lessons/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'learn', 'lessons'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY, setErr, setOpen })
  function openEdit(l: Lesson) {
    openEditFormDialog({
      item: l,
      toForm: lessonToForm,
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
    if (!form.title.trim()) return setErr(t('titleRequired'))
    const price = form.price.trim() || '0'
    if (!/^\d+(\.\d{1,2})?$/.test(price)) return setErr(t('priceInvalid'))
    const originalPrice = form.originalPrice.trim()
    if (originalPrice && !/^\d+(\.\d{1,2})?$/.test(originalPrice))
      return setErr(t('originalPriceInvalid'))
    const sort = Number(form.sort)
    if (!Number.isInteger(sort) || sort < 0) return setErr(t('sortInvalid'))
    saveMut.mutate()
  }
  function handleDelete(l: Lesson) {
    void confirmDialog({ title: t('confirmDelete') }).then((ok) => {
      if (ok) deleteMut.mutate(l.id)
    })
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const lessons = data?.list ?? []
  const totalSignups = Number(data?.totalSignups ?? 0)

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />

      <div className="grid grid-cols-2 gap-2 min-[640px]:grid-cols-3 min-[1024px]:grid-cols-5">
        {SUB_LINKS.map((s) => {
          const Icon = s.icon
          return (
            <Link
              key={s.href}
              href={s.href}
              className="flex items-center gap-2 rounded-lg border border-line-container px-3 py-2.5 text-body transition-colors hover:bg-accent"
            >
              <Icon className="h-4 w-4 text-primary" />
              <span>{t(s.label)}</span>
            </Link>
          )
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-3">
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-4 p-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-700 text-white">
              <BookOpen className="h-7 w-7" />
            </div>
            <div>
              <div className="text-body text-muted-foreground">{t('totalCourses')}</div>
              <div className="mt-1 text-display font-semibold">{isLoading ? '…' : error ? '—' : total}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-4 p-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-green-400 text-white">
              <FolderTree className="h-7 w-7" />
            </div>
            <div>
              <div className="text-body text-muted-foreground">{t('totalCategories')}</div>
              <div className="mt-1 text-display font-semibold">{categoriesLoading ? '…' : categoriesError ? '—' : categories.length}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-4 p-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 text-white">
              <GraduationCap className="h-7 w-7" />
            </div>
            <div>
              <div className="text-body text-muted-foreground">{t('totalSignups')}</div>
              <div className="mt-1 text-display font-semibold">{isLoading ? '…' : error ? '—' : totalSignups}</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <LearnFilter
        search={search}
        onSearchChange={setSearch}
        categoryId={categoryId}
        onCategoryChange={setCategoryId}
        categories={categories}
        onCreate={openCreate}
      />

      <LearnTable
        rows={lessons}
        isLoading={isLoading}
        error={error}
        onRetry={() => void refetch()}
        onEdit={openEdit}
        onDelete={handleDelete}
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

      <LearnDialog
        open={open}
        editing={editing}
        form={form}
        setForm={setForm}
        err={err}
        savePending={saveMut.isPending}
        categories={categories}
        onSubmit={submit}
        onClose={closeDialog}
      />
    </AdminPageContainer>
  )
}