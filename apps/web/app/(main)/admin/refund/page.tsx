// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { createRequiredFormSubmit } from '@/lib/form-dialog'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'

import { RefundStatsCards } from './RefundStatsCards'
import { RefundFilter } from './RefundFilter'
import { RefundTable } from './RefundTable'
import { RefundDialog } from './RefundDialog'
import { apiOrThrow } from '@/lib/api'
import { PAGE_SIZE } from './helpers'
import { useRefundMachine } from '@/lib/workflows'
import type { ActionState, EduRefund, PageData } from './types'
import { ListPager, PageShell, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { createCurrencyFormatter } from '@/lib/format'
import { createDateFormatter } from '@/lib/date-format'
import { useRefundActionSuccess } from './use-refund-action'

export default function AdminRefundPage() {
  const t = useTranslations('admin.refund')
  const locale = useLocale()

  const dateFmt = createDateFormatter(locale, 'yearMonthDayTime')
  const currencyFmt = createCurrencyFormatter()

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />

      <RefundStatsCards currencyFmt={currencyFmt} />
      <RefundList dateFmt={dateFmt} currencyFmt={currencyFmt} />
    </AdminPageContainer>
  )
}

function RefundList({
  dateFmt,
  currencyFmt,
}: {
  dateFmt: Intl.DateTimeFormat
  currencyFmt: Intl.NumberFormat
}) {
  const t = useTranslations('admin.refund')
  const [status, setStatus] = React.useState('all')
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [searchInput, setSearchInput] = React.useState('')
  const [action, setAction] = React.useState<ActionState | null>(null)
  const [reason, setReason] = React.useState('')
  const [err, setErr] = React.useState<string | null>(null)
  const { can, send: dispatchRefund } = useRefundMachine()

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'refund', 'list', status, page, search],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      if (status !== 'all') qs.set('status', status)
      if (search) qs.set('orderNo', search)
      return apiOrThrow<PageData<EduRefund>>(`/api/refunds?${qs.toString()}`)
    },
  })

  const onActionSuccess = useRefundActionSuccess(setAction)

  const mut = useMutation({
    mutationFn: () => {
      const url =
        action!.mode === 'audit'
          ? `/api/refunds/${action!.refund.id}/audit` // method: POST
          : `/api/refunds/${action!.refund.id}/reject` // method: POST
      const body: Record<string, unknown> =
        action!.mode === 'audit'
          ? { action: 'reject', reason: reason.trim() || undefined }
          : { reason: reason.trim() || undefined }
      return apiOrThrow(url, { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: onActionSuccess,
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  const approveMut = useMutation({
    mutationFn: () =>
      apiOrThrow(`/api/refunds/${action!.refund.id}/audit`, {
        method: 'POST',
        body: JSON.stringify({ action: 'approve', reason: reason.trim() || undefined }),
      }),
    onSuccess: onActionSuccess,
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  function openAudit(r: EduRefund) {
    setAction({ refund: r, mode: 'audit' })
    setReason(r.processMessage ?? '')
    setErr(null)
  }
  function openReject(r: EduRefund) {
    setAction({ refund: r, mode: 'reject' })
    setReason('')
    setErr(null)
  }
  function close() {
    if (mut.isPending || approveMut.isPending) return
    setAction(null)
    setErr(null)
  }
  const submit = createRequiredFormSubmit({
    setErr,
    onSubmit: () => mut.mutate(),
  })
  function doSearch(e: React.FormEvent) {
    e.preventDefault()
    setSearch(searchInput)
    setPage(1)
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const refunds = data?.list ?? []

  return (
    <PageShell className="space-y-sm">
      <RefundFilter
        status={status}
        searchInput={searchInput}
        onStatusChange={(v) => {
          setStatus(v)
          setPage(1)
        }}
        onSearchInputChange={setSearchInput}
        onSearch={doSearch}
      />

      <RefundTable
        refunds={refunds}
        isLoading={isLoading}
        error={error as Error | null}
        dateFmt={dateFmt}
        currencyFmt={currencyFmt}
        onAudit={openAudit}
        onReject={openReject}
      />

      <ListPager
        summary={t('total', { total })}
        page={page}
        totalPages={totalPages}
        pageLabel={t('page', { page, total: totalPages })}
        prevLabel={t('prev')}
        nextLabel={t('next')}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />

      <RefundDialog
        action={action}
        reason={reason}
        err={err}
        isRejectPending={mut.isPending}
        isApprovePending={approveMut.isPending}
        currencyFmt={currencyFmt}
        canApprove={can({ type: 'APPROVE_REFUND' })}
        canReject={can({ type: 'REJECT' })}
        onReasonChange={setReason}
        onClose={close}
        onSubmit={submit}
        onApprove={() => {
          setErr(null)
          if (can({ type: 'REVIEW' })) dispatchRefund({ type: 'REVIEW', reviewerId: 'admin' })
          dispatchRefund({ type: 'APPROVE_REFUND' })
          approveMut.mutate()
        }}
        onReject={() => {
          setErr(null)
          if (can({ type: 'REVIEW' })) dispatchRefund({ type: 'REVIEW', reviewerId: 'admin' })
          dispatchRefund({ type: 'REJECT', reason: reason.trim() })
          mut.mutate()
        }}
      />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
