// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { fetchApi } from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { useConfirm, usePrompt } from '@/hooks/use-confirm'
import { formatIsoMinuteText } from '@ihui/shared/utils/date-utils'

interface MallOrderRow {
  id: string
  userLabel: string
  productName: string | null
  productCategory: string | null
  pointsCost: number
  status: string
  fulfillmentNote: string | null
  cancelReason: string | null
  createdAt: string
}

const STATUS_KEY: Record<string, string> = {
  pending: 'orderPending',
  completed: 'orderCompleted',
  cancelled: 'orderCancelledFull',
}

const fmtTime = (v: string) => formatIsoMinuteText(v)

export function MallOrdersPanel() {
  const t = useTranslations('admin.pointsMallPage')
  const toast = useToast()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const { prompt, PromptDialogRenderer } = usePrompt()
  const [status, setStatus] = React.useState('pending')
  const [search, setSearch] = React.useState('')
  const [appliedSearch, setAppliedSearch] = React.useState('')
  const [rows, setRows] = React.useState<MallOrderRow[]>([])
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [loading, setLoading] = React.useState(true)
  const [busyId, setBusyId] = React.useState('')

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setAppliedSearch(search)
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const load = React.useCallback(async (nextStatus: string, kw: string, nextPage: number) => {
    const qs = new URLSearchParams({ page: String(nextPage), pageSize: '20', status: nextStatus })
    if (kw.trim()) qs.set('search', kw.trim())
    const r = await fetchApi<{ list: MallOrderRow[]; total: number }>(
      `/api/admin/points/mall/orders?${qs.toString()}`,
    )
    if (!r.success) throw new Error(r.error || t('orderLoadFailed'))
    setRows(r.data.list)
    setTotal(r.data.total)
  }, [t])

  React.useEffect(() => {
    setLoading(true)
    load(status, appliedSearch, page)
      .catch((e) => toast.error(toFriendlyOr(e, t('orderLoadFailed'))))
      .finally(() => setLoading(false))
  }, [status, appliedSearch, page, load, toast, t])

  const act = async (row: MallOrderRow, action: 'fulfill' | 'cancel') => {
    let body: Record<string, string> = {}
    if (action === 'fulfill') {
      const note = await prompt({
        title: t('fulfillNoteTitle'),
        defaultValue: '',
      })
      if (note === null) return
      body = { note: note.trim() }
    } else {
      const reason = await prompt({
        title: t('cancelReasonTitle'),
        defaultValue: t('cancelReasonDefault'),
      })
      if (!reason || !reason.trim()) return
      const ok = await confirm({
        title: t('confirmCancelExchange', { id: row.id.slice(0, 8), points: row.pointsCost }),
        variant: 'destructive',
      })
      if (!ok) return
      body = { reason: reason.trim() }
    }
    setBusyId(row.id)
    try {
      const r = await fetchApi(`/api/admin/points/mall/orders/${row.id}/${action}`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
      if (!r.success) {
        toast.error(r.error || t('opFailed'))
        return
      }
      toast.success(action === 'fulfill' ? t('fulfilledToast') : t('cancelledToast'))
      await load(status, appliedSearch, page)
    } catch (e) {
      toast.error(toFriendlyOr(e, t('opFailed')))
    } finally {
      setBusyId('')
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 20))

  const STATUS_FILTERS: Array<{ key: string; labelKey: 'orderPending' | 'orderCompleted' | 'orderCancelled' | 'orderAll' }> = [
    { key: 'pending', labelKey: 'orderPending' },
    { key: 'completed', labelKey: 'orderCompleted' },
    { key: 'cancelled', labelKey: 'orderCancelled' },
    { key: 'all', labelKey: 'orderAll' },
  ]

  return (
    <>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_FILTERS.map((f) => (
            <Button
              key={f.key}
              size="sm"
              variant={status === f.key ? 'default' : 'outline'}
              onClick={() => {
                setStatus(f.key)
                setPage(1)
              }}
            >
              {t(f.labelKey)}
            </Button>
          ))}
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('orderSearchPlaceholder')}
            size="sm"
            wrapperClassName="w-full max-w-xs sm:ml-auto"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => void load(status, appliedSearch, page).catch(() => undefined)}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            {t('refresh')}
          </Button>
        </div>
        <div className="text-label text-muted-foreground">{t('ordersSummary', { total })}</div>
        {loading ? (
          <div className="flex items-center gap-2 py-6 text-label text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t('loading')}
          </div>
        ) : rows.length === 0 ? (
          <p className="py-4 text-label text-muted-foreground">{t('noOrders')}</p>
        ) : (
          <div className="space-y-2">
            {rows.map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line-divider px-3 py-2 text-label"
              >
                <div className="space-y-0.5">
                  <div className="font-medium">
                    {row.productName || t('deletedProduct')} · {row.pointsCost} {t('pointsUnit')} ·{' '}
                    {STATUS_KEY[row.status] ? t(STATUS_KEY[row.status]) : t('orderStatusUnknown')}
                  </div>
                  <div className="text-muted-foreground">
                    {row.userLabel} · {fmtTime(row.createdAt)} · {t('orderNoLabel', { id: row.id.slice(0, 8) })}
                    {row.fulfillmentNote ? ` · ${t('orderNote', { note: row.fulfillmentNote })}` : ''}
                    {row.cancelReason ? ` · ${t('cancelReasonLabel', { reason: row.cancelReason })}` : ''}
                  </div>
                </div>
                <div className="flex gap-2">
                  {row.status === 'pending' ? (
                    <>
                      <Button
                        size="sm"
                        disabled={busyId === row.id}
                        onClick={() => void act(row, 'fulfill')}
                      >
                        {t('markComplete')}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === row.id}
                        onClick={() => void act(row, 'cancel')}
                      >
                        {t('cancelAndRefund')}
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
        {total > 20 ? (
          <div className="flex items-center justify-between gap-2 text-label">
            <Button
              size="xs"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              {t('prevPage')}
            </Button>
            <span className="text-muted-foreground">
              {t('orderPageInfo', { page, totalPages })}
            </span>
            <Button
              size="xs"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              {t('nextPage')}
            </Button>
          </div>
        ) : null}
      </div>
      <PromptDialogRenderer />
      <ConfirmDialogRenderer />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠