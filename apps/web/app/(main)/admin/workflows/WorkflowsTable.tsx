// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Workflow, Zap, Edit } from 'lucide-react'
import { formatLocalDateTime } from '@/lib/date-utils'
import { useTranslations, useLocale } from 'next-intl'

import { cn } from '@/lib/utils'
import { Badge, Button } from '@ihui/ui-react'
import { STATUS_BADGE, TRIGGER_BADGE, TRIGGER_KEY, STATUS_KEY } from './helpers'
import type { WorkflowItem, WfStatus } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface WorkflowsTableProps {
  list: WorkflowItem[]
  isLoading: boolean
  error: Error | null
  onView: (w: WorkflowItem) => void
  onEdit: (w: WorkflowItem) => void
  onDelete: (id: string) => void
}

export function WorkflowsTable({
  list,
  isLoading,
  error,
  onView,
  onEdit,
  onDelete,
}: WorkflowsTableProps) {
  const t = useTranslations('admin.workflows')
  const tc = useTranslations('common')
  const locale = useLocale()
  const columns: Column<WorkflowItem>[] = [
    {
      key: 'name',
      title: t('name'),
      render: (w) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Workflow className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="font-medium">{w.name}</div>
            {w.description ? (
              <div className="text-label text-muted-foreground">{w.description}</div>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      key: 'triggerType',
      title: t('triggerType'),
      render: (w) => (
        <>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-label font-medium',
              TRIGGER_BADGE[w.triggerType] ?? TRIGGER_BADGE.manual,
            )}
          >
            <Zap className="h-3 w-3" />
            {t(TRIGGER_KEY[w.triggerType] ?? 'trigger_unknown')}
          </span>
          {Array.isArray(w.steps) && w.steps.length > 0 ? (
            <span className="ml-2 text-label text-muted-foreground">
              {t('stepsCount', { count: w.steps.length })}
            </span>
          ) : null}
        </>
      ),
    },
    {
      key: 'status',
      title: t('status'),
      render: (w) => {
        const status: WfStatus = w.isActive ? 'active' : 'draft'
        const sc = STATUS_BADGE[status] ?? STATUS_BADGE.draft
        return (
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                sc.cls,
              ),
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', sc.dot)} />
            {t(STATUS_KEY[status] ?? 'status_unknown')}
          </Badge>
        )
      },
    },
    {
      key: 'createdAt',
      title: t('createdAt'),
      render: (w) => (
        <span className="text-muted-foreground">{formatLocalDateTime(w.createdAt, locale)}</span>
      ),
    },
    {
      key: 'actions',
      title: t('actions'),
      align: 'right',
      render: (w) => (
        <div className="inline-flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => onView(w)}>
            <Eye className="mr-1 h-3.5 w-3.5" />
            {t('view')}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onEdit(w)}>
            <Edit className="mr-1 h-3.5 w-3.5" />
            {tc('edit')}
          </Button>
          <RowDeleteButton onClick={() => onDelete(w.id)} iconClassName="mr-1 h-3.5 w-3.5">
            {tc('delete')}
          </RowDeleteButton>
        </div>
      ),
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={list}
      rowKey={(w) => w.id}
      loading={isLoading}
      errorState={error ? toUserFriendlyMessage(error) : undefined}
      emptyState={
        <span className="inline-flex flex-col items-center gap-2">
          <Workflow className="h-6 w-6 opacity-40" />
          {t('noData')}
        </span>
      }
    />
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
