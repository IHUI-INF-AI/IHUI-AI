// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { formatLocalDateTime } from '@/lib/date-utils'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ChevronLeft, Download, Layers } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { exportToExcel } from '@/lib/export-utils'
import { cn } from '@/lib/utils'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { Badge, Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { DataTable, type Column } from '@/components/data/DataTable'

interface SignupBatch {
  id: string
  batchNo: string
  targetTitle: string
  targetType: string
  count: number
  status: string
  createdAt: string
}

interface BatchData {
  list: SignupBatch[]
  total: number
}

const PAGE_SIZE = 10

const STATUS_CFG: Record<string, { labelKey: string; cls: string }> = {
  pending: { labelKey: 'statusPending', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-500' },
  success: {
    labelKey: 'statusSuccess',
    cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  },
  failed: { labelKey: 'statusFailed', cls: 'bg-red-500/10 text-red-600 dark:text-red-500' },
  processing: { labelKey: 'statusProcessing', cls: 'bg-sky-500/10 text-sky-600 dark:text-sky-500' },
}

function statusOf(s: string): { labelKey?: string; raw?: string; cls: string } {
  return STATUS_CFG[s] ?? { raw: s, cls: 'bg-muted text-muted-foreground' }
}

export default function AdminLearnSignupBatchPage() {
  const locale = useLocale()
  const t = useTranslations('admin.eduSignupBatch')
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const debounced = useDebouncedSearch(search, () => setPage(1))
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'learn', 'signup-batch', debounced, page],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      if (debounced) qs.set('search', debounced)
      return apiOrThrow<BatchData>(`/api/admin/learn/signup-batch?${qs.toString()}`)
    },
    retry: false,
  })

  const rows = data?.list ?? []
  const total = data?.total ?? 0
  const columns: Column<SignupBatch>[] = [
    {
      key: 'batchNo',
      title: t('colBatchNo'),
      render: (r) => <span className="font-mono text-label">{r.batchNo}</span>,
    },
    {
      key: 'targetTitle',
      title: t('colTarget'),
      render: (r) => <span className="font-medium">{r.targetTitle}</span>,
    },
    {
      key: 'targetType',
      title: t('colType'),
      render: (r) => <span className="text-muted-foreground">{r.targetType}</span>,
    },
    { key: 'count', title: t('colCount'), render: (r) => r.count },
    {
      key: 'status',
      title: t('colStatus'),
      render: (r) => {
        const sc = statusOf(r.status)
        return (
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn('inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium', sc.cls),
            )}
          >
            {sc.labelKey ? t(sc.labelKey) : sc.raw || t('statusUnknown')}
          </Badge>
        )
      },
    },
    {
      key: 'createdAt',
      title: t('colCreatedAt'),
      render: (r) => (
        <span className="text-label text-muted-foreground">
          {formatLocalDateTime(r.createdAt, locale)}
        </span>
      ),
    },
  ]

  function handleExport() {
    exportToExcel(
      t('exportSheet'),
      [
        { key: 'batchNo', title: t('colBatchNo') },
        { key: 'targetTitle', title: t('colTarget') },
        { key: 'targetType', title: t('colType') },
        { key: 'count', title: t('colCount') },
        { key: 'status', title: t('colStatus') },
        { key: 'createdAt', title: t('colCreatedAt') },
      ],
      rows as unknown as Record<string, unknown>[],
    )
  }

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/learn">
            <ChevronLeft className="h-4 w-4" />
            {t('back')}
          </Link>
        </Button>
        <div className="relative w-full max-w-xs">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchPlaceholder')}
            size="lg"
          />
        </div>
        <Button variant="outline" size="sm" onClick={handleExport} disabled={rows.length === 0}>
          <Download className="h-4 w-4" />
          {t('export')}
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        rowKey={(r) => r.id}
        loading={isLoading}
        // 接口未配置与“暂无记录”分开：前者说明功能没接上，不能说成没人报名。
        emptyState={
          (error as Error | null) ? (
            <span className="inline-flex flex-col items-center gap-1 text-muted-foreground">
              <Layers className="empty-state-icon" />
              {t('loadFailed')}
            </span>
          ) : (
            <span className="inline-flex flex-col items-center gap-1 text-muted-foreground">
              <Layers className="empty-state-icon" />
              {t('empty')}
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
