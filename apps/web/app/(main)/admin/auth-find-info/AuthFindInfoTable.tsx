// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { CreditCard } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { HasPermi } from '@/components/auth/HasPermi'
import { DataTable, type Column } from '@/components/data/DataTable'
import { PERM } from './helpers'
import type { AuthFindInfo } from './types'

interface Props {
  list: AuthFindInfo[]
  isLoading: boolean
  onEdit: (item: AuthFindInfo) => void
  onDelete: (id: string) => void
}

export function AuthFindInfoTable({ list, isLoading, onEdit, onDelete }: Props) {
  const t = useTranslations('adminAuthFindInfo')

  const columns: Column<AuthFindInfo>[] = [
    { key: 'id', title: 'ID', render: (item) => item.id },
    {
      key: 'userUuid',
      title: t('colUserUuid'),
      render: (item) => <span className="font-medium">{item.userUuid}</span>,
    },
    {
      key: 'card',
      title: t('colCard'),
      render: (item) => <span className="text-label">{item.card}</span>,
    },
    { key: 'belong', title: t('colBelong'), render: (item) => item.belong ?? '-' },
    { key: 'title', title: t('colTitle'), render: (item) => item.title ?? '-' },
    {
      key: 'message',
      title: t('colMessage'),
      render: (item) => <span className="text-muted-foreground">{item.message ?? '-'}</span>,
    },
    {
      key: 'createdAt',
      title: t('colCreatedAt'),
      render: (item) => <span className="text-muted-foreground">{item.createdAt ?? '-'}</span>,
    },
    {
      key: 'actions',
      title: t('colActions'),
      render: (item) => (
        <div className="space-x-2">
          <HasPermi code={`${PERM}:edit`}>
            <button className="text-primary hover:underline" onClick={() => onEdit(item)}>
              {t('edit')}
            </button>
          </HasPermi>
          <HasPermi code={`${PERM}:remove`}>
            <button className="text-destructive hover:underline" onClick={() => onDelete(item.id)}>
              {t('delete')}
            </button>
          </HasPermi>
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
          <CreditCard className="h-4 w-4 opacity-60" />
          {t('noData')}
        </span>
      }
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
