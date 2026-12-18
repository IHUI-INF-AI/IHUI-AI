// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Wallet as WalletIcon } from 'lucide-react'
import { z } from 'zod'
import { SearchInput } from '@ihui/ui-react/search-input'
import { useZodForm } from '@/hooks/use-zod-form'
import { fetchApi } from '@/lib/api'
import type { Wallet, WalletListData } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'

const PAGE_SIZE = 20

const filterSchema = z.object({
  keyword: z.string().max(64, 'maxLength'),
})
type FilterForm = z.infer<typeof filterSchema>

const STATUS_CLASS: Record<number, string> = {
  0: 'bg-muted text-muted-foreground',
  1: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  2: 'bg-red-500/10 text-red-600 dark:text-red-400',
}

/** i18n 静态映射表 — 用于消除 `t(`status.${var}`)` 动态拼接 */
const STATUS_KEY: Record<number, string> = {
  0: 'status.0',
  1: 'status.1',
  2: 'status.2',
}

export default function AdminWalletPage() {
  const t = useTranslations('admin.wallet')
  const locale = useLocale()
  const [page, setPage] = React.useState(1)
  const { form } = useZodForm<FilterForm>({
    schema: filterSchema,
    defaultValues: { keyword: '' },
  })
  const search = form.watch('keyword')
  const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
  if (search) qs.set('keyword', search)

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'wallet', search, page],
    queryFn: async () => {
      const r = await fetchApi<WalletListData>(`/api/admin/finance/wallet?${qs.toString()}`)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' })
  const num = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  const columns: Column<Wallet>[] = [
    {
      key: 'user',
      title: t('colUser'),
      render: (w) => w.userName ?? w.userId,
    },
    {
      key: 'balance',
      title: t('colBalance'),
      align: 'right',
      render: (w) => (
        <span
          className={`font-medium tabular-nums ${
            w.balance >= 0
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-red-600 dark:text-red-400'
          }`}
        >
          {num.format(w.balance)}
        </span>
      ),
    },
    {
      key: 'frozenBalance',
      title: t('colFrozen'),
      align: 'right',
      render: (w) => <span className="tabular-nums">{num.format(w.frozenBalance)}</span>,
    },
    {
      key: 'totalRecharge',
      title: t('colRecharge'),
      align: 'right',
      render: (w) => <span className="tabular-nums">{num.format(w.totalRecharge)}</span>,
    },
    {
      key: 'totalConsume',
      title: t('colConsume'),
      align: 'right',
      render: (w) => <span className="tabular-nums">{num.format(w.totalConsume)}</span>,
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (w) => (
        <span
          className={`rounded-md px-2 py-0.5 text-label ${STATUS_CLASS[w.status] ?? STATUS_CLASS[0]}`}
        >
          {t(STATUS_KEY[w.status] ?? 'status.unknown')}
        </span>
      ),
    },
    {
      key: 'updatedAt',
      title: t('colUpdated'),
      render: (w) => (
        <span className="text-label text-muted-foreground">{fmt.format(new Date(w.updatedAt))}</span>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div>
        <AdminPageTitle className="flex items-center gap-2">
          <WalletIcon className="h-6 w-6 text-primary" />
          {t('title')}
        </AdminPageTitle>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      <form onSubmit={form.handleSubmit(() => undefined)} className="flex items-center gap-2">
        <SearchInput
          {...form.register('keyword')}
          placeholder={t('searchPlaceholder')}
          aria-invalid={!!form.formState.errors.keyword}
          wrapperClassName="flex-1 max-w-sm"
        />
      </form>

      <DataTable
        columns={columns}
        data={list}
        rowKey={(w) => w.id}
        loading={isLoading}
        loadingRows={8}
        emptyState={<span className="text-muted-foreground">{t('empty')}</span>}
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
