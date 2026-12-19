// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Edit, Trash2, Plus, Eye, EyeOff } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data'
import { TruncatedText } from '@/components/common'
import { cn } from '@/lib/utils'
import { useConfirm } from '@/hooks/use-confirm'
import { PAGE_SIZE } from './helpers'
import type { MenuItem } from './types'

interface Props {
  list: MenuItem[]
  isLoading: boolean
  page: number
  total: number
  delPending: boolean
  onToggleVisible: (m: MenuItem) => void
  onEdit: (m: MenuItem) => void
  onAddChild: (parentId: string) => void
  onDelete: (m: MenuItem) => void
  onPageChange: (page: number) => void
}

export function MenuTable({
  list,
  isLoading,
  page,
  total,
  delPending,
  onToggleVisible,
  onEdit,
  onAddChild,
  onDelete,
  onPageChange,
}: Props) {
  const t = useTranslations('admin.menu')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const columns: Column<MenuItem>[] = [
    {
      key: 'name',
      title: t('colName'),
      render: (m) => <span className="font-medium">{m.name}</span>,
    },
    {
      key: 'icon',
      title: t('colIcon'),
      render: (m) => (
        <TruncatedText
          value={m.icon || '-'}
          className="max-w-[200px] font-mono text-label text-muted-foreground"
          mono
        />
      ),
    },
    {
      key: 'path',
      title: t('colPath'),
      render: (m) => (
        <TruncatedText
          value={m.path || '-'}
          className="max-w-[200px] font-mono text-label text-muted-foreground"
          mono
        />
      ),
    },
    {
      key: 'sort',
      title: t('colSort'),
      render: (m) => <span className="text-muted-foreground">{m.sort}</span>,
    },
    {
      key: 'parentId',
      title: t('colParent'),
      render: (m) => {
        const parent = list.find((p) => p.id === m.parentId)
        return <span className="text-muted-foreground">{parent?.name ?? t('topMenu')}</span>
      },
    },
    {
      key: 'visible',
      title: t('colVisible'),
      render: (m) => (
        <button onClick={() => onToggleVisible(m)} className="inline-flex items-center gap-1">
          {m.visible ? (
            <Eye className="h-4 w-4 text-emerald-500" />
          ) : (
            <EyeOff className="h-4 w-4 text-muted-foreground" />
          )}
          <span
            className={cn('text-label', m.visible ? 'text-emerald-600' : 'text-muted-foreground')}
          >
            {m.visible ? t('visible') : t('hidden')}
          </span>
        </button>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (m) => (
        <div className="flex justify-end gap-1">
          <Button aria-label="编辑菜单" size="sm" variant="ghost" onClick={() => onEdit(m)}>
            <Edit className="h-4 w-4" />
          </Button>
          <Button
            aria-label="新增子菜单"
            size="sm"
            variant="ghost"
            onClick={() => onAddChild(m.id)}
          >
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            aria-label="删除菜单"
            size="sm"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            disabled={delPending}
            onClick={() => {
              void confirm({ title: t('confirmDelete'), variant: 'destructive' }).then((ok) => {
                if (ok) onDelete(m)
              })
            }}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <DataTable
        columns={columns}
        data={list}
        rowKey={(m) => m.id}
        loading={isLoading}
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={onPageChange}
      />
      <ConfirmDialogRenderer />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
