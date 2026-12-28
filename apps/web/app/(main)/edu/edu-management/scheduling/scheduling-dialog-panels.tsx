// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 排课规则与教师时间弹窗(2026-12-19 页面治理：自 PageClient.tsx 拆出)
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'

import {
  Loading,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Label,
} from '@ihui/ui-react'

export interface EduClass {
  id: string
  name: string
  grade: string | null
}

export interface SchedulingRule {
  id: string
  termId: string
  classId: string
  subject: string
  teacherId: string
  weekday: number
  startTime: string
  endTime: string
  classroom: string | null
  weeksPerTerm: number | null
  priority: number | null
  isActive: boolean
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface EduTeacher {
  id: string
  name: string
}

export interface TeacherSchedule {
  id: string
  teacherId: string
  termId: string
  dayOfWeek: number
  startTime: string
  endTime: string
  timeSlot: string | null
  isAvailable: boolean
  createdAt: string
  updatedAt: string
}

export interface ScheduleChange {
  id: string
  scheduleId: string
  classId: string
  subject: string
  originalTeacher: string | null
  newTeacher: string | null
  originalWeekday: number | null
  originalStartTime: string | null
  originalEndTime: string | null
  newWeekday: number | null
  newStartTime: string | null
  newEndTime: string | null
  reason: string
  status: 'pending' | 'approved' | 'rejected'
  applicantId: string
  approverId: string | null
  approveRemark: string | null
  approveAt: string | null
  createdAt: string
  updatedAt: string
}

/* ─── API helper ─── */

/* ─── Constants ─── */

export const WEEKDAY_KEYS = [
  'weekdays.weekdayMon',
  'weekdays.weekdayTue',
  'weekdays.weekdayWed',
  'weekdays.weekdayThu',
  'weekdays.weekdayFri',
  'weekdays.weekdaySat',
  'weekdays.weekdaySun',
] as const

const SCHEDULE_CHANGE_STATUS = [
  { value: 'pending', labelKey: 'status.pending', color: 'bg-yellow-500 text-white' },
  { value: 'approved', labelKey: 'status.approved', color: 'bg-green-500 text-white' },
  { value: 'rejected', labelKey: 'status.rejected', color: 'bg-red-500 text-white' },
] as const

export const SCHEDULE_CHANGE_STATUS_KEY_MAP = new Map(
  SCHEDULE_CHANGE_STATUS.map((s) => [s.value, s.labelKey]),
)
export const SCHEDULE_CHANGE_COLOR_MAP = new Map(
  SCHEDULE_CHANGE_STATUS.map((s) => [s.value, s.color]),
)

/* ─── Scheduling Rule Dialog ─── */

export interface RuleFormData {
  classId: string
  subject: string
  teacherId: string
  weekday: number
  startTime: string
  endTime: string
  classroom: string
  priority: number
}

export function RuleDialog({
  open,
  onOpenChange,
  classes,
  teachers,
  initial,
  onSave,
  onDelete,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  classes: EduClass[]
  teachers: EduTeacher[]
  initial: SchedulingRule | null
  onSave: (data: RuleFormData) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const t = useTranslations('eduScheduling')
  const [form, setForm] = React.useState<RuleFormData>({
    classId: '',
    subject: '',
    teacherId: '',
    weekday: 1,
    startTime: '08:00',
    endTime: '09:00',
    classroom: '',
    priority: 1,
  })
  const [saving, setSaving] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)

  React.useEffect(() => {
    if (initial) {
      setForm({
        classId: initial.classId,
        subject: initial.subject,
        teacherId: initial.teacherId,
        weekday: initial.weekday,
        startTime: initial.startTime,
        endTime: initial.endTime,
        classroom: initial.classroom ?? '',
        priority: initial.priority ?? 1,
      })
    } else {
      setForm({
        classId: classes[0]?.id ?? '',
        subject: '',
        teacherId: teachers[0]?.id ?? '',
        weekday: 1,
        startTime: '08:00',
        endTime: '09:00',
        classroom: '',
        priority: 1,
      })
    }
  }, [initial, classes, teachers, open])

  const update = (key: keyof RuleFormData, value: string | number) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    if (!form.subject.trim() || !form.teacherId) return
    setSaving(true)
    try {
      await onSave(form)
      onOpenChange(false)
    } catch {
      // 失败提示由调用方 toast 统一给出，弹窗保持打开供用户重试
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!onDelete) return
    setDeleting(true)
    try {
      await onDelete()
      onOpenChange(false)
    } catch {
      // 失败提示由调用方 toast 统一给出，弹窗保持打开供用户重试
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {initial ? t('ruleDialog.editTitle') : t('ruleDialog.addTitle')}
          </DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid gap-1.5">
            <Label>{t('form.class')}</Label>
            <Select value={form.classId} onValueChange={(v) => update('classId', v)}>
              <SelectTrigger>
                <SelectValue placeholder={t('form.selectClass')} />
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
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t('form.subject')}</Label>
              <Input
                value={form.subject}
                onChange={(e) => update('subject', e.target.value)}
                placeholder={t('form.subjectPlaceholder')}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('form.teacher')}</Label>
              <Select value={form.teacherId} onValueChange={(v) => update('teacherId', v)}>
                <SelectTrigger>
                  <SelectValue placeholder={t('form.selectTeacher')} />
                </SelectTrigger>
                <SelectContent>
                  {teachers.map((tc) => (
                    <SelectItem key={tc.id} value={tc.id}>
                      {tc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>{t('form.weekday')}</Label>
            <Select
              value={String(form.weekday)}
              onValueChange={(v) => update('weekday', Number(v))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WEEKDAY_KEYS.map((key, i) => (
                  <SelectItem key={key} value={String(i + 1)}>
                    {t(key)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t('form.startTime')}</Label>
              <Input
                type="time"
                value={form.startTime}
                onChange={(e) => update('startTime', e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('form.endTime')}</Label>
              <Input
                type="time"
                value={form.endTime}
                onChange={(e) => update('endTime', e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t('form.classroom')}</Label>
              <Input
                value={form.classroom}
                onChange={(e) => update('classroom', e.target.value)}
                placeholder="A101"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('form.priority')}</Label>
              <Input
                type="number"
                min={1}
                value={form.priority}
                onChange={(e) => update('priority', Number(e.target.value))}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          {initial && onDelete && (
            <Button variant="destructive" size="sm" onClick={handleDelete} disabled={deleting}>
              {deleting ? <Loading iconOnly size="md" className="h-4 w-4" /> : null}
              {t('actions.delete')}
            </Button>
          )}
          <Button onClick={handleSave} disabled={saving || !form.subject.trim() || !form.teacherId}>
            {saving ? <Loading iconOnly size="md" className="h-4 w-4" /> : null}
            {initial ? t('actions.save') : t('actions.add')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Teacher Schedule Dialog ─── */

export interface TeacherScheduleFormData {
  teacherId: string
  dayOfWeek: number
  startTime: string
  endTime: string
  isAvailable: boolean
}

export function TeacherScheduleDialog({
  open,
  onOpenChange,
  teachers,
  initial,
  onSave,
  onDelete,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  teachers: EduTeacher[]
  initial: TeacherSchedule | null
  onSave: (data: TeacherScheduleFormData) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const t = useTranslations('eduScheduling')
  const [form, setForm] = React.useState<TeacherScheduleFormData>({
    teacherId: '',
    dayOfWeek: 1,
    startTime: '08:00',
    endTime: '18:00',
    isAvailable: true,
  })
  const [saving, setSaving] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)

  React.useEffect(() => {
    if (initial) {
      setForm({
        teacherId: initial.teacherId,
        dayOfWeek: initial.dayOfWeek,
        startTime: initial.startTime,
        endTime: initial.endTime,
        isAvailable: initial.isAvailable,
      })
    } else {
      setForm({
        teacherId: teachers[0]?.id ?? '',
        dayOfWeek: 1,
        startTime: '08:00',
        endTime: '18:00',
        isAvailable: true,
      })
    }
  }, [initial, teachers, open])

  const update = (key: keyof TeacherScheduleFormData, value: string | number | boolean) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    if (!form.teacherId) return
    setSaving(true)
    try {
      await onSave(form)
      onOpenChange(false)
    } catch {
      // 失败提示由调用方 toast 统一给出，弹窗保持打开供用户重试
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!onDelete) return
    setDeleting(true)
    try {
      await onDelete()
      onOpenChange(false)
    } catch {
      // 失败提示由调用方 toast 统一给出，弹窗保持打开供用户重试
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {initial ? t('timeEntryDialog.editTitle') : t('timeEntryDialog.addTitle')}
          </DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid gap-1.5">
            <Label>{t('form.teacher')}</Label>
            <Select value={form.teacherId} onValueChange={(v) => update('teacherId', v)}>
              <SelectTrigger>
                <SelectValue placeholder={t('form.selectTeacher')} />
              </SelectTrigger>
              <SelectContent>
                {teachers.map((tc) => (
                  <SelectItem key={tc.id} value={tc.id}>
                    {tc.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>{t('form.weekday')}</Label>
            <Select
              value={String(form.dayOfWeek)}
              onValueChange={(v) => update('dayOfWeek', Number(v))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WEEKDAY_KEYS.map((key, i) => (
                  <SelectItem key={key} value={String(i + 1)}>
                    {t(key)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t('form.startTime')}</Label>
              <Input
                type="time"
                value={form.startTime}
                onChange={(e) => update('startTime', e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('form.endTime')}</Label>
              <Input
                type="time"
                value={form.endTime}
                onChange={(e) => update('endTime', e.target.value)}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-body">
            <input
              type="checkbox"
              className="h-4 w-4 rounded-md border-line-container-strong focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              checked={form.isAvailable}
              onChange={(e) => update('isAvailable', e.target.checked)}
            />
            <span>{t('timeEntryDialog.available')}</span>
          </label>
        </div>
        <DialogFooter>
          {initial && onDelete && (
            <Button variant="destructive" size="sm" onClick={handleDelete} disabled={deleting}>
              {deleting ? <Loading iconOnly size="md" className="h-4 w-4" /> : null}
              {t('actions.delete')}
            </Button>
          )}
          <Button onClick={handleSave} disabled={saving || !form.teacherId}>
            {saving ? <Loading iconOnly size="md" className="h-4 w-4" /> : null}
            {initial ? t('actions.save') : t('actions.add')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Main Page ─── */
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
