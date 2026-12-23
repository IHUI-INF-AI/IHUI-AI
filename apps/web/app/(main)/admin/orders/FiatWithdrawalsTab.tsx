// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { ExternalLink, Loader2, RefreshCw } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { fetchApi } from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { useConfirm, usePrompt } from '@/hooks/use-confirm'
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

const FILTERS = [
  { key: 'pending', label: '待审核' },
  { key: 'approved', label: '待打款' },
  { key: 'completed', label: '已完成' },
  { key: 'rejected', label: '已驳回' },
  { key: 'all', label: '全部' },
]

const fmt = (cents: number) => `¥${(cents / 100).toFixed(2)}`

export function FiatWithdrawalsTab() {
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
    if (!r.success) throw new Error(r.error || '加载真钱提现申请失败')
    setRows(r.data.items)
    setTotal(r.data.total ?? r.data.items.length)
  }, [])

  React.useEffect(() => {
    const timer = window.setTimeout(() => setAppliedKeyword(keyword), 300)
    return () => window.clearTimeout(timer)
  }, [keyword])

  React.useEffect(() => {
    setLoading(true)
    load(status, appliedKeyword)
      .catch((e) => toast.error(toFriendlyOr(e, '加载真钱提现申请失败')))
      .finally(() => setLoading(false))
  }, [status, appliedKeyword, load])

  const act = async (row: FiatWithdrawalRow, action: 'approve' | 'reject' | 'complete') => {
    let body: Record<string, string> | undefined
    if (action === 'approve') {
      const ok = await confirm({
        title: `确认审核通过 ${row.withdrawalNo}（${fmt(row.amountCents)}）？`,
      })
      if (!ok) return
    } else if (action === 'reject') {
      const reason = await prompt({ title: '请输入驳回原因', defaultValue: '资料不符或打款失败' })
      if (!reason || !reason.trim()) return
      body = { reason: reason.trim() }
    } else {
      const receiptNo = await prompt({ title: '请输入打款或退款回单号' })
      if (!receiptNo || !receiptNo.trim()) return
      const receiptVoucherUrl = (await prompt({ title: '回单凭证链接（可选，可留空）' })) || ''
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
        toast.error(r.error || '操作失败')
        return
      }
      toast.success(
        action === 'approve'
          ? '已审核通过'
          : action === 'reject'
            ? '已驳回并退回余额'
            : '已登记完成',
      )
      await load(status, appliedKeyword)
    } catch (e) {
      toast.error(toFriendlyOr(e, '操作失败'))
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
              <div className="font-semibold">真钱账户提现审核（共 {total} 笔）</div>
              <p className="text-label text-muted-foreground">
                审核本金原路退回与收益提现申请；通过后登记回单与凭证完成，驳回自动退回余额。
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void load(status, appliedKeyword).catch(() => undefined)}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              刷新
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
                {f.label}
              </Button>
            ))}
            <SearchInput
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="单号 / 用户 / 收款账户 / 回单号"
              aria-label="搜索提现申请"
              size="sm"
              wrapperClassName="w-full max-w-xs sm:ml-auto"
            />
          </div>
          {loading ? (
            <div className="flex items-center gap-2 py-6 text-label text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              正在加载…
            </div>
          ) : rows.length === 0 ? (
            <p className="py-4 text-label text-muted-foreground">当前筛选下没有提现申请。</p>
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
                      {row.source === 'principal' ? '本金原路退回' : '收益提现'} ·{' '}
                      {fmt(row.amountCents)}
                    </div>
                    <div className="text-muted-foreground">
                      {fiatWithdrawStatusLabel(row.status)} ·{' '}
                      {row.userLabel || row.userEmail || row.userId} ·{' '}
                      {row.payoutAccount || fiatWithdrawChannelLabel(row.channel)}
                      {row.rechargeOrderNo ? ` · 充值单 ${row.rechargeOrderNo}` : ''}
                      {row.receiptNo ? ` · 回单 ${row.receiptNo}` : ''}
                      {row.rejectReason ? ` · 原因：${row.rejectReason}` : ''}
                    </div>
                    {row.receiptVoucherUrl ? (
                      <a
                        href={row.receiptVoucherUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-label text-primary hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        查看回单凭证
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
                          审核通过
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === row.id}
                          onClick={() => void act(row, 'reject')}
                        >
                          驳回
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
                          登记回单完成
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === row.id}
                          onClick={() => void act(row, 'reject')}
                        >
                          驳回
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
