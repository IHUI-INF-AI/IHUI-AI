// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Edit, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { HasPermi } from '@/components/auth/HasPermi'
import { useConfirm } from '@/hooks/use-confirm'
import { DataTable, type Column } from '@/components/data/DataTable'
import { PERM, stripHtml } from './helpers'
import type { ContactItem } from './types'

interface Props {
  list: ContactItem[]
  isLoading: boolean
  delPending: boolean
  onEdit: (item: ContactItem) => void
  onDelete: (id: string) => void
}

export function ContactTable({ list, isLoading, delPending, onEdit, onDelete }: Props) {
  const t = useTranslations('adminContact')
  const { confirm, ConfirmDialogRenderer } = useConfirm()

  const columns: Column<ContactItem>[] = [
    {
      key: 'id',
      title: t('colId'),
      render: (item) => <span className="font-medium">{item.id}</span>,
    },
    {
      key: 'introduction',
      title: t('colIntroduction'),
      render: (item) => (
        <span className="text-muted-foreground">{stripHtml(item.introduction)}</span>
      ),
    },
    {
      key: 'corporateCulture',
      title: t('colCorporateCulture'),
      render: (item) => (
        <span className="text-muted-foreground">{stripHtml(item.corporateCulture)}</span>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (item) => (
        <div className="flex justify-end gap-1">
          <HasPermi code={`${PERM}:edit`}>
            <Button size="sm" variant="ghost" onClick={() => onEdit(item)}>
              <Edit className="h-4 w-4" />
              {t('edit')}
            </Button>
          </HasPermi>
          <HasPermi code={`${PERM}:remove`}>
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              disabled={delPending}
              onClick={() => {
                void confirm({ title: t('confirmDelete'), variant: 'destructive' }).then((ok) => {
                  if (ok) onDelete(item.id)
                })
              }}
            >
              <Trash2 className="h-4 w-4" />
              {t('delete')}
            </Button>
          </HasPermi>
        </div>
      ),
    },
  ]

  return (
    <>
      <DataTable
        columns={columns}
        data={list}
        rowKey={(item) => item.id}
        loading={isLoading}
        emptyState={t('noData')}
      />
      <ConfirmDialogRenderer />
    </>
  )
}
