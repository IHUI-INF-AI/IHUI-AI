// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'

import {
  Input,
  Label,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Textarea,
} from '@ihui/ui-react'
import { inputCls, textareaCls } from './helpers'
import type { PostForm } from './types'
type TFn = (key: string, values?: Record<string, string | number>) => string
import { FormDialogFooter } from '@/components/common/form-dialog-footer'

interface PostDialogProps {
  open: boolean
  editing: boolean
  form: PostForm
  err: string | null
  isPending: boolean
  onFormChange: (form: PostForm) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
}

export function PostDialog({
  open,
  editing,
  form,
  err,
  isPending,
  onFormChange,
  onClose,
  onSubmit,
}: PostDialogProps) {
  const t = useTranslations('admin.postPage') as unknown as TFn
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? null : onClose())}>
      <DialogContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{editing ? t('editPost') : t('newPost')}</DialogTitle>
          </DialogHeader>
          {err && <div className="form-error">{err}</div>}
          <div className="space-y-2">
            <Label htmlFor="p-name">{t('postName')}</Label>
            <Input
              id="p-name"
              value={form.postName}
              onChange={(e) => onFormChange({ ...form, postName: e.target.value })}
              placeholder={t('postName')}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="p-code">{t('postCode')}</Label>
            <Input
              id="p-code"
              value={form.postCode}
              onChange={(e) => onFormChange({ ...form, postCode: e.target.value })}
              placeholder={t('postCode')}
              disabled={editing}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="p-sort">{t('sort')}</Label>
            <Input
              id="p-sort"
              type="number"
              value={form.postSort}
              onChange={(e) => onFormChange({ ...form, postSort: Number(e.target.value) })}
            />
          </div>
          <div className="space-y-2">
            <Label>{t('status')}</Label>
            <Select
              value={String(form.status)}
              onValueChange={(v) => onFormChange({ ...form, status: Number(v) })}
            >
              <SelectTrigger className={inputCls}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">{t('normal')}</SelectItem>
                <SelectItem value="1">{t('disabled')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="p-remark">{t('remark')}</Label>
            <Textarea
              id="p-remark"
              value={form.remark}
              onChange={(e) => onFormChange({ ...form, remark: e.target.value })}
              rows={2}
              className={textareaCls}
            />
          </div>
          <FormDialogFooter
            pending={isPending}
            onCancel={onClose}
            cancelLabel={t('cancel')}
            submitLabel={t('save')}
            pendingIconClassName="mr-1 h-4 w-4 animate-spin"
          />
        </form>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠