// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { confirmDialog } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'

import { eduApi, buildQs, type PageData } from '@/lib/edu'

import { EMPTY, PAGE_SIZE } from './helpers'
import type { Certificate, Template, CForm } from './types'
import { CertificateFilter } from './CertificateFilter'
import { CertificateTable } from './CertificateTable'
import { CertificateDialog } from './CertificateDialog'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'

export default function EduCertificatePage() {
  const t = useTranslations('admin.edu.certificate')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState('all')
  const [open, setOpen] = React.useState(false)
  const [form, setForm] = React.useState<CForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  React.useEffect(() => {
    setPage(1)
  }, [status])

  const { data: tplData } = useQuery({
    queryKey: ['edu', 'cert', 'templates'],
    queryFn: async () => {
      const all: Template[] = []
      for (let page = 1; page <= 50; page++) {
        const d = await eduApi<{ list?: Template[]; total?: number }>(
          `/api/admin/certificates/templates${buildQs({ page, pageSize: 100 })}`,
        )
        const rows = d.list ?? []
        all.push(...rows)
        if (rows.length < 100 || (d.total && all.length >= d.total)) break
      }
      return all
    },
    retry: false,
  })
  const templates = tplData ?? []

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'cert', debounced, status, page],
    queryFn: () =>
      eduApi<PageData<Certificate>>(
        `/api/admin/certificates${buildQs({ page, pageSize: PAGE_SIZE, search: debounced, status: status === 'all' ? '' : status })}`,
      ),
    retry: false,
  })

  const createMut = useMutation({
    mutationFn: () => {
      const body = {
        userId: form.userId.trim(),
        title: form.title.trim(),
        recipientName: form.recipientName.trim() || undefined,
        source: form.source || undefined,
        templateId: form.templateId || undefined,
        issuedAt: form.issuedAt ? new Date(form.issuedAt).toISOString() : undefined,
      }
      return eduApi(`/api/admin/certificates`, { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(t('issueSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'cert'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const statusMut = useMutation({
    mutationFn: ({ id, next }: { id: string; next: number }) =>
      eduApi(`/api/admin/certificates/${encodeURIComponent(id)}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: next }),
      }),
    onSuccess: () => {
      toast.success(t('updateSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'cert'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => eduApi(`/api/admin/certificates/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'cert'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function closeDialog() {
    if (createMut.isPending) return
    setOpen(false)
    setForm(EMPTY)
    setErr(null)
  }
  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.userId.trim()) return setErr(t('userIdRequired'))
    if (!form.title.trim()) return setErr(t('titleRequired'))
    createMut.mutate()
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const rows = data?.list ?? []

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <CertificateFilter
        search={search}
        onSearchChange={setSearch}
        status={status}
        onStatusChange={setStatus}
        onCreate={() => {
          setForm(EMPTY)
          setErr(null)
          setOpen(true)
        }}
      />
      <CertificateTable
        rows={rows}
        isLoading={isLoading}
        error={error as Error | null}
        onRetry={() => void refetch()}
        onStatusChange={(c, next) => statusMut.mutate({ id: c.id, next })}
        onDelete={(c) => {
          void confirmDialog({ title: t('confirmDelete') }).then((ok) => {
            if (ok) deleteMut.mutate(c.id)
          })
        }}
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
      <CertificateDialog
        open={open}
        form={form}
        onFormChange={(patch) => setForm({ ...form, ...patch })}
        onClose={closeDialog}
        onSubmit={submit}
        pending={createMut.isPending}
        err={err}
        templates={templates}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
