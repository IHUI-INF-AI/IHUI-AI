// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { RefreshCw } from 'lucide-react'
import { Loading, Button, Card, CardContent } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { fetchApi } from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { useConfirm, usePrompt } from '@/hooks/use-confirm'
import { useTranslations } from 'next-intl'
import { fiatWithdrawChannelLabel, fiatWithdrawStatusLabel } from '@/lib/fiat-labels'

interface FiatWithdrawalRow {
  id: string
  withdrawalNo: string
  userId: string
  userLabel?: string
  userEmail?: string | null
  amountCents: number
  actualAmountCents: number
  source: 'principal' | 'profit'
  channel: string
  rechargeOrderNo: string | null
  paymentMethod: string | null
  payoutAccount: string | null
  status: string
  rejectReason: string | null
  receiptNo: string | null
  receiptVoucherUrl?: string | null
  reviewedAt?: string | null
  completedAt?: string | null
  createdAt: string
}

const FILTERS: { key: string; labelKey: 'pending' | 'approved' | 'completed' | 'rejected' | 'all' }[] = [
  { key: 'pending', labelKey: 'pending' },
  { key: 'approved', labelKey: 'approved' },
  { key: 'completed', labelKey: 'completed' },
  { key: 'rejected', labelKey: 'rejected' },
  { key: 'all', labelKey: 'all' },
]

const fmt = (cents: number) => `¥${(cents / 100).toFixed(2)}`

export function FiatWithdrawalsTab() {
  const t = useTranslations('admin.fiatWithdrawalsTab')
  const toast = useToast()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const { prompt, PromptDialogRenderer } = usePrompt()
  const [status, setStatus] = React.useState('pending')
  const [keyword, setKeyword] = React.useState('')
  const [appliedKeyword, setAppliedKeyword] = React.useState('')
  const [rows, setRows] = React.useState<FiatWithdrawalRow[]>([])
  const [total, setTotal] = React.useState(0)
  const [loading, setLoading] = React.useState(true)
  const [busyId, setBusyId] = React.useState('')

  const load = React.useCallback(async (nextStatus: string, kw: string) => {
    const qs = new URLSearchParams({ status: nextStatus, page: '1', pageSize: '50' })
    if (kw.trim()) qs.set('keyword', kw.trim())
    const r = await fetchApi<{ items: FiatWithdrawalRow[]; total: number }>(
      `/api/admin/fiat-account/withdrawals?${qs.toString()}`,
    )
    if (!r.success) throw new Error(r.error || t('loadFailed'))
    setRows(r.data.items)
    setTotal(r.data.total ?? r.data.items.length)
  }, [t])

  React.useEffect(() => {
    const timer = window.setTimeout(() => setAppliedKeyword(keyword), 300)
    return () => window.clearTimeout(timer)
  }, [keyword])

  React.useEffect(() => {
    setLoading(true)
    load(status, appliedKeyword)
      .catch((e) => toast.error(toFriendlyOr(e, t('loadFailed'))))
      .finally(() => setLoading(false))
  }, [status, appliedKeyword, load, t])

  const act = async (row: FiatWithdrawalRow, action: 'approve' | 'reject' | 'complete') => {
    let body: Record<string, string> | undefined
    if (action === 'approve') {
      const ok = await confirm({
        title: t('confirmApprove', { no: row.withdrawalNo, amount: fmt(row.amountCents) }),
      })
      if (!ok) return
    } else if (action === 'reject') {
      const reason = await prompt({ title: t('rejectReasonTitle'), defaultValue: t('rejectReasonDefault') })
      if (!reason || !reason.trim()) return
      body = { reason: reason.trim() }
    } else {
      const receiptNo = await prompt({ title: t('receiptNoTitle') })
      if (!receiptNo || !receiptNo.trim()) return
      const receiptVoucherUrl = (await prompt({ title: t('voucherUrlTitle') })) || ''
      body = {
        receiptNo: receiptNo.trim(),
        ...(receiptVoucherUrl.trim() ? { receiptVoucherUrl: receiptVoucherUrl.trim() } : {}),
      }
    }
    setBusyId(row.id)
    try {
      const r = await fetchApi(`/api/admin/fiat-account/withdrawals/${row.id}/${action}`, {
        method: 'POST',
        body: JSON.stringify(body ?? {}),
      })
      if (!r.success) {
        toast.error(r.error || t('opFailed'))
        return
      }
      toast.success(
        action === 'approve'
          ? t('approvedToast')
          : action === 'reject'
            ? t('rejectedToast')
            : t('completedToast'),
      )
      await load(status, appliedKeyword)
    } catch (e) {
      toast.error(toFriendlyOr(e, t('opFailed')))
    } finally {
      setBusyId('')
    }
  }

  return (
    <>
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-semibold">{t('titleWithCount', { total })}</div>
              <p className="text-label text-muted-foreground">{t('subtitle')}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void load(status, appliedKeyword).catch(() => undefined)}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              {t('refresh')}
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => (
              <Button
                key={f.key}
                size="sm"
                variant={status === f.key ? 'default' : 'outline'}
                onClick={() => setStatus(f.key)}
              >
                {t(f.labelKey)}
              </Button>
            ))}
            <SearchInput
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchAria')}
              size="sm"
              wrapperClassName="w-full max-w-xs sm:ml-auto"
            />
          </div>
          {loading ? (
            <div className="flex items-center gap-2 py-6 text-label text-muted-foreground">
              <Loading iconOnly size="md" className="h-4 w-4" />
              {t('loading')}
            </div>
          ) : rows.length === 0 ? (
            <p className="py-4 text-label text-muted-foreground">{t('empty')}</p>
          ) : (
            <div className="space-y-2">
              {rows.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line-divider px-3 py-2 text-label"
                >
                  <div className="space-y-0.5">
                    <div className="font-medium">
                      {row.withdrawalNo} ·{' '}
                      {row.source === 'principal' ? t('sourcePrincipal') : t('sourceProfit')} ·{' '}
                      {fmt(row.amountCents)}
                    </div>
                    <div className="text-muted-foreground">
                      {fiatWithdrawStatusLabel(row.status)} ·{' '}
                      {row.userLabel || row.userEmail || row.userId} ·{' '}
                      {row.payoutAccount || fiatWithdrawChannelLabel(row.channel)}
                      {row.rechargeOrderNo ? ` · ${t('rechargeNo', { no: row.rechargeOrderNo })}` : ''}
                      {row.receiptNo ? ` · ${t('receiptNo', { no: row.receiptNo })}` : ''}
                      {row.rejectReason ? ` · ${t('rejectReason', { reason: row.rejectReason })}` : ''}
                    </div>
                    {row.receiptVoucherUrl ? (
                      <a
                        href={row.receiptVoucherUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-label text-primary hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        {t('viewVoucher')}
                      </a>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {row.status === 'pending' ? (
                      <>
                        <Button
                          size="sm"
                          disabled={busyId === row.id}
                          onClick={() => void act(row, 'approve')}
                        >
                          {t('approve')}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === row.id}
                          onClick={() => void act(row, 'reject')}
                        >
                          {t('reject')}
                        </Button>
                      </>
                    ) : null}
                    {row.status === 'approved' ? (
                      <>
                        <Button
                          size="sm"
                          disabled={busyId === row.id}
                          onClick={() => void act(row, 'complete')}
                        >
                          {t('complete')}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === row.id}
                          onClick={() => void act(row, 'reject')}
                        >
                          {t('reject')}
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      <PromptDialogRenderer />
      <ConfirmDialogRenderer />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠