// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Pencil, Bot } from 'lucide-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { formatLocalDateTime } from '@/lib/date-utils'
import { useTranslations, useLocale } from 'next-intl'

import { cn } from '@/lib/utils'
import { Avatar } from '@/components/data/Avatar'
import { Badge, Button } from '@ihui/ui-react'
import { resolveAgentAvatarPath } from '@ihui/shared/constants'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { STATUS_CLASS, STATUS_KEY } from './helpers'
import type { Agent, Category } from './types'
import { createCurrencyFormatter } from '@/lib/format'

interface AgentsTableProps {
  list: Agent[]
  isLoading: boolean
  error: Error | null
  categories: Category[]
  deletePending: boolean
  onEdit: (a: Agent) => void
  onDelete: (a: Agent) => void
}

export function AgentsTable({
  list,
  isLoading,
  error,
  categories,
  deletePending,
  onEdit,
  onDelete,
}: AgentsTableProps) {
  const t = useTranslations('admin.agents')
  const tc = useTranslations('common')
  const locale = useLocale()
  const priceFmt = createCurrencyFormatter(locale)
  const catName = (id: string | null) =>
    id ? (categories.find((c) => c.categoryId === id)?.name ?? '-') : '-'

  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: t('colName'),
      render: (a) => (
        <>
          <div className="flex items-center gap-2">
            <Avatar src={resolveAgentAvatarPath(a.avatar)} name={a.name ?? 'A'} size="sm" />
            <span className="font-medium">{a.name}</span>
          </div>
        </>
      ),
    },
    {
      key: 'c2',
      title: t('colCategory'),
      render: (a) => <>{catName(a.categoryId)}</>,
    },
    {
      key: 'c3',
      title: t('colPrice'),
      render: (a) => (
        <>
          {a.isFree ? (
            <span className="text-emerald-600 dark:text-emerald-500">{t('free')}</span>
          ) : (
            priceFmt.format(a.price / 100)
          )}
        </>
      ),
    },
    {
      key: 'c4',
      title: t('colStatus'),
      render: (a) => (
        <>
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
                STATUS_CLASS[a.status] ?? STATUS_CLASS.pending,
              ),
            )}
          >
            {t(STATUS_KEY[a.status] ?? 'statusUnknown')}
          </Badge>
        </>
      ),
    },
    {
      key: 'c5',
      title: t('colSort'),
      render: (a) => <>{a.sort}</>,
    },
    {
      key: 'c6',
      title: t('colCreatedAt'),
      render: (a) => <>{formatLocalDateTime(a.createdAt, locale)}</>,
    },
    {
      key: 'c7',
      title: t('colActions'),
      align: 'right',
      render: (a) => (
        <>
          <div className="flex flex-nowrap justify-end gap-1">
            <Tooltip content={tc('edit')}>
              <Button size="icon-sm" variant="ghost" className="shrink-0" onClick={() => onEdit(a)}>
                <Pencil className="h-4 w-4 shrink-0" />
              </Button>
            </Tooltip>
            <Tooltip content={tc('delete')}>
              <span className="inline-flex">
                <RowDeleteButton
                  size="sm"
                  variant="ghost"
                  className="shrink-0"
                  onClick={() => onDelete(a)}
                  disabled={deletePending}
                  tone="default"
                  iconClassName="h-4 w-4 shrink-0"
                />
              </span>
            </Tooltip>
          </div>
        </>
      ),
    },
  ]

  return (
    <DataTable<(typeof list)[number]>
      columns={columns}
      data={list}
      rowKey={(a, index) => String(a.agentId ?? index)}
      loading={isLoading}
      errorState={error ? toUserFriendlyMessage(error) : undefined}
      emptyState={
        <>
          <Bot className="empty-state-icon" />
          {t('empty')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
