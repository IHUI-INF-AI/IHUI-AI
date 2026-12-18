// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { ScrollText } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/date-utils'
import { AdminTablePage, DataTable, type Column } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface LogRow {
  id: string
  user: string
  action: string
  resource: string
  ip: string
  userAgent: string | null
  status: 'success' | 'failed'
  detail: string | null
  createdAt: string
}

const selectClass =
  'h-8 rounded-md border border-stroke-default bg-transparent px-2 py-1 text-xs shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'

export default function AdminMemberLogsPage() {
  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState('all')

  const { data: list = [], isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'member', 'logs', search, status],
    queryFn: () => {
      const qs = new URLSearchParams()
      if (search) qs.set('search', search)
      if (status !== 'all') qs.set('status', status)
      return apiOrThrow<{ list: LogRow[] }>(`/api/admin/member/logs?${qs.toString()}`).then(
        (d) => d.list ?? [],
      )
    },
  })

  const columns: Column<LogRow>[] = [
    { key: 'user', title: '用户', render: (l) => <span className="font-medium">{l.user}</span> },
    {
      key: 'action',
      title: '操作',
      render: (l) => (
        <span className="rounded bg-muted px-1.5 py-0.5 text-label font-medium">{l.action}</span>
      ),
    },
    {
      key: 'resource',
      title: '资源',
      render: (l) => <span className="text-label text-muted-foreground">{l.resource}</span>,
    },
    {
      key: 'ip',
      title: 'IP',
      render: (l) => <span className="font-mono text-label text-muted-foreground">{l.ip}</span>,
    },
    {
      key: 'status',
      title: '状态',
      render: (l) => (
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label',
            l.status === 'success'
              ? 'bg-emerald-500/10 text-emerald-600'
              : 'bg-red-500/10 text-red-600',
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              l.status === 'success' ? 'bg-emerald-500' : 'bg-red-500',
            )}
          />
          {l.status === 'success' ? '成功' : '失败'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      title: '时间',
      render: (l) => (
        <span className="text-label text-muted-foreground">{formatDate(l.createdAt)}</span>
      ),
    },
    {
      key: 'detail',
      title: '详情',
      render: (l) => (
        <span className="block max-w-[240px] break-words text-label text-muted-foreground">
          {l.detail || '-'}
        </span>
      ),
    },
  ]

  return (
    <AdminTablePage
      icon={ScrollText}
      title="会员操作日志"
      subtitle="会员用户操作行为记录"
      toolbar={
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索用户/操作"
            size="lg"
            wrapperClassName="w-full max-w-xs"
          />
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className={selectClass} aria-label="状态">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部状态</SelectItem>
              <SelectItem value="success">成功</SelectItem>
              <SelectItem value="failed">失败</SelectItem>
            </SelectContent>
          </Select>
        </div>
      }
    >
      <DataTable
        columns={columns}
        data={list}
        rowKey={(l) => l.id}
        loading={isLoading}
        errorState={
          error ? (
            <ErrorState
              dense
              message="会员日志加载失败"
              hint={(error as Error).message}
              onRetry={() => void refetch()}
            />
          ) : undefined
        }
        emptyState="暂无日志"
      />
    </AdminTablePage>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
