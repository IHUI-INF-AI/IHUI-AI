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
  Building2,
  Button,
  Card,
  CardContent,
  ChevronLeft,
  Clock,
  SearchInput,
  Users,
} from '@ihui/ui-react'

interface CompanyStudyReport {
  id: string
  companyName: string
  employeeCount: number
  activeEmployees: number
  totalStudyHours: number
  completedCourses: number
}

const PAGE_SIZE = 10

export default function EduReportsCompanyStudyPage() {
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
    queryKey: ['edu', 'reports', 'companystudy', debounced, page],
    queryFn: () =>
      eduApi<PageData<CompanyStudyReport>>(
        `/api/admin/reports/company-study${buildQs({ page, pageSize: PAGE_SIZE, search: debounced })}`,
      ),
    retry: false,
  })

  const rows = data?.list ?? []
  const total = data?.total ?? 0
  const totalEmployees = rows.reduce((a, r) => a + r.employeeCount, 0)
  const totalActive = rows.reduce((a, r) => a + r.activeEmployees, 0)
  const totalHours = rows.reduce((a, r) => a + r.totalStudyHours, 0)
  const noEndpoint = isNotFound(error)

  const columns: Column<CompanyStudyReport>[] = [
    {
      key: 'companyName',
      title: '公司',
      render: (r) => <span className="font-medium">{r.companyName}</span>,
    },
    { key: 'employeeCount', title: '员工数', render: (r) => r.employeeCount },
    {
      key: 'activeEmployees',
      title: '活跃员工',
      render: (r) => <span className="text-emerald-600">{r.activeEmployees}</span>,
    },
    {
      key: 'totalStudyHours',
      title: '学习时长',
      render: (r) => `${r.totalStudyHours.toFixed(1)}h`,
    },
    { key: 'completedCourses', title: '完成课程', render: (r) => r.completedCourses },
  ]

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <div>
        <h1 className="text-display font-bold tracking-tight">公司学习报表</h1>
        <p className="mt-1 text-body text-muted-foreground">统计各公司的员工学习活跃度与时长</p>
      </div>

      <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-3">
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-body text-muted-foreground">本页员工总数</div>
              <div className="mt-0.5 text-heading font-semibold">{totalEmployees}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="text-body text-muted-foreground">活跃员工</div>
              <div className="mt-0.5 text-heading font-semibold">{totalActive}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <div className="text-body text-muted-foreground">本页总时长</div>
              <div className="mt-0.5 text-heading font-semibold">{totalHours.toFixed(1)}h</div>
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
          placeholder="搜索公司名称"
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
