// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Building2, Edit } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import type { Company } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface CompaniesTableProps {
  list: Company[]
  isLoading: boolean
  error: Error | null
  deletePending: boolean
  onEdit: (c: Company) => void
  onDelete: (c: Company) => void
}

export function CompaniesTable({
  list,
  isLoading,
  error,
  deletePending,
  onEdit,
  onDelete,
}: CompaniesTableProps) {
  const t = useTranslations('admin.member')
  const columns: Column<Company>[] = [
    {
      key: 'name',
      title: t('colName'),
      render: (company) => <span className="font-medium">{company.name}</span>,
    },
    { key: 'contactName', title: t('colContact'), render: (company) => company.contactName ?? '—' },
    { key: 'contactPhone', title: t('colPhone'), render: (company) => company.contactPhone ?? '—' },
    { key: 'address', title: t('colAddress'), render: (company) => company.address ?? '—' },
    { key: 'sort', title: t('colSort'), render: (company) => company.sort },
    {
      key: 'status',
      title: t('colStatus'),
      render: (company) => {
        const enabled = company.status === 1
        return (
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                enabled
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                  : 'bg-muted text-muted-foreground',
              ),
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                enabled ? 'bg-emerald-500' : 'bg-muted-foreground',
              )}
            />
            {enabled ? t('enabled') : t('disabled')}
          </Badge>
        )
      },
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (company) => (
        <div className="flex items-center justify-end gap-1">
          <Tooltip content={t('edit')}>
            <Button variant="ghost" size="icon-sm" onClick={() => onEdit(company)}>
              <Edit className="h-4 w-4" />
            </Button>
          </Tooltip>
          <Tooltip content={t('delete')}>
            <span className="inline-flex">
              <RowDeleteButton onClick={() => onDelete(company)} disabled={deletePending} />
            </span>
          </Tooltip>
        </div>
      ),
    },
  ]

  return (
    <DataTable<Company>
      columns={columns}
      data={list}
      rowKey={(company) => company.id}
      loading={isLoading}
      errorState={error ? toUserFriendlyMessage(error) : undefined}
      rowClassName="hover:bg-muted/30"
      emptyState={
        <span className="inline-flex items-center gap-2">
          <Building2 className="h-4 w-4" />
          {t('noData')}
        </span>
      }
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
