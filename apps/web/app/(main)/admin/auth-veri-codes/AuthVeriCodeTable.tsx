// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { KeyRound } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { HasPermi } from '@/components/auth/HasPermi'
import { DataTable, type Column } from '@/components/data/DataTable'
import { PERM } from './helpers'
import type { AuthVeriCode } from './types'

interface Props {
  list: AuthVeriCode[]
  isLoading: boolean
  onEdit: (item: AuthVeriCode) => void
  onDelete: (item: AuthVeriCode) => void
}

export function AuthVeriCodeTable({ list, isLoading, onEdit, onDelete }: Props) {
  const t = useTranslations('adminAuthVeriCode')

  const columns: Column<AuthVeriCode>[] = [
    { key: 'id', title: 'ID', render: (item) => item.id },
    {
      key: 'userId',
      title: t('colUserId'),
      render: (item) => <span className="font-medium">{item.userId}</span>,
    },
    { key: 'phone', title: t('colPhone'), render: (item) => item.phone },
    {
      key: 'code',
      title: t('colCode'),
      render: (item) => <span className="font-mono text-label">{item.code}</span>,
    },
    { key: 'type', title: t('colType'), render: (item) => item.type ?? '-' },
    { key: 'platform', title: t('colPlatform'), render: (item) => item.platform ?? '-' },
    {
      key: 'ip',
      title: t('colIp'),
      render: (item) => <span className="text-label text-muted-foreground">{item.ip ?? '-'}</span>,
    },
    {
      key: 'expiresAt',
      title: t('colExpiresAt'),
      render: (item) => <span className="text-muted-foreground">{item.expiresAt ?? '-'}</span>,
    },
    {
      key: 'used',
      title: t('colUsed'),
      render: (item) =>
        String(item.used ?? '0') === '1' ? (
          <span className="text-emerald-600">{t('yes')}</span>
        ) : (
          <span className="text-muted-foreground">{t('no')}</span>
        ),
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
            <button className="text-destructive hover:underline" onClick={() => onDelete(item)}>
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
          <KeyRound className="h-4 w-4 opacity-60" />
          {t('noData')}
        </span>
      }
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
