// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Calendar,
  School,
  Users,
  BookOpen,
  Siren,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  eduClassList,
  eduScheduleChangeAction,
  eduScheduleChangeList,
  eduSchedulingAutoGenerate,
  eduSchedulingCheckConflicts,
  eduSchedulingRuleCreate,
  eduSchedulingRuleDelete,
  eduSchedulingRuleList,
  eduSchedulingRuleUpdate,
  eduTeacherList,
  eduTeacherScheduleCreate,
  eduTeacherScheduleDelete,
  eduTeacherScheduleList,
  eduTeacherScheduleUpdate,
  eduTermList,
} from '@ihui/api-client'
import { TruncatedText } from '@/components/common'
import { FeaturePageShell } from '@/components/layout'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  Card,
  CardContent,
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
  Badge,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@ihui/ui-react'
const MagicIcon = semanticIconComponent('aiMagic')

/* ─── Types ─── */

interface Term {
  id: string
  name: string
  startDate: string
  endDate: string
  isCurrent: boolean
}

interface EduClass {
  id: string
  name: string
  grade: string | null
}

interface SchedulingRule {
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

interface EduTeacher {
  id: string
  name: string
}

interface TeacherSchedule {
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

interface ScheduleChange {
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

const WEEKDAY_KEYS = [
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

const SCHEDULE_CHANGE_STATUS_KEY_MAP = new Map(
  SCHEDULE_CHANGE_STATUS.map((s) => [s.value, s.labelKey]),
)
const SCHEDULE_CHANGE_COLOR_MAP = new Map(SCHEDULE_CHANGE_STATUS.map((s) => [s.value, s.color]))

/* ─── Scheduling Rule Dialog ─── */

interface RuleFormData {
  classId: string
  subject: string
  teacherId: string
  weekday: number
  startTime: string
  endTime: string
  classroom: string
  priority: number
}

function RuleDialog({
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
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {t('actions.delete')}
            </Button>
          )}
          <Button onClick={handleSave} disabled={saving || !form.subject.trim() || !form.teacherId}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {initial ? t('actions.save') : t('actions.add')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Teacher Schedule Dialog ─── */

interface TeacherScheduleFormData {
  teacherId: string
  dayOfWeek: number
  startTime: string
  endTime: string
  isAvailable: boolean
}

function TeacherScheduleDialog({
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
              className="h-4 w-4 rounded-md border-line-container-strong"
              checked={form.isAvailable}
              onChange={(e) => update('isAvailable', e.target.checked)}
            />
            <span>{t('timeEntryDialog.available')}</span>
          </label>
        </div>
        <DialogFooter>
          {initial && onDelete && (
            <Button variant="destructive" size="sm" onClick={handleDelete} disabled={deleting}>
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {t('actions.delete')}
            </Button>
          )}
          <Button onClick={handleSave} disabled={saving || !form.teacherId}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {initial ? t('actions.save') : t('actions.add')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Main Page ─── */

export default function SchedulingPage() {
  const t = useTranslations('eduScheduling')
  const queryClient = useQueryClient()

  /* ── State ── */
  const [selectedTermId, setSelectedTermId] = React.useState('')
  const [activeTab, setActiveTab] = React.useState('rules')
  const [ruleOpen, setRuleOpen] = React.useState(false)
  const [editingRule, setEditingRule] = React.useState<SchedulingRule | null>(null)
  const [teacherScheduleOpen, setTeacherScheduleOpen] = React.useState(false)
  const [editingTeacherSchedule, setEditingTeacherSchedule] =
    React.useState<TeacherSchedule | null>(null)
  const [conflictDialogOpen, setConflictDialogOpen] = React.useState(false)
  const [conflicts, setConflicts] = React.useState<string[]>([])
  // 登录态门:未就绪/未登录不发注定 401 的查询(edu-ai-management 全端点需权限)
  const { allow } = useAuthGate()

  /* ── Queries ── */
  const { data: termsData } = useQuery({
    queryKey: ['edu-ai-management', 'term'],
    enabled: allow,
    queryFn: async () => {
      const r = await eduTermList<{ list: Term[] }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const terms = React.useMemo(() => termsData?.list ?? [], [termsData])

  React.useEffect(() => {
    if (terms.length > 0 && !selectedTermId) {
      const current = terms.find((term) => term.isCurrent)
      setSelectedTermId(current?.id ?? terms[0]!.id)
    }
  }, [terms, selectedTermId])

  const { data: classesData } = useQuery({
    queryKey: ['edu-ai-management', 'class', selectedTermId],
    queryFn: async () => {
      const r = await eduClassList<{ list: EduClass[] }>({ termId: selectedTermId })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: !!selectedTermId,
  })
  const classes = React.useMemo(() => classesData?.list ?? [], [classesData])

  const { data: rulesData, isLoading: rulesLoading } = useQuery({
    queryKey: ['edu-ai-management', 'scheduling', 'rule', selectedTermId],
    queryFn: async () => {
      const r = await eduSchedulingRuleList<{ list: SchedulingRule[] }>({
        termId: selectedTermId,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: !!selectedTermId,
  })
  const rules = rulesData?.list ?? []

  const { data: teachersData } = useQuery({
    queryKey: ['edu-ai-management', 'teachers'],
    enabled: allow,
    queryFn: async () => {
      const r = await eduTeacherList<{ list: EduTeacher[] }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const teachers = React.useMemo(() => teachersData?.list ?? [], [teachersData])

  const { data: teacherSchedulesData, isLoading: teacherSchedulesLoading } = useQuery({
    queryKey: ['edu-ai-management', 'scheduling', 'teacher-schedule', selectedTermId],
    queryFn: async () => {
      const r = await eduTeacherScheduleList<{ list: TeacherSchedule[] }>({
        termId: selectedTermId,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: !!selectedTermId,
  })
  const teacherSchedules = teacherSchedulesData?.list ?? []

  const { data: changesData, isLoading: changesLoading } = useQuery({
    queryKey: ['edu-ai-management', 'scheduling', 'change', selectedTermId],
    queryFn: async () => {
      const r = await eduScheduleChangeList<{ list: ScheduleChange[] }>({
        termId: selectedTermId,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: !!selectedTermId,
  })
  const changes = changesData?.list ?? []

  /* ── Mutations ── */
  const invalidate = React.useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['edu-ai-management', 'scheduling'] })
  }, [queryClient])

  const createRule = useMutation({
    mutationFn: async (data: RuleFormData) => {
      const r = await eduSchedulingRuleCreate({ ...data, termId: selectedTermId })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const updateRule = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: RuleFormData }) => {
      const r = await eduSchedulingRuleUpdate(id, data)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const deleteRule = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduSchedulingRuleDelete(id)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const autoGenerate = useMutation({
    mutationFn: async () => {
      const r = await eduSchedulingAutoGenerate<{ success: boolean; message: string }>({
        termId: selectedTermId,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const checkConflicts = useMutation({
    mutationFn: async () => {
      const r = await eduSchedulingCheckConflicts<{ conflicts: string[] }>({
        termId: selectedTermId,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: (data) => {
      setConflicts(data.conflicts)
      setConflictDialogOpen(true)
    },
  })

  const createTeacherSchedule = useMutation({
    mutationFn: async (data: TeacherScheduleFormData) => {
      const r = await eduTeacherScheduleCreate({ ...data, termId: selectedTermId })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const updateTeacherSchedule = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: TeacherScheduleFormData }) => {
      const r = await eduTeacherScheduleUpdate(id, data)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const deleteTeacherSchedule = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduTeacherScheduleDelete(id)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const approveChange = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'approve' | 'reject' }) => {
      const r = await eduScheduleChangeAction(id, action, {})
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  /* ── Handlers ── */
  const handleSaveRule = async (data: RuleFormData) => {
    if (editingRule) {
      await updateRule.mutateAsync({ id: editingRule.id, data })
    } else {
      await createRule.mutateAsync(data)
    }
  }

  const handleDeleteRule = async () => {
    if (editingRule) {
      await deleteRule.mutateAsync(editingRule.id)
    }
  }

  const handleSaveTeacherSchedule = async (data: TeacherScheduleFormData) => {
    if (editingTeacherSchedule) {
      await updateTeacherSchedule.mutateAsync({ id: editingTeacherSchedule.id, data })
    } else {
      await createTeacherSchedule.mutateAsync(data)
    }
  }

  const handleDeleteTeacherSchedule = async () => {
    if (editingTeacherSchedule) {
      await deleteTeacherSchedule.mutateAsync(editingTeacherSchedule.id)
    }
  }

  const classMap = React.useMemo(() => {
    const map = new Map(classes.map((c) => [c.id, c.name]))
    return map
  }, [classes])

  const teacherMap = React.useMemo(() => {
    const map = new Map(teachers.map((tc) => [tc.id, tc.name]))
    return map
  }, [teachers])

  const weekdayLabel = (weekday: number) => {
    const key = WEEKDAY_KEYS[weekday - 1]
    return key ? t(key) : String(weekday)
  }

  const statusLabel = (status: ScheduleChange['status']) => {
    const key = SCHEDULE_CHANGE_STATUS_KEY_MAP.get(status)
    return key ? t(key) : status
  }

  const fmtTime = (weekday: number | null, start: string | null, end: string | null) => {
    if (weekday === null || weekday === undefined || !start || !end) return '—'
    return `${weekdayLabel(weekday)} ${start}-${end}`
  }

  return (
    <FeaturePageShell
      title={t('title')}
      description={t('description')}
      icon={Calendar}
      domain="edu"
    >
      {/* Term Selector */}
      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
          <div className="flex items-center gap-2">
            <School className="h-4 w-4 text-muted-foreground" />
            <Select value={selectedTermId} onValueChange={setSelectedTermId}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder={t('form.selectTerm')} />
              </SelectTrigger>
              <SelectContent>
                {terms.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    {term.name}
                    {term.isCurrent ? t('currentTermSuffix') : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="rules">
            <BookOpen className="mr-1.5 h-4 w-4" />
            <span>{t('tabs.rules')}</span>
          </TabsTrigger>
          <TabsTrigger value="teachers">
            <Users className="mr-1.5 h-4 w-4" />
            <span>{t('tabs.teachers')}</span>
          </TabsTrigger>
          <TabsTrigger value="changes">
            <Calendar className="mr-1.5 h-4 w-4" />
            <span>{t('tabs.changes')}</span>
          </TabsTrigger>
        </TabsList>

        {/* ════════════ Tab 1: Rules ════════════ */}
        <TabsContent value="rules" className="space-y-4">
          <Card>
            <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
              <Button
                size="sm"
                onClick={() => {
                  setEditingRule(null)
                  setRuleOpen(true)
                }}
                disabled={!selectedTermId}
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                {t('actions.addRule')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => autoGenerate.mutateAsync()}
                disabled={autoGenerate.isPending || !selectedTermId}
              >
                {autoGenerate.isPending ? (
                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <MagicIcon className="mr-1 h-3.5 w-3.5" />
                )}
                {t('actions.autoSchedule')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => checkConflicts.mutateAsync()}
                disabled={checkConflicts.isPending || !selectedTermId}
              >
                {checkConflicts.isPending ? (
                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Siren className="mr-1 h-3.5 w-3.5" />
                )}
                {t('actions.checkConflicts')}
              </Button>
              {rulesLoading && (
                <div className="ml-auto flex items-center text-label text-muted-foreground">
                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  {t('loading.text')}
                </div>
              )}
            </CardContent>
          </Card>

          {rulesLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                {t('loading.rules')}
              </CardContent>
            </Card>
          ) : rules.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-body text-muted-foreground">
                {t('empty.rules')}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-body">
                    <thead>
                      <tr className="bg-muted/40">
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('form.class')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('form.subject')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('form.teacher')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('form.weekday')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('columns.time')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('form.classroom')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('form.priority')}
                        </th>
                        <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                          {t('columns.actions')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rules.map((r) => (
                        <tr key={r.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3 text-label">
                            {classMap.get(r.classId) ?? r.classId}
                          </td>
                          <td className="px-4 py-3 text-label font-medium">{r.subject}</td>
                          <td className="px-4 py-3 text-label">
                            {teacherMap.get(r.teacherId) ?? r.teacherId}
                          </td>
                          <td className="px-4 py-3 text-label">{weekdayLabel(r.weekday)}</td>
                          <td className="px-4 py-3 text-label">
                            {r.startTime} - {r.endTime}
                          </td>
                          <td className="px-4 py-3 text-label">{r.classroom ?? '—'}</td>
                          <td className="px-4 py-3 text-label">{r.priority ?? 0}</td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              variant="ghost"
                              size="xs"
                              className="text-label"
                              onClick={() => {
                                setEditingRule(r)
                                setRuleOpen(true)
                              }}
                            >
                              {t('actions.edit')}
                            </Button>
                            <Button
                              variant="ghost"
                              size="xs"
                              className="text-label text-red-500"
                              onClick={() => deleteRule.mutate(r.id)}
                            >
                              {t('actions.delete')}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ════════════ Tab 2: Teacher Schedules ════════════ */}
        <TabsContent value="teachers" className="space-y-4">
          <Card>
            <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
              <Button
                size="sm"
                onClick={() => {
                  setEditingTeacherSchedule(null)
                  setTeacherScheduleOpen(true)
                }}
                disabled={!selectedTermId}
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                {t('actions.addTimeEntry')}
              </Button>
              {teacherSchedulesLoading && (
                <div className="ml-auto flex items-center text-label text-muted-foreground">
                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  {t('loading.text')}
                </div>
              )}
            </CardContent>
          </Card>

          {teacherSchedulesLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                {t('loading.teachers')}
              </CardContent>
            </Card>
          ) : teacherSchedules.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-body text-muted-foreground">
                {t('empty.teachers')}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-body">
                    <thead>
                      <tr className="bg-muted/40">
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('form.teacher')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('form.weekday')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('columns.timeSlot')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('columns.availability')}
                        </th>
                        <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                          {t('columns.actions')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {teacherSchedules.map((s) => (
                        <tr key={s.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3 text-label font-medium">
                            {teacherMap.get(s.teacherId) ?? s.teacherId}
                          </td>
                          <td className="px-4 py-3 text-label">{weekdayLabel(s.dayOfWeek)}</td>
                          <td className="px-4 py-3 text-label">
                            {s.startTime} - {s.endTime}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant="secondary"
                              className={cn(
                                'text-size-badge text-white',
                                s.isAvailable ? 'bg-green-500' : 'bg-red-500',
                              )}
                            >
                              {s.isAvailable
                                ? t('timeEntryDialog.available')
                                : t('timeEntryDialog.unavailable')}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              variant="ghost"
                              size="xs"
                              className="text-label"
                              onClick={() => {
                                setEditingTeacherSchedule(s)
                                setTeacherScheduleOpen(true)
                              }}
                            >
                              {t('actions.edit')}
                            </Button>
                            <Button
                              variant="ghost"
                              size="xs"
                              className="text-label text-red-500"
                              onClick={() => deleteTeacherSchedule.mutate(s.id)}
                            >
                              {t('actions.delete')}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ════════════ Tab 3: Schedule Changes ════════════ */}
        <TabsContent value="changes" className="space-y-4">
          {changesLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                {t('loading.changes')}
              </CardContent>
            </Card>
          ) : changes.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-body text-muted-foreground">
                {t('empty.changes')}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-body">
                    <thead>
                      <tr className="bg-muted/40">
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('columns.course')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('columns.originalTime')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('columns.newTime')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('columns.reason')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('columns.status')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('columns.applicant')}
                        </th>
                        <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                          {t('columns.actions')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {changes.map((c) => (
                        <tr key={c.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3 text-label font-medium">{c.subject}</td>
                          <td className="px-4 py-3 text-label">
                            {fmtTime(c.originalWeekday, c.originalStartTime, c.originalEndTime)}
                          </td>
                          <td className="px-4 py-3 text-label">
                            {fmtTime(c.newWeekday, c.newStartTime, c.newEndTime)}
                          </td>
                          <td className="px-4 py-3 text-label text-muted-foreground">
                            <TruncatedText value={c.reason} className="max-w-[150px]" />
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant="secondary"
                              className={cn(
                                'text-size-badge text-white',
                                SCHEDULE_CHANGE_COLOR_MAP.get(c.status) ?? 'bg-gray-500',
                              )}
                            >
                              {statusLabel(c.status)}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-label">
                            {c.originalTeacher ?? c.newTeacher ?? '—'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {c.status === 'pending' && (
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="outline"
                                  size="xs"
                                  className="text-label"
                                  onClick={() =>
                                    approveChange.mutateAsync({ id: c.id, action: 'approve' })
                                  }
                                >
                                  <CheckCircle2 className="mr-1 h-3 w-3 text-green-500" />
                                  {t('actions.approve')}
                                </Button>
                                <Button
                                  variant="outline"
                                  size="xs"
                                  className="text-label"
                                  onClick={() =>
                                    approveChange.mutateAsync({ id: c.id, action: 'reject' })
                                  }
                                >
                                  <XCircle className="mr-1 h-3 w-3 text-red-500" />
                                  {t('actions.reject')}
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Rule Dialog */}
      <RuleDialog
        open={ruleOpen}
        onOpenChange={setRuleOpen}
        classes={classes}
        teachers={teachers}
        initial={editingRule}
        onSave={handleSaveRule}
        onDelete={editingRule ? handleDeleteRule : undefined}
      />

      {/* Teacher Schedule Dialog */}
      <TeacherScheduleDialog
        open={teacherScheduleOpen}
        onOpenChange={setTeacherScheduleOpen}
        teachers={teachers}
        initial={editingTeacherSchedule}
        onSave={handleSaveTeacherSchedule}
        onDelete={editingTeacherSchedule ? handleDeleteTeacherSchedule : undefined}
      />

      {/* Conflict Dialog */}
      <Dialog open={conflictDialogOpen} onOpenChange={setConflictDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('conflictDialog.title')}</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            {conflicts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-green-600">
                <CheckCircle2 className="mb-2 h-8 w-8" />
                <p className="text-body font-medium">{t('conflictDialog.noConflicts')}</p>
              </div>
            ) : (
              <div className="space-y-2">
                {conflicts.map((msg, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 rounded-md border border-line-danger bg-red-50 p-2 text-label text-red-700"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{msg}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button onClick={() => setConflictDialogOpen(false)}>{t('actions.close')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
