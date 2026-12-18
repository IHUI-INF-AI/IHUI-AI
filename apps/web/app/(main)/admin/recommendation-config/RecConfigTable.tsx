// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Edit, Power } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { CONTENT_TYPE_LABEL, CONTENT_TYPE_STYLE } from './helpers'
import type { RecommendSlot } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'

interface Props {
  list: RecommendSlot[] | undefined
  isLoading: boolean
  togglePending: boolean
  onEdit: (s: RecommendSlot) => void
  onToggle: (id: string) => void
}

export function RecConfigTable({ list, isLoading, togglePending, onEdit, onToggle }: Props) {
  const t = useTranslations('adminTools')
  const tc = useTranslations('common')
  const columns: Column<RecommendSlot>[] = [
    {
      key: 'position',
      title: t('rec.colPosition'),
      render: (s) => <code className="font-mono text-label">{s.position}</code>,
    },
    {
      key: 'name',
      title: t('rec.colName'),
      render: (s) => <span className="font-medium">{s.name}</span>,
    },
    {
      key: 'contentType',
      title: t('rec.colContentType'),
      render: (s) => (
        <span
          className={cn(
            'inline-flex rounded-md px-2 py-0.5 text-label font-medium',
            CONTENT_TYPE_STYLE[s.contentType],
          )}
        >
          {CONTENT_TYPE_LABEL[s.contentType]}
        </span>
      ),
    },
    {
      key: 'sort',
      title: t('rec.colSort'),
      render: (s) => <span className="text-muted-foreground">{s.sort}</span>,
    },
    {
      key: 'isEnabled',
      title: t('rec.colStatus'),
      render: (s) => (
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
            s.isEnabled ? 'bg-emerald-500/10 text-emerald-600' : 'bg-muted text-muted-foreground',
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              s.isEnabled ? 'bg-emerald-500' : 'bg-muted-foreground/50',
            )}
          />
          {s.isEnabled ? t('rec.enabled') : t('rec.disabled')}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('rec.colActions'),
      align: 'right',
      render: (s) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => onEdit(s)}>
            <Edit className="h-4 w-4" />
            {tc('edit')}
          </Button>
          <Button size="sm" variant="ghost" disabled={togglePending} onClick={() => onToggle(s.id)}>
            <Power className="h-4 w-4" />
            {s.isEnabled ? t('rec.disable') : t('rec.enable')}
          </Button>
        </div>
      ),
    },
  ]
  return (
    <DataTable
      columns={columns}
      data={list ?? []}
      rowKey={(s) => s.id}
      loading={isLoading}
      emptyState={t('rec.noData')}
    />
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
