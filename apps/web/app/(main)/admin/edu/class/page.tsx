// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import {
  makeCloseFormHandler,
  openEditFormDialog,
} from '@/lib/form-dialog'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { confirmDeleteAction } from '@/components/feedback'
import { useTranslations } from 'next-intl'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'

import { eduApi, buildQs } from '@/lib/edu'
import { Card, CardContent } from '@ihui/ui-react'

import { EduClassFilter } from './EduClassFilter'
import { EduClassTable } from './EduClassTable'
import { EduClassDialog } from './EduClassDialog'
import { PAGE_SIZE, EMPTY, classToForm } from './helpers'
import type { ClassGroup, ClassListData, CForm, TermOption } from './types'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

export default function EduClassPage() {
  const t = useTranslations('admin.edu.class')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [termId, setTermId] = React.useState('all')
  const [businessLine, setBusinessLine] = React.useState('all')
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<ClassGroup | null>(null)
  const [form, setForm] = React.useState<CForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'class', debounced, termId, businessLine, page],
    queryFn: () =>
      eduApi<ClassListData>(
        `/api/admin/edu/classes${buildQs({
          page,
          pageSize: PAGE_SIZE,
          search: debounced,
          termId: termId !== 'all' ? termId : undefined,
          businessLine: businessLine !== 'all' ? businessLine : undefined,
        })}`,
      ),
    retry: false,
  })
  const { data: terms = [] } = useQuery({
    queryKey: ['edu', 'terms', 'class-options'],
    queryFn: async () => {
      const res = await eduApi<{ list?: TermOption[] }>('/api/edu-ai-management/term?page=1&pageSize=100')
      return res.list ?? []
    },
    retry: false,
    staleTime: 60_000,
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        termId: form.termId,
        name: form.name.trim(),
        grade: form.grade.trim() || null,
        businessLine: form.businessLine,
      }
      if (editing)
        return eduApi(`/api/admin/edu/classes/${encodeURIComponent(editing.id)}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      return eduApi(`/api/admin/edu/classes`, { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'class'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => eduApi(`/api/admin/edu/classes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'class'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function openCreate() {
    const defaultTerm = terms.find((term) => term.isCurrent) ?? terms[0]
    setEditing(null)
    setForm({ ...EMPTY, termId: defaultTerm?.id ?? '' })
    setErr(null)
    setOpen(true)
  }
  function openEdit(c: ClassGroup) {
    openEditFormDialog({
      item: c,
      toForm: classToForm,
      setEditing,
      setForm,
      setErr,
      setOpen,
    })
  }
  const closeDialog = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing, setErr })
  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.termId) {
      setErr(t('termRequired'))
      return
    }
    const name = form.name.trim()
    if (!name) {
      setErr(t('nameRequired'))
      return
    }
    if (name.length > 100) {
      setErr(t('nameTooLong'))
      return
    }
    if (form.grade.trim().length > 50) {
      setErr(t('gradeTooLong'))
      return
    }
    setErr(null)
    saveMut.mutate()
  }
  function handleDelete(c: ClassGroup) {
    confirmDeleteAction(t('deleteConfirm', { name: c.name }), () => deleteMut.mutate(c.id))
  }

  const total = data?.total ?? 0
  const totalStudents = data?.totalStudents ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const rows = data?.list ?? []

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2">
        <Card>
          <CardContent className="min-[640px]:p-3 p-3">
            <div className="text-body text-muted-foreground">{t('total')}</div>
            <div className="mt-1 text-display font-semibold">{total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 p-3">
            <div className="text-body text-muted-foreground">{t('totalStudents')}</div>
            <div className="mt-1 text-display font-semibold">{totalStudents}</div>
          </CardContent>
        </Card>
      </div>
      <EduClassFilter
        search={search}
        onSearchChange={setSearch}
        termId={termId}
        onTermChange={(v) => {
          setTermId(v)
          setPage(1)
        }}
        businessLine={businessLine}
        onBusinessLineChange={(v) => {
          setBusinessLine(v)
          setPage(1)
        }}
        terms={terms}
        onCreate={openCreate}
      />
      <EduClassTable
        list={rows}
        isLoading={isLoading}
        error={error}
        onRetry={() => void refetch()}
        deletePending={deleteMut.isPending}
        onEdit={openEdit}
        onDelete={handleDelete}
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
      <EduClassDialog
        open={open}
        editing={editing}
        form={form}
        setForm={setForm}
        terms={terms}
        err={err}
        savePending={saveMut.isPending}
        onSubmit={submit}
        onClose={closeDialog}
      />
    </AdminPageContainer>
  )
}
