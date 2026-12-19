// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 教务课表弹窗与共享类型(2026-12-19 页面治理：自 page.tsx 拆出)
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, Trash2 } from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  Button,
  Input,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Label,
  Badge,
} from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'

import { applyTermToForm } from '../term-form'
import { type EduClass, type Term } from '../study-plan/types'

export interface ScheduleEntry {
  id: string
  termId: string
  classId: string
  courseName: string
  teacher: string | null
  weekday: number
  startTime: string
  endTime: string
  classroom: string | null
  color: string | null
  deletedAt: string | null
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

export const TIME_SLOTS = Array.from({ length: 13 }, (_, i) => {
  const h = i + 8
  return `${String(h).padStart(2, '0')}:00`
})

export const COLOR_OPTIONS = [
  { value: 'bg-blue-500', labelKey: 'colors.blue' },
  { value: 'bg-green-500', labelKey: 'colors.green' },
  { value: 'bg-purple-500', labelKey: 'colors.purple' },
  { value: 'bg-orange-500', labelKey: 'colors.orange' },
  { value: 'bg-pink-500', labelKey: 'colors.pink' },
  { value: 'bg-teal-500', labelKey: 'colors.teal' },
  { value: 'bg-indigo-500', labelKey: 'colors.indigo' },
  { value: 'bg-rose-500', labelKey: 'colors.rose' },
] as const

/* ─── Helpers ─── */

export function getMonday(d: Date): Date {
  const date = new Date(d)
  const day = date.getDay()
  const diff = day === 0 ? -6 : 1 - day
  date.setDate(date.getDate() + diff)
  date.setHours(0, 0, 0, 0)
  return date
}

export function formatDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

export function getMonthFirstWeekday(year: number, month: number): number {
  return new Date(year, month, 1).getDay()
}

/* ─── Schedule Edit Dialog ─── */

export interface ScheduleFormData {
  courseName: string
  teacher: string
  startTime: string
  endTime: string
  classroom: string
  color: string
  weekday: number
}

const emptyScheduleForm: ScheduleFormData = {
  courseName: '',
  teacher: '',
  startTime: '08:00',
  endTime: '09:00',
  classroom: '',
  color: 'bg-blue-500',
  weekday: 1,
}

export function ScheduleEditDialog({
  open,
  onOpenChange,
  initial,
  weekday,
  onSave,
  onDelete,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  initial: ScheduleEntry | null
  weekday?: number
  onSave: (data: ScheduleFormData) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const t = useTranslations('eduSchedule')
  const [form, setForm] = React.useState<ScheduleFormData>(emptyScheduleForm)
  const [saving, setSaving] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)

  React.useEffect(() => {
    if (initial) {
      setForm({
        courseName: initial.courseName,
        teacher: initial.teacher ?? '',
        startTime: initial.startTime,
        endTime: initial.endTime,
        classroom: initial.classroom ?? '',
        color: initial.color ?? 'bg-blue-500',
        weekday: initial.weekday,
      })
    } else {
      setForm({ ...emptyScheduleForm, weekday: weekday ?? 1 })
    }
  }, [initial, weekday, open])

  const update = (key: keyof ScheduleFormData, value: string | number) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    if (!form.courseName.trim()) return
    setSaving(true)
    try {
      await onSave(form)
      onOpenChange(false)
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
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{initial ? t('editCourseTitle') : t('addCourseTitle')}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid gap-1.5">
            <Label>{t('form.courseName')}</Label>
            <Input
              value={form.courseName}
              onChange={(e) => update('courseName', e.target.value)}
              placeholder={t('form.courseNamePlaceholder')}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('form.teacher')}</Label>
            <Input
              value={form.teacher}
              onChange={(e) => update('teacher', e.target.value)}
              placeholder={t('form.teacherPlaceholder')}
            />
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
          <div className="grid gap-1.5">
            <Label>{t('form.classroom')}</Label>
            <Input
              value={form.classroom}
              onChange={(e) => update('classroom', e.target.value)}
              placeholder={t('form.classroomPlaceholder')}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('form.colorMark')}</Label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((c) => (
                <Tooltip key={c.value} content={t(c.labelKey)}>
                  <button
                    type="button"
                    className={cn(
                      'h-7 w-7 rounded-md transition-all',
                      c.value,
                      form.color === c.value && 'ring-2 ring-offset-2 ring-line-focus',
                    )}
                    onClick={() => update('color', c.value)}
                  />
                </Tooltip>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          {initial && onDelete && (
            <Button variant="destructive" size="sm" onClick={handleDelete} disabled={deleting}>
              {deleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              {t('delete')}
            </Button>
          )}
          <Button onClick={handleSave} disabled={saving || !form.courseName.trim()}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {initial ? t('save') : t('add')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Term Management Dialog ─── */

export function TermDialog({
  open,
  onOpenChange,
  terms,
  onSave,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  terms: Term[]
  onSave: (data: Partial<Term>) => Promise<void>
}) {
  const t = useTranslations('eduSchedule')
  const [editTerm, setEditTerm] = React.useState<Term | null>(null)
  const [name, setName] = React.useState('')
  const [startDate, setStartDate] = React.useState('')
  const [endDate, setEndDate] = React.useState('')
  const [isCurrent, setIsCurrent] = React.useState(false)
  const [saving, setSaving] = React.useState(false)

  const resetForm = (term?: Term | null) => {
    applyTermToForm(term, { setName, setStartDate, setEndDate, setIsCurrent, setEditTerm })
  }

  React.useEffect(() => {
    if (open) resetForm(null)
  }, [open])

  const handleSave = async () => {
    if (!name.trim() || !startDate || !endDate) return
    setSaving(true)
    try {
      await onSave({ name: name.trim(), startDate, endDate, isCurrent })
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('termManagement')}</DialogTitle>
        </DialogHeader>

        <div className="max-h-48 space-y-1 overflow-y-auto rounded-md p-2">
          {terms.length === 0 ? (
            <p className="py-4 text-center text-body text-muted-foreground">{t('noTerms')}</p>
          ) : (
            terms.map((term) => (
              <div
                key={term.id}
                role="button"
                tabIndex={0}
                className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-body transition-colors hover:bg-accent"
                onClick={() => resetForm(term)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') resetForm(term)
                }}
              >
                <span className={cn(editTerm?.id === term.id && 'font-medium')}>
                  {term.name}
                  {term.isCurrent && (
                    <Badge variant="default" className="ml-2 text-size-badge">
                      {t('current')}
                    </Badge>
                  )}
                </span>
                <span className="text-label text-muted-foreground">
                  {term.startDate} ~ {term.endDate}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="space-y-3">
          <p className="text-body font-medium">{editTerm ? t('editTerm') : t('createTerm')}</p>
          <div className="grid gap-1.5">
            <Label>{t('termName')}</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('termNamePlaceholder')}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t('startDate')}</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('endDate')}</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-body">
            <input
              type="checkbox"
              className="h-4 w-4 rounded-md border-line-container-strong focus-visible:border-line-focus"
              checked={isCurrent}
              onChange={(e) => setIsCurrent(e.target.checked)}
            />
            {t('setAsCurrentTerm')}
          </label>
        </div>

        <DialogFooter>
          <Button onClick={handleSave} disabled={saving || !name.trim() || !startDate || !endDate}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {editTerm ? t('saveChanges') : t('createTermButton')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Class Management Dialog ─── */

export function ClassDialog({
  open,
  onOpenChange,
  classes,
  onSave,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  classes: EduClass[]
  onSave: (data: { name: string; grade: string }) => Promise<void>
}) {
  const t = useTranslations('eduSchedule')
  const [name, setName] = React.useState('')
  const [grade, setGrade] = React.useState('')
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    if (open) {
      setName('')
      setGrade('')
    }
  }, [open])

  const handleSave = async () => {
    if (!name.trim()) return
    setSaving(true)
    try {
      await onSave({ name: name.trim(), grade: grade.trim() })
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('classManagement')}</DialogTitle>
        </DialogHeader>

        <div className="max-h-48 space-y-1 overflow-y-auto rounded-md p-2">
          {classes.length === 0 ? (
            <p className="py-4 text-center text-body text-muted-foreground">{t('noClasses')}</p>
          ) : (
            classes.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-md px-2 py-1.5 text-body"
              >
                <span>
                  {c.name}
                  {c.grade && (
                    <span className="ml-2 text-label text-muted-foreground">({c.grade})</span>
                  )}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="space-y-3">
          <p className="text-body font-medium">{t('createClass')}</p>
          <div className="grid gap-1.5">
            <Label>{t('className')}</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('classNamePlaceholder')}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('grade')}</Label>
            <Input
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              placeholder={t('gradePlaceholder')}
            />
          </div>
        </div>

        <DialogFooter>
          <Button onClick={handleSave} disabled={saving || !name.trim()}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {t('createClassButton')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Main Page ─── */
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
