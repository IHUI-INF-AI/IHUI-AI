// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'
import { Loading } from '@ihui/ui-react'
import { eduApi, fetchAllAdminExamPapers } from '@/lib/edu'

import { EMPTY } from './helpers'
import type { Paper, Question, QForm } from './types'
import { QuestionsFilter } from './QuestionsFilter'
import { QuestionsTable } from './QuestionsTable'
import { QuestionsDialog } from './QuestionsDialog'
import { PageShell } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

function QuestionsContent() {
  const t = useTranslations('admin.edu.exam.questions')
  const router = useRouter()
  const sp = useSearchParams()
  const qc = useQueryClient()
  const initialPaper = sp.get('paperId') ?? ''
  const [paperId, setPaperId] = React.useState(initialPaper)
  const [typeFilter, setTypeFilter] = React.useState<string>('all')
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Question | null>(null)
  const [form, setForm] = React.useState<QForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)

  const { data: papersData } = useQuery({
    queryKey: ['edu', 'exam', 'papers', 'all'],
    queryFn: () => fetchAllAdminExamPapers<Paper>().then((list) => ({ list })),
    retry: false,
  })
  const papers = papersData?.list ?? []

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'exam', 'questions', paperId],
    queryFn: () =>
      eduApi<{ list: Question[] }>(`/api/admin/exam/papers/${encodeURIComponent(paperId)}/questions`).then(
        (d) => d.list ?? [],
      ),
    enabled: !!paperId,
    retry: false,
  })

  const createMut = useMutation({
    mutationFn: () =>
      eduApi(`/api/admin/exam/papers/${encodeURIComponent(paperId)}/questions`, {
        method: 'POST',
        body: JSON.stringify(buildBody()),
      }),
    onSuccess: () => {
      toast.success(t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'exam', 'questions', paperId] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const updateMut = useMutation({
    mutationFn: () =>
      eduApi(`/api/admin/exam/questions/${encodeURIComponent(editing?.id ?? '')}`, {
        method: 'PUT',
        body: JSON.stringify(buildBody()),
      }),
    onSuccess: () => {
      toast.success(t('updateSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'exam', 'questions', paperId] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => eduApi(`/api/admin/exam/questions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'exam', 'questions', paperId] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function buildBody() {
    const body: Record<string, unknown> = {
      type: form.type,
      title: form.title.trim(),
      score: String(Number(form.score)),
      sortOrder: Number(form.sortOrder),
    }
    const options = form.options.trim()
    const answer = form.answer.trim()
    const analysis = form.analysis.trim()
    if (options) body.options = JSON.parse(options)
    else if (editing) body.options = null
    if (answer) body.answer = JSON.parse(answer)
    else if (editing) body.answer = null
    if (analysis) body.analysis = analysis
    else if (editing) body.analysis = null
    return body
  }
  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY, setErr, setOpen })
  function openEdit(q: Question) {
    openEditFormDialog({
      item: q,
      toForm: (q) => ({
        type: q.type,
        title: q.title,
        score: q.score,
        sortOrder: String(q.sortOrder),
        options: q.options ? JSON.stringify(q.options, null, 2) : '',
        answer: q.answer ? JSON.stringify(q.answer, null, 2) : '',
        analysis: q.analysis || '',
      }),
      setEditing,
      setForm,
      setErr,
      setOpen,
    })
  }
  function closeDialog() {
    if (createMut.isPending || updateMut.isPending) return
    setOpen(false)
    setEditing(null)
    setErr(null)
  }
  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!paperId) return setErr(t('paperRequired'))
    if (!form.title.trim()) return setErr(t('titleRequired'))
    const score = Number(form.score)
    if (!form.score.trim() || !Number.isFinite(score) || score <= 0) return setErr(t('scoreInvalid'))
    const sort = Number(form.sortOrder)
    if (!form.sortOrder.trim() || !Number.isInteger(sort) || sort < 0) return setErr(t('sortInvalid'))
    try {
      if (form.options.trim()) JSON.parse(form.options)
    } catch (e) {
      return setErr(t('optionsJsonError', { msg: toUserFriendlyMessage(e) }))
    }
    try {
      if (form.answer.trim()) JSON.parse(form.answer)
    } catch (e) {
      return setErr(t('answerJsonError', { msg: toUserFriendlyMessage(e) }))
    }
    if (editing) updateMut.mutate()
    else createMut.mutate()
  }
  function onPaperChange(v: string) {
    setPaperId(v)
    const p = new URLSearchParams(sp.toString())
    if (v) p.set('paperId', v)
    else p.delete('paperId')
    router.replace(`/admin/edu/exam/questions?${p.toString()}`)
  }
  function handleDelete(q: Question) {
    void confirmDialog({ title: t('confirmDelete') }).then((ok) => {
      if (ok) deleteMut.mutate(q.id)
    })
  }

  const all = data ?? []
  const questions = typeFilter === 'all' ? all : all.filter((q) => q.type === typeFilter)
  const saving = createMut.isPending || updateMut.isPending

  return (
    <PageShell adminSurface className="space-y-sm">
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />

      <QuestionsFilter
        paperId={paperId}
        onPaperChange={onPaperChange}
        typeFilter={typeFilter}
        onTypeFilterChange={setTypeFilter}
        papers={papers}
        onCreate={openCreate}
      />

      <QuestionsTable
        rows={questions}
        isLoading={isLoading}
        error={error as Error | null}
        onRetry={() => void refetch()}
        hasPaperId={!!paperId}
        onEdit={openEdit}
        onDelete={handleDelete}
        deletePending={deleteMut.isPending}
      />

      <QuestionsDialog
        open={open}
        editing={editing}
        form={form}
        onFormChange={(patch) => setForm({ ...form, ...patch })}
        onClose={closeDialog}
        onSubmit={submit}
        pending={saving}
        err={err}
      />
    </PageShell>
  )
}

export default function EduExamQuestionsPage() {
  const t = useTranslations('admin.edu.exam.questions')
  return (
    <React.Suspense
      fallback={
        <div role="status" className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      }
    >
      <QuestionsContent />
    </React.Suspense>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
