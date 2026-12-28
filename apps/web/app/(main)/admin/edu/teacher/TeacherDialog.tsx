// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import * as React from 'react'
import { selectClass } from '@/lib/edu'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import type { Teacher, TForm } from './types'
import { FormDialogFooter } from '@/components/common/form-dialog-footer'

interface Props {
  open: boolean
  editing: Teacher | null
  form: TForm
  onFormChange: (patch: Partial<TForm>) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
  pending: boolean
  err: string | null
}

export function TeacherDialog({
  open,
  editing,
  form,
  onFormChange,
  onClose,
  onSubmit,
  pending,
  err,
}: Props) {
  const t = useTranslations('admin.edu.teacher')
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? null : onClose())}>
      <DialogContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{editing ? t('editTitle') : t('createTitle')}</DialogTitle>
          </DialogHeader>
          {err && <div className="form-error">{err}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="t-nick">{t('fieldNickname')}</Label>
              <Input
                id="t-nick"
                value={form.nickname}
                onChange={(e) => onFormChange({ nickname: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-phone">{t('fieldPhone')}</Label>
              <Input
                id="t-phone"
                value={form.phone}
                onChange={(e) => onFormChange({ phone: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="t-email">{t('fieldEmail')}</Label>
              <Input
                id="t-email"
                type="email"
                value={form.email}
                onChange={(e) => onFormChange({ email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-password">{t('fieldPassword')}</Label>
              <Input
                id="t-password"
                type="password"
                autoComplete="new-password"
                placeholder={editing ? t('passwordKeepHint') : t('passwordMin')}
                value={form.password}
                onChange={(e) => onFormChange({ password: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="t-bio">{t('fieldBio')}</Label>
            <Input
              id="t-bio"
              value={form.bio}
              onChange={(e) => onFormChange({ bio: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="t-status">{t('fieldStatus')}</Label>
            <Select
              value={String(form.status)}
              onValueChange={(v) => onFormChange({ status: Number(v) })}
            >
              <SelectTrigger className={selectClass} id="t-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">{t('statusActive')}</SelectItem>
                <SelectItem value="0">{t('statusInactive')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <FormDialogFooter
            pending={pending}
            onCancel={onClose}
            cancelLabel={t('cancel')}
            submitLabel={t('save')}
          />
        </form>
      </DialogContent>
    </Dialog>
  )
}