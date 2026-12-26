// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import {
  makeCloseFormHandler,
  makeOpenFormHandler,
  createRequiredFormSubmit,
  openEditFormDialog,
} from '@/lib/form-dialog'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { confirmDialog } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'
import { FileText, ListChecks, Settings2 } from 'lucide-react'
import { eduApi, buildQs, fetchAllAdminExamPapers, type PageData } from '@/lib/edu'

import { EMPTY, PAGE_SIZE, API } from './helpers'
import type { Paper, PaperForm } from './types'
import { ExamFilter } from './ExamFilter'
import { ExamTable } from './ExamTable'
import { ExamDialog } from './ExamDialog'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { StatCard } from '@/components/common/stat-card'

export default function EduExamPage() {
  const t = useTranslations('admin.edu.exam.index')
  const qc = useQueryClient()
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Paper | null>(null)
  const [form, setForm] = React.useState<PaperForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'exam', 'papers', debounced, page],
    queryFn: () =>
      eduApi<PageData<Paper>>(`${API}${buildQs({ page, pageSize: PAGE_SIZE, search: debounced })}`),
    retry: false,
  })
  const { data: allPapers = [], isLoading: statsLoading, error: statsError } = useQuery({
    queryKey: ['edu', 'exam', 'papers', 'stats'],
    queryFn: () => fetchAllAdminExamPapers<Paper>(),
    retry: false,
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const duration = Number(form.duration)
      if (!Number.isInteger(duration) || duration < 1 || duration > 600) {
        throw new Error(t('durationInvalid'))
      }
      const body = {
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        totalScore: form.totalScore,
        passScore: form.passScore,
        duration,
        isPublished: form.isPublished,
        isRandom: form.isRandom,
        status: form.status ? 1 : 0,
        paperType: form.paperType,
        questionDisordered: form.questionDisordered,
        optionDisordered: form.optionDisordered,
        difficulty: form.difficulty,
        categoryId: form.cidList[0] || null,
        cidList: form.cidList,
      }
      return editing
        ? eduApi(`${API}/${encodeURIComponent(editing.id)}`, { method: 'PUT', body: JSON.stringify(body) })
        : eduApi(API, { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'exam', 'papers'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => eduApi(`${API}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'exam', 'papers'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY, setErr, setOpen })
  function openEdit(p: Paper) {
    openEditFormDialog({
      item: p,
      toForm: (p) => ({
        title: p.title,
        description: p.description ?? '',
        totalScore: p.totalScore,
        passScore: p.passScore,
        duration: String(p.duration),
        isPublished: p.isPublished,
        isRandom: p.isRandom,
        status: p.status !== 0,
        cidList: p.cidList ?? [],
        questionDisordered: p.questionDisordered ?? false,
        optionDisordered: p.optionDisordered ?? false,
        difficulty: p.difficulty ?? 2,
        paperType: p.paperType ?? 'normal',
      }),
      setEditing,
      setForm,
      setErr,
      setOpen,
    })
  }
  const closeDialog = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing, setErr })
  const submit = createRequiredFormSubmit({
    setErr,
    requiredValue: form.title,
    requiredMessage: t('titleRequired'),
    onSubmit: () => {
      const duration = Number(form.duration)
      if (!Number.isInteger(duration) || duration < 1 || duration > 600) {
        setErr(t('durationInvalid'))
        return
      }
      saveMut.mutate()
    },
  })
  function handleDelete(p: Paper) {
    void confirmDialog({ title: t('confirmDelete') }).then((ok) => {
      if (ok) deleteMut.mutate(p.id)
    })
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const papers = data?.list ?? []

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />

      <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
        <StatCard
          icon={FileText}
          label={t('totalPapers')}
          value={statsLoading ? '…' : statsError ? '—' : allPapers.length}
          gradient="bg-gradient-to-br from-indigo-500 to-purple-700"
        />
        <StatCard
          icon={ListChecks}
          label={t('published')}
          value={statsLoading ? '…' : statsError ? '—' : allPapers.filter((p) => p.isPublished).length}
          gradient="bg-gradient-to-br from-emerald-500 to-green-400"
        />
        <StatCard
          icon={Settings2}
          label={t('random')}
          value={statsLoading ? '…' : statsError ? '—' : allPapers.filter((p) => p.isRandom).length}
          gradient="bg-gradient-to-br from-teal-500 to-emerald-600"
        />
      </div>

      <ExamFilter search={search} onSearchChange={setSearch} onCreate={openCreate} />

      <ExamTable
        rows={papers}
        isLoading={isLoading}
        error={error}
        onEdit={openEdit}
        onDelete={handleDelete}
        deletePending={deleteMut.isPending}
        onRetry={() => void refetch()}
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

      <ExamDialog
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