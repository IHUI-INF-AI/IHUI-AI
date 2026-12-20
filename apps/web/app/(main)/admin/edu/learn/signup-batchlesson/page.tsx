// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import { toast } from 'sonner'
import { BookCopy, ChevronLeft, Download, Upload } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { exportToExcel } from '@/lib/export-utils'
import { cn } from '@/lib/utils'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import {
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
const selectClass =
  'h-9 w-full rounded-md border border-line-container bg-transparent px-3 py-1 text-sm shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus'

const STATUS_CFG: Record<number, { label: string; cls: string }> = {
  0: { label: '待处理', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-500' },
  1: { label: '已完成', cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500' },
  2: { label: '失败', cls: 'bg-red-500/10 text-red-600 dark:text-red-500' },
}

function statusOf(s: number) {
  return STATUS_CFG[s] ?? { label: String(s), cls: 'bg-muted text-muted-foreground' }
}

export default function AdminLearnSignupBatchLessonPage() {
  const locale = useLocale()
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [status, setStatus] = React.useState('all')
  const [search, setSearch] = React.useState('')
  const [debounced, setDebounced] = React.useState('')

  React.useEffect(() => {
    const tm = setTimeout(() => {
      setDebounced(search)
      setPage(1)
    }, 300)
    return () => clearTimeout(tm)
  }, [search])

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
      toast.success('已重新提交')
      qc.invalidateQueries({ queryKey: ['admin', 'learn', 'signup-batchlesson'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const rows = data?.list ?? []
  const total = data?.total ?? 0
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  const columns: Column<BatchLesson>[] = [
    {
      key: 'lessonTitle',
      title: '课程',
      render: (r) => <span className="font-medium">{r.lessonTitle}</span>,
    },
    {
      key: 'batchNo',
      title: '批次号',
      render: (r) => <span className="font-mono text-label">{r.batchNo}</span>,
    },
    { key: 'count', title: '报名人数', render: (r) => r.count },
    {
      key: 'successCount',
      title: '成功人数',
      render: (r) => <span className="text-emerald-600">{r.successCount}</span>,
    },
    {
      key: 'status',
      title: '状态',
      render: (r) => {
        const sc = statusOf(r.status)
        return (
          <span
            className={cn(
              'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
              sc.cls,
            )}
          >
            {sc.label}
          </span>
        )
      },
    },
    {
      key: 'createdAt',
      title: '创建时间',
      render: (r) => (
        <span className="text-label text-muted-foreground">
          {dateFmt.format(new Date(r.createdAt))}
        </span>
      ),
    },
    {
      key: 'action',
      title: '操作',
      align: 'right',
      render: (r) =>
        r.status === 2 ? (
          <Button
            variant="ghost"
            size="sm"
            disabled={retryMut.isPending}
            onClick={() => retryMut.mutate(r.id)}
          >
            重试
          </Button>
        ) : (
          <span className="text-label text-muted-foreground">—</span>
        ),
    },
  ]

  function handleExport() {
    exportToExcel(
      '批量课程报名',
      [
        { key: 'lessonTitle', title: '课程' },
        { key: 'batchNo', title: '批次号' },
        { key: 'count', title: '报名人数' },
        { key: 'successCount', title: '成功人数' },
        { key: 'status', title: '状态' },
        { key: 'createdAt', title: '创建时间' },
      ],
      rows as unknown as Record<string, unknown>[],
    )
  }

  return (
    <AdminPageContainer>
      <AdminPageHeading title="批量课程报名" subtitle="管理课程批量报名,支持导入与重试" />

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/learn">
            <ChevronLeft className="h-4 w-4" />
            返回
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
            <SelectTrigger className={selectClass} aria-label="状态筛选">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部状态</SelectItem>
              <SelectItem value="0">待处理</SelectItem>
              <SelectItem value="1">已完成</SelectItem>
              <SelectItem value="2">失败</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="relative w-full max-w-xs">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索课程或批次号"
            size="lg"
          />
        </div>
        <Button variant="outline" size="sm" onClick={handleExport} disabled={rows.length === 0}>
          <Download className="h-4 w-4" />
          导出
        </Button>
        <Button size="sm" className="ml-auto">
          <Upload className="h-4 w-4" />
          导入报名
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
              接口未配置或加载失败
            </span>
          ) : (
            <span className="inline-flex flex-col items-center gap-1 text-muted-foreground">
              <BookCopy className="empty-state-icon" />
              暂无批量课程报名记录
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
