// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import {
  Button,
  ChevronLeft,
  ChevronRight,
  Label,
  Loader2,
  RotateCcw,
  SearchInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { HasPermi } from '@/components/auth/HasPermi'
import { formatDate } from '@/lib/date-utils'

import type { useWithdrawalConflicts } from './useWithdrawalConflicts'
import type { WithdrawalConflictKind } from './types'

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
    totalPages,
    loading,
    error,
    resolveMut,
    handleResolve,
  } = props
  const t = useTranslations('admin.shop')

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

      <div className="overflow-x-auto ui-card rounded-lg border">
        <table className="w-full text-body">
          <thead className="bg-muted/50 text-left text-label uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">
                {t('withdrawals.conflict.columns.kind')}
              </th>
              <th className="px-4 py-2.5 font-medium">
                {t('withdrawals.conflict.columns.transferBillNo')}
              </th>
              <th className="px-4 py-2.5 font-medium">
                {t('withdrawals.conflict.columns.outBillNo')}
              </th>
              <th className="px-4 py-2.5 font-medium">
                {t('withdrawals.conflict.columns.ownerPartnerTradeNo')}
              </th>
              <th className="px-4 py-2.5 font-medium">
                {t('withdrawals.conflict.columns.attempts')}
              </th>
              <th className="px-4 py-2.5 font-medium">
                {t('withdrawals.conflict.columns.lastSeenAt')}
              </th>
              <th className="px-4 py-2.5 font-medium">
                {t('withdrawals.conflict.columns.status')}
              </th>
              <th className="px-4 py-2.5 text-right font-medium">
                {t('withdrawals.conflict.columns.actions')}
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                  <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-destructive">
                  {t('withdrawals.conflict.loadFailed')}
                </td>
              </tr>
            ) : list.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                  {t('withdrawals.conflict.empty')}
                </td>
              </tr>
            ) : (
              list.map((c) => (
                <tr key={c.id} className="hover:bg-muted/30">
                  <td className="px-4 py-2.5 text-label text-muted-foreground">
                    {t(KIND_LABEL[c.kind] ?? 'withdrawals.conflict.kindWechat')}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-label">{c.transferBillNo}</td>
                  <td className="px-4 py-2.5 font-mono text-label">{c.outBillNo}</td>
                  <td className="px-4 py-2.5 font-mono text-label">
                    {c.ownerPartnerTradeNo ?? '-'}
                  </td>
                  <td className="px-4 py-2.5">{c.attemptCount}</td>
                  <td className="px-4 py-2.5 text-label text-muted-foreground">
                    {formatDate(c.lastSeenAt)}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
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
                    </span>
                    {c.resolutionNote ? (
                      <div className="mt-1 max-w-48 break-words text-label text-muted-foreground">
                        {c.resolutionNote}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {c.status === 'open' ? (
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
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-body text-muted-foreground">
            {t('withdrawals.total', { total, page, totalPages })}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
            >
              <ChevronLeft className="h-4 w-4" />
              {t('withdrawals.prev')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
            >
              {t('withdrawals.next')}
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
