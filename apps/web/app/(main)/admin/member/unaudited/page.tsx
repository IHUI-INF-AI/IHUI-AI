// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ChevronLeft, UserCheck, Users, UserX } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { formatDateOnly } from '@/lib/date-utils'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data'

interface MemberUser {
  id: string
  nickname: string | null
  phone: string | null
  email: string | null
  level: number
  status: number
  createdAt: string | null
}

interface ListData {
  list: MemberUser[]
  total: number
}

const PAGE_SIZE = 10

export default function AdminMemberUnauditedPage() {
  const qc = useQueryClient()
  const [search, setSearch] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [page, setPage] = React.useState(1)

  React.useEffect(() => {
    const tm = setTimeout(() => {
      setDebounced(search)
      setPage(1)
    }, 300)
    return () => clearTimeout(tm)
  }, [search])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'member', 'unaudited', debounced, page],
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
        status: 'pending',
      })
      if (debounced) qs.set('search', debounced)
      return apiOrThrow<ListData>(`/api/admin/users?${qs.toString()}`)
    },
  })

  const auditMut = useMutation({
    mutationFn: (p: { id: string; action: 'approve' | 'reject' }) =>
      apiOrThrow(`/api/admin/users/${p.id}/audit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: p.action }),
      }),
    onSuccess: (_data, vars) => {
      toast.success(vars.action === 'approve' ? '已通过审核' : '已拒绝')
      qc.invalidateQueries({ queryKey: ['admin', 'member', 'unaudited'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0

  const columns: Column<MemberUser>[] = [
    {
      key: 'user',
      title: '用户',
      render: (u) => (
        <span className="font-medium">{u.nickname || u.phone || u.email || u.id}</span>
      ),
    },
    {
      key: 'contact',
      title: '联系方式',
      render: (u) => (
        <div className="meta-text">
          <div>{u.phone || '-'}</div>
          <div className="text-muted-foreground/80">{u.email || '-'}</div>
        </div>
      ),
    },
    {
      key: 'level',
      title: '等级',
      render: (u) => {
        const levelLabel = ['普通', '白银', '黄金', '钻石'][u.level] ?? '普通'
        return (
          <span
            className={cn(
              'inline-flex rounded px-1.5 py-0.5 text-label',
              u.level >= 2 ? 'bg-amber-500/10 text-amber-600' : 'bg-muted text-muted-foreground',
            )}
          >
            {levelLabel}
          </span>
        )
      },
    },
    {
      key: 'createdAt',
      title: '申请时间',
      render: (u) => (
        <span className="meta-text">{u.createdAt ? formatDateOnly(u.createdAt) : '-'}</span>
      ),
    },
    {
      key: 'actions',
      title: '操作',
      align: 'right',
      render: (u) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            size="sm"
            variant="ghost"
            disabled={auditMut.isPending}
            onClick={() => auditMut.mutate({ id: u.id, action: 'approve' })}
            className="text-emerald-600 hover:text-emerald-600"
          >
            <UserCheck className="h-4 w-4" />
            通过
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={auditMut.isPending}
            onClick={() => auditMut.mutate({ id: u.id, action: 'reject' })}
            className="text-destructive hover:text-destructive"
          >
            <UserX className="h-4 w-4" />
            拒绝
          </Button>
        </div>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div>
        <AdminPageTitle className="flex items-center gap-2">
          <Users className="h-6 w-6 text-primary" />
          未审核会员
        </AdminPageTitle>
        <p className="page-subtitle">审核待通过的会员注册申请</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/users">
            <ChevronLeft className="h-4 w-4" />
            返回会员列表
          </Link>
        </Button>
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索昵称/手机号"
          size="lg"
          wrapperClassName="w-full max-w-xs"
        />
      </div>

      <DataTable
        columns={columns}
        data={error ? [] : list}
        rowKey={(u) => u.id}
        loading={isLoading}
        emptyState={
          error ? (
            <ErrorState
              dense
              message="待审核会员加载失败"
              hint={(error as Error).message}
              onRetry={() => void refetch()}
            />
          ) : (
            <div className="py-3">
              <Users className="empty-state-icon" />
              暂无待审核会员
            </div>
          )
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
