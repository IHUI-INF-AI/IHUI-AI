// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { Edit, Trash2, Radio } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { useTranslations } from 'next-intl'
import { Tooltip } from '@/components/feedback'
import { liveStage, STATUS_MAP } from './helpers'
import type { Live } from './types'

interface Props {
  rows: Live[]
  isLoading: boolean
  error: unknown
  onEdit: (l: Live) => void
  onDelete: (l: Live) => void
  deletePending: boolean
}

export function LiveTable({ rows, isLoading, error, onEdit, onDelete, deletePending }: Props) {
  const t = useTranslations('admin.edu.learn.live')
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: t('colTitle'),
      render: (l) => <>{l.title}</>,
    },
    {
      key: 'c2',
      title: t('colLecturer'),
      render: (l) => <>{l.lecturerName ?? '-'}</>,
    },
    {
      key: 'c3',
      title: t('colStartTime'),
      render: (l) => <>{l.startTime}</>,
    },
    {
      key: 'c4',
      title: t('colStatus'),
      render: (l) => {
        const stage = liveStage(l)
        const st = STATUS_MAP[stage] ?? {
          labelKey: '',
          cls: 'bg-muted text-muted-foreground',
        }
        return (
          <>
            <span
              className={cn(
                'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
                st.cls,
              )}
            >
              {st.labelKey ? t(st.labelKey) : stage}
            </span>
          </>
        )
      },
    },
    {
      key: 'c5',
      title: t('colActions'),
      align: 'right',
      render: (l) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('edit')}>
              <Button variant="ghost" size="sm" onClick={() => onEdit(l)}>
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onDelete(l)}
                  className="text-destructive hover:text-destructive"
                  disabled={deletePending}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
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
      rowKey={(l, index) => String(l.id ?? index)}
      loading={isLoading}
      errorState={
        error ? (
          <>
            <Radio className="empty-state-icon" />
            {t('endpointNotConfigured')}
          </>
        ) : undefined
      }
      emptyState={
        <>
          <Radio className="empty-state-icon" />
          {t('empty')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
