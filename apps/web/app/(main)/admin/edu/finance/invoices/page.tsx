// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'
import { Check, ChevronLeft, Receipt } from 'lucide-react'
import { eduApi, buildQs, selectClass, type PageData } from '@/lib/edu'
import { cn } from '@/lib/utils'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ErrorState } from '@/components/common/ErrorState'
import {
  Badge,
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { DataTable, type Column } from '@/components/data/DataTable'

interface Invoice {
  id: string
  userId: string
  userName: string | null
  title: string
  taxNo: string
  type: string
  amount: string
  status: string
  appliedAt: string
}
const PAGE_SIZE = 10
const STATUS_CLS: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  processing: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
  issued: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  rejected: 'bg-rose-500/10 text-rose-600 dark:text-rose-500',
}

/** i18n 静态映射表 — 用于消除 `t(`status.${var}`)` 动态拼接 */
const STATUS_KEY: Record<string, string> = {
  pending: 'status.pending',
  processing: 'status.processing',
  issued: 'status.issued',
  rejected: 'status.rejected',
}
const TYPE_KEY: Record<string, string> = {
  company: 'type.company',
  personal: 'type.personal',
}

export default function EduFinanceInvoicesPage() {
  const t = useTranslations('admin.edu.finance.invoices')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState('all')

  const debounced = useDebouncedSearch(search, () => setPage(1))
  React.useEffect(() => {
    setPage(1)
  }, [status])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'finance', 'invoices', debounced, status, page],
    queryFn: () =>
      eduApi<PageData<Invoice>>(
        `/api/admin/learn/invoices${buildQs({ page, pageSize: PAGE_SIZE, search: debounced, status: status === 'all' ? '' : status })}`,
      ),
    retry: false,
  })

  const approveMut = useMutation({
    mutationFn: (id: string) =>
      eduApi(`/api/admin/learn/invoices/${encodeURIComponent(id)}/invoiced`, {
        method: 'PUT',
      }),
    onSuccess: () => {
      toast.success(t('issueSuccess'))
      qc.invalidateQueries({ queryKey: ['edu', 'finance', 'invoices'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])
  const rows = data?.list ?? []

  const columns: Column<Invoice>[] = [
    {
      key: 'applicant',
      title: t('colApplicant'),
      render: (inv) => (
        <span className="font-medium">{inv.userName ?? inv.userId.slice(0, 8)}</span>
      ),
    },
    { key: 'title', title: t('colTitle'), render: (inv) => inv.title },
    {
      key: 'taxNo',
      title: t('colTaxNo'),
      render: (inv) => <span className="font-mono text-label">{inv.taxNo}</span>,
    },
    {
      key: 'type',
      title: t('colType'),
      render: (inv) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            'inline-flex items-center rounded-md bg-sky-500/10 px-2 py-0.5 text-label font-medium text-sky-600 dark:text-sky-400',
          )}
        >
          {t(TYPE_KEY[inv.type] ?? 'type.unknown')}
        </Badge>
      ),
    },
    {
      key: 'amount',
      title: t('colAmount'),
      render: (inv) => <span className="font-semibold">¥{inv.amount}</span>,
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (inv) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
              STATUS_CLS[inv.status] ?? 'bg-muted text-muted-foreground',
            ),
          )}
        >
          {t(STATUS_KEY[inv.status] ?? 'status.unknown')}
        </Badge>
      ),
    },
    {
      key: 'appliedAt',
      title: t('colAppliedAt'),
      render: (inv) => <span className="text-label text-muted-foreground">{inv.appliedAt}</span>,
    },
    {
      key: 'action',
      title: t('colAction'),
      align: 'right',
      render: (inv) =>
        inv.status === 'pending' ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => approveMut.mutate(inv.id)}
            disabled={approveMut.isPending}
          >
            <Check className="h-4 w-4" />
            {t('issue')}
          </Button>
        ) : null,
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/finance">
            <ChevronLeft className="h-4 w-4" />
            {t('backToFinance')}
          </Link>
        </Button>
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          size="lg"
          wrapperClassName="w-full max-w-xs"
        />
        <div className="w-full max-w-[140px]">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className={selectClass} aria-label={t('statusLabel')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('allStatus')}</SelectItem>
              <SelectItem value="pending">{t('status.pending')}</SelectItem>
              <SelectItem value="processing">{t('status.processing')}</SelectItem>
              <SelectItem value="issued">{t('status.issued')}</SelectItem>
              <SelectItem value="rejected">{t('status.rejected')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <DataTable
        columns={columns}
        data={rows}
        rowKey={(inv) => inv.id}
        loading={isLoading}
        // 报错与“没有申请”必须分开：取不到数据不能说成没人申请开票。
        emptyState={
          error ? (
            <ErrorState
              dense
              message={t('loadFailed')}
              hint={toUserFriendlyMessage(error)}
              onRetry={() => void refetch()}
              retryLabel={t('retry')}
            />
          ) : (
            <span className="inline-flex flex-col items-center gap-1 text-muted-foreground">
              <Receipt className="empty-state-icon" />
              {t('noInvoices')}
            </span>
          )
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
