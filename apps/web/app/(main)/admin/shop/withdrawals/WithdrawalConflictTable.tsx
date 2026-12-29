// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import {
  Button,
  Label,
  RotateCcw,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusPill,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { HasPermi } from '@/components/auth/HasPermi'
import { formatDate } from '@/lib/date-utils'
import { DataTable, type Column } from '@/components/data'

import type { useWithdrawalConflicts } from './useWithdrawalConflicts'
import { PAGE_SIZE, type WithdrawalConflictKind } from './types'

const KIND_LABEL: Record<WithdrawalConflictKind, string> = {
  wechat_payment_no: 'withdrawals.conflict.kindWechat',
  manual_payment_no: 'withdrawals.conflict.kindManualComplete',
  return_reference: 'withdrawals.conflict.kindReturnReference',
}

type Props = ReturnType<typeof useWithdrawalConflicts>

export function WithdrawalConflictTable(props: Props) {
  const {
    status,
    setStatus,
    search,
    setSearch,
    page,
    setPage,
    list,
    total,
    loading,
    error,
    resolveMut,
    handleResolve,
  } = props
  const t = useTranslations('admin.shop')

  const columns: Column<Props['list'][number]>[] = [
    {
      key: 'kind',
      title: t('withdrawals.conflict.columns.kind'),
      render: (c) => (
        <span className="text-label text-muted-foreground">
          {t(KIND_LABEL[c.kind] ?? 'withdrawals.conflict.kindWechat')}
        </span>
      ),
    },
    {
      key: 'transferBillNo',
      title: t('withdrawals.conflict.columns.transferBillNo'),
      render: (c) => <span className="font-mono text-label">{c.transferBillNo}</span>,
    },
    {
      key: 'outBillNo',
      title: t('withdrawals.conflict.columns.outBillNo'),
      render: (c) => <span className="font-mono text-label">{c.outBillNo}</span>,
    },
    {
      key: 'ownerPartnerTradeNo',
      title: t('withdrawals.conflict.columns.ownerPartnerTradeNo'),
      render: (c) => <span className="font-mono text-label">{c.ownerPartnerTradeNo ?? '-'}</span>,
    },
    {
      key: 'attemptCount',
      title: t('withdrawals.conflict.columns.attempts'),
      render: (c) => c.attemptCount,
    },
    {
      key: 'lastSeenAt',
      title: t('withdrawals.conflict.columns.lastSeenAt'),
      render: (c) => (
        <span className="text-label text-muted-foreground">{formatDate(c.lastSeenAt)}</span>
      ),
    },
    {
      key: 'status',
      title: t('withdrawals.conflict.columns.status'),
      render: (c) => (
        <>
          <StatusPill
            className={cn(
              'inline-flex items-center rounded-md px-2 py-0.5 text-label',
              c.status === 'open'
                ? 'bg-amber-500/10 text-amber-600'
                : 'bg-emerald-500/10 text-emerald-600',
            )}
          >
            {c.status === 'open'
              ? t('withdrawals.conflict.statusOpen')
              : t('withdrawals.conflict.statusResolved')}
          </StatusPill>
          {c.resolutionNote ? (
            <div className="mt-1 max-w-48 break-words text-label text-muted-foreground">
              {c.resolutionNote}
            </div>
          ) : null}
        </>
      ),
    },
    {
      key: 'actions',
      title: t('withdrawals.conflict.columns.actions'),
      align: 'right',
      render: (c) =>
        c.status === 'open' ? (
          <HasPermi code="ai:withdrawaldetail:edit">
            <Button
              size="sm"
              variant="outline"
              disabled={resolveMut.isPending}
              onClick={() => handleResolve(c)}
            >
              {resolveMut.isPending
                ? t('withdrawals.conflict.resolving')
                : t('withdrawals.conflict.resolve')}
            </Button>
          </HasPermi>
        ) : (
          <span className="text-label text-muted-foreground">
            {c.resolvedAt ? formatDate(c.resolvedAt) : '-'}
          </span>
        ),
    },
  ]

  return (
    <>
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <Label className="text-label">{t('withdrawals.conflict.status')}</Label>
          <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="open">{t('withdrawals.conflict.statusOpen')}</SelectItem>
              <SelectItem value="resolved">{t('withdrawals.conflict.statusResolved')}</SelectItem>
              <SelectItem value="all">{t('withdrawals.conflict.statusAll')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-56 flex-1 space-y-1.5">
          <Label className="text-label">{t('withdrawals.conflict.title')}</Label>
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('withdrawals.conflict.title')}
            size="lg"
            wrapperClassName="w-full"
          />
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setSearch('')
            setStatus('open')
          }}
        >
          <RotateCcw className="mr-1 h-4 w-4" />
          {t('withdrawals.reset')}
        </Button>
      </div>

      <p className="text-body text-muted-foreground">{t('withdrawals.conflict.subtitle')}</p>

      <DataTable
        columns={columns}
        data={error ? [] : list}
        rowKey={(c) => c.id}
        loading={loading}
        emptyState={
          error ? (
            <span className="text-destructive">{t('withdrawals.conflict.loadFailed')}</span>
          ) : (
            t('withdrawals.conflict.empty')
          )
        }
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
