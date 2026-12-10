// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Trash2 } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatDateOnly } from '@/lib/date-utils'
import { DataTable, type Column } from '@/components/data'
import { PAGE_SIZE } from './helpers'
import type { MemberUser } from './types'

interface Props {
  list: MemberUser[]
  isLoading: boolean
  patchPending: boolean
  deletePending: boolean
  onStatusToggle: (u: MemberUser) => void
  onDelete: (u: MemberUser) => void
  /** 已开通远程终端的账号 id(管理员恒可用,不受此集合影响) */
  grantedIds: Set<string>
  remotePending: boolean
  onRemoteToggle: (u: MemberUser) => void
  page: number
  total: number
  onPageChange: (page: number) => void
}

export function UserTable({
  list,
  isLoading,
  patchPending,
  deletePending,
  onStatusToggle,
  onDelete,
  grantedIds,
  remotePending,
  onRemoteToggle,
  page,
  total,
  onPageChange,
}: Props) {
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
        <div className="text-label text-muted-foreground">
          <div>{u.phone || '-'}</div>
          <div className="text-muted-foreground/80">{u.email || '-'}</div>
        </div>
      ),
    },
    {
      key: 'level',
      title: '等级',
      render: (u) => (
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-label',
            u.level >= 2 ? 'bg-amber-500/10 text-amber-600' : 'bg-muted text-muted-foreground',
          )}
        >
          {['普通', '白银', '黄金', '钻石'][u.level] ?? '普通'}
        </span>
      ),
    },
    {
      key: 'status',
      title: '状态',
      render: (u) => {
        const statusVal = u.status ?? 0
        const isActive = statusVal === 1
        const isCancelled = statusVal === 3
        return (
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label',
              isCancelled
                ? 'bg-muted text-muted-foreground'
                : isActive
                  ? 'bg-emerald-500/10 text-emerald-600'
                  : 'bg-muted text-muted-foreground',
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                isCancelled
                  ? 'bg-muted-foreground'
                  : isActive
                    ? 'bg-emerald-500'
                    : 'bg-muted-foreground',
              )}
            />
            {isCancelled ? '已注销' : isActive ? '正常' : '禁用'}
          </span>
        )
      },
    },
    {
      key: 'remote',
      title: '远程终端',
      render: (u) => {
        const granted = grantedIds.has(u.id)
        return (
          <Button
            size="sm"
            variant="ghost"
            disabled={remotePending}
            onClick={() => onRemoteToggle(u)}
            className={granted ? 'text-emerald-600' : 'text-muted-foreground'}
          >
            {granted ? '已开通' : '未开通'}
          </Button>
        )
      },
    },
    {
      key: 'createdAt',
      title: '注册时间',
      render: (u) => (
        <span className="text-label text-muted-foreground">
          {u.createdAt ? formatDateOnly(u.createdAt) : '-'}
        </span>
      ),
    },
    {
      key: 'actions',
      title: '操作',
      align: 'right',
      render: (u) => {
        const isActive = (u.status ?? 0) === 1
        return (
          <div className="flex justify-end gap-1">
            <Button
              size="sm"
              variant="ghost"
              disabled={patchPending}
              onClick={() => onStatusToggle(u)}
            >
              {isActive ? '禁用' : '启用'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={deletePending}
              onClick={() => onDelete(u)}
              className="text-destructive hover:text-destructive"
              aria-label="删除用户"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )
      },
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={list}
      rowKey={(u) => u.id}
      loading={isLoading}
      emptyState="暂无用户"
      pagination={{ page, pageSize: PAGE_SIZE, total }}
      onPageChange={onPageChange}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
