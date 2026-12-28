// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeToggleAllHandler, makeToggleOneHandler } from '@/lib/list-selection-handlers'
import { makeCloseFormHandler, makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Plus } from 'lucide-react'
import { eduApi, buildQs, type PageData } from '@/lib/edu'
import { exportAllFromApi } from '@/lib/export-utils'
import { Button } from '@ihui/ui-react'

import { EMPTY, EMPTY_SEARCH, PAGE_SIZE, API, EXPORT_COLS, payLogToForm } from './helpers'
import type { PayLog, CForm, PayLogSearch } from './types'
import { PayLogFilter } from './PayLogFilter'
import { PayLogTable } from './PayLogTable'
import { PayLogDialog } from './PayLogDialog'
import { PaymentRecordDialog } from './PaymentRecordDialog'
import { ListPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'


export default function EduFinancePage() {
  const t = useTranslations('admin.edu.finance.index')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [q, setQ] = React.useState<PayLogSearch>(EMPTY_SEARCH)
  const [ids, setIds] = React.useState<string[]>([])
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<PayLog | null>(null)
  const [form, setForm] = React.useState<CForm>(EMPTY)
  const [err, setErr] = React.useState<string | null>(null)
  // G-28 登记缴费(POST /payment-record)独立于上方 legacy 支付日志 CRUD
  const [payOpen, setPayOpen] = React.useState(false)

  const params = { page, pageSize: PAGE_SIZE, ...q }
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'course-pay-log', params],
    queryFn: () => eduApi<PageData<PayLog>>(`${API}${buildQs(params)}`),
    retry: false,
  })
  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        payId: Number(form.payId),
        action: form.action.trim(),
        detail: form.detail.trim(),
      }
      return editing
        ? eduApi(`${API}/${encodeURIComponent(String(editing.id))}`, { method: 'PUT', body: JSON.stringify(body) })
        : eduApi(API, { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(editing ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'course-pay-log'] })
      closeDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: number | string) => eduApi(`${API}/${encodeURIComponent(String(id))}`, { method: 'DELETE' }),
    onSuccess: (_res, id) => {
      toast.success(t('deleteSuccess'))
      setIds((prev) => prev.filter((x) => x !== String(id)))
      qc.invalidateQueries({ queryKey: ['edu', 'course-pay-log'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const batchDeleteMut = useMutation({
    mutationFn: (ids: string[]) => eduApi(`${API}/${ids.map(encodeURIComponent).join(',')}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('batchDeleteSuccess'))
      setIds([])
      qc.invalidateQueries({ queryKey: ['edu', 'course-pay-log'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: EMPTY, setErr, setOpen })
  function openEdit(r: PayLog) {
    openEditFormDialog({
      item: r,
      toForm: payLogToForm,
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
    if (!/^\d+$/.test(form.payId.trim()) || Number(form.payId) < 1)
      return setErr(t('payIdInvalid'))
    if (!form.action.trim()) return setErr(t('actionRequired'))
    if (form.action.trim().length > 32) return setErr(t('actionTooLong'))
    saveMut.mutate()
  }
  function handleExport() {
    exportAllFromApi(API, `coursePayLog_${Date.now()}`, EXPORT_COLS, t, { params: { ...q } }).then((ok) =>
      toast[ok ? 'success' : 'error'](ok ? t('exportSuccess') : t('exportFailed')),
    )
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const rows = data?.list ?? []
  const allChecked = rows.length > 0 && rows.every((r) => ids.includes(String(r.id)))
  const toggleAll = makeToggleAllHandler(
    allChecked,
    rows.map((r) => String(r.id)),
    setIds,
  )
  const toggleOne = makeToggleOneHandler(setIds)
  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])
  function changePage(next: number) {
    setIds([])
    setPage(next)
  }
  function patchQ(patch: Partial<PayLogSearch>) {
    setQ((s) => ({ ...s, ...patch }))
    setIds([])
    setPage(1)
  }

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between gap-3">
        <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
        <Button size="sm" onClick={() => setPayOpen(true)}>
          <Plus className="h-4 w-4" />
          {t('recordTitle')}
        </Button>
      </div>
      <PayLogFilter
        q={q}
        onQChange={patchQ}
        onReset={() => {
          setQ(EMPTY_SEARCH)
          setIds([])
          setPage(1)
        }}
        onCreate={openCreate}
        onBatchDelete={() => {
          void confirmDialog({ title: t('confirmBatchDelete', { count: ids.length }) }).then(
            (ok) => {
              if (ok) batchDeleteMut.mutate(ids)
            },
          )
        }}
        onExport={handleExport}
        hasSelection={ids.length > 0}
      />
      <PayLogTable
        rows={rows}
        isLoading={isLoading}
        error={error as Error | null}
        onRetry={() => void refetch()}
        ids={ids}
        allChecked={allChecked}
        onToggleAll={toggleAll}
        onToggleOne={toggleOne}
        onEdit={openEdit}
        onDelete={(r) => {
          void confirmDialog({ title: t('confirmDelete') }).then((ok) => {
            if (ok) deleteMut.mutate(r.id)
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
        onPrev={() => changePage(Math.max(1, page - 1))}
        onNext={() => changePage(Math.min(totalPages, page + 1))}
      />
      <PayLogDialog
        open={open}
        editing={editing}
        form={form}
        onFormChange={(patch) => setForm({ ...form, ...patch })}
        onClose={closeDialog}
        onSubmit={submit}
        pending={saveMut.isPending}
        err={err}
      />
      <PaymentRecordDialog open={payOpen} onClose={() => setPayOpen(false)} />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
