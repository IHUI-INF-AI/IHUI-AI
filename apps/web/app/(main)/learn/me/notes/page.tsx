// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeCloseFormHandler, makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import { confirmDeleteAction } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { StickyNote, Plus } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { NotesList } from './NotesList'
import { NoteDialog } from './NoteDialog'
import { api, EMPTY_FORM } from './helpers'
import type { Note, NoteForm, NotesData } from './types'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'

export default function MyNotesPage() {
  const t = useTranslations('notes')
  const qc = useQueryClient()
  // 登录态门(与签到助手同型):未就绪/未登录不发注定 401 的挂载请求,改显登录引导
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()

  const [search, setSearch] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Note | null>(null)
  const [form, setForm] = React.useState<NoteForm>(EMPTY_FORM)
  const [err, setErr] = React.useState<string | null>(null)

  React.useEffect(() => {
    const tm = setTimeout(() => setDebounced(search), 300)
    return () => clearTimeout(tm)
  }, [search])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['student', 'notes', debounced],
    queryFn: () => {
      const qs = new URLSearchParams({ page: '1', pageSize: '20' })
      if (debounced) qs.set('search', debounced)
      return api<NotesData>(`/api/edu/my-notes?${qs.toString()}`)
    },
    enabled: allow,
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        title: form.title.trim() || undefined,
        content: form.content,
        isPublic: form.isPublic,
        attachments: form.attachments,
        ...(editing?.lessonId ? { lessonId: editing.lessonId } : {}),
      }
      if (editing) {
        return api(`/api/edu/notes/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      }
      return api('/api/edu/notes', { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['student', 'notes'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  const delMut = useMutation({
    mutationFn: (id: string) => api(`/api/edu/notes/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student', 'notes'] }),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY_FORM, setErr, setOpen })
  function openEdit(note: Note) {
    openEditFormDialog({
      item: note,
      toForm: (note) => ({
        title: note.title,
        content: note.content,
        isPublic: note.isPublic,
        attachments: note.attachments ?? [],
      }),
      setEditing,
      setForm,
      setErr,
      setOpen,
    })
  }
  const closeDialog = makeCloseFormHandler({
    pending: saveMut.isPending,
    setOpen,
    setEditing,
    setErr,
  })
  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.content.trim()) {
      setErr(t('contentField'))
      return
    }
    saveMut.mutate()
  }
  function handleDelete(note: Note) {
    confirmDeleteAction(t('deleteConfirm'), () => delMut.mutate(note.id))
  }

  const list = data?.list ?? []

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-4">
      <header className="flex items-start justify-between">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 page-heading">
            <StickyNote className="h-7 w-7 text-primary" />
            {t('title')}
          </h1>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          {t('create')}
        </Button>
      </header>

      <SearchInput
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('search')}
        wrapperClassName="w-full max-w-xs"
      />

      {!allow ? (
        <AuthGatePrompt message={tGate('loginRequired')} />
      ) : (
        <NotesList
          list={list}
          isLoading={isLoading}
          error={error}
          onEdit={openEdit}
          onDelete={handleDelete}
          deletePending={delMut.isPending}
          onRetry={() => void refetch()}
        />
      )}

      <NoteDialog
        open={open}
        editing={editing}
        form={form}
        setForm={setForm}
        err={err}
        savePending={saveMut.isPending}
        onSubmit={submit}
        onClose={closeDialog}
      />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
