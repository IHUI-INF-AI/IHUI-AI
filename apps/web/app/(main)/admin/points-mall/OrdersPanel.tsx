// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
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

const STATUS_LABEL: Record<string, string> = {
  pending: '待履约',
  completed: '已完成',
  cancelled: '已取消（已退回智汇值）',
}

const fmtTime = (v: string) => formatIsoMinuteText(v)

export function MallOrdersPanel() {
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
    if (!r.success) throw new Error(r.error || '加载兑换订单失败')
    setRows(r.data.list)
    setTotal(r.data.total)
  }, [])

  React.useEffect(() => {
    setLoading(true)
    load(status, appliedSearch, page)
      .catch((e) => toast.error(toFriendlyOr(e, '加载兑换订单失败')))
      .finally(() => setLoading(false))
  }, [status, appliedSearch, page, load, toast])

  const act = async (row: MallOrderRow, action: 'fulfill' | 'cancel') => {
    let body: Record<string, string> = {}
    if (action === 'fulfill') {
      const note = await prompt({
        title: '履约备注（可选：已发券 / 已开通会员 / 快递单号）',
        defaultValue: '',
      })
      if (note === null) return
      body = { note: note.trim() }
    } else {
      const reason = await prompt({
        title: '请输入取消原因（将退回智汇值并恢复库存）',
        defaultValue: '商品无法履约',
      })
      if (!reason || !reason.trim()) return
      const ok = await confirm({
        title: `确认取消兑换 ${row.id.slice(0, 8)} 并退回 ${row.pointsCost} 智汇值？`,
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
        toast.error(r.error || '操作失败')
        return
      }
      toast.success(action === 'fulfill' ? '已标记履约完成' : '已取消并退回智汇值')
      await load(status, appliedSearch, page)
    } catch (e) {
      toast.error(toFriendlyOr(e, '操作失败'))
    } finally {
      setBusyId('')
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 20))

  const STATUS_FILTERS: Array<{ key: string; label: string }> = [
    { key: 'pending', label: '待履约' },
    { key: 'completed', label: '已完成' },
    { key: 'cancelled', label: '已取消' },
    { key: 'all', label: '全部' },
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
              {f.label}
            </Button>
          ))}
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索订单号 / 用户 / 商品"
            size="sm"
            wrapperClassName="w-full max-w-xs sm:ml-auto"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => void load(status, appliedSearch, page).catch(() => undefined)}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            刷新
          </Button>
        </div>
        <div className="text-label text-muted-foreground">共 {total} 条兑换订单</div>
        {loading ? (
          <div className="flex items-center gap-2 py-6 text-label text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            正在加载…
          </div>
        ) : rows.length === 0 ? (
          <p className="py-4 text-label text-muted-foreground">当前筛选下没有兑换订单。</p>
        ) : (
          <div className="space-y-2">
            {rows.map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line-divider px-3 py-2 text-label"
              >
                <div className="space-y-0.5">
                  <div className="font-medium">
                    {row.productName || '已删除商品'} · {row.pointsCost} 智汇值 ·{' '}
                    {STATUS_LABEL[row.status] || '状态处理中'}
                  </div>
                  <div className="text-muted-foreground">
                    {row.userLabel} · {fmtTime(row.createdAt)} · 订单 {row.id.slice(0, 8)}
                    {row.fulfillmentNote ? ` · 备注：${row.fulfillmentNote}` : ''}
                    {row.cancelReason ? ` · 取消原因：${row.cancelReason}` : ''}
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
                        标记完成
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === row.id}
                        onClick={() => void act(row, 'cancel')}
                      >
                        取消并退回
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
              上一页
            </Button>
            <span className="text-muted-foreground">
              第 {page} / {totalPages} 页
            </span>
            <Button
              size="xs"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              下一页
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
