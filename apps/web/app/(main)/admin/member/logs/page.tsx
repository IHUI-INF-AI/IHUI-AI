// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { selectClassCompactAuto } from '@/lib/form-styles'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ScrollText } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  StatusPill,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/date-utils'
import { AdminTablePage, DataTable, type Column } from '@/components/common'
import { useDebounce } from '@/hooks/use-debounce'

interface LogRow {
  id: string
  user: string
  action: string
  resource: string
  ip: string
  userAgent: string | null
  status: 'success' | 'failed'
  detail: string | null
  createdAt: string
}

export default function AdminMemberLogsPage() {
  const t = useTranslations('admin.memberLogsPage')
  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState('all')
  const debouncedSearch = useDebounce(search.trim(), 300)

  const { data: list = [], isLoading } = useQuery({
    queryKey: ['admin', 'member', 'logs', debouncedSearch, status],
    queryFn: () => {
      const qs = new URLSearchParams()
      if (debouncedSearch) qs.set('search', debouncedSearch)
      if (status !== 'all') qs.set('status', status)
      return apiOrThrow<{ list: LogRow[] }>(`/api/admin/member/logs?${qs.toString()}`).then(
        (d) => d.list ?? [],
      )
    },
  })

  const columns: Column<LogRow>[] = [
    { key: 'user', title: t('user'), render: (l) => <span className="font-medium">{l.user}</span> },
    {
      key: 'action',
      title: t('action'),
      render: (l) => (
        <span className="rounded bg-muted px-1.5 py-0.5 text-label font-medium">{l.action}</span>
      ),
    },
    {
      key: 'resource',
      title: t('resource'),
      render: (l) => <span className="text-label text-muted-foreground">{l.resource}</span>,
    },
    {
      key: 'ip',
      title: 'IP',
      render: (l) => <span className="font-mono text-label text-muted-foreground">{l.ip}</span>,
    },
    {
      key: 'status',
      title: t('status'),
      render: (l) => (
        <StatusPill
          className={cn(
            'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label',
            l.status === 'success'
              ? 'bg-emerald-500/10 text-emerald-600'
              : 'bg-red-500/10 text-red-600',
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              l.status === 'success' ? 'bg-emerald-500' : 'bg-red-500',
            )}
          />
          {l.status === 'success' ? t('success') : t('failed')}
        </StatusPill>
      ),
    },
    {
      key: 'createdAt',
      title: t('time'),
      render: (l) => (
        <span className="text-label text-muted-foreground">{formatDate(l.createdAt)}</span>
      ),
    },
    {
      key: 'detail',
      title: t('detail'),
      render: (l) => (
        <span className="block max-w-[240px] break-words text-label text-muted-foreground">
          {l.detail || '-'}
        </span>
      ),
    },
  ]

  return (
    <AdminTablePage
      icon={ScrollText}
      title={t('title')}
      subtitle={t('subtitle')}
      toolbar={
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchPlaceholder')}
            size="lg"
            wrapperClassName="w-full max-w-xs"
          />
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className={selectClassCompactAuto} aria-label={t('status')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('allStatus')}</SelectItem>
              <SelectItem value="success">{t('success')}</SelectItem>
              <SelectItem value="failed">{t('failed')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      }
    >
      <DataTable
        columns={columns}
        data={list}
        rowKey={(l) => l.id}
        loading={isLoading}
        emptyState={t('empty')}
      />
    </AdminTablePage>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
