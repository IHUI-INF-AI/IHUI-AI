// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Edit, CalendarDays } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { STATUS_MAP } from './helpers'
import type { Plan } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  rows: Plan[]
  isLoading: boolean
  noEndpoint: boolean
  onEdit: (p: Plan) => void
  onDelete: (id: string) => void
  deletePending: boolean
}

export function PlanTable({ rows, isLoading, noEndpoint, onEdit, onDelete, deletePending }: Props) {
  const t = useTranslations('admin.edu.learn.plan')
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: t('colTitle'),
      render: (p) => <>{p.title}</>,
    },
    {
      key: 'c2',
      title: t('colStudent'),
      render: (p) => <>{p.userName ?? p.userId.slice(0, 8)}</>,
    },
    {
      key: 'c3',
      title: t('colPeriod'),
      render: (p) => (
        <>
          {p.startDate} ~ {p.endDate}
        </>
      ),
    },
    {
      key: 'c4',
      title: t('colTargetHours'),
      render: (p) => <>{t('hours', { hours: p.targetHours })}</>,
    },
    {
      key: 'c5',
      title: t('colStatus'),
      render: (p) => {
        const st = STATUS_MAP[p.status] ?? {
          label: p.status,
          cls: 'bg-muted text-muted-foreground',
        }
        return (
          <>
            <Badge
              variant="outline"
              className={cn(
                'h-auto border-transparent hover:bg-transparent',
                cn(
                  'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
                  st.cls,
                ),
              )}
            >
              {t(st.label)}
            </Badge>
          </>
        )
      },
    },
    {
      key: 'c6',
      title: t('colActions'),
      align: 'right',
      render: (p) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('edit')}>
              <Button variant="ghost" size="sm" onClick={() => onEdit(p)}>
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton onClick={() => onDelete(p.id)} disabled={deletePending} />
              </span>
            </Tooltip>
          </div>
        </>
      ),
    },
  ]

  return (
    <DataTable<(typeof rows)[number]>
      columns={columns}
      data={rows}
      rowKey={(p, index) => String(p.id ?? index)}
      loading={isLoading}
      emptyState={
        noEndpoint ? (
          <>
            <CalendarDays className="empty-state-icon" />
            {t('noEndpoint')}
          </>
        ) : rows.length === 0 ? (
          <>
            <CalendarDays className="empty-state-icon" />
            {t('noData')}
          </>
        ) : null
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
