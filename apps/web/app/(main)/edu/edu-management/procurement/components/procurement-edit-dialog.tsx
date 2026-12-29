// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Plus } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { toast } from '@/components/common'
import {
  Loading,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import type { ProcurementItem, ProcurementRow, SupplierOption } from '../types'
import { OPT_KEY, PROC_KEY } from '../constants'
import { todayStr } from '../helpers'

interface EditableItem {
  itemName: string
  category: string
  quantity: string
  unit: string
  unitPrice: string
  amount: string
}

interface ProcurementForm {
  procurementDate: string
  supplierId: string
  supplierName: string
  receiptNo: string
  totalAmount: string
  notes: string
  items: EditableItem[]
}

const emptyItem: EditableItem = {
  itemName: '',
  category: '',
  quantity: '',
  unit: '',
  unitPrice: '',
  amount: '',
}

export function ProcurementEditDialog({
  id,
  open,
  onOpenChange,
}: {
  id: string
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const t = useTranslations('eduProcurement')
  const qc = useQueryClient()
  const [form, setForm] = React.useState<ProcurementForm | null>(null)
  const [saving, setSaving] = React.useState(false)

  const supplierOptions = useQuery({
    queryKey: [OPT_KEY],
    queryFn: () => apiOrThrow<{ options: SupplierOption[] }>('/api/edu-canteen/supplier/options'),
    staleTime: 60_000,
  })

  const detail = useQuery({
    queryKey: [PROC_KEY, 'detail', id],
    queryFn: () =>
      apiOrThrow<{ procurement: ProcurementRow; items: ProcurementItem[] }>(
        `/api/edu-canteen/procurement/${id}`,
      ),
    enabled: open,
  })

  React.useEffect(() => {
    if (!detail.data) return
    const { procurement: p, items } = detail.data
    setForm({
      procurementDate: p.procurementDate ?? todayStr(),
      supplierId: p.supplierId ?? '',
      supplierName: p.supplierName ?? '',
      receiptNo: p.receiptNo ?? '',
      totalAmount:
        p.totalAmount !== null && p.totalAmount !== undefined ? String(p.totalAmount) : '',
      notes: p.notes ?? '',
      items:
        items.length > 0
          ? items.map((it) => ({
              itemName: it.itemName,
              category: it.category ?? '',
              quantity:
                it.quantity !== null && it.quantity !== undefined ? String(it.quantity) : '',
              unit: it.unit ?? '',
              unitPrice:
                it.unitPrice !== null && it.unitPrice !== undefined ? String(it.unitPrice) : '',
              amount: it.amount !== null && it.amount !== undefined ? String(it.amount) : '',
            }))
          : [{ ...emptyItem }],
    })
  }, [detail.data])

  const updateItem = (idx: number, key: keyof EditableItem, value: string) => {
    setForm((prev) => {
      if (!prev) return prev
      const items = prev.items.map((it, i) => (i === idx ? { ...it, [key]: value } : it))
      // 数量/单价变更时联动重算小计(仅当三者可解析)
      const row = items[idx]
      if (row && (key === 'quantity' || key === 'unitPrice')) {
        const q = Number(row.quantity)
        const up = Number(row.unitPrice)
        if (
          row.quantity !== '' &&
          row.unitPrice !== '' &&
          Number.isFinite(q) &&
          Number.isFinite(up)
        ) {
          items[idx] = { ...row, amount: String(Number((q * up).toFixed(2))) }
        }
      }
      return { ...prev, items }
    })
  }

  const handleSave = async () => {
    if (!form) return
    const items = form.items
      .filter((it) => it.itemName.trim())
      .map((it) => ({
        itemName: it.itemName.trim(),
        category: it.category.trim() || null,
        quantity:
          it.quantity !== '' && Number.isFinite(Number(it.quantity)) ? Number(it.quantity) : null,
        unit: it.unit.trim() || null,
        unitPrice:
          it.unitPrice !== '' && Number.isFinite(Number(it.unitPrice))
            ? Number(it.unitPrice)
            : null,
        amount: it.amount !== '' && Number.isFinite(Number(it.amount)) ? Number(it.amount) : 0,
      }))
    const sum = items.reduce((acc, it) => acc + (it.amount ?? 0), 0)
    setSaving(true)
    try {
      await apiOrThrow<{ procurement: ProcurementRow }>(`/api/edu-canteen/procurement/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          procurementDate: form.procurementDate || undefined,
          supplierId: form.supplierId || null,
          supplierName: form.supplierName.trim() || null,
          receiptNo: form.receiptNo.trim() || null,
          totalAmount:
            form.totalAmount !== '' && Number.isFinite(Number(form.totalAmount))
              ? Number(form.totalAmount)
              : Number(sum.toFixed(2)),
          notes: form.notes.trim() || null,
          items,
        }),
      })
      toast.success(t('toast.saveSuccess'))
      qc.invalidateQueries({ queryKey: [PROC_KEY] })
      onOpenChange(false)
    } catch (e) {
      toast.error(toFriendlyOr(e, t('toast.saveFailed')))
    } finally {
      setSaving(false)
    }
  }

  const supplierChange = (val: string) => {
    setForm((prev) => {
      if (!prev) return prev
      if (val === 'none') return { ...prev, supplierId: '', supplierName: '' }
      const opt = (supplierOptions.data?.options ?? []).find((o) => o.id === val)
      return { ...prev, supplierId: val, supplierName: opt?.name ?? prev.supplierName }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('edit.title')}</DialogTitle>
        </DialogHeader>
        {!form ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('common.loading')}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{t('edit.dateLabel')}</Label>
                <Input
                  type="date"
                  value={form.procurementDate}
                  onChange={(e) => setForm({ ...form, procurementDate: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>{t('col.receiptNo')}</Label>
                <Input
                  value={form.receiptNo}
                  onChange={(e) => setForm({ ...form, receiptNo: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>{t('edit.linkSupplier')}</Label>
                <Select value={form.supplierId || 'none'} onValueChange={supplierChange}>
                  <SelectTrigger>
                    <SelectValue placeholder={t('edit.supplierNone')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t('edit.supplierNone')}</SelectItem>
                    {(supplierOptions.data?.options ?? []).map((o) => (
                      <SelectItem key={o.id} value={o.id}>
                        {o.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>{t('edit.supplierName')}</Label>
                <Input
                  value={form.supplierName}
                  placeholder={t('edit.supplierNamePlaceholder')}
                  onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>{t('edit.totalAmount')}</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.totalAmount}
                  placeholder={t('edit.totalAmountPlaceholder')}
                  onChange={(e) => setForm({ ...form, totalAmount: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>{t('common.notes')}</Label>
                <Input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h4 className="section-title-sm">{t('edit.itemsTitle')}</h4>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setForm({ ...form, items: [...form.items, { ...emptyItem }] })}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('edit.addRow')}
                </Button>
              </div>
              <div className="min-w-0 space-y-2 overflow-x-auto">
                {form.items.map((it, idx) => (
                  <div
                    key={idx}
                    className="grid min-w-[440px] grid-cols-[1fr_repeat(4,minmax(0,72px))_minmax(0,84px)_32px] items-center gap-1.5"
                  >
                    <Input
                      value={it.itemName}
                      placeholder={t('table.itemName')}
                      onChange={(e) => updateItem(idx, 'itemName', e.target.value)}
                    />
                    <Input
                      value={it.quantity}
                      placeholder={t('table.quantity')}
                      inputMode="decimal"
                      onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                    />
                    <Input
                      value={it.unit}
                      placeholder={t('table.unit')}
                      onChange={(e) => updateItem(idx, 'unit', e.target.value)}
                    />
                    <Input
                      value={it.unitPrice}
                      placeholder={t('table.unitPrice')}
                      inputMode="decimal"
                      onChange={(e) => updateItem(idx, 'unitPrice', e.target.value)}
                    />
                    <Input
                      value={it.amount}
                      placeholder={t('table.subtotal')}
                      inputMode="decimal"
                      onChange={(e) => updateItem(idx, 'amount', e.target.value)}
                    />
                    <Input
                      value={it.category}
                      placeholder={t('table.category')}
                      onChange={(e) => updateItem(idx, 'category', e.target.value)}
                    />
                    <Tooltip content={t('edit.deleteRow')}>
                      <RowDeleteButton
                        variant="ghost"
                        size="icon-xs"
                        onClick={() =>
                          setForm({
                            ...form,
                            items:
                              form.items.length > 1
                                ? form.items.filter((_, i) => i !== idx)
                                : [{ ...emptyItem }],
                          })
                        }
                        tone="default"
                        iconClassName="h-3.5 w-3.5 text-destructive"
                      />
                    </Tooltip>
                  </div>
                ))}
              </div>
              <p className="mt-1 text-label text-muted-foreground">{t('edit.itemsHint')}</p>
            </div>

            <DialogFooter>
              <Button variant="tertiary" onClick={() => onOpenChange(false)}>
                {t('common.cancel')}
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving && <Loading iconOnly size="md" className="h-4 w-4" />}
                {t('common.save')}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
