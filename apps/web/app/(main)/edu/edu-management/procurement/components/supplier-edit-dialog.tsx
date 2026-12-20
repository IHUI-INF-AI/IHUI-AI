// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { toast } from '@/components/common'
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

import { OPT_KEY, SUPPLIER_CATEGORIES, SUP_KEY } from '../constants'
import type { SupplierRow } from '../types'

/** 供应商新增/编辑弹窗（2026-12-11 从采购页拆出）。 */
export function SupplierEditDialog({
  initial,
  open,
  onOpenChange,
}: {
  initial: SupplierRow | null
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const t = useTranslations('eduProcurement')
  const qc = useQueryClient()
  const [form, setForm] = React.useState({
    name: '',
    category: '',
    contactPerson: '',
    phone: '',
    address: '',
    licenseInfo: '',
    status: 'active',
    notes: '',
  })
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    if (initial) {
      setForm({
        name: initial.name,
        category: initial.category ?? '',
        contactPerson: initial.contactPerson ?? '',
        phone: initial.phone ?? '',
        address: initial.address ?? '',
        licenseInfo: initial.licenseInfo ?? '',
        status: initial.status ?? 'active',
        notes: initial.notes ?? '',
      })
    } else {
      setForm({
        name: '',
        category: '',
        contactPerson: '',
        phone: '',
        address: '',
        licenseInfo: '',
        status: 'active',
        notes: '',
      })
    }
  }, [initial, open])

  const update = (key: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error(t('supplier.nameRequired'))
      return
    }
    const body = {
      name: form.name.trim(),
      category: form.category.trim() || undefined,
      contactPerson: form.contactPerson.trim() || undefined,
      phone: form.phone.trim() || undefined,
      address: form.address.trim() || undefined,
      licenseInfo: form.licenseInfo.trim() || undefined,
      status: form.status as 'active' | 'inactive',
      notes: form.notes.trim() || undefined,
    }
    setSaving(true)
    try {
      if (initial) {
        await apiOrThrow(`/api/edu-canteen/supplier/${initial.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      } else {
        await apiOrThrow('/api/edu-canteen/supplier', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      }
      toast.success(initial ? t('toast.supplierUpdated') : t('toast.supplierCreated'))
      qc.invalidateQueries({ queryKey: [SUP_KEY] })
      qc.invalidateQueries({ queryKey: [OPT_KEY] })
      onOpenChange(false)
    } catch (e) {
      toast.error(errorMessageOr(e, t('toast.saveFailed')))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{initial ? t('supplier.editTitle') : t('supplier.create')}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-1">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t('supplier.nameLabel')}</Label>
              <Input value={form.name} onChange={(e) => update('name', e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('supplier.colCategory')}</Label>
              <Select
                value={form.category || 'none'}
                onValueChange={(v) => update('category', v === 'none' ? '' : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('common.pleaseSelect')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('supplier.uncategorized')}</SelectItem>
                  {SUPPLIER_CATEGORIES.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {t(item.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>{t('supplier.colContact')}</Label>
              <Input
                value={form.contactPerson}
                onChange={(e) => update('contactPerson', e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('supplier.colPhone')}</Label>
              <Input value={form.phone} onChange={(e) => update('phone', e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('col.status')}</Label>
              <Select value={form.status} onValueChange={(v) => update('status', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">{t('supplier.active')}</SelectItem>
                  <SelectItem value="inactive">{t('supplier.inactive')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>{t('supplier.license')}</Label>
              <Input
                value={form.licenseInfo}
                placeholder={t('supplier.licensePlaceholder')}
                onChange={(e) => update('licenseInfo', e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>{t('supplier.address')}</Label>
            <Input value={form.address} onChange={(e) => update('address', e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('common.notes')}</Label>
            <Input value={form.notes} onChange={(e) => update('notes', e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="tertiary" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
