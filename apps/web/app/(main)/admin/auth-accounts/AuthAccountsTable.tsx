// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Link2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { HasPermi } from '@/components/auth/HasPermi'
import { DataTable, type Column } from '@/components/data'
import { PERM } from './helpers'
import type { AuthAccount } from './types'

interface AuthAccountsTableProps {
  list: AuthAccount[]
  isLoading: boolean
  page: number
  pageSize: number
  total: number
  onEdit: (item: AuthAccount) => void
  onDelete: (id: string) => void
  onPageChange: (page: number) => void
}

export function AuthAccountsTable({
  list,
  isLoading,
  page,
  pageSize,
  total,
  onEdit,
  onDelete,
  onPageChange,
}: AuthAccountsTableProps) {
  const t = useTranslations('adminAuthAccounts')

  const columns: Column<AuthAccount>[] = [
    { key: 'id', title: 'ID', render: (item) => item.id },
    {
      key: 'userUuid',
      title: t('colUserUuid'),
      render: (item) => <span className="font-medium">{item.userUuid}</span>,
    },
    { key: 'platform', title: t('colPlatform'), render: (item) => item.platform },
    {
      key: 'openId',
      title: t('colOpenId'),
      render: (item) => <span className="text-label text-muted-foreground">{item.openId}</span>,
    },
    {
      key: 'platformName',
      title: t('colPlatformName'),
      render: (item) => item.platformName ?? '-',
    },
    { key: 'nickname', title: t('colNickname'), render: (item) => item.nickname ?? '-' },
    {
      key: 'expiresAt',
      title: t('colExpiresAt'),
      render: (item) => <span className="text-muted-foreground">{item.expiresAt ?? '-'}</span>,
    },
    {
      key: 'bindTime',
      title: t('colBindTime'),
      render: (item) => <span className="text-muted-foreground">{item.bindTime ?? '-'}</span>,
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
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
        <div className="py-3">
          <Link2 className="mx-auto mb-2 h-8 w-8 opacity-40" />
          {t('noData')}
        </div>
      }
      pagination={{ page, pageSize, total }}
      onPageChange={onPageChange}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
