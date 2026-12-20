// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Pencil } from 'lucide-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'

import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'
import { HasPermi } from '@/components/auth/HasPermi'
import { TruncatedText } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import type { Post } from './types'
import { formatDate } from '@/lib/date-utils'
import { useConfirm } from '@/hooks/use-confirm'

interface PostTableProps {
  list: Post[]
  isLoading: boolean
  selected: Set<string>
  onSelectionChange: (ids: string[]) => void
  onEdit: (p: Post) => void
  onDelete: (id: string) => void
}

export function PostTable({
  list,
  isLoading,
  selected,
  onSelectionChange,
  onEdit,
  onDelete,
}: PostTableProps) {
  const { confirm, ConfirmDialogRenderer } = useConfirm()

  const columns: Column<Post>[] = [
    {
      key: 'id',
      title: 'ID',
      render: (p) => <span className="text-label text-muted-foreground">{p.id}</span>,
    },
    {
      key: 'postCode',
      title: '岗位编码',
      render: (p) => <span className="font-mono text-label">{p.postCode}</span>,
    },
    {
      key: 'postName',
      title: '岗位名称',
      render: (p) => <span className="font-medium">{p.postName}</span>,
    },
    {
      key: 'postSort',
      title: '排序',
      render: (p) => <span className="text-muted-foreground">{p.postSort}</span>,
    },
    {
      key: 'status',
      title: '状态',
      render: (p) => (
        <span
          className={cn(
            'inline-flex rounded-md px-2 py-0.5 text-label',
            p.status === 0
              ? 'bg-emerald-500/10 text-emerald-600'
              : 'bg-muted text-muted-foreground',
          )}
        >
          {p.status === 0 ? '正常' : '停用'}
        </span>
      ),
    },
    {
      key: 'remark',
      title: '备注',
      render: (p) => (
        <span className="block text-label text-muted-foreground">
          <TruncatedText value={p.remark || '-'} className="max-w-[160px]" />
        </span>
      ),
    },
    {
      key: 'createdAt',
      title: '创建时间',
      render: (p) => (
        <span className="whitespace-nowrap text-label text-muted-foreground">
          {p.createdAt ? formatDate(p.createdAt) : '-'}
        </span>
      ),
    },
    {
      key: 'actions',
      title: '操作',
      render: (p) => (
        <div className="flex gap-1">
          <HasPermi code="system:post:edit">
            <Button aria-label="编辑岗位" size="sm" variant="ghost" onClick={() => onEdit(p)}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          </HasPermi>
          <HasPermi code="system:post:remove">
            <RowDeleteButton
              aria-label="删除岗位"
              size="sm"
              variant="ghost"
              className="text-destructive"
              onClick={() => {
                void confirm({ title: '确认删除？', variant: 'destructive' }).then((ok) => {
                  if (ok) onDelete(p.id)
                })
              }}
              tone="default"
              iconClassName="h-3.5 w-3.5"
            />
          </HasPermi>
        </div>
      ),
    },
  ]

  return (
    <>
      <DataTable
        columns={columns}
        data={list}
        rowKey={(p) => p.id}
        loading={isLoading}
        selectable
        selectedKeys={[...selected]}
        onSelectionChange={(keys) => onSelectionChange(keys.map(String))}
        emptyState="暂无数据"
      />
      <ConfirmDialogRenderer />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
