// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { selectClassCompactAuto } from '@/lib/form-styles'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Ban, RotateCcw } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import {
  Button,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  StatusPill,
} from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/date-utils'
import { fingerprintVerdict } from '@/lib/fingerprint-verdict'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { useConfirm } from '@/hooks/use-confirm'
import { useDebounce } from '@/hooks/use-debounce'

interface BlacklistItem {
  id: string
  user: string
  identifier: string
  type: 'user' | 'ip' | 'device'
  reason: string
  status: 'active' | 'removed'
  expiresAt: string | null
  createdAt: string
  // 设备指纹区分度闸的结论(admin-auth-edu-routes.ts 的 enriched 段逐项外发)。
  // 可选而非必填:同一类型也可能被不含该闸的列表复用,缺席时按"没收到结论"处理(见 fingerprint-verdict)。
  discriminating?: boolean
  matchedUserCount?: number
  withheldUserCount?: number
  nonDiscriminationNote?: string | null
}

export default function AdminMemberBlacklistPage() {
  const t = useTranslations('admin.blacklistPage')
  const typeLabel: Record<BlacklistItem['type'], string> = {
    user: t('typeUser'),
    ip: t('typeIp'),
    device: t('typeDevice'),
  }
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [search, setSearch] = React.useState('')
  const [type, setType] = React.useState('all')
  const debouncedSearch = useDebounce(search.trim(), 300)

  const { data: list = [], isLoading } = useQuery({
    queryKey: ['admin', 'member', 'blacklist', debouncedSearch, type],
    queryFn: () => {
      const qs = new URLSearchParams()
      if (debouncedSearch) qs.set('search', debouncedSearch)
      if (type !== 'all') qs.set('type', type)
      return apiOrThrow<{ list: BlacklistItem[] }>(
        `/api/admin/member/blacklist?${qs.toString()}`,
      ).then((d) => d.list ?? [])
    },
  })

  const removeMut = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow(`/api/admin/member/blacklist/${id}/remove`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'member', 'blacklist'] }),
  })

  const delMut = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow(`/api/admin/member/blacklist/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'member', 'blacklist'] }),
  })

  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: t('colType'),
      render: (b) => (
        <>
          <span className="inline-flex rounded bg-muted px-1.5 py-0.5 text-label">
            {typeLabel[b.type]}
          </span>
        </>
      ),
    },
    {
      key: 'c2',
      title: t('colIdentifier'),
      render: (b) => (
        <>
          {b.identifier}
          {fingerprintVerdict(b).label ? (
            <div className="mt-1 max-w-[260px] font-sans">
              <span className="inline-flex items-center rounded-md bg-amber-500/10 px-1.5 py-0.5 text-size-badge font-medium text-amber-700">
                {fingerprintVerdict(b).label}
              </span>
              {fingerprintVerdict(b).note ? (
                <p className="mt-0.5 text-size-badge leading-4 text-muted-foreground">
                  {fingerprintVerdict(b).note}
                </p>
              ) : null}
            </div>
          ) : null}
        </>
      ),
    },
    {
      key: 'c3',
      title: t('colUser'),
      render: (b) => <>{b.user || '-'}</>,
    },
    {
      key: 'c4',
      title: t('colReason'),
      render: (b) => <>{b.reason}</>,
    },
    {
      key: 'c5',
      title: t('colStatus'),
      render: (b) => (
        <>
          <StatusPill
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label',
              b.status === 'active'
                ? 'bg-red-500/10 text-red-600'
                : 'bg-muted text-muted-foreground',
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                b.status === 'active' ? 'bg-red-500' : 'bg-muted-foreground',
              )}
            />
            {b.status === 'active' ? t('statusActive') : t('statusRemoved')}
          </StatusPill>
        </>
      ),
    },
    {
      key: 'c6',
      title: t('colBannedAt'),
      render: (b) => <>{formatDate(b.createdAt)}</>,
    },
    {
      key: 'c7',
      title: t('colExpires'),
      render: (b) => <>{b.expiresAt ? formatDate(b.expiresAt) : t('permanent')}</>,
    },
    {
      key: 'c8',
      title: t('actions'),
      align: 'right',
      render: (b) => (
        <>
          {b.status === 'active' && (
            <Button
              size="sm"
              variant="ghost"
              disabled={removeMut.isPending}
              onClick={() => removeMut.mutate(b.id)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('unban')}
            </Button>
          )}
          <RowDeleteButton
            aria-label={t('deleteAria')}
            size="sm"
            variant="ghost"
            onClick={() => {
              void confirm({
                title: t('confirmDelete'),
                variant: 'destructive',
              }).then((ok) => {
                if (ok) delMut.mutate(b.id)
              })
            }}
            tone="default"
            iconClassName="h-3.5 w-3.5"
          />
        </>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading
        icon={Ban}
        titleClassName="flex items-center gap-2"
        title={t('title')}
        subtitle={t('subtitle')}
      />

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          size="lg"
          wrapperClassName="w-full max-w-xs"
        />
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className={selectClassCompactAuto} aria-label={t('colType')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allTypes')}</SelectItem>
            <SelectItem value="user">{t('typeUser')}</SelectItem>
            <SelectItem value="ip">{t('typeIp')}</SelectItem>
            <SelectItem value="device">{t('typeDevice')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable<(typeof list)[number]>
        columns={columns}
        data={list}
        rowKey={(b, index) => String(b.id ?? index)}
        loading={isLoading}
        emptyState={<>{t('empty')}</>}
        rowClassName="hover:bg-muted/30"
      />

      <ConfirmDialogRenderer />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
