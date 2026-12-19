// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { useToast } from '@/hooks/use-toast'

interface FiatWithdrawalRow {
  id: string
  withdrawalNo: string
  userId: string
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
  createdAt: string
}

const STATUS_LABELS: Record<string, string> = {
  pending: '待审核',
  approved: '审核通过，待打款',
  rejected: '已驳回',
  completed: '已完成',
  failed: '失败',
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
  const [status, setStatus] = React.useState('pending')
  const [rows, setRows] = React.useState<FiatWithdrawalRow[]>([])
  const [loading, setLoading] = React.useState(true)
  const [busyId, setBusyId] = React.useState('')

  const load = React.useCallback(async (nextStatus: string) => {
    const r = await fetchApi<{ items: FiatWithdrawalRow[]; total: number }>(
      `/api/admin/fiat-account/withdrawals?status=${encodeURIComponent(nextStatus)}&page=1&pageSize=50`,
    )
    if (!r.success) throw new Error(r.error || '加载真钱提现申请失败')
    setRows(r.data.items)
  }, [])

  React.useEffect(() => {
    setLoading(true)
    load(status)
      .catch((e) => toast.error(e instanceof Error ? e.message : '加载真钱提现申请失败'))
      .finally(() => setLoading(false))
  }, [status, load])

  const act = async (row: FiatWithdrawalRow, action: 'approve' | 'reject' | 'complete') => {
    let body: Record<string, string> | undefined
    if (action === 'approve') {
      if (!window.confirm(`确认审核通过 ${row.withdrawalNo}（${fmt(row.amountCents)}）？`)) return
    } else if (action === 'reject') {
      const reason = window.prompt('请输入驳回原因', '资料不符或打款失败')
      if (!reason || !reason.trim()) return
      body = { reason: reason.trim() }
    } else {
      const receiptNo = window.prompt('请输入打款或退款回单号')
      if (!receiptNo || !receiptNo.trim()) return
      body = { receiptNo: receiptNo.trim() }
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
      toast.success(action === 'approve' ? '已审核通过' : action === 'reject' ? '已驳回并退回余额' : '已登记完成')
      await load(status)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '操作失败')
    } finally {
      setBusyId('')
    }
  }

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-semibold">真钱账户提现审核</div>
            <p className="text-label text-muted-foreground">
              审核本金原路退回与收益提现申请；审核通过后按回单登记完成，驳回自动退回余额。
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void load(status).catch(() => undefined)}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            刷新
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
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
                    {row.withdrawalNo} · {row.source === 'principal' ? '本金原路退回' : '收益提现'} ·{' '}
                    {fmt(row.amountCents)}
                  </div>
                  <div className="text-muted-foreground">
                    {STATUS_LABELS[row.status] || row.status} · {row.payoutAccount || row.channel}
                    {row.rechargeOrderNo ? ` · 充值单 ${row.rechargeOrderNo}` : ''}
                    {row.receiptNo ? ` · 回单 ${row.receiptNo}` : ''}
                    {row.rejectReason ? ` · 原因：${row.rejectReason}` : ''}
                  </div>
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
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
