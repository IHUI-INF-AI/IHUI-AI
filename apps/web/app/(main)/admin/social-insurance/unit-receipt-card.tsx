// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 单位社保回执台账(2026-12-14)。
 *
 * 办理包负责“报前算清楚”,这里负责“报后留得住”:官方申报、缴费、
 * 完税/缴费证明、三方协议办完以后,把流水号、金额、凭证号和日期记回来。
 * 本面板只登记官方回执,不生成、不伪造任何凭证。
 */
import * as React from 'react'
import { toast } from 'sonner'
import { Plus, RefreshCw, Trash2 } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { apiOrThrow as api } from '@/lib/api'
import { AdminTable } from '@/components/common'
import { Empty, field, td, th } from '../hr-lifecycle/ui'

type ReceiptType = 'declaration' | 'payment' | 'proof' | 'agreement'

const RECEIPT_TYPES: Array<{ value: ReceiptType; label: string }> = [
  { value: 'declaration', label: '申报' },
  { value: 'payment', label: '缴费' },
  { value: 'proof', label: '完税/缴费证明' },
  { value: 'agreement', label: '三方协议' },
]

const TYPE_LABEL: Record<string, string> = Object.fromEntries(
  RECEIPT_TYPES.map((item) => [item.value, item.label]),
)

interface Receipt {
  id: string
  periodMonth: string
  receiptType: ReceiptType
  platformRef: string | null
  amount: string
  paidAt: string | null
  voucherNo: string | null
  note: string | null
  createdAt: string
}

interface ReceiptData {
  period: string
  receipts: Receipt[]
  summary: {
    byType: Record<string, { count: number; amount: string }>
    totalAmount: string
  }
  progress: {
    stage: 'pending_declaration' | 'pending_payment' | 'pending_proof' | 'closed'
    label: string
    nextAction: string
  }
}

const EMPTY_FORM = {
  receiptType: 'declaration' as ReceiptType,
  platformRef: '',
  amount: '',
  paidAt: '',
  voucherNo: '',
  note: '',
}

function displayAmount(value: string | null | undefined): string {
  return `¥ ${Number(value ?? 0).toFixed(2)}`
}

export function UnitReceiptCard({ period }: { period: string }) {
  const [data, setData] = React.useState<ReceiptData | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [form, setForm] = React.useState(EMPTY_FORM)
  const requestId = React.useRef(0)

  const load = React.useCallback(async () => {
    if (!period) return
    const id = ++requestId.current
    setLoading(true)
    setError(null)
    try {
      const result = await api<ReceiptData>(
        `/api/social-insurance/unit/receipts?period=${encodeURIComponent(period)}`,
      )
      if (id === requestId.current) setData(result)
    } catch (err) {
      if (id === requestId.current) {
        const message = err instanceof Error ? err.message : '读取回执台账失败'
        setError(message)
        setData(null)
      }
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [period])

  React.useEffect(() => {
    void load()
  }, [load])

  const submit = async () => {
    if (saving) return
    if (form.amount && !/^\d+(\.\d{1,2})?$/.test(form.amount)) {
      toast.error('金额必须是非负数，最多两位小数')
      return
    }
    setSaving(true)
    try {
      await api('/api/social-insurance/unit/receipts', {
        method: 'POST',
        body: JSON.stringify({
          periodMonth: period,
          receiptType: form.receiptType,
          platformRef: form.platformRef.trim() || null,
          amount: form.amount || '0',
          paidAt: form.paidAt || null,
          voucherNo: form.voucherNo.trim() || null,
          note: form.note.trim() || null,
        }),
      })
      toast.success('回执已登记')
      setForm((prev) => ({
        ...prev,
        platformRef: '',
        amount: '',
        paidAt: '',
        voucherNo: '',
        note: '',
      }))
      await load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '登记回执失败')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (row: Receipt) => {
    if (!window.confirm(`删除 ${TYPE_LABEL[row.receiptType] ?? '回执'} 这条记录？`)) return
    try {
      await api(`/api/social-insurance/unit/receipts/${row.id}`, { method: 'DELETE' })
      toast.success('回执已删除')
      await load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除回执失败')
    }
  }

  const summary = data?.summary
  const receipts = data?.receipts ?? []

  return (
    <section className="mt-5 space-y-3 border-t border-stroke-subtle pt-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-title font-medium">回执台账</h3>
          <p className="mt-1 text-label text-muted-foreground">
            官方申报、缴费、证明或三方协议办完后，把流水号、金额和凭证号记回来，账期内一眼可查。
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`mr-1 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          刷新
        </Button>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-2 text-label text-destructive">
          读取失败：{error}
        </div>
      )}

      {data?.progress && (
        <div
          className={`rounded-md border p-2.5 text-label ${
            data.progress.stage === 'closed'
              ? 'border-success/30 bg-success/10 text-success'
              : data.progress.stage === 'pending_declaration'
                ? 'border-warning/30 bg-warning/10 text-warning'
                : 'border-brand/30 bg-brand/5 text-foreground'
          }`}
        >
          <span className="font-medium">{data.progress.label}</span>
          <span className="ml-2 text-muted-foreground">{data.progress.nextAction}</span>
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        {RECEIPT_TYPES.map((item) => {
          const value = summary?.byType?.[item.value]
          return (
            <div key={item.value} className="rounded-md border border-stroke-subtle p-2.5">
              <p className="text-label text-muted-foreground">{item.label}</p>
              <p className="mt-1 text-title font-semibold">{displayAmount(value?.amount ?? '0')}</p>
              <p className="text-label text-muted-foreground">{value?.count ?? 0} 笔</p>
            </div>
          )
        })}
        <div className="rounded-md border border-brand/30 bg-brand/5 p-2.5">
          <p className="text-label text-muted-foreground">账期合计</p>
          <p className="mt-1 text-title font-semibold">
            {displayAmount(summary?.totalAmount ?? '0')}
          </p>
          <p className="text-label text-muted-foreground">{receipts.length} 笔回执</p>
        </div>
      </div>

      <div className="grid gap-2 rounded-md border border-stroke-subtle p-3 md:grid-cols-3 xl:grid-cols-6">
        <label className="space-y-1 text-label">
          <span className="text-muted-foreground">回执类型</span>
          <select
            className={field}
            value={form.receiptType}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, receiptType: event.target.value as ReceiptType }))
            }
          >
            {RECEIPT_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-label">
          <span className="text-muted-foreground">官方流水号</span>
          <input
            className={field}
            value={form.platformRef}
            onChange={(event) => setForm((prev) => ({ ...prev, platformRef: event.target.value }))}
            placeholder="申报/缴费流水号"
            maxLength={100}
          />
        </label>
        <label className="space-y-1 text-label">
          <span className="text-muted-foreground">金额（元）</span>
          <input
            className={field}
            value={form.amount}
            onChange={(event) => setForm((prev) => ({ ...prev, amount: event.target.value }))}
            placeholder="0.00"
            inputMode="decimal"
          />
        </label>
        <label className="space-y-1 text-label">
          <span className="text-muted-foreground">办理日期</span>
          <input
            type="date"
            className={field}
            value={form.paidAt}
            onChange={(event) => setForm((prev) => ({ ...prev, paidAt: event.target.value }))}
          />
        </label>
        <label className="space-y-1 text-label">
          <span className="text-muted-foreground">凭证号</span>
          <input
            className={field}
            value={form.voucherNo}
            onChange={(event) => setForm((prev) => ({ ...prev, voucherNo: event.target.value }))}
            placeholder="完税/缴费凭证号"
            maxLength={100}
          />
        </label>
        <label className="space-y-1 text-label">
          <span className="text-muted-foreground">备注</span>
          <input
            className={field}
            value={form.note}
            onChange={(event) => setForm((prev) => ({ ...prev, note: event.target.value }))}
            placeholder="可留空"
            maxLength={500}
          />
        </label>
        <div className="flex items-end md:col-span-3 xl:col-span-6">
          <Button size="sm" onClick={() => void submit()} disabled={saving || !period}>
            <Plus className="mr-1 h-3.5 w-3.5" />
            {saving ? '登记中…' : '登记回执'}
          </Button>
        </div>
      </div>

      {receipts.length ? (
        <div className="overflow-x-auto">
          <AdminTable className="w-full text-body">
            <thead>
              <tr>
                <th className={th}>类型</th>
                <th className={th}>官方流水号</th>
                <th className={th}>金额</th>
                <th className={th}>办理日期</th>
                <th className={th}>凭证号</th>
                <th className={th}>备注</th>
                <th className={th}>操作</th>
              </tr>
            </thead>
            <tbody>
              {receipts.map((row) => (
                <tr key={row.id} className="border-t border-stroke-subtle">
                  <td className={td}>{TYPE_LABEL[row.receiptType] ?? row.receiptType}</td>
                  <td className={td}>{row.platformRef ?? '—'}</td>
                  <td className={td}>{displayAmount(row.amount)}</td>
                  <td className={td}>{row.paidAt ?? '—'}</td>
                  <td className={td}>{row.voucherNo ?? '—'}</td>
                  <td className={td}>{row.note ?? '—'}</td>
                  <td className={td}>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void remove(row)}
                      aria-label="删除回执"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </AdminTable>
        </div>
      ) : (
        <Empty text={loading ? '正在读取回执…' : '本账期还没有登记回执。'} />
      )}

      <p className="text-label text-muted-foreground">
        在这里登记人工办理的结果；由系统代办的申报、缴款和证明，会自动登记到本台账。
      </p>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
