// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { eduApi, buildQs, type PageData } from '@/lib/edu'
import { isNotFound } from '@/lib/api-error'
import { BackButton } from '@/components/common'
import { DataTable, type Column } from '@/components/data'
import {
  BarChart3,
  Button,
  Card,
  CardContent,
  CheckCircle,
  ChevronLeft,
  DollarSign,
  SearchInput,
  Users,
} from '@ihui/ui-react'

interface SignupReport {
  id: string
  targetTitle: string
  targetType: string
  totalSignups: number
  paidSignups: number
  pendingSignups: number
  revenue: number
}

const PAGE_SIZE = 10

export default function EduReportsSignupPage() {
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
    queryKey: ['edu', 'reports', 'signup', debounced, page],
    queryFn: () =>
      eduApi<PageData<SignupReport>>(
        `/api/admin/reports/signup${buildQs({ page, pageSize: PAGE_SIZE, search: debounced })}`,
      ),
    retry: false,
  })

  const rows = data?.list ?? []
  const total = data?.total ?? 0
  const totalSignups = rows.reduce((a, r) => a + r.totalSignups, 0)
  const totalPaid = rows.reduce((a, r) => a + r.paidSignups, 0)
  const totalRevenue = rows.reduce((a, r) => a + r.revenue, 0)
  const noEndpoint = isNotFound(error)

  const columns: Column<SignupReport>[] = [
    {
      key: 'targetTitle',
      title: '名称',
      render: (r) => <span className="font-medium">{r.targetTitle}</span>,
    },
    {
      key: 'targetType',
      title: '类型',
      render: (r) => <span className="text-muted-foreground">{r.targetType}</span>,
    },
    { key: 'totalSignups', title: '报名总数', render: (r) => r.totalSignups },
    {
      key: 'paidSignups',
      title: '已支付',
      render: (r) => <span className="text-emerald-600">{r.paidSignups}</span>,
    },
    {
      key: 'pendingSignups',
      title: '待支付',
      render: (r) => <span className="text-amber-600">{r.pendingSignups}</span>,
    },
    {
      key: 'revenue',
      title: '收入',
      render: (r) => <span className="font-semibold">¥{r.revenue.toFixed(2)}</span>,
    },
  ]

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <div>
        <h1 className="text-display font-bold tracking-tight">报名报表</h1>
        <p className="mt-1 text-body text-muted-foreground">统计各课程/考试的报名与收入情况</p>
      </div>

      <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-3">
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="text-body text-muted-foreground">本页报名总数</div>
              <div className="mt-0.5 text-heading font-semibold">{totalSignups}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
              <CheckCircle className="h-5 w-5" />
            </div>
            <div>
              <div className="text-body text-muted-foreground">已支付</div>
              <div className="mt-0.5 text-heading font-semibold">{totalPaid}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
              <DollarSign className="h-5 w-5" />
            </div>
            <div>
              <div className="text-body text-muted-foreground">本页收入</div>
              <div className="mt-0.5 text-heading font-semibold">¥{totalRevenue.toFixed(2)}</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu">
            <ChevronLeft className="h-4 w-4" />
            返回
          </Link>
        </Button>
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索名称"
          size="lg"
          wrapperClassName="max-w-xs"
        />
      </div>

      <DataTable
        columns={columns}
        data={noEndpoint || error ? [] : rows}
        rowKey={(r) => r.id}
        loading={isLoading}
        emptyState={
          noEndpoint ? (
            <div className="py-3">
              <BarChart3 className="mx-auto mb-2 h-8 w-8 opacity-40" />
              报表接口未配置
            </div>
          ) : error ? (
            <div className="text-destructive">{(error as Error).message}</div>
          ) : (
            <div className="py-3">
              <BarChart3 className="mx-auto mb-2 h-8 w-8 opacity-40" />
              暂无数据
            </div>
          )
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
