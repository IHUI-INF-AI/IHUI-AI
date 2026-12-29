// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Crown } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@ihui/ui-react'
import { HasPermi } from '@/components/auth/HasPermi'
import { DataTable, type Column } from '@/components/data'
import { PERM } from './helpers'
import type { AuthUserVip } from './types'

interface Props {
  list: AuthUserVip[]
  isLoading: boolean
  total: number
  page: number
  pageSize: number
  onEdit: (item: AuthUserVip) => void
  onDelete: (id: string) => void
  onPageChange: (page: number) => void
}

export function AuthUserVipTable({
  list,
  isLoading,
  total,
  page,
  pageSize,
  onEdit,
  onDelete,
  onPageChange,
}: Props) {
  const t = useTranslations('adminAuthUserVip')

  const columns: Column<AuthUserVip>[] = [
    { key: 'id', title: 'ID', render: (item) => item.id },
    {
      key: 'userUuid',
      title: t('colUserUuid'),
      render: (item) => <span className="font-medium">{item.userUuid}</span>,
    },
    { key: 'vipId', title: t('colVipId'), render: (item) => item.vipId },
    { key: 'progress', title: t('colProgress'), render: (item) => item.progress ?? '-' },
    { key: 'creator', title: t('colCreator'), render: (item) => item.creator ?? '-' },
    {
      key: 'createdTime',
      title: t('colCreatedTime'),
      render: (item) => <span className="text-muted-foreground">{item.createdTime ?? '-'}</span>,
    },
    {
      key: 'isValid',
      title: t('colValid'),
      render: (item) =>
        String(item.isValid ?? '-') === '1' ? (
          <span className="text-emerald-600">{t('yes')}</span>
        ) : (
          <span className="text-muted-foreground">{t('no')}</span>
        ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (item) => (
        <div className="space-x-2">
          <HasPermi code={`${PERM}:edit`}>
            <Button
              variant="bare"
              size="auto"
              className="text-primary hover:underline"
              onClick={() => onEdit(item)}
            >
              {t('edit')}
            </Button>
          </HasPermi>
          <HasPermi code={`${PERM}:remove`}>
            <Button
              variant="bare"
              size="auto"
              className="text-destructive hover:underline"
              onClick={() => onDelete(item.id)}
            >
              {t('delete')}
            </Button>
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
        <div className="py-3">
          <Crown className="empty-state-icon" />
          {t('noData')}
        </div>
      }
      pagination={{ page, pageSize, total }}
      onPageChange={onPageChange}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
