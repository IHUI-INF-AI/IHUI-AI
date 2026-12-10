// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { eduApi, buildQs, type PageData } from '@/lib/edu'
import { isNotFound } from '@/lib/api-error'
import { useLocale } from 'next-intl'
import { BackButton } from '@/components/common'
import { DataTable, type Column } from '@/components/data'
import {
  BarChart3,
  BookOpen,
  Button,
  Card,
  CardContent,
  CheckCircle,
  ChevronLeft,
  Clock,
  SearchInput,
} from '@ihui/ui-react'

interface MemberStudyReport {
  id: string
  userId: string
  userName: string
  courseCount: number
  completedCount: number
  studyHours: number
  lastStudyAt: string | null
}

const PAGE_SIZE = 10

export default function EduReportsMemberStudyPage() {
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
    queryKey: ['edu', 'reports', 'memberstudy', debounced, page],
    queryFn: () =>
      eduApi<PageData<MemberStudyReport>>(
        `/api/admin/reports/member-study${buildQs({ page, pageSize: PAGE_SIZE, search: debounced })}`,
      ),
    retry: false,
  })

  const rows = data?.list ?? []
  const total = data?.total ?? 0
  const totalCourses = rows.reduce((a, r) => a + r.courseCount, 0)
  const totalCompleted = rows.reduce((a, r) => a + r.completedCount, 0)
  const totalHours = rows.reduce((a, r) => a + r.studyHours, 0)
  const noEndpoint = isNotFound(error)
  const dateFmt = new Intl.DateTimeFormat(locale, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  const columns: Column<MemberStudyReport>[] = [
    {
      key: 'userName',
      title: '会员',
      render: (r) => <span className="font-medium">{r.userName ?? r.userId.slice(0, 8)}</span>,
    },
    { key: 'courseCount', title: '学习课程', render: (r) => r.courseCount },
    {
      key: 'completedCount',
      title: '已完成',
      render: (r) => <span className="text-emerald-600">{r.completedCount}</span>,
    },
    { key: 'studyHours', title: '学习时长', render: (r) => `${r.studyHours.toFixed(1)}h` },
    {
      key: 'lastStudyAt',
      title: '最后学习',
      render: (r) => (
        <span className="text-label text-muted-foreground">
          {r.lastStudyAt ? dateFmt.format(new Date(r.lastStudyAt)) : '-'}
        </span>
      ),
    },
  ]

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <div>
        <h1 className="text-display font-bold tracking-tight">会员学习报表</h1>
        <p className="mt-1 text-body text-muted-foreground">统计各会员的学习进度与时长</p>
      </div>

      <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-3">
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="text-body text-muted-foreground">本页学习课程</div>
              <div className="mt-0.5 text-heading font-semibold">{totalCourses}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
              <CheckCircle className="h-5 w-5" />
            </div>
            <div>
              <div className="text-body text-muted-foreground">已完成</div>
              <div className="mt-0.5 text-heading font-semibold">{totalCompleted}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <div className="text-body text-muted-foreground">本页学习时长</div>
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
          placeholder="搜索会员名称"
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
