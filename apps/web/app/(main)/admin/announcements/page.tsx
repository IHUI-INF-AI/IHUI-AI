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
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { AnnouncementFilter } from './AnnouncementFilter'
import { AnnouncementTable } from './AnnouncementTable'
import { AnnouncementDialog } from './AnnouncementDialog'
import { HomeTickerPreview } from './HomeTickerPreview'
import { MaintenanceNoticeDialog } from './MaintenanceNoticeDialog'
import { api, fetchList, EMPTY_FORM, announcementToForm, buildAnnouncementPayload } from './helpers'
import type { Announcement, AnnouncementForm } from './types'
import { AdminPageContainer } from '@/components/common'

export default function AdminAnnouncementsPage() {
  const t = useTranslations('admin.announcements')
  const qc = useQueryClient()
  const [open, setOpen] = React.useState(false)
  const [noticeOpen, setNoticeOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Announcement | null>(null)
  const [form, setForm] = React.useState<AnnouncementForm>(EMPTY_FORM)
  const [err, setErr] = React.useState<string | null>(null)

  const {
    data: list = [],
    isLoading,
    isError,
  } = useQuery({ queryKey: ['admin', 'announcements'], queryFn: fetchList })

  const saveMut = useMutation({
    mutationFn: () => {
      const body = buildAnnouncementPayload(form)
      return editing
        ? api(`/api/admin/announcements/${editing.id}`, {
            method: 'PATCH',
            body: JSON.stringify(body),
          })
        : api('/api/admin/announcements', { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'announcements'] })
      qc.invalidateQueries({ queryKey: ['announcements'] })
      close()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const delMut = useMutation({
    mutationFn: (id: string) => api(`/api/admin/announcements/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'announcements'] })
      qc.invalidateQueries({ queryKey: ['announcements'] })
    },
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY_FORM, setErr, setOpen })
  function openEdit(a: Announcement) {
    openEditFormDialog({
      item: a,
      toForm: announcementToForm,
      setEditing,
      setForm,
      setErr,
      setOpen,
    })
  }
  const close = makeCloseFormHandler({ pending: saveMut.isPending, setOpen, setEditing, setErr })
  const submit = createRequiredFormSubmit({
    setErr,
    requiredValue: form.title,
    requiredMessage: t('titleRequired'),
    onSubmit: () => saveMut.mutate(),
  })

  return (
    <AdminPageContainer>
      <HomeTickerPreview />
      <AnnouncementFilter onCreate={openCreate} onSendNotice={() => setNoticeOpen(true)} />

      <AnnouncementTable
        list={list}
        isLoading={isLoading}
        isError={isError}
        deletePending={delMut.isPending}
        onEdit={openEdit}
        onDelete={delMut.mutate}
      />

      <AnnouncementDialog
        open={open}
        editing={editing}
        form={form}
        setForm={setForm}
        err={err}
        savePending={saveMut.isPending}
        onSubmit={submit}
        onClose={close}
      />

      <MaintenanceNoticeDialog open={noticeOpen} onClose={() => setNoticeOpen(false)} />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
