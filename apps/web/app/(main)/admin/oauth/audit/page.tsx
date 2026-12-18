// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { ShieldAlert } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import {
  SearchInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/date-utils'
import { AdminTablePage, DataTable, type Column } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface AuthRecord {
  id: string
  user: string
  appName: string
  clientId: string
  scopes: string[]
  ip: string
  status: 'success' | 'denied' | 'revoked'
  createdAt: string
  expiresAt: string | null
}

const selectClass =
  'h-8 rounded-md border border-stroke-default bg-transparent px-2 py-1 text-xs shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'
const STATUS_LABEL: Record<AuthRecord['status'], string> = {
  success: '成功',
  denied: '拒绝',
  revoked: '已撤销',
}
const STATUS_STYLE: Record<AuthRecord['status'], string> = {
  success: 'bg-emerald-500/10 text-emerald-600',
  denied: 'bg-red-500/10 text-red-600',
  revoked: 'bg-muted text-muted-foreground',
}

export default function AdminOAuthAuditPage() {
  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState('all')

  const { data: list = [], isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'oauth', 'audit', search, status],
    queryFn: () => {
      const qs = new URLSearchParams()
      if (search) qs.set('search', search)
      if (status !== 'all') qs.set('status', status)
      return apiOrThrow<{ list: AuthRecord[] }>(`/api/admin/oauth/audit?${qs.toString()}`).then(
        (d) => d.list ?? [],
      )
    },
  })

  const columns: Column<AuthRecord>[] = [
    { key: 'user', title: '用户', render: (r) => <span className="font-medium">{r.user}</span> },
    {
      key: 'appName',
      title: '应用',
      render: (r) => (
        <div>
          <div className="font-medium">{r.appName}</div>
          <div className="font-mono text-label text-muted-foreground">{r.clientId}</div>
        </div>
      ),
    },
    {
      key: 'scopes',
      title: '权限',
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {(r.scopes ?? []).map((s) => (
            <span key={s} className="rounded bg-muted px-1.5 py-0.5 text-label">
              {s}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'ip',
      title: 'IP',
      render: (r) => <span className="font-mono text-label text-muted-foreground">{r.ip}</span>,
    },
    {
      key: 'status',
      title: '状态',
      render: (r) => (
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label',
            STATUS_STYLE[r.status],
          )}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          {STATUS_LABEL[r.status]}
        </span>
      ),
    },
    {
      key: 'createdAt',
      title: '授权时间',
      render: (r) => (
        <span className="text-label text-muted-foreground">{formatDate(r.createdAt)}</span>
      ),
    },
    {
      key: 'expiresAt',
      title: '过期时间',
      render: (r) => (
        <span className="text-label text-muted-foreground">
          {r.expiresAt ? formatDate(r.expiresAt) : '永久'}
        </span>
      ),
    },
  ]

  return (
    <AdminTablePage
      icon={ShieldAlert}
      title="授权记录审计"
      subtitle="审计用户授权 OAuth 应用的历史记录"
      toolbar={
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索用户/应用"
            size="lg"
            wrapperClassName="w-full max-w-xs"
          />
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className={selectClass} aria-label="状态">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部状态</SelectItem>
              {Object.entries(STATUS_LABEL).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      }
    >
      <DataTable
        columns={columns}
        data={list}
        rowKey={(r) => r.id}
        loading={isLoading}
        errorState={
          error ? (
            <ErrorState
              dense
              message="授权记录加载失败"
              hint={(error as Error).message}
              onRetry={() => void refetch()}
            />
          ) : undefined
        }
        emptyState="暂无授权记录"
      />
    </AdminTablePage>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
