// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { cn } from '@/lib/utils'

import type { UnallocUser } from './types'
import { formatDate } from '@/lib/date-utils'
import { DataTable, type Column } from '@/components/data/DataTable'

interface Props {
  list: UnallocUser[]
  isLoading: boolean
  selectedKeys: string[]
  onSelectionChange: (keys: string[]) => void
}

export function SelectUserTable({ list, isLoading, selectedKeys, onSelectionChange }: Props) {
  const columns: Column<UnallocUser>[] = [
    {
      key: 'userName',
      title: '用户名',
      render: (u) => <span className="font-medium">{u.userName}</span>,
    },
    {
      key: 'nickName',
      title: '昵称',
      render: (u) => <span className="text-muted-foreground">{u.nickName}</span>,
    },
    {
      key: 'email',
      title: '邮箱',
      render: (u) => <span className="text-label text-muted-foreground">{u.email || '-'}</span>,
    },
    {
      key: 'phonenumber',
      title: '手机号',
      render: (u) => (
        <span className="text-label text-muted-foreground">{u.phonenumber || '-'}</span>
      ),
    },
    {
      key: 'status',
      title: '状态',
      render: (u) => (
        <span
          className={cn(
            'inline-flex rounded-md px-2 py-0.5 text-label',
            u.status === 0
              ? 'bg-emerald-500/10 text-emerald-600'
              : 'bg-muted text-muted-foreground',
          )}
        >
          {u.status === 0 ? '正常' : '停用'}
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
      onRowClick={(u) =>
        onSelectionChange(
          selectedKeys.includes(u.id)
            ? selectedKeys.filter((k) => k !== u.id)
            : [...selectedKeys, u.id],
        )
      }
      emptyState="暂无可授权用户"
    />
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
