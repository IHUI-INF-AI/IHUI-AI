// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Loader2, Search } from 'lucide-react'

import { Button, Input, Label, DialogFooter } from '@ihui/ui-react'
import { apiOrThrow } from '@/lib/api'
import { inputCls } from './helpers'
import type { AuthUser, ListResp } from './types'
import { ListPager } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'

const PAGE_SIZE = 10

export function SelectUserDialog({ roleId, onClose }: { roleId: string; onClose: () => void }) {
  const qc = useQueryClient()
  const [search, setSearch] = React.useState({ username: '', phone: '' })
  const [applied, setApplied] = React.useState({ username: '', phone: '' })
  const [page, setPage] = React.useState(1)
  const [selectedKeys, setSelectedKeys] = React.useState<string[]>([])

  const params = React.useMemo(() => {
    const qs = new URLSearchParams()
    qs.set('roleId', roleId)
    qs.set('page', String(page))
    qs.set('pageSize', String(PAGE_SIZE))
    if (applied.username) qs.set('username', applied.username)
    if (applied.phone) qs.set('phone', applied.phone)
    return qs.toString()
  }, [roleId, page, applied])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'role-unallocated-users', params],
    queryFn: () => apiOrThrow<ListResp>(`/api/admin/roles/${roleId}/unallocated-users?${params}`),
  })
  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const authMut = useMutation({
    mutationFn: (userIds: string[]) =>
      apiOrThrow(`/api/admin/roles/${roleId}/users`, {
        method: 'POST',
        body: JSON.stringify({ userIds }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'role-auth-users'] })
      toast.success('授权成功')
      onClose()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const columns: Column<AuthUser>[] = [
    {
      key: 'username',
      title: '用户名',
      render: (u) => <span className="font-medium">{u.username}</span>,
    },
    {
      key: 'nickname',
      title: '昵称',
      render: (u) => <span className="text-muted-foreground">{u.nickname}</span>,
    },
    {
      key: 'phone',
      title: '手机号',
      render: (u) => <span className="text-label text-muted-foreground">{u.phone || '-'}</span>,
    },
  ]

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <Label className="text-label">用户名</Label>
          <Input
            value={search.username}
            onChange={(e) => setSearch({ ...search, username: e.target.value })}
            placeholder="用户名"
            className={inputCls}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-label">手机号</Label>
          <Input
            value={search.phone}
            onChange={(e) => setSearch({ ...search, phone: e.target.value })}
            placeholder="手机号"
            className={inputCls}
          />
        </div>
        <Button
          size="sm"
          onClick={() => {
            setPage(1)
            setApplied(search)
          }}
        >
          <Search className="h-4 w-4" />
          搜索
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={list}
        rowKey={(u) => u.id}
        loading={isLoading}
        selectable
        maxHeight={256}
        selectedKeys={selectedKeys}
        onSelectionChange={(keys) => setSelectedKeys(keys.map(String))}
        onRowClick={(u) =>
          setSelectedKeys(
            selectedKeys.includes(u.id)
              ? selectedKeys.filter((k) => k !== u.id)
              : [...selectedKeys, u.id],
          )
        }
        emptyState="暂无可授权用户"
      />

      <ListPager
        summary={`共 ${total} 条 · ${page}/${totalPages}`}
        page={page}
        totalPages={totalPages}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />

      <DialogFooter>
        <Button type="button" variant="tertiary" onClick={onClose}>
          取消
        </Button>
        <Button
          type="button"
          disabled={selectedKeys.length === 0 || authMut.isPending}
          onClick={() => authMut.mutate(selectedKeys)}
        >
          {authMut.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}授权(
          {selectedKeys.length})
        </Button>
      </DialogFooter>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
