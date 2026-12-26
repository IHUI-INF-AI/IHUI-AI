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

import { EMPTY, PAGE_SIZE, UUID_RE } from './helpers'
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

  React.useEffect(() => {
    const fromQuery = new URLSearchParams(window.location.search).get('classId')
    if (fromQuery?.trim()) setClassId(fromQuery.trim())
  }, [])

  const validClassId = UUID_RE.test(classId)
  const encodedClassId = encodeURIComponent(classId)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'class', 'members', classId, page],
    queryFn: () =>
      eduApi<PageData<Member>>(
        `/api/admin/edu/classes/${encodedClassId}/members${buildQs({ page, pageSize: PAGE_SIZE })}`,
      ),
    enabled: validClassId,
    retry: false,
  })

  const addMut = useMutation({
    mutationFn: () =>
      eduApi(`/api/admin/edu/classes/${encodedClassId}/members`, {
        method: 'POST',
        body: JSON.stringify({ userId: form.userId.trim(), role: form.role }),
      }),
    onSuccess: () => {
      toast.success(t('addSuccess'))
      void qc.invalidateQueries({ queryKey: ['edu', 'class'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const removeMut = useMutation({
    mutationFn: (id: string) =>
      eduApi(
        `/api/admin/edu/classes/${encodedClassId}/members/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
      ),
    onSuccess: () => {
      toast.success(t('removeSuccess'))
      void qc.invalidateQueries({ queryKey: ['edu', 'class'] })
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
    const userId = form.userId.trim()
    if (!userId) return setErr(t('userIdRequired'))
    if (!UUID_RE.test(userId)) return setErr(t('userIdInvalid'))
    addMut.mutate()
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const rows = validClassId ? (data?.list ?? []) : []

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <MemberFilter
        classId={classId}
        onClassIdChange={(v) => {
          setClassId(v.trim())
          setPage(1)
        }}
        canAdd={validClassId}
        onAddMember={() => {
          setForm(EMPTY)
          setErr(null)
          setOpen(true)
        }}
      />
      <MemberTable
        rows={rows}
        isLoading={validClassId && isLoading}
        error={validClassId ? error : null}
        classId={validClassId ? classId : ''}
        invalidClassId={classId.length > 0 && !validClassId}
        onRetry={() => void refetch()}
        onRemove={(m) => {
          const name = m.userNickname ?? m.userEmail ?? (m.userId ? m.userId.slice(0, 8) : '-')
          void confirmDialog({ title: t('confirmRemove', { name }) }).then((ok) => {
            if (ok) removeMut.mutate(m.id)
          })
        }}
        removePending={removeMut.isPending}
      />
      {validClassId && rows.length > 0 && (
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