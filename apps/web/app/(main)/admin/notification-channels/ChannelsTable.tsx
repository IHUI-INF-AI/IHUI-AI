// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Bell } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { TruncatedText } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { briefConfig, type Item, TYPE_KEY } from './helpers'

interface Props {
  list: Item[]
  isLoading: boolean
  onEdit: (item: Item) => void
  onDelete: (id: string) => void
}

export function ChannelsTable({ list, isLoading, onEdit, onDelete }: Props) {
  const t = useTranslations('adminTools.notificationChannels')

  const columns: Column<Item>[] = [
    {
      key: 'id',
      title: t('colId'),
      render: (item) => (
        <span className="block max-w-[160px] font-mono text-label text-muted-foreground">
          <TruncatedText value={item.id.slice(0, 8)} />
        </span>
      ),
    },
    {
      key: 'name',
      title: t('colName'),
      render: (item) => <span className="font-medium">{item.name}</span>,
    },
    {
      key: 'type',
      title: t('colType'),
      render: (item) => (
        <span className="rounded bg-muted px-1.5 py-0.5 text-label">
          {t(TYPE_KEY[item.type] ?? 'type_unknown')}
        </span>
      ),
    },
    {
      key: 'config',
      title: t('colConfig'),
      render: (item) => (
        <span className="block max-w-[200px] font-mono text-label text-muted-foreground">
          <TruncatedText value={briefConfig(item.config)} />
        </span>
      ),
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (item) =>
        item.is_active ? (
          <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-label font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
            {t('enabled')}
          </span>
        ) : (
          <span className="rounded-md bg-muted px-2 py-0.5 text-label font-medium text-muted-foreground">
            {t('disabled')}
          </span>
        ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      render: (item) => (
        <div className="space-x-2">
          <button className="text-primary hover:underline" onClick={() => onEdit(item)}>
            {t('edit')}
          </button>
          <button className="text-destructive hover:underline" onClick={() => onDelete(item.id)}>
            {t('delete')}
          </button>
        </div>
      ),
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={list}
      rowKey={(item) => item.id}
      loading={isLoading}
      emptyState={
        <span className="inline-flex items-center gap-2">
          <Bell className="h-4 w-4 opacity-60" />
          {t('noData')}
        </span>
      }
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
