// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import { ChevronLeft, Download, Layers, Upload } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { exportToExcel } from '@/lib/export-utils'
import { cn } from '@/lib/utils'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { Button, SearchInput } from '@ihui/ui-react'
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

const STATUS_CFG: Record<string, { label: string; cls: string }> = {
  pending: { label: '待处理', cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-500' },
  success: { label: '已完成', cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500' },
  failed: { label: '失败', cls: 'bg-red-500/10 text-red-600 dark:text-red-500' },
  processing: { label: '处理中', cls: 'bg-sky-500/10 text-sky-600 dark:text-sky-500' },
}

function statusOf(s: string) {
  return STATUS_CFG[s] ?? { label: s || '未知', cls: 'bg-muted text-muted-foreground' }
}

export default function AdminLearnSignupBatchPage() {
  const locale = useLocale()
  const [page, setPage] = React.useState(1)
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
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  const columns: Column<SignupBatch>[] = [
    {
      key: 'batchNo',
      title: '批次号',
      render: (r) => <span className="font-mono text-label">{r.batchNo}</span>,
    },
    {
      key: 'targetTitle',
      title: '目标',
      render: (r) => <span className="font-medium">{r.targetTitle}</span>,
    },
    {
      key: 'targetType',
      title: '类型',
      render: (r) => <span className="text-muted-foreground">{r.targetType}</span>,
    },
    { key: 'count', title: '人数', render: (r) => r.count },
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
  ]

  function handleExport() {
    exportToExcel(
      '批量报名',
      [
        { key: 'batchNo', title: '批次号' },
        { key: 'targetTitle', title: '目标' },
        { key: 'targetType', title: '类型' },
        { key: 'count', title: '人数' },
        { key: 'status', title: '状态' },
        { key: 'createdAt', title: '创建时间' },
      ],
      rows as unknown as Record<string, unknown>[],
    )
  }

  return (
    <AdminPageContainer>
      <div>
        <AdminPageTitle>批量报名管理</AdminPageTitle>
        <p className="page-subtitle">管理批量报名记录,支持导入与导出</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/learn">
            <ChevronLeft className="h-4 w-4" />
            返回
          </Link>
        </Button>
        <div className="relative w-full max-w-xs">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索批次号或名称"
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
        // 接口未配置与“暂无记录”分开：前者说明功能没接上，不能说成没人报名。
        emptyState={
          (error as Error | null) ? (
            <span className="inline-flex flex-col items-center gap-1 text-muted-foreground">
              <Layers className="empty-state-icon" />
              接口未配置或加载失败
            </span>
          ) : (
            <span className="inline-flex flex-col items-center gap-1 text-muted-foreground">
              <Layers className="empty-state-icon" />
              暂无批量报名记录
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
