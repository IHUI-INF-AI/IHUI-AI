// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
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
import { selectClass } from '@/lib/edu'
import type { AForm, Arrangement, Paper } from './types'
import { FormDialogFooter } from '@/components/common/form-dialog-footer'

interface Props {
  open: boolean
  editing: Arrangement | null
  form: AForm
  setForm: React.Dispatch<React.SetStateAction<AForm>>
  err: string | null
  savePending: boolean
  papers: Paper[]
  onSubmit: (e: React.FormEvent) => void
  onClose: () => void
}

export function ArrangementsDialog({
  open,
  editing,
  form,
  setForm,
  err,
  savePending,
  papers,
  onSubmit,
  onClose,
}: Props) {
  const t = useTranslations('admin.edu.exam.arrangements')
  const paperOptions = React.useMemo(() => {
    if (editing?.paperId && !papers.some((p) => p.id === editing.paperId)) {
      return [
        ...papers,
        { id: editing.paperId, title: editing.paperTitle || editing.paperId.slice(0, 8) },
      ]
    }
    return papers
  }, [papers, editing])
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? null : onClose())}>
      <DialogContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{editing ? t('editTitle') : t('createTitle')}</DialogTitle>
          </DialogHeader>
          {err && <div className="form-error">{err}</div>}
          <div className="space-y-2">
            <Label htmlFor="a-paper">{t('fieldPaper')}</Label>
            <Select value={form.paperId} onValueChange={(v) => setForm({ ...form, paperId: v })}>
              <SelectTrigger className={selectClass} id="a-paper">
                <SelectValue placeholder={t('selectPaperPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {paperOptions.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="a-title">{t('fieldTitle')}</Label>
            <Input
              id="a-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={t('titlePlaceholder')}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="a-start">{t('fieldStartTime')}</Label>
              <Input
                id="a-start"
                type="datetime-local"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="a-end">{t('fieldEndTime')}</Label>
              <Input
                id="a-end"
                type="datetime-local"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="a-room">{t('fieldRoom')}</Label>
              <Input
                id="a-room"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder={t('roomPlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="a-inv">{t('fieldInvigilator')}</Label>
              <Input
                id="a-inv"
                value={form.invigilator}
                onChange={(e) => setForm({ ...form, invigilator: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="a-duration">{t('fieldDuration')}</Label>
              <Input
                id="a-duration"
                type="number"
                min={1}
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="a-status">{t('fieldStatus')}</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger className={selectClass} id="a-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="scheduled">{t('statusScheduled')}</SelectItem>
                  <SelectItem value="ongoing">{t('statusOngoing')}</SelectItem>
                  <SelectItem value="finished">{t('statusFinished')}</SelectItem>
                  <SelectItem value="cancelled">{t('statusCancelled')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <FormDialogFooter
            pending={savePending}
            onCancel={onClose}
            cancelLabel={t('cancel')}
            submitLabel={t('save')}
          />
        </form>
      </DialogContent>
    </Dialog>
  )
}