// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ClipboardCheck, Eye } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { HasPermi } from '@/components/auth/HasPermi'
import { Tooltip } from '@/components/feedback'
import { PERM, fmt, statusClass, statusText, TYPE_KEY } from './helpers'
import type { Audit } from './types'

interface Props {
  list: Audit[]
  isLoading: boolean
  error: unknown
  onAudit: (item: Audit) => void
}

export function CourseAuditTable({ list, isLoading, error, onAudit }: Props) {
  const t = useTranslations('admin.edu.course.audit')
  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: 'ID',
      render: (r) => <>{r.id}</>,
    },
    {
      key: 'c2',
      title: t('column.type'),
      render: (r) => <>{t(TYPE_KEY[r.type] ?? 'type.unknown')}</>,
    },
    {
      key: 'c3',
      title: t('column.operate'),
      render: (r) => <>{r.operate}</>,
    },
    {
      key: 'c4',
      title: t('column.sourceId'),
      render: (r) => <>{r.sourceId}</>,
    },
    {
      key: 'c5',
      title: t('column.targetId'),
      render: (r) => <>{r.targetId}</>,
    },
    {
      key: 'c6',
      title: t('column.status'),
      render: (r) => (
        <>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
              statusClass(r.status),
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                r.status === 3
                  ? 'bg-emerald-500'
                  : r.status === 1
                    ? 'bg-amber-500'
                    : 'bg-muted-foreground',
              )}
            />
            {t(statusText(r.status))}
          </span>
        </>
      ),
    },
    {
      key: 'c7',
      title: t('column.creator'),
      render: (r) => <>{r.creator ?? '-'}</>,
    },
    {
      key: 'c8',
      title: t('column.createdAt'),
      render: (r) => <>{fmt(r.createdAt)}</>,
    },
    {
      key: 'c9',
      title: t('column.updator'),
      render: (r) => <>{r.updator ?? '-'}</>,
    },
    {
      key: 'c10',
      title: t('column.actions'),
      align: 'right',
      render: (r) => (
        <>
          <HasPermi code={`${PERM}edit`}>
            <Tooltip content={t('auditCompare')}>
              <Button variant="ghost" size="sm" onClick={() => onAudit(r)}>
                <Eye className="h-4 w-4" />
              </Button>
            </Tooltip>
          </HasPermi>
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
      errorState={error ? (error as Error).message : undefined}
      emptyState={
        <>
          <ClipboardCheck className="empty-state-icon" />
          {t('empty')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
