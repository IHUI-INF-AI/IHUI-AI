// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Edit, Trash2, Terminal } from 'lucide-react'
import { HasPermi } from '@/components/auth/HasPermi'
import { STATUS_MAP, fmtDate } from './helpers'
import { PERMS } from './helpers'
import type { TaskDeveloper } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'

interface Props {
  list: TaskDeveloper[]
  isLoading: boolean
  selectedKeys: string[]
  onSelectionChange: (keys: string[]) => void
  onEdit: (row: TaskDeveloper) => void
  onDelete: (id: string) => void
}

export function TaskDeveloperTable({
  list,
  isLoading,
  selectedKeys,
  onSelectionChange,
  onEdit,
  onDelete,
}: Props) {
  const columns: Column<TaskDeveloper>[] = [
    { key: 'taskId', title: '任务ID', render: (row) => <span className="font-medium">{row.taskId}</span> },
    { key: 'accept', title: '接单人', render: (row) => row.accept },
    { key: 'amount', title: '金额', render: (row) => row.amount },
    { key: 'discount', title: '折扣', render: (row) => row.discount },
    { key: 'realAmount', title: '实付', render: (row) => row.realAmount },
    {
      key: 'nodes',
      title: '节点',
      render: (row) => <span className="text-muted-foreground">{row.nodes}</span>,
    },
    {
      key: 'status',
      title: '状态',
      render: (row) => {
        const st = STATUS_MAP[row.status] ?? {
          label: '未知',
          cls: 'bg-muted text-muted-foreground',
        }
        return (
          <span className={'inline-flex rounded-md px-2 py-0.5 text-label font-medium ' + st.cls}>
            {st.label}
          </span>
        )
      },
    },
    {
      key: 'publisher',
      title: '发布者',
      render: (row) => <span className="text-muted-foreground">{row.publisher}</span>,
    },
    {
      key: 'creator',
      title: '创建者',
      render: (row) => <span className="text-muted-foreground">{row.creator}</span>,
    },
    {
      key: 'createdAt',
      title: '创建时间',
      render: (row) => (
        <span className="text-label text-muted-foreground">{fmtDate(row.createdAt)}</span>
      ),
    },
    {
      key: 'actions',
      title: '操作',
      render: (row) => (
        <div className="flex gap-2">
          <HasPermi code={PERMS.edit}>
            <button onClick={() => onEdit(row)} className="text-primary hover:underline">
              <Edit className="h-3.5 w-3.5" />
            </button>
          </HasPermi>
          <HasPermi code={PERMS.remove}>
            <button
              onClick={() => onDelete(row.id)}
              className="text-red-600 hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </HasPermi>
        </div>
      ),
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={list}
      rowKey={(row) => row.id}
      loading={isLoading}
      selectable
      selectedKeys={selectedKeys}
      onSelectionChange={(keys) => onSelectionChange(keys.map(String))}
      emptyState={
        <span className="inline-flex flex-col items-center gap-2">
          <Terminal className="h-6 w-6 opacity-40" />
          暂无数据
        </span>
      }
    />
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
