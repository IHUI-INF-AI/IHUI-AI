// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import * as React from 'react'
import {
  Dialog,
  DialogContent,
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
import { useTranslations } from 'next-intl'
import { selectClass } from '@/lib/edu'
import { STATUS_LABEL_KEY } from './helpers'
import type { ClassOption, SForm, Schedule, ScheduleStatus } from './types'
import { FormDialogFooter } from '@/components/common/form-dialog-footer'

const STATUSES: ScheduleStatus[] = ['scheduled', 'ongoing', 'completed', 'cancelled']

interface Props {
  open: boolean
  editing: Schedule | null
  form: SForm
  classes: ClassOption[]
  onFormChange: (patch: Partial<SForm>) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
  pending: boolean
  err: string | null
}

export function ScheduleDialog({
  open,
  editing,
  form,
  classes,
  onFormChange,
  onClose,
  onSubmit,
  pending,
  err,
}: Props) {
  const t = useTranslations('admin.eduClassSchedule')
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? null : onClose())}>
      <DialogContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{editing ? t('dialogEditTitle') : t('dialogCreateTitle')}</DialogTitle>
          </DialogHeader>
          {err && <div className="form-error">{err}</div>}
          <div className="space-y-2">
            <Label htmlFor="sc-class">{t('fieldClassId')}</Label>
            <Select value={form.classId} onValueChange={(v) => onFormChange({ classId: v })}>
              <SelectTrigger className={selectClass} id="sc-class">
                <SelectValue placeholder={t('classPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {classes.length === 0 && (
              <p className="text-label text-muted-foreground">{t('noClassesHint')}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="sc-title">{t('fieldTitle')}</Label>
            <Input
              id="sc-title"
              value={form.title}
              onChange={(e) => onFormChange({ title: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="sc-start">{t('fieldStartTime')}</Label>
              <Input
                id="sc-start"
                type="datetime-local"
                value={form.startTime}
                onChange={(e) => onFormChange({ startTime: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sc-end">{t('fieldEndTime')}</Label>
              <Input
                id="sc-end"
                type="datetime-local"
                value={form.endTime}
                onChange={(e) => onFormChange({ endTime: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="sc-teacher">{t('fieldTeacher')}</Label>
              <Input
                id="sc-teacher"
                value={form.teacherName}
                onChange={(e) => onFormChange({ teacherName: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sc-loc">{t('fieldLocation')}</Label>
              <Input
                id="sc-loc"
                value={form.location}
                onChange={(e) => onFormChange({ location: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="sc-status">{t('fieldStatus')}</Label>
            <Select
              value={form.status}
              onValueChange={(v) => onFormChange({ status: v as ScheduleStatus })}
            >
              <SelectTrigger className={selectClass} id="sc-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map((st) => (
                  <SelectItem key={st} value={st}>
                    {t(STATUS_LABEL_KEY[st])}
                  </SelectItem>
                ))}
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
