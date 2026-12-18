// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { TruncatedText } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import type { LoginLog } from './types'
import { formatDate } from '@/lib/date-utils'

interface Props {
  list: LoginLog[]
  isLoading: boolean
  selected: Set<string>
  sort: { col: string; dir: 'asc' | 'desc' }
  onSelectionChange: (ids: string[]) => void
  onSortChange: (next: { col: string; dir: 'asc' | 'desc' }) => void
}

export function LoginLogTable({
  list,
  isLoading,
  selected,
  sort,
  onSelectionChange,
  onSortChange,
}: Props) {
  const t = useTranslations('admin.system')

  const columns: Column<LoginLog>[] = [
    {
      key: 'id',
      title: 'ID',
      render: (l) => <span className="text-label text-muted-foreground">{l.id}</span>,
    },
    {
      key: 'userUuid',
      title: t('loginLogs.table.user'),
      render: (l) => <span className="font-medium">{l.userUuid}</span>,
    },
    {
      key: 'loginType',
      title: t('loginLogs.table.type'),
      render: (l) => <span className="text-muted-foreground">{l.loginType}</span>,
    },
    {
      key: 'platform',
      title: t('loginLogs.table.platform'),
      render: (l) => <span className="text-muted-foreground">{l.platform}</span>,
    },
    { key: 'ip', title: 'IP', render: (l) => <span className="font-mono text-label">{l.ip}</span> },
    {
      key: 'location',
      title: t('loginLogs.table.location'),
      render: (l) => <span className="text-muted-foreground">{l.location}</span>,
    },
    {
      key: 'userAgent',
      title: 'UA',
      render: (l) => (
        <span className="block text-label text-muted-foreground">
          <TruncatedText value={l.userAgent} className="max-w-[200px]" />
        </span>
      ),
    },
    {
      key: 'loginTime',
      title: t('loginLogs.table.loginTime'),
      sortable: true,
      render: (l) => (
        <span className="whitespace-nowrap text-label text-muted-foreground">
          {l.loginTime ? formatDate(l.loginTime) : '-'}
        </span>
      ),
    },
    {
      key: 'message',
      title: t('loginLogs.table.message'),
      render: (l) => (
        <span className="block text-label text-muted-foreground">
          <TruncatedText value={l.message} className="max-w-[200px]" />
        </span>
      ),
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={list}
      rowKey={(l) => l.id}
      loading={isLoading}
      selectable
      selectedKeys={[...selected]}
      onSelectionChange={(keys) => onSelectionChange(keys.map(String))}
      sort={sort.col ? { key: sort.col, dir: sort.dir } : null}
      onSortChange={(next) =>
        onSortChange(next ? { col: next.key, dir: next.dir } : { col: sort.col, dir: 'asc' })
      }
      emptyState={t('common.noData')}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
