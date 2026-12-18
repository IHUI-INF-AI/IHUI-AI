// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { toast } from 'sonner'
import { Banknote, Check, X } from 'lucide-react'
import { Button, NativeSelect } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { TruncatedText, AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { fetchApi } from '@/lib/api'
import { useWithdrawalMachine } from '@/lib/workflows'
import { usePrompt } from '@/hooks/use-confirm'
import type { Withdrawal, WithdrawalListData, WithdrawalStatus } from './types'

const PAGE_SIZE = 20
const STATUS_OPTIONS: WithdrawalStatus[] = ['pending', 'approved', 'rejected', 'paid']
const STATUS_CLASS: Record<WithdrawalStatus, string> = {
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  approved: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  rejected: 'bg-red-500/10 text-red-600 dark:text-red-400',
  paid: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
}

/** i18n 静态映射表 — 用于消除 `t(`status.${var}`)` 动态拼接 */
const STATUS_KEY: Record<WithdrawalStatus, string> = {
  pending: 'status.pending',
  approved: 'status.approved',
  rejected: 'status.rejected',
  paid: 'status.paid',
}

export default function AdminWithdrawalPage() {
  const t = useTranslations('admin.withdrawal')
  const tr = useTranslations('common')
  const locale = useLocale()
  const qc = useQueryClient()
  const { can } = useWithdrawalMachine()
  const { prompt, PromptDialogRenderer } = usePrompt()
  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState<WithdrawalStatus | 'all'>('pending')
  const [page, setPage] = React.useState(1)

  const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
  if (search) qs.set('keyword', search)
  if (status !== 'all') qs.set('status', status)

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'withdrawal', search, status, page],
    queryFn: async () => {
      const r = await fetchApi<WithdrawalListData>(`/api/admin/finance/withdrawal?${qs.toString()}`)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const auditMut = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string
      body: { status: 'approved' | 'rejected'; remark?: string }
    }) =>
      fetchApi(`/api/admin/finance/withdrawal/${id}/audit`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    onSuccess: (_d, vars) => {
      toast.success(t(vars.body.status === 'approved' ? 'approveSuccess' : 'rejectSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'withdrawal'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  async function handleAudit(w: Withdrawal, next: 'approved' | 'rejected') {
    if (auditMut.isPending) return
    const defaultRemark = next === 'rejected' ? t('defaultRejectRemark') : ''
    const remark = await prompt({
      title: t('remarkPrompt'),
      defaultValue: defaultRemark,
    })
    if (remark === null) return
    auditMut.mutate({ id: w.id, body: { status: next, remark: remark.trim() || undefined } })
  }

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' })
  const num = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  const columns: Column<Withdrawal>[] = [
    { key: 'user', title: t('colUser'), render: (w) => w.userName ?? w.userId },
    {
      key: 'amount',
      title: t('colAmount'),
      align: 'right',
      render: (w) => <span className="font-medium tabular-nums">{num.format(w.amount)}</span>,
    },
    { key: 'channel', title: t('colChannel'), render: (w) => w.channel },
    {
      key: 'status',
      title: t('colStatus'),
      render: (w) => (
        <span className={`rounded-md px-2 py-0.5 text-label ${STATUS_CLASS[w.status]}`}>
          {t(STATUS_KEY[w.status] ?? 'status.unknown')}
        </span>
      ),
    },
    {
      key: 'remark',
      title: t('colRemark'),
      render: (w) => (
        <span className="text-label text-muted-foreground">
          <TruncatedText value={w.remark ?? '—'} className="max-w-[200px]" />
        </span>
      ),
    },
    {
      key: 'createdAt',
      title: t('colCreated'),
      render: (w) => (
        <span className="text-label text-muted-foreground">
          {fmt.format(new Date(w.createdAt))}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (w) =>
        w.status === 'pending' ? (
          <div className="inline-flex gap-1">
            <Button
              variant="outline"
              size="sm"
              disabled={auditMut.isPending || !can({ type: 'APPROVE' })}
              onClick={() => handleAudit(w, 'approved')}
            >
              <Check className="h-3.5 w-3.5" />
              {t('approve')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={auditMut.isPending || !can({ type: 'REJECT' })}
              onClick={() => handleAudit(w, 'rejected')}
            >
              <X className="h-3.5 w-3.5" />
              {t('reject')}
            </Button>
          </div>
        ) : (
          <span className="text-label text-muted-foreground">—</span>
        ),
    },
  ]

  return (
    <AdminPageContainer>
      <div>
        <AdminPageTitle className="flex items-center gap-2">
          <Banknote className="h-6 w-6 text-primary" />
          {t('title')}
        </AdminPageTitle>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
          placeholder={t('searchPlaceholder')}
          wrapperClassName="flex-1 max-w-sm"
        />
        <NativeSelect
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as WithdrawalStatus | 'all')
            setPage(1)
          }}
          className="h-9 rounded-md border border-line-container bg-transparent px-2 text-body shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
        >
          <option value="all">{t('statusAll')}</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {t(STATUS_KEY[s] ?? 'status.unknown')}
            </option>
          ))}
        </NativeSelect>
      </div>

      <DataTable
        columns={columns}
        data={list}
        rowKey={(w) => w.id}
        loading={isLoading}
        loadingRows={8}
        // 请求失败绝不能渲染成"暂无提现记录":那会把"取不到"说成"今天没人申请",
        // 管理员据此漏审。失败态走同一空态插槽，但文案与重试按钮必须区分。
        emptyState={
          isError ? (
            <span className="text-muted-foreground">
              {tr('loadFailed')}
              <Button variant="ghost" size="xs" className="ml-2" onClick={() => void refetch()}>
                {tr('retry')}
              </Button>
            </span>
          ) : (
            <span className="text-muted-foreground">{t('empty')}</span>
          )
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />

      <PromptDialogRenderer />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
