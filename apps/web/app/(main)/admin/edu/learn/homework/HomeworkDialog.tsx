// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import * as React from 'react'
import { selectClass, textareaClass } from '@/lib/edu'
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
  Textarea,
} from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import type { Homework, HForm, LessonOption } from './types'
import { FormDialogFooter } from '@/components/common/form-dialog-footer'

interface Props {
  open: boolean
  editing: Homework | null
  form: HForm
  lessons: LessonOption[]
  lessonsLoading: boolean
  lessonsError?: boolean
  onFormChange: (patch: Partial<HForm>) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
  pending: boolean
  err: string | null
}

export function HomeworkDialog({
  open,
  editing,
  form,
  lessons,
  lessonsLoading,
  lessonsError = false,
  onFormChange,
  onClose,
  onSubmit,
  pending,
  err,
}: Props) {
  const t = useTranslations('admin.edu.learn.homework')
  const lessonOptions = React.useMemo(() => {
    if (!editing?.lessonId || lessons.some((l) => l.id === editing.lessonId)) return lessons
    return [
      { id: editing.lessonId, title: editing.lessonTitle ?? editing.lessonId },
      ...lessons,
    ]
  }, [editing, lessons])
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? null : onClose())}>
      <DialogContent className="max-w-xl">
        <form onSubmit={onSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{editing ? t('editTitle') : t('createTitle')}</DialogTitle>
          </DialogHeader>
          {err && <div className="form-error">{err}</div>}
          <div className="space-y-2">
            <Label htmlFor="h-title">{t('fieldTitle')}</Label>
            <Input
              id="h-title"
              maxLength={200}
              value={form.title}
              onChange={(e) => onFormChange({ title: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="h-lesson">{t('fieldLesson')}</Label>
            <Select
              value={form.lessonId}
              onValueChange={(v) => onFormChange({ lessonId: v })}
              disabled={lessonsLoading || lessonOptions.length === 0}
            >
              <SelectTrigger className={selectClass} id="h-lesson">
                <SelectValue placeholder={t('selectLesson')} />
              </SelectTrigger>
              <SelectContent>
                {lessonOptions.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!lessonsLoading && lessonOptions.length === 0 && (
              <p className="font-[weight:inherit] text-label text-muted-foreground">
                {lessonsError ? t('lessonsLoadFailed') : t('noLessons')}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="h-desc">{t('fieldDescription')}</Label>
            <Textarea
              id="h-desc"
              className={textareaClass}
              rows={4}
              maxLength={5000}
              value={form.description}
              onChange={(e) => onFormChange({ description: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="h-due">{t('fieldDueDate')}</Label>
              <Input
                id="h-due"
                type="datetime-local"
                value={form.dueDate}
                onChange={(e) => onFormChange({ dueDate: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="h-status">{t('fieldStatus')}</Label>
              <Select value={form.status} onValueChange={(v) => onFormChange({ status: v })}>
                <SelectTrigger className={selectClass} id="h-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">{t('statusActive')}</SelectItem>
                  <SelectItem value="closed">{t('statusClosed')}</SelectItem>
                  <SelectItem value="draft">{t('statusDraft')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
