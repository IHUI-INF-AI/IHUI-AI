// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Edit, Trash2, Link2 } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { HasPermi } from '@/components/auth/HasPermi'
import { Tooltip } from '@/components/feedback'
import { formatDateOnly } from '@/lib/date-utils'
import type { DeveloperLink } from './types'

interface Props {
  list: DeveloperLink[]
  isLoading: boolean
  onEdit: (item: DeveloperLink) => void
  onDelete: (item: DeveloperLink) => void
}

export function DeveloperLinkTable({ list, isLoading, onEdit, onDelete }: Props) {
  const t = useTranslations('admin.developerLink')
  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: t('colDeveloperId'),
      render: (item) => <>{item.developerId?.slice(0, 8) ?? '-'}</>,
    },
    {
      key: 'c2',
      title: t('colAgentId'),
      render: (item) => <>{item.agentId?.slice(0, 8) ?? '-'}</>,
    },
    {
      key: 'c3',
      title: t('colStatus'),
      render: (item) => (
        <>
          <span
            className={
              item.status === 1
                ? 'inline-flex items-center rounded-md bg-emerald-500/10 px-2 py-0.5 text-label font-medium text-emerald-600'
                : 'inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-label font-medium text-muted-foreground'
            }
          >
            {item.status === 1 ? t('enabled') : t('disabled')}
          </span>
        </>
      ),
    },
    {
      key: 'c4',
      title: t('colCreatedAt'),
      render: (item) => <>{item.createdAt ? formatDateOnly(item.createdAt) : '-'}</>,
    },
    {
      key: 'c5',
      title: t('colActions'),
      align: 'right',
      render: (item) => (
        <>
          <div className="flex justify-end gap-1">
            <HasPermi code="ai:developerlink:edit">
              <Tooltip content={t('edit')}>
                <Button variant="ghost" size="sm" onClick={() => onEdit(item)}>
                  <Edit className="h-4 w-4" />
                </Button>
              </Tooltip>
            </HasPermi>
            <HasPermi code="ai:developerlink:remove">
              <Tooltip content={t('delete')}>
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
          <Link2 className="empty-state-icon" />
          {t('noData')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
