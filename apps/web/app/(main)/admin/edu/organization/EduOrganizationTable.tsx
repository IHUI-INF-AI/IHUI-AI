// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Edit, Trash2, Building2 } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { HasPermi } from '@/components/auth/HasPermi'
import { Tooltip } from '@/components/feedback'
import { PERM, fmt } from './helpers'
import type { Organization } from './types'

interface Props {
  list: Organization[]
  isLoading: boolean
  error: Error | null
  deletePending: boolean
  onEdit: (r: Organization) => void
  onDelete: (r: Organization) => void
}

export function EduOrganizationTable({
  list,
  isLoading,
  error,
  deletePending,
  onEdit,
  onDelete,
}: Props) {
  const t = useTranslations('admin.edu.organization')
  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: 'ID',
      render: (r) => <>{r.id}</>,
    },
    {
      key: 'c2',
      title: 'UUID',
      render: (r) => <>{r.uuid}</>,
    },
    {
      key: 'c3',
      title: t('colPlatformId'),
      render: (r) => <>{r.platformId}</>,
    },
    {
      key: 'c4',
      title: t('colName'),
      render: (r) => <>{r.name}</>,
    },
    {
      key: 'c5',
      title: t('colImage'),
      render: (r) => (
        <>
          {r.binding ? (
            <img
              src={r.binding}
              alt={r.name || '机构图'}
              className="h-10 w-10 rounded object-cover"
            />
          ) : (
            '-'
          )}
        </>
      ),
    },
    {
      key: 'c6',
      title: t('colCreator'),
      render: (r) => <>{r.creator ?? '-'}</>,
    },
    {
      key: 'c7',
      title: t('colCreatedAt'),
      render: (r) => <>{fmt(r.createdAt)}</>,
    },
    {
      key: 'c8',
      title: t('colActions'),
      align: 'right',
      render: (r) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <HasPermi code={`${PERM}edit`}>
              <Tooltip content={t('edit')}>
                <Button variant="ghost" size="sm" onClick={() => onEdit(r)}>
                  <Edit className="h-4 w-4" />
                </Button>
              </Tooltip>
            </HasPermi>
            <HasPermi code={`${PERM}remove`}>
              <Tooltip content={t('delete')}>
                <span className="inline-flex">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(r)}
                    className="text-destructive hover:text-destructive"
                    disabled={deletePending}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </span>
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
      rowKey={(r, index) => String(r.id ?? index)}
      loading={isLoading}
      errorState={error ? error.message : undefined}
      emptyState={
        <>
          <Building2 className="empty-state-icon" />
          {t('noData')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
