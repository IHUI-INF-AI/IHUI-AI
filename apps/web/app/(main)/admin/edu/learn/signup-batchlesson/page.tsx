// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { selectClass } from '@/lib/form-styles'

import * as React from 'react'
import { formatLocalDateTime } from '@/lib/date-utils'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { BookCopy, ChevronLeft, Download, Upload } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { exportToExcel } from '@/lib/export-utils'
import { cn } from '@/lib/utils'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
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

interface BatchLesson {
  id: string
  lessonTitle: string
  batchNo: string
  count: number
  successCount: number
  status: number
  createdAt: string
}

interface BatchLessonData {
  list: BatchLesson[]
  total: number
}

const PAGE_SIZE = 10

const STATUS_CFG: Record<number, { labelKey: string; cls: string }> = {
  0: { labelKey: 'statusPending', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-500' },
  1: { labelKey: 'statusSuccess', cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500' },
  2: { labelKey: 'statusFailed', cls: 'bg-red-500/10 text-red-600 dark:text-red-500' },
}

function statusOf(s: number): { labelKey?: string; label?: string; cls: string } {
  return STATUS_CFG[s] ?? { label: String(s), cls: 'bg-muted text-muted-foreground' }
}

export default function AdminLearnSignupBatchLessonPage() {
  const locale = useLocale()
  const t = useTranslations('admin.eduSignupBatchLesson')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [status, setStatus] = React.useState('all')
  const [search, setSearch] = React.useState('')
  const debounced = useDebouncedSearch(search, () => setPage(1))
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'learn', 'signup-batchlesson', debounced, status, page],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      if (debounced) qs.set('search', debounced)
      if (status !== 'all') qs.set('status', status)
      return apiOrThrow<BatchLessonData>(`/api/admin/learn/signup-batchlesson?${qs.toString()}`)
    },
    retry: false,
  })

  const retryMut = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow(`/api/admin/learn/signup-batchlesson/${id}/retry`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(t('retryToast'))
      qc.invalidateQueries({ queryKey: ['admin', 'learn', 'signup-batchlesson'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const rows = data?.list ?? []
  const total = data?.total ?? 0
  const columns: Column<BatchLesson>[] = [
    {
      key: 'lessonTitle',
      title: t('colLesson'),
      render: (r) => <span className="font-medium">{r.lessonTitle}</span>,
    },
    {
      key: 'batchNo',
      title: t('colBatchNo'),
      render: (r) => <span className="font-mono text-label">{r.batchNo}</span>,
    },
    { key: 'count', title: t('colCount'), render: (r) => r.count },
    {
      key: 'successCount',
      title: t('colSuccessCount'),
      render: (r) => <span className="text-emerald-600">{r.successCount}</span>,
    },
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
            {sc.labelKey ? t(sc.labelKey) : sc.label}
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
    {
      key: 'action',
      title: t('colAction'),
      align: 'right',
      render: (r) =>
        r.status === 2 ? (
          <Button
            variant="ghost"
            size="sm"
            disabled={retryMut.isPending}
            onClick={() => retryMut.mutate(r.id)}
          >
            {t('retry')}
          </Button>
        ) : (
          <span className="text-label text-muted-foreground">—</span>
        ),
    },
  ]

  function handleExport() {
    exportToExcel(
      t('exportSheet'),
      [
        { key: 'lessonTitle', title: t('colLesson') },
        { key: 'batchNo', title: t('colBatchNo') },
        { key: 'count', title: t('colCount') },
        { key: 'successCount', title: t('colSuccessCount') },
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
        <div className="w-full max-w-[160px]">
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v)
              setPage(1)
            }}
          >
            <SelectTrigger className={selectClass} aria-label={t('statusFilterAria')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('statusAll')}</SelectItem>
              <SelectItem value="0">{t('statusPending')}</SelectItem>
              <SelectItem value="1">{t('statusSuccess')}</SelectItem>
              <SelectItem value="2">{t('statusFailed')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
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
        <Button size="sm" className="ml-auto">
          <Upload className="h-4 w-4" />
          {t('importAction')}
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        rowKey={(r) => r.id}
        loading={isLoading}
        // 接口未配置与“暂无记录”分开：前者是功能没接上。
        emptyState={
          (error as Error | null) ? (
            <span className="inline-flex flex-col items-center gap-1 text-muted-foreground">
              <BookCopy className="empty-state-icon" />
              {t('loadFailed')}
            </span>
          ) : (
            <span className="inline-flex flex-col items-center gap-1 text-muted-foreground">
              <BookCopy className="empty-state-icon" />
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
