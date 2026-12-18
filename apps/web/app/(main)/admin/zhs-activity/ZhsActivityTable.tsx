// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Edit, Trash2, CalendarClock } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { HasPermi } from '@/components/auth/HasPermi'
import { Tooltip } from '@/components/feedback'
import type { ZhsActivity } from './types'

interface Props {
  list: ZhsActivity[]
  isLoading: boolean
  onEdit: (item: ZhsActivity) => void
  onDelete: (item: ZhsActivity) => void
}

export function ZhsActivityTable({ list, isLoading, onEdit, onDelete }: Props) {
  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: '活动名称',
      render: (item) => <>{item.activityName || '-'}</>,
    },
    {
      key: 'c2',
      title: '活动规则',
      render: (item) => <>{item.activityRule || '-'}</>,
    },
    {
      key: 'c3',
      title: '起始金额',
      render: (item) => <>{item.beginAmount || '-'}</>,
    },
    {
      key: 'c4',
      title: '倍数',
      render: (item) => <>{item.multiple || '-'}</>,
    },
    {
      key: 'c5',
      title: '开始时间',
      render: (item) => <>{item.beginTime || '-'}</>,
    },
    {
      key: 'c6',
      title: '结束时间',
      render: (item) => <>{item.endTime || '-'}</>,
    },
    {
      key: 'c7',
      title: '状态',
      render: (item) => (
        <>
          <span
            className={
              item.status === 1
                ? 'inline-flex items-center rounded-md bg-emerald-500/10 px-2 py-0.5 text-label font-medium text-emerald-600'
                : 'inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-label font-medium text-muted-foreground'
            }
          >
            {item.status === 1 ? '启用' : '关闭'}
          </span>
        </>
      ),
    },
    {
      key: 'c8',
      title: '操作',
      align: 'right',
      render: (item) => (
        <>
          <div className="flex justify-end gap-1">
            <HasPermi code="ai:zhs_activity:edit">
              <Tooltip content="编辑">
                <Button variant="ghost" size="sm" onClick={() => onEdit(item)}>
                  <Edit className="h-4 w-4" />
                </Button>
              </Tooltip>
            </HasPermi>
            <HasPermi code="ai:zhs_activity:remove">
              <Tooltip content="删除">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onDelete(item)}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </Tooltip>
            </HasPermi>
          </div>
        </>
      ),
    },
  ]

  return (
    <DataTable<(typeof list)[number]>
      columns={columns}
      data={list}
      rowKey={(item, index) => String(item.id ?? index)}
      loading={isLoading}
      emptyState={
        <>
          <CalendarClock className="empty-state-icon" />
          暂无数据
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
