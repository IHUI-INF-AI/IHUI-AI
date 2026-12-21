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

import { BILLING_CYCLES } from '../constants'
import type { TuitionFormData } from '../types'
import { runDialogDelete, makeDialogDeleteHandler } from '@/lib/form-dialog'
import { RowDeleteButton } from '@/components/common/row-delete-button'

export interface TuitionDialogInitial {
  classId: string
  termId: string
  feeName: string
  amount: number
  billingCycle: string
  effectiveDate: string
}

export interface TuitionDialogOption {
  id: string
  name: string
}

/** 学费标准弹窗（2026-12-11 从财务页拆出）：新增、编辑、删除共用一套表单。 */
export function TuitionDialog({
  open,
  onOpenChange,
  initial,
  classes,
  terms,
  onSave,
  onDelete,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  initial: TuitionDialogInitial | null
  classes: TuitionDialogOption[]
  terms: TuitionDialogOption[]
  onSave: (data: TuitionFormData) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const t = useTranslations('eduFinance')
  const [form, setForm] = React.useState<TuitionFormData>({
    classId: '',
    termId: '',
    feeName: '',
    amount: 0,
    billingCycle: 'term',
    effectiveDate: '',
  })
  const [saving, setSaving] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)

  React.useEffect(() => {
    if (initial) {
      setForm({
        classId: initial.classId,
        termId: initial.termId,
        feeName: initial.feeName,
        amount: initial.amount,
        billingCycle: initial.billingCycle,
        effectiveDate: initial.effectiveDate,
      })
    } else {
      setForm({
        classId: classes[0]?.id ?? '',
        termId: terms[0]?.id ?? '',
        feeName: '',
        amount: 0,
        billingCycle: 'term',
        effectiveDate: '',
      })
    }
  }, [initial, classes, terms, open])

  const update = (key: keyof TuitionFormData, value: string | number) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    if (!form.feeName.trim() || !form.classId || !form.termId || !form.effectiveDate) return
    setSaving(true)
    try {
      await onSave(form)
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = makeDialogDeleteHandler({ onDelete, onOpenChange, setDeleting })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{initial ? t('tuitionEditTitle') : t('tuitionAddTitle')}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t('classLabel')}</Label>
              <Select value={form.classId} onValueChange={(v) => update('classId', v)}>
                <SelectTrigger>
                  <SelectValue placeholder={t('selectClass')} />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>{t('termLabel')}</Label>
              <Select value={form.termId} onValueChange={(v) => update('termId', v)}>
                <SelectTrigger>
                  <SelectValue placeholder={t('selectTerm')} />
                </SelectTrigger>
                <SelectContent>
                  {terms.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>{t('feeName')}</Label>
            <Input
              value={form.feeName}
              onChange={(e) => update('feeName', e.target.value)}
              placeholder={t('feeNamePlaceholder')}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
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
            <div className="grid gap-1.5">
              <Label>{t('billingCycle')}</Label>
              <Select value={form.billingCycle} onValueChange={(v) => update('billingCycle', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BILLING_CYCLES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {t(c.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>{t('effectiveDate')}</Label>
            <Input
              type="date"
              value={form.effectiveDate}
              onChange={(e) => update('effectiveDate', e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          {initial && onDelete && (
            <RowDeleteButton
              variant="destructive"
              size="sm"
              tone="default"
              onClick={handleDelete}
              disabled={deleting}
              loading={deleting}
              iconClassName="mr-1 h-4 w-4"
              loadingIconClassName="mr-1 h-4 w-4"
            >
              {t('delete')}
            </RowDeleteButton>
          )}
          <Button
            onClick={handleSave}
            disabled={
              saving || !form.feeName.trim() || !form.classId || !form.termId || !form.effectiveDate
            }
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {initial ? t('save') : t('add')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
