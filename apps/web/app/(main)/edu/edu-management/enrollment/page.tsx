// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Plus,
  Loader2,
  UserPlus,
  Calendar,
  BookOpen,
  Users,
  CheckCircle2,
  XCircle,
  ChevronRight,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  eduClassList,
  eduEnrollmentCreate,
  eduEnrollmentList,
  eduLeadCreate,
  eduLeadList,
  eduLeadUpdate,
  eduStudentRoster,
  eduTermList,
  eduTrialReservationCreate,
  eduTrialReservationList,
  eduTrialReservationUpdate,
} from '@ihui/api-client'
import { FeaturePageShell } from '@/components/layout'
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

import { AiAlert } from '@/components/ai/ai-assist'

/* ─── Types ─── */

interface Lead {
  id: string
  name: string
  phone: string
  studentName: string
  studentAge: number
  source: string
  status: string
  follower: string
  nextFollowUp: string | null
  remark: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

interface TrialReservation {
  id: string
  studentName: string
  parentName: string
  parentPhone: string
  trialDate: string
  trialTime: string
  subject: string
  teacher: string
  classroom: string
  status: string
  remark: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

interface EnrollmentRecord {
  id: string
  studentId: string
  studentName: string
  classId: string
  className: string
  termId: string
  termName: string
  enrollDate: string
  totalFee: number
  paidAmount: number
  status: string
  remark: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

interface EduClass {
  id: string
  name: string
  grade: string | null
}

interface Term {
  id: string
  name: string
  startDate: string
  endDate: string
  isCurrent: boolean
}

interface RosterItem {
  enrollmentId: string
  studentId: string
  studentName: string
  studentPhone: string | null
  classId: string
  className: string
  businessLine: string
  grade: string | null
  termId: string
  enrollDate: string
  totalFee: number
  paidAmount: number
  dueAmount: number
  status: string
}

/* ─── API helper ─── */

/* ─── Constants ─── */

const BUSINESS_LINES = [
  { value: 'after_school_care', label: '托管' },
  { value: 'kindergarten', label: '幼儿园' },
  { value: 'academic', label: '文化课' },
  { value: 'ai_course', label: 'AI课' },
  { value: 'other', label: '其他' },
]
const BUSINESS_LINE_MAP = new Map(BUSINESS_LINES.map((b) => [b.value, b.label]))

const LEAD_SOURCES = [
  { value: 'wechat', label: '微信' },
  { value: 'phone', label: '电话' },
  { value: 'visit', label: '上门' },
  { value: 'referral', label: '转介绍' },
  { value: 'ad', label: '广告' },
  { value: 'other', label: '其他' },
] as const

const LEAD_SOURCE_MAP: Map<string, string> = new Map(LEAD_SOURCES.map((s) => [s.value, s.label]))

const LEAD_STATUSES = [
  { value: 'new', label: '新建', color: 'bg-blue-500' },
  { value: 'contacted', label: '已联系', color: 'bg-yellow-500' },
  { value: 'trial', label: '试听中', color: 'bg-purple-500' },
  { value: 'enrolled', label: '已报名', color: 'bg-green-500' },
  { value: 'lost', label: '已流失', color: 'bg-gray-500' },
] as const

const LEAD_STATUS_MAP: Map<string, string> = new Map(LEAD_STATUSES.map((s) => [s.value, s.label]))
const LEAD_STATUS_COLOR_MAP: Map<string, string> = new Map(
  LEAD_STATUSES.map((s) => [s.value, s.color]),
)

const STATUS_ORDER: string[] = LEAD_STATUSES.map((s) => s.value)

const TRIAL_STATUSES = [
  { value: 'pending', label: '待确认', color: 'bg-yellow-500' },
  { value: 'confirmed', label: '已确认', color: 'bg-green-500' },
  { value: 'completed', label: '已完成', color: 'bg-blue-500' },
  { value: 'cancelled', label: '已取消', color: 'bg-gray-500' },
] as const

const TRIAL_STATUS_MAP: Map<string, string> = new Map(TRIAL_STATUSES.map((s) => [s.value, s.label]))
const TRIAL_STATUS_COLOR_MAP: Map<string, string> = new Map(
  TRIAL_STATUSES.map((s) => [s.value, s.color]),
)

const ENROLLMENT_STATUSES = [
  { value: 'enrolled', label: '在读', color: 'bg-green-500' },
  { value: 'withdrawn', label: '已退学', color: 'bg-gray-500' },
  { value: 'graduate', label: '已毕业', color: 'bg-blue-500' },
] as const

const ENROLLMENT_STATUS_MAP: Map<string, string> = new Map(
  ENROLLMENT_STATUSES.map((s) => [s.value, s.label]),
)
const ENROLLMENT_STATUS_COLOR_MAP: Map<string, string> = new Map(
  ENROLLMENT_STATUSES.map((s) => [s.value, s.color]),
)

/* ─── Lead Dialog ─── */

interface LeadFormData {
  name: string
  phone: string
  studentName: string
  studentAge: number
  source: string
  follower: string
  remark: string
}

function LeadDialog({
  open,
  onOpenChange,
  onSave,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onSave: (data: LeadFormData) => Promise<void>
}) {
  const [form, setForm] = React.useState<LeadFormData>({
    name: '',
    phone: '',
    studentName: '',
    studentAge: 0,
    source: 'wechat',
    follower: '',
    remark: '',
  })
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    if (open) {
      setForm({
        name: '',
        phone: '',
        studentName: '',
        studentAge: 0,
        source: 'wechat',
        follower: '',
        remark: '',
      })
    }
  }, [open])

  const update = (key: keyof LeadFormData, value: string | number) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    if (!form.name.trim() || !form.phone.trim()) return
    setSaving(true)
    try {
      await onSave(form)
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>添加线索</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>线索姓名</Label>
              <Input
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
                placeholder="家长姓名"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>电话</Label>
              <Input
                value={form.phone}
                onChange={(e) => update('phone', e.target.value)}
                placeholder="手机号"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>学员姓名</Label>
              <Input
                value={form.studentName}
                onChange={(e) => update('studentName', e.target.value)}
                placeholder="学员姓名"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>学员年龄</Label>
              <Input
                type="number"
                min={0}
                value={form.studentAge}
                onChange={(e) => update('studentAge', Number(e.target.value))}
                placeholder="年龄"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>来源</Label>
              <Select value={form.source} onValueChange={(v) => update('source', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LEAD_SOURCES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>跟进人</Label>
              <Input
                value={form.follower}
                onChange={(e) => update('follower', e.target.value)}
                placeholder="跟进人姓名"
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>备注</Label>
            <Input
              value={form.remark}
              onChange={(e) => update('remark', e.target.value)}
              placeholder="可选，备注信息"
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleSave} disabled={saving || !form.name.trim() || !form.phone.trim()}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            添加线索
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Trial Dialog ─── */

interface TrialFormData {
  studentName: string
  parentName: string
  parentPhone: string
  trialDate: string
  trialTime: string
  subject: string
  teacher: string
  classroom: string
  remark: string
}

function TrialDialog({
  open,
  onOpenChange,
  onSave,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onSave: (data: TrialFormData) => Promise<void>
}) {
  const [form, setForm] = React.useState<TrialFormData>({
    studentName: '',
    parentName: '',
    parentPhone: '',
    trialDate: '',
    trialTime: '',
    subject: '',
    teacher: '',
    classroom: '',
    remark: '',
  })
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    if (open) {
      setForm({
        studentName: '',
        parentName: '',
        parentPhone: '',
        trialDate: '',
        trialTime: '',
        subject: '',
        teacher: '',
        classroom: '',
        remark: '',
      })
    }
  }, [open])

  const update = (key: keyof TrialFormData, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    if (
      !form.studentName.trim() ||
      !form.parentName.trim() ||
      !form.parentPhone.trim() ||
      !form.trialDate ||
      !form.trialTime
    )
      return
    setSaving(true)
    try {
      await onSave(form)
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>添加试听预约</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>学员姓名</Label>
              <Input
                value={form.studentName}
                onChange={(e) => update('studentName', e.target.value)}
                placeholder="学员姓名"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>家长姓名</Label>
              <Input
                value={form.parentName}
                onChange={(e) => update('parentName', e.target.value)}
                placeholder="家长姓名"
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>家长电话</Label>
            <Input
              value={form.parentPhone}
              onChange={(e) => update('parentPhone', e.target.value)}
              placeholder="手机号"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>试听日期</Label>
              <Input
                type="date"
                value={form.trialDate}
                onChange={(e) => update('trialDate', e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>试听时间</Label>
              <Input
                type="time"
                value={form.trialTime}
                onChange={(e) => update('trialTime', e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>科目</Label>
              <Input
                value={form.subject}
                onChange={(e) => update('subject', e.target.value)}
                placeholder="如：数学"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>教师</Label>
              <Input
                value={form.teacher}
                onChange={(e) => update('teacher', e.target.value)}
                placeholder="教师姓名"
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>教室</Label>
            <Input
              value={form.classroom}
              onChange={(e) => update('classroom', e.target.value)}
              placeholder="如：A101"
            />
          </div>
          <div className="grid gap-1.5">
            <Label>备注</Label>
            <Input
              value={form.remark}
              onChange={(e) => update('remark', e.target.value)}
              placeholder="可选，备注信息"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={handleSave}
            disabled={
              saving ||
              !form.studentName.trim() ||
              !form.parentName.trim() ||
              !form.parentPhone.trim() ||
              !form.trialDate ||
              !form.trialTime
            }
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            添加预约
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Enrollment Dialog ─── */

interface EnrollmentFormData {
  studentId: string
  studentName: string
  classId: string
  termId: string
  enrollDate: string
  totalFee: number
  paidAmount: number
  remark: string
}

function EnrollmentDialog({
  open,
  onOpenChange,
  classes,
  terms,
  onSave,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  classes: EduClass[]
  terms: Term[]
  onSave: (data: EnrollmentFormData) => Promise<void>
}) {
  const [form, setForm] = React.useState<EnrollmentFormData>({
    studentId: '',
    studentName: '',
    classId: '',
    termId: '',
    enrollDate: new Date().toISOString().split('T')[0]!,
    totalFee: 0,
    paidAmount: 0,
    remark: '',
  })
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    if (open) {
      setForm({
        studentId: '',
        studentName: '',
        classId: classes[0]?.id ?? '',
        termId: terms[0]?.id ?? '',
        enrollDate: new Date().toISOString().split('T')[0]!,
        totalFee: 0,
        paidAmount: 0,
        remark: '',
      })
    }
  }, [open, classes, terms])

  const update = (key: keyof EnrollmentFormData, value: string | number) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    if (!form.studentName.trim() || !form.classId || !form.termId || !form.enrollDate) return
    setSaving(true)
    try {
      await onSave(form)
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>添加报名记录</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>学员姓名</Label>
              <Input
                value={form.studentName}
                onChange={(e) => update('studentName', e.target.value)}
                placeholder="学员姓名"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>学员ID</Label>
              <Input
                value={form.studentId}
                onChange={(e) => update('studentId', e.target.value)}
                placeholder="可选"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>班级</Label>
              <Select value={form.classId} onValueChange={(v) => update('classId', v)}>
                <SelectTrigger>
                  <SelectValue placeholder="选择班级" />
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
              <Label>学期</Label>
              <Select value={form.termId} onValueChange={(v) => update('termId', v)}>
                <SelectTrigger>
                  <SelectValue placeholder="选择学期" />
                </SelectTrigger>
                <SelectContent>
                  {terms.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>报名日期</Label>
            <Input
              type="date"
              value={form.enrollDate}
              onChange={(e) => update('enrollDate', e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>总费用</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={form.totalFee}
                onChange={(e) => update('totalFee', Number(e.target.value))}
                placeholder="0"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>已支付</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={form.paidAmount}
                onChange={(e) => update('paidAmount', Number(e.target.value))}
                placeholder="0"
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>备注</Label>
            <Input
              value={form.remark}
              onChange={(e) => update('remark', e.target.value)}
              placeholder="可选"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={handleSave}
            disabled={
              saving ||
              !form.studentName.trim() ||
              !form.classId ||
              !form.termId ||
              !form.enrollDate
            }
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            添加报名
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Main Page ─── */

export default function EnrollmentPage() {
  const queryClient = useQueryClient()

  /* ── State ── */
  const [activeTab, setActiveTab] = React.useState('leads')
  const [leadStatusFilter, setLeadStatusFilter] = React.useState('')
  const [leadSourceFilter, setLeadSourceFilter] = React.useState('')
  const [enrollClassFilter, setEnrollClassFilter] = React.useState('')
  const [enrollTermFilter, setEnrollTermFilter] = React.useState('')
  const [enrollStatusFilter, setEnrollStatusFilter] = React.useState('')
  const [rosterBusinessLine, setRosterBusinessLine] = React.useState('')
  const [rosterClassFilter, setRosterClassFilter] = React.useState('')
  const [rosterTermFilter, setRosterTermFilter] = React.useState('')
  const [rosterKeyword, setRosterKeyword] = React.useState('')
  const [rosterArrearsOnly, setRosterArrearsOnly] = React.useState(false)
  const [rosterPage, setRosterPage] = React.useState(1)
  const [leadDialogOpen, setLeadDialogOpen] = React.useState(false)
  const [trialDialogOpen, setTrialDialogOpen] = React.useState(false)
  const [enrollDialogOpen, setEnrollDialogOpen] = React.useState(false)

  /* ── Queries ── */
  const { data: termsData } = useQuery({
    queryKey: ['edu-ai-management', 'term'],
    queryFn: async () => {
      const r = await eduTermList<{ list: Term[] }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const terms = React.useMemo(() => termsData?.list ?? [], [termsData])

  const { data: classesData } = useQuery({
    queryKey: ['edu-ai-management', 'class'],
    queryFn: async () => {
      const r = await eduClassList<{ list: EduClass[] }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const classes = React.useMemo(() => classesData?.list ?? [], [classesData])

  const leadQuery = useQuery({
    queryKey: ['edu-ai-management', 'lead', leadStatusFilter, leadSourceFilter],
    queryFn: async () => {
      const r = await eduLeadList<{ list: Lead[] }>({
        status: leadStatusFilter || undefined,
        source: leadSourceFilter || undefined,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const trialQuery = useQuery({
    queryKey: ['edu-ai-management', 'trial-reservation'],
    queryFn: async () => {
      const r = await eduTrialReservationList<{ list: TrialReservation[] }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const enrollQuery = useQuery({
    queryKey: [
      'edu-ai-management',
      'enrollment',
      enrollClassFilter,
      enrollTermFilter,
      enrollStatusFilter,
    ],
    queryFn: async () => {
      const r = await eduEnrollmentList<{ list: EnrollmentRecord[] }>({
        classId: enrollClassFilter || undefined,
        termId: enrollTermFilter || undefined,
        status: enrollStatusFilter || undefined,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const leads = (leadQuery.data?.list ?? []).filter((l) => !l.deletedAt)
  const trials = (trialQuery.data?.list ?? []).filter((t) => !t.deletedAt)
  const enrollments = (enrollQuery.data?.list ?? []).filter((e) => !e.deletedAt)

  const rosterQuery = useQuery({
    queryKey: [
      'edu-ai-management',
      'student-roster',
      rosterBusinessLine,
      rosterClassFilter,
      rosterTermFilter,
      rosterKeyword,
      rosterArrearsOnly,
      rosterPage,
    ],
    queryFn: async () => {
      const r = await eduStudentRoster<{
        list: RosterItem[]
        total: number
        page: number
        totalPages: number
      }>({
        businessLine: rosterBusinessLine || undefined,
        classId: rosterClassFilter || undefined,
        termId: rosterTermFilter || undefined,
        keyword: rosterKeyword || undefined,
        arrearsOnly: rosterArrearsOnly ? '1' : undefined,
        page: rosterPage,
        pageSize: 20,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const roster = rosterQuery.data?.list ?? []
  const rosterTotalPages = rosterQuery.data?.totalPages ?? 1

  /* ── Mutations ── */
  const invalidate = React.useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['edu-ai-management'] })
  }, [queryClient])

  const createLead = useMutation({
    mutationFn: async (data: LeadFormData) => {
      const r = await eduLeadCreate(data)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const updateLeadStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const r = await eduLeadUpdate(id, { status })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const createTrial = useMutation({
    mutationFn: async (data: TrialFormData) => {
      const r = await eduTrialReservationCreate(data)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const updateTrialStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const r = await eduTrialReservationUpdate(id, { status })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const createEnrollment = useMutation({
    mutationFn: async (data: EnrollmentFormData) => {
      const r = await eduEnrollmentCreate(data)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  /* ── Handlers ── */
  const handleAddLead = async (data: LeadFormData) => {
    await createLead.mutateAsync(data)
  }

  const handleNextStatus = async (lead: Lead) => {
    const currentIdx = STATUS_ORDER.indexOf(lead.status)
    if (currentIdx < STATUS_ORDER.length - 1) {
      const nextStatus = STATUS_ORDER[currentIdx + 1]!
      await updateLeadStatus.mutateAsync({ id: lead.id, status: nextStatus })
    }
  }

  const handleAddTrial = async (data: TrialFormData) => {
    await createTrial.mutateAsync(data)
  }

  const handleUpdateTrialStatus = async (id: string, status: string) => {
    await updateTrialStatus.mutateAsync({ id, status })
  }

  const handleAddEnrollment = async (data: EnrollmentFormData) => {
    await createEnrollment.mutateAsync(data)
  }

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,自动带上「教育」返回 chip。
    // 本页无 i18n 命名空间,标题沿用页面既有文案(仅迁移,不新增硬编码中文)。
    <FeaturePageShell
      title="招生管理"
      description="管理线索、试听预约和报名记录"
      icon={UserPlus}
      domain="edu"
    >
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="leads">
            <UserPlus className="mr-1.5 h-4 w-4" />
            线索管理
          </TabsTrigger>
          <TabsTrigger value="trials">
            <Calendar className="mr-1.5 h-4 w-4" />
            试听预约
          </TabsTrigger>
          <TabsTrigger value="enrollments">
            <BookOpen className="mr-1.5 h-4 w-4" />
            报名记录
          </TabsTrigger>
          <TabsTrigger value="roster">
            <Users className="mr-1.5 h-4 w-4" />
            学生名册
          </TabsTrigger>
        </TabsList>

        {/* ════════════════ Tab 1: Leads ════════════════ */}
        <TabsContent value="leads" className="space-y-4">
          <Card>
            <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
              <Select
                value={leadStatusFilter}
                onValueChange={(v) => setLeadStatusFilter(v === 'all' ? '' : v)}
              >
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="全部状态" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部状态</SelectItem>
                  {LEAD_STATUSES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={leadSourceFilter}
                onValueChange={(v) => setLeadSourceFilter(v === 'all' ? '' : v)}
              >
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="全部来源" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部来源</SelectItem>
                  {LEAD_SOURCES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="sm" onClick={() => setLeadDialogOpen(true)}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                添加线索
              </Button>
              {leadQuery.isLoading && (
                <div className="ml-auto flex items-center text-label text-muted-foreground">
                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  加载中...
                </div>
              )}
            </CardContent>
          </Card>

          {leadQuery.error ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.edu-management.enrollment.error' }}
              variant="danger"
              description="加载线索数据失败，请稍后重试"
            />
          ) : leadQuery.isLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                加载线索...
              </CardContent>
            </Card>
          ) : leads.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-body text-muted-foreground">
                暂无线索数据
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
                          线索姓名
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          电话
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          学员
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          年龄
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          来源
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          状态
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          跟进人
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          下次跟进
                        </th>
                        <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                          操作
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {leads.map((lead) => (
                        <tr key={lead.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3 text-label font-medium">{lead.name}</td>
                          <td className="px-4 py-3 text-label text-muted-foreground">
                            {lead.phone}
                          </td>
                          <td className="px-4 py-3 text-label">{lead.studentName}</td>
                          <td className="px-4 py-3 text-label text-muted-foreground">
                            {lead.studentAge}
                          </td>
                          <td className="px-4 py-3 text-label text-muted-foreground">
                            {LEAD_SOURCE_MAP.get(lead.source) ?? lead.source}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant="secondary"
                              className={cn(
                                'text-size-badge text-white',
                                LEAD_STATUS_COLOR_MAP.get(lead.status) ?? 'bg-gray-500',
                              )}
                            >
                              {LEAD_STATUS_MAP.get(lead.status) ?? lead.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-label text-muted-foreground">
                            {lead.follower}
                          </td>
                          <td className="px-4 py-3 text-label text-muted-foreground">
                            {lead.nextFollowUp ?? '-'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {lead.status !== 'enrolled' && lead.status !== 'lost' && (
                              <Button
                                variant="outline"
                                size="xs"
                                className="text-label"
                                onClick={() => handleNextStatus(lead)}
                                disabled={updateLeadStatus.isPending}
                              >
                                <ChevronRight className="mr-1 h-3 w-3" />
                                {LEAD_STATUSES[STATUS_ORDER.indexOf(lead.status) + 1]?.label ??
                                  '推进'}
                              </Button>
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

        {/* ════════════════ Tab 2: Trials ════════════════ */}
        <TabsContent value="trials" className="space-y-4">
          <Card>
            <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
              <Button size="sm" onClick={() => setTrialDialogOpen(true)}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                添加预约
              </Button>
              {trialQuery.isLoading && (
                <div className="ml-auto flex items-center text-label text-muted-foreground">
                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  加载中...
                </div>
              )}
            </CardContent>
          </Card>

          {trialQuery.error ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.edu-management.enrollment.error' }}
              variant="danger"
              description="加载试听预约数据失败，请稍后重试"
            />
          ) : trialQuery.isLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                加载试听预约...
              </CardContent>
            </Card>
          ) : trials.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-body text-muted-foreground">
                暂无试听预约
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
                          学员
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          家长
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          电话
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          试听日期
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          时间
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          科目
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          教师
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          状态
                        </th>
                        <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                          操作
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {trials.map((t) => (
                        <tr key={t.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3 text-label font-medium">{t.studentName}</td>
                          <td className="px-4 py-3 text-label">{t.parentName}</td>
                          <td className="px-4 py-3 text-label text-muted-foreground">
                            {t.parentPhone}
                          </td>
                          <td className="px-4 py-3 text-label">{t.trialDate}</td>
                          <td className="px-4 py-3 text-label text-muted-foreground">
                            {t.trialTime}
                          </td>
                          <td className="px-4 py-3 text-label">{t.subject}</td>
                          <td className="px-4 py-3 text-label text-muted-foreground">
                            {t.teacher}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant="secondary"
                              className={cn(
                                'text-size-badge text-white',
                                TRIAL_STATUS_COLOR_MAP.get(t.status) ?? 'bg-gray-500',
                              )}
                            >
                              {TRIAL_STATUS_MAP.get(t.status) ?? t.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              {t.status === 'pending' && (
                                <Button
                                  variant="outline"
                                  size="xs"
                                  className="text-label text-green-600"
                                  onClick={() => handleUpdateTrialStatus(t.id, 'confirmed')}
                                  disabled={updateTrialStatus.isPending}
                                >
                                  <CheckCircle2 className="mr-1 h-3 w-3" />
                                  确认
                                </Button>
                              )}
                              {t.status === 'confirmed' && (
                                <Button
                                  variant="outline"
                                  size="xs"
                                  className="text-label text-blue-600"
                                  onClick={() => handleUpdateTrialStatus(t.id, 'completed')}
                                  disabled={updateTrialStatus.isPending}
                                >
                                  <CheckCircle2 className="mr-1 h-3 w-3" />
                                  完成
                                </Button>
                              )}
                              {(t.status === 'pending' || t.status === 'confirmed') && (
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  className="text-label text-red-500"
                                  onClick={() => handleUpdateTrialStatus(t.id, 'cancelled')}
                                  disabled={updateTrialStatus.isPending}
                                >
                                  <XCircle className="mr-1 h-3 w-3" />
                                  取消
                                </Button>
                              )}
                            </div>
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

        {/* ════════════════ Tab 3: Enrollments ════════════════ */}
        <TabsContent value="enrollments" className="space-y-4">
          <Card>
            <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
              <Select
                value={enrollClassFilter}
                onValueChange={(v) => setEnrollClassFilter(v === 'all' ? '' : v)}
              >
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="全部班级" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部班级</SelectItem>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={enrollTermFilter}
                onValueChange={(v) => setEnrollTermFilter(v === 'all' ? '' : v)}
              >
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="全部学期" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部学期</SelectItem>
                  {terms.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={enrollStatusFilter}
                onValueChange={(v) => setEnrollStatusFilter(v === 'all' ? '' : v)}
              >
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="全部状态" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部状态</SelectItem>
                  {ENROLLMENT_STATUSES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="sm" onClick={() => setEnrollDialogOpen(true)}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                添加报名
              </Button>
              {enrollQuery.isLoading && (
                <div className="ml-auto flex items-center text-label text-muted-foreground">
                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  加载中...
                </div>
              )}
            </CardContent>
          </Card>

          {enrollQuery.error ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.edu-management.enrollment.error' }}
              variant="danger"
              description="加载报名记录失败，请稍后重试"
            />
          ) : enrollQuery.isLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                加载报名记录...
              </CardContent>
            </Card>
          ) : enrollments.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-body text-muted-foreground">
                暂无报名记录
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
                          学员
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          班级
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          学期
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          报名日期
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          总费用
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          已支付
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          状态
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {enrollments.map((e) => (
                        <tr key={e.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3 text-label font-medium">{e.studentName}</td>
                          <td className="px-4 py-3 text-label">{e.className}</td>
                          <td className="px-4 py-3 text-label text-muted-foreground">
                            {e.termName}
                          </td>
                          <td className="px-4 py-3 text-label">{e.enrollDate}</td>
                          <td className="px-4 py-3 text-label font-medium">
                            {e.totalFee.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-label">{e.paidAmount.toLocaleString()}</td>
                          <td className="px-4 py-3">
                            <Badge
                              variant="secondary"
                              className={cn(
                                'text-size-badge text-white',
                                ENROLLMENT_STATUS_COLOR_MAP.get(e.status) ?? 'bg-gray-500',
                              )}
                            >
                              {ENROLLMENT_STATUS_MAP.get(e.status) ?? e.status}
                            </Badge>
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

        {/* ════════════════ Tab 4: Student Roster ════════════════ */}
        <TabsContent value="roster" className="space-y-4">
          <Card>
            <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
              <Select
                value={rosterBusinessLine || 'all'}
                onValueChange={(v) => {
                  setRosterBusinessLine(v === 'all' ? '' : v)
                  setRosterPage(1)
                }}
              >
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="全部业务线" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部业务线</SelectItem>
                  {BUSINESS_LINES.map((b) => (
                    <SelectItem key={b.value} value={b.value}>
                      {b.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={rosterClassFilter || 'all'}
                onValueChange={(v) => {
                  setRosterClassFilter(v === 'all' ? '' : v)
                  setRosterPage(1)
                }}
              >
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="全部班级" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部班级</SelectItem>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={rosterTermFilter || 'all'}
                onValueChange={(v) => {
                  setRosterTermFilter(v === 'all' ? '' : v)
                  setRosterPage(1)
                }}
              >
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="全部学期" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部学期</SelectItem>
                  {terms.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                placeholder="搜索姓名/电话"
                value={rosterKeyword}
                onChange={(e) => {
                  setRosterKeyword(e.target.value)
                  setRosterPage(1)
                }}
                className="w-40"
              />
              <Button
                size="sm"
                variant={rosterArrearsOnly ? 'default' : 'outline'}
                onClick={() => {
                  setRosterArrearsOnly((v) => !v)
                  setRosterPage(1)
                }}
              >
                仅看欠费
              </Button>
              {rosterQuery.isLoading && (
                <div className="ml-auto flex items-center text-label text-muted-foreground">
                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  加载中...
                </div>
              )}
            </CardContent>
          </Card>

          {rosterQuery.error ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.edu-management.enrollment.error' }}
              variant="danger"
              description="加载学生名册失败，请稍后重试"
            />
          ) : rosterQuery.isLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                加载名册...
              </CardContent>
            </Card>
          ) : roster.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-body text-muted-foreground">
                暂无学生数据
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
                          学员
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          电话
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          业务线
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          班级
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          报名日期
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          总费用
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          已支付
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          欠费
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          状态
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {roster.map((r) => (
                        <tr key={r.enrollmentId} className="hover:bg-muted/30">
                          <td className="px-4 py-3 text-label font-medium">{r.studentName}</td>
                          <td className="px-4 py-3 text-label text-muted-foreground">
                            {r.studentPhone ?? '-'}
                          </td>
                          <td className="px-4 py-3 text-label">
                            {BUSINESS_LINE_MAP.get(r.businessLine) ?? r.businessLine}
                          </td>
                          <td className="px-4 py-3 text-label">{r.className}</td>
                          <td className="px-4 py-3 text-label">{r.enrollDate}</td>
                          <td className="px-4 py-3 text-label">{r.totalFee.toLocaleString()}</td>
                          <td className="px-4 py-3 text-label">{r.paidAmount.toLocaleString()}</td>
                          <td
                            className={cn(
                              'px-4 py-3 text-label font-medium',
                              r.dueAmount > 0 ? 'text-red-600' : 'text-muted-foreground',
                            )}
                          >
                            {r.dueAmount > 0 ? r.dueAmount.toLocaleString() : '-'}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant="secondary"
                              className={cn(
                                'text-size-badge text-white',
                                ENROLLMENT_STATUS_COLOR_MAP.get(r.status) ?? 'bg-gray-500',
                              )}
                            >
                              {ENROLLMENT_STATUS_MAP.get(r.status) ?? r.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between px-4 py-3 text-label text-muted-foreground">
                  <span>共 {rosterQuery.data?.total ?? 0} 条</span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="xs"
                      disabled={rosterPage <= 1}
                      onClick={() => setRosterPage((p) => Math.max(1, p - 1))}
                    >
                      上一页
                    </Button>
                    <span>
                      {rosterPage} / {rosterTotalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="xs"
                      disabled={rosterPage >= rosterTotalPages}
                      onClick={() => setRosterPage((p) => p + 1)}
                    >
                      下一页
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      <LeadDialog open={leadDialogOpen} onOpenChange={setLeadDialogOpen} onSave={handleAddLead} />

      <TrialDialog
        open={trialDialogOpen}
        onOpenChange={setTrialDialogOpen}
        onSave={handleAddTrial}
      />

      <EnrollmentDialog
        open={enrollDialogOpen}
        onOpenChange={setEnrollDialogOpen}
        classes={classes}
        terms={terms}
        onSave={handleAddEnrollment}
      />
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
