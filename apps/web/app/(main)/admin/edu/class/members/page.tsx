// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'
import { eduApi, buildQs, type PageData } from '@/lib/edu'

import { EMPTY, PAGE_SIZE } from './helpers'
import type { Member, MForm } from './types'
import { MemberFilter } from './MemberFilter'
import { MemberTable } from './MemberTable'
import { MemberDialog } from './MemberDialog'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

export default function EduClassMembersPage() {
  const t = useTranslations('admin.eduClassMembers')
  const qc = useQueryClient()
  const [classId, setClassId] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [open, setOpen] = React.useState(false)
  const [form, setForm] = React.useState<MForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['edu', 'class', 'members', classId, page],
    queryFn: () =>
      eduApi<PageData<Member>>(
        `/api/admin/edu/classes/${classId}/members${buildQs({ page, pageSize: PAGE_SIZE })}`,
      ),
    enabled: !!classId,
    retry: false,
  })

  const addMut = useMutation({
    mutationFn: () =>
      eduApi(`/api/admin/edu/classes/${classId}/members`, {
        method: 'POST',
        body: JSON.stringify({ userId: form.userId.trim() }),
      }),
    onSuccess: () => {
      toast.success(t('addSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'class', 'members', classId] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const removeMut = useMutation({
    mutationFn: (id: string) =>
      eduApi(`/api/admin/edu/classes/${classId}/members/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('removeSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'class', 'members', classId] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function closeDialog() {
    if (addMut.isPending) return
    setOpen(false)
    setForm(EMPTY)
    setErr(null)
  }
  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.userId.trim()) return setErr(t('userIdRequired'))
    addMut.mutate()
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const rows = data?.list ?? []

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <MemberFilter
        classId={classId}
        onClassIdChange={(v) => {
          setClassId(v)
          setPage(1)
        }}
        onAddMember={() => {
          setForm(EMPTY)
          setErr(null)
          setOpen(true)
        }}
      />
      <MemberTable
        rows={rows}
        isLoading={isLoading}
        error={error}
        classId={classId}
        onRemove={(m) => {
          void confirmDialog({ title: t('confirmRemove') }).then((ok) => {
            if (ok) removeMut.mutate(m.id)
          })
        }}
        removePending={removeMut.isPending}
      />
      {classId && rows.length > 0 && (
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
      )}
      <MemberDialog
        open={open}
        form={form}
        onFormChange={(patch) => setForm({ ...form, ...patch })}
        onClose={closeDialog}
        onSubmit={submit}
        pending={addMut.isPending}
        err={err}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
