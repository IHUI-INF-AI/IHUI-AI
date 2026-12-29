// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Save } from 'lucide-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useTranslations } from 'next-intl'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from './helpers'
import type { Snapshot } from './types'
import { formatDate } from '@/lib/date-utils'
import { DataTable, type Column } from '@/components/data/DataTable'
import { StatusPill } from '@ihui/ui-react'

interface Props {
  list: Snapshot[]
}

export function StatisticsTable({ list }: Props) {
  const t = useTranslations('statistics')
  if (list.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8">
        <Save className="h-8 w-8 text-muted-foreground" />
        <p className="text-body text-muted-foreground">{t('noSnapshots')}</p>
      </div>
    )
  }
  const columns: Column<Snapshot>[] = [
    {
      key: 'type',
      title: t('snapshotType'),
      render: (s) => (
        <StatusPill className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-label text-primary">
          {s.type}
        </StatusPill>
      ),
    },
    {
      key: 'createdAt',
      title: t('createdAt'),
      render: (s) => <span className="text-muted-foreground">{formatDate(s.createdAt)}</span>,
    },
    {
      key: 'data',
      title: t('data'),
      render: (s) => (
        <pre className="max-w-xs overflow-x-auto text-label text-muted-foreground">
          {JSON.stringify(s.data).slice(0, 120)}
        </pre>
      ),
    },
    { key: 'actions', title: t('actions'), render: (s) => <DeleteSnapshotButton id={s.id} /> },
  ]
  return <DataTable columns={columns} data={list} rowKey={(s) => s.id} />
}

function DeleteSnapshotButton({ id }: { id: string }) {
  const t = useTranslations('statistics')
  const queryClient = useQueryClient()
  const del = useMutation({
    mutationFn: () => api('/api/admin/statistics/snapshots/' + id, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['statistics', 'snapshots'] }),
  })
  return (
    <RowDeleteButton
      variant="ghost"
      size="sm"
      disabled={del.isPending}
      onClick={() => del.mutate()}
      aria-label={t('delete')}
      tone="default"
      iconClassName="h-4 w-4 text-destructive"
    />
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
