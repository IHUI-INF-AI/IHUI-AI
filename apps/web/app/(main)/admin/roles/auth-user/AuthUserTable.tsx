// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { UserMinus } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'
import { HasPermi } from '@/components/auth/HasPermi'
import type { AuthUser } from './types'
import { formatDate } from '@/lib/date-utils'
import { DataTable, type Column } from '@/components/data/DataTable'

interface AuthUserTableProps {
  list: AuthUser[]
  isLoading: boolean
  selectedKeys: string[]
  cancelPending: boolean
  onSelectionChange: (keys: string[]) => void
  onCancel: (u: AuthUser) => void
}

export function AuthUserTable({
  list,
  isLoading,
  selectedKeys,
  cancelPending,
  onSelectionChange,
  onCancel,
}: AuthUserTableProps) {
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
      key: 'email',
      title: '邮箱',
      render: (u) => <span className="text-label text-muted-foreground">{u.email || '-'}</span>,
    },
    {
      key: 'phone',
      title: '手机号',
      render: (u) => <span className="text-label text-muted-foreground">{u.phone || '-'}</span>,
    },
    {
      key: 'status',
      title: '状态',
      render: (u) => (
        <span
          className={cn(
            'inline-flex rounded-md px-2 py-0.5 text-label',
            u.status === 1
              ? 'bg-emerald-500/10 text-emerald-600'
              : 'bg-muted text-muted-foreground',
          )}
        >
          {u.status === 1 ? '正常' : u.status === 3 ? '已注销' : '停用'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      title: '创建时间',
      render: (u) => (
        <span className="whitespace-nowrap text-label text-muted-foreground">
          {u.createdAt ? formatDate(u.createdAt) : '-'}
        </span>
      ),
    },
    {
      key: 'actions',
      title: '操作',
      render: (u) => (
        <HasPermi code="system:role:edit">
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive"
            disabled={cancelPending}
            onClick={(e) => {
              e.stopPropagation()
              onCancel(u)
            }}
          >
            <UserMinus className="h-3.5 w-3.5" />
            取消授权
          </Button>
        </HasPermi>
      ),
    },
  ]
  return (
    <DataTable
      columns={columns}
      data={list}
      rowKey={(u) => u.id}
      loading={isLoading}
      selectable
      selectedKeys={selectedKeys}
      onSelectionChange={(keys) => onSelectionChange(keys.map(String))}
      emptyState="暂无数据"
    />
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
