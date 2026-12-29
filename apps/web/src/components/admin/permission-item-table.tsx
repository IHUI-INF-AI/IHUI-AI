// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import type { LucideIcon } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { Empty } from '@/components/common'
import { HasPermi } from '@/components/auth/HasPermi'
import { DataTable, type Column } from '@/components/data/DataTable'

interface PermissionItem {
  id: string
  [k: string]: unknown
}

interface PermissionItemTableProps<T extends PermissionItem> {
  list: T[]
  isLoading: boolean
  onEdit: (item: T) => void
  onDelete: (id: string) => void
  allKeys: readonly string[]
  labels: Record<string, string>
  perm: string
  emptyIcon: LucideIcon
  actionClassName?: string
  emptyState?: ReactNode
}

/** 后台权限资源列表共用的数据表格：ID、全部字段、编辑/删除操作与空态。 */
export function PermissionItemTable<T extends PermissionItem>({
  list,
  isLoading,
  onEdit,
  onDelete,
  allKeys,
  labels,
  perm,
  emptyIcon,
  actionClassName = 'flex items-center gap-3',
  emptyState,
}: PermissionItemTableProps<T>) {
  const t = useTranslations('common')
  const columns: Column<T>[] = [
    { key: 'id', title: 'ID', render: (item) => String(item.id) },
    ...allKeys.map((k) => ({
      key: k,
      title: labels[k],
      render: (item: T) => String(item[k] ?? '-'),
    })),
    {
      key: 'actions',
      title: t('actions'),
      render: (item) => (
        <div className={actionClassName}>
          <HasPermi code={perm + ':edit'}>
            <Button
              variant="bare"
              size="auto"
              className="text-primary hover:underline"
              onClick={() => onEdit(item)}
            >
              {t('edit')}
            </Button>
          </HasPermi>
          <HasPermi code={perm + ':remove'}>
            <Button
              variant="bare"
              size="auto"
              className="text-destructive hover:underline"
              onClick={() => onDelete(String(item.id))}
            >
              {t('delete')}
            </Button>
          </HasPermi>
        </div>
      ),
    },
  ]
  return (
    <DataTable
      columns={columns}
      data={list}
      rowKey={(item) => String(item.id)}
      loading={isLoading}
      emptyState={emptyState ?? <Empty variant="bare" icon={emptyIcon} title={t('noData')} />}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
