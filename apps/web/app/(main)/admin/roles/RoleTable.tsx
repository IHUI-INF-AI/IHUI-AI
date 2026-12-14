// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations, useLocale } from 'next-intl'
import { Pencil, Trash2, Lock } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import type { Role } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'

interface Props {
  list: Role[]
  isLoading: boolean
  onEdit: (r: Role) => void
  onDelete: (r: Role) => void
}

export function RoleTable({ list, isLoading, onEdit, onDelete }: Props) {
  const t = useTranslations('admin.roles')
  const locale = useLocale()
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const columns: Column<Role>[] = [
    {
      key: 'name',
      title: t('name'),
      render: (r) => (
        <>
          <div className="font-medium">{r.displayName}</div>
          <div className="text-label text-muted-foreground">{r.name}</div>
        </>
      ),
    },
    {
      key: 'description',
      title: t('description'),
      render: (r) => <span className="text-muted-foreground">{r.description || '-'}</span>,
    },
    {
      key: 'permissionsCount',
      title: t('permissionsCount'),
      render: (r) => (
        <span className="inline-flex rounded bg-primary/10 px-1.5 py-0.5 text-label font-medium text-primary">
          {r.permissionsCount ?? 0}
        </span>
      ),
    },
    {
      key: 'type',
      title: t('type'),
      render: (r) =>
        r.isSystem ? (
          <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-label text-amber-600 dark:text-amber-500">
            <Lock className="h-3 w-3" />
            {t('builtinYes')}
          </span>
        ) : (
          <span className="text-label text-muted-foreground">{t('builtinNo')}</span>
        ),
    },
    {
      key: 'createdAt',
      title: t('createdAt'),
      render: (r) => (
        <span className="text-label text-muted-foreground">
          {dateFmt.format(new Date(r.createdAt))}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('actions'),
      align: 'right',
      render: (r) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" disabled={r.isSystem} onClick={() => onEdit(r)}>
            <Pencil className="h-3.5 w-3.5" />
            {t('edit')}
          </Button>
          <Button size="sm" variant="ghost" disabled={r.isSystem} onClick={() => onDelete(r)}>
            <Trash2 className="h-3.5 w-3.5" />
            {t('delete')}
          </Button>
        </div>
      ),
    },
  ]
  return (
    <DataTable
      columns={columns}
      data={list}
      rowKey={(r) => r.id}
      loading={isLoading}
      emptyState={t('noData')}
    />
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
