// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { selectClassCompactAuto } from '@/lib/form-styles'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ShieldAlert } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusPill,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/date-utils'
import { AdminTablePage, DataTable, type Column } from '@/components/common'
import { useDebounce } from '@/hooks/use-debounce'

interface AuthRecord {
  id: string
  user: string
  appName: string
  clientId: string
  scopes: string[]
  ip: string
  status: 'success' | 'denied' | 'revoked'
  createdAt: string
  expiresAt: string | null
}

const STATUS_LABEL_KEY: Record<
  AuthRecord['status'],
  'statusSuccess' | 'statusDenied' | 'statusRevoked'
> = {
  success: 'statusSuccess',
  denied: 'statusDenied',
  revoked: 'statusRevoked',
}
const STATUS_STYLE: Record<AuthRecord['status'], string> = {
  success: 'bg-emerald-500/10 text-emerald-600',
  denied: 'bg-red-500/10 text-red-600',
  revoked: 'bg-muted text-muted-foreground',
}

export default function AdminOAuthAuditPage() {
  const t = useTranslations('admin.oauthAudit')
  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState('all')
  const debouncedSearch = useDebounce(search.trim(), 300)

  const { data: list = [], isLoading } = useQuery({
    queryKey: ['admin', 'oauth', 'audit', debouncedSearch, status],
    queryFn: () => {
      const qs = new URLSearchParams()
      if (debouncedSearch) qs.set('search', debouncedSearch)
      if (status !== 'all') qs.set('status', status)
      return apiOrThrow<{ list: AuthRecord[] }>(`/api/admin/oauth/audit?${qs.toString()}`).then(
        (d) => d.list ?? [],
      )
    },
  })

  const columns: Column<AuthRecord>[] = [
    {
      key: 'user',
      title: t('colUser'),
      render: (r) => <span className="font-medium">{r.user}</span>,
    },
    {
      key: 'appName',
      title: t('colApp'),
      render: (r) => (
        <div>
          <div className="font-medium">{r.appName}</div>
          <div className="font-mono text-label text-muted-foreground">{r.clientId}</div>
        </div>
      ),
    },
    {
      key: 'scopes',
      title: t('colScopes'),
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {(r.scopes ?? []).map((s) => (
            <span key={s} className="rounded bg-muted px-1.5 py-0.5 text-label">
              {s}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'ip',
      title: 'IP',
      render: (r) => <span className="font-mono text-label text-muted-foreground">{r.ip}</span>,
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (r) => (
        <StatusPill
          className={cn(
            'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label',
            STATUS_STYLE[r.status],
          )}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          {t(STATUS_LABEL_KEY[r.status])}
        </StatusPill>
      ),
    },
    {
      key: 'createdAt',
      title: t('colAuthorizedAt'),
      render: (r) => (
        <span className="text-label text-muted-foreground">{formatDate(r.createdAt)}</span>
      ),
    },
    {
      key: 'expiresAt',
      title: t('colExpiresAt'),
      render: (r) => (
        <span className="text-label text-muted-foreground">
          {r.expiresAt ? formatDate(r.expiresAt) : t('permanent')}
        </span>
      ),
    },
  ]

  return (
    <AdminTablePage
      icon={ShieldAlert}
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
            <SelectTrigger className={selectClassCompactAuto} aria-label={t('statusAria')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('allStatuses')}</SelectItem>
              {Object.entries(STATUS_LABEL_KEY).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {t(v)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      }
    >
      <DataTable
        columns={columns}
        data={list}
        rowKey={(r) => r.id}
        loading={isLoading}
        emptyState={t('empty')}
      />
    </AdminTablePage>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
