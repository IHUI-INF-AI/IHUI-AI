// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'

import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'

import { PAYMENT_METHODS } from '../constants'
import type { PaymentFormData } from '../types'

/** 缴费弹窗只读名册的展示字段，避免把整页 RosterItem 拖成耦合。 */
export interface PaymentDialogRoster {
  enrollmentId: string
  studentName: string
  className: string
  totalFee: number
  paidAmount: number
  dueAmount: number
}

/**
 * 添加缴费记录弹窗（2026-12-11 从财务页拆出）。
 *
 * 刻意不给「学员姓名 / 班级 / 费用名称」手填框：旧版把三个名字文本直接当 studentId/classId
 * 发给后端，而后端要的是 uuid，每次必 400，这个按钮实际从未成功过一次。归属只能选 id。
 */
export function PaymentDialog({
  open,
  onOpenChange,
  onSave,
  enrollments,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onSave: (data: PaymentFormData) => Promise<void>
  enrollments: PaymentDialogRoster[]
}) {
  const t = useTranslations('eduFinance')
  const [form, setForm] = React.useState<PaymentFormData>({
    enrollmentId: '',
    amount: 0,
    paymentDate: new Date().toISOString().split('T')[0]!,
    paymentMethod: 'cash',
    receiptNo: '',
    remark: '',
  })
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    if (open) {
      setForm({
        enrollmentId: '',
        amount: 0,
        paymentDate: new Date().toISOString().split('T')[0]!,
        paymentMethod: 'cash',
        receiptNo: '',
        remark: '',
      })
    }
  }, [open])

  const update = (key: keyof PaymentFormData, value: string | number) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  /** 选中的那条报名：欠费额与应缴额都从名册（账目出口）带，不在前端自己减。 */
  const selected = enrollments.find((e) => e.enrollmentId === form.enrollmentId) ?? null

  const handleSave = async () => {
    if (!form.enrollmentId || !form.paymentDate || form.amount <= 0) return
    setSaving(true)
    try {
      await onSave(form)
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('paymentDialogTitle')}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid gap-1.5">
            <Label>{t('enrollmentLabel')}</Label>
            <Select value={form.enrollmentId} onValueChange={(v) => update('enrollmentId', v)}>
              <SelectTrigger>
                <SelectValue placeholder={t('enrollmentPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {enrollments.map((e) => (
                  <SelectItem key={e.enrollmentId} value={e.enrollmentId}>
                    {t('enrollmentPaymentOption', {
                      student: e.studentName,
                      class: e.className,
                      total: e.totalFee,
                      paid: e.paidAmount,
                    })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t('dueAmount')}</Label>
              <Input
                type="number"
                readOnly
                value={selected?.dueAmount ?? ''}
                placeholder={t('duePlaceholder')}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('amount')}</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={form.amount}
                onChange={(e) => update('amount', Number(e.target.value))}
                placeholder="0"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t('paymentDate')}</Label>
              <Input
                type="date"
                value={form.paymentDate}
                onChange={(e) => update('paymentDate', e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('paymentMethod')}</Label>
              <Select value={form.paymentMethod} onValueChange={(v) => update('paymentMethod', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {t(m.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>{t('receiptNo')}</Label>
            <Input
              value={form.receiptNo}
              onChange={(e) => update('receiptNo', e.target.value)}
              placeholder={t('optional')}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('notes')}</Label>
            <Input
              value={form.remark}
              onChange={(e) => update('remark', e.target.value)}
              placeholder={t('optional')}
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={handleSave}
            disabled={saving || !form.enrollmentId || !form.paymentDate || form.amount <= 0}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {t('addPayment')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
