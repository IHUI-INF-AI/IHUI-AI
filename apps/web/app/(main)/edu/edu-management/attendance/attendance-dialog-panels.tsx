// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 考勤签到与请假弹窗(2026-12-19 页面治理：自 PageClient.tsx 拆出)
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { CheckCircle2, XCircle } from 'lucide-react'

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
import { Alert } from '@/components/feedback'
import {
  backfillBlocked,
  buildCheckInPayload,
  type CheckInPayload,
} from './check-in-contract'

export interface AttendanceRecord {
  id: string
  studentId: string
  classId: string
  date: string
  checkInTime: string | null
  checkOutTime: string | null
  status: string
  checkInMethod: string
  checkOutMethod: string | null
  operatedBy: string | null
  remark: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface LeaveRequest {
  id: string
  studentId: string
  classId: string
  leaveType: string
  startDate: string
  endDate: string
  totalDays: number
  reason: string
  attachment: string | null
  status: string
  approverId: string | null
  approveRemark: string | null
  approveAt: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface AttendanceStats {
  total: number
  attendanceRate: number
  statusBreakdown: Array<{ status: string; count: number }>
  /** 服务端只在带了 period 时才下发该键 ⇒ 类型上必须允许缺省,读取侧统一 ?? [] */
  periodBreakdown?: Array<{ period: string; status: string; count: number }>
}

/* ─── API helper ─── */

/* ─── Constants ─── */

/**
 * 考勤状态码 → eduAttendance 取词键;value 是与后端比对的协议码,不得取词。
 * `early` 这一档自此**真的会出现在列表里**:签退重判是它唯一的写入路径(后端 check-out 已接线
 * judgeStatus),此前它只存在于报表枚举、写不进库 ⇒ 导出给契约测试逐档核对文案与色档。
 * 取词面必须留在本文件:家族 i18n 契约(family-i18n-contract.test.ts 的 eduAttendance.sources)
 * 按"已登记源文件"扫引用,把这张表搬出去会让这批键被判孤儿键。
 */
export const ATTENDANCE_STATUS = [
  { value: 'present', labelKey: 'statusPresent', color: 'bg-green-500' },
  { value: 'late', labelKey: 'statusLate', color: 'bg-yellow-500' },
  { value: 'early', labelKey: 'statusEarly', color: 'bg-orange-500' },
  { value: 'absent', labelKey: 'statusAbsent', color: 'bg-red-500' },
  { value: 'leave', labelKey: 'statusLeave', color: 'bg-blue-500' },
] as const

/** 协议码 → 取词键 */
export const ATTENDANCE_STATUS_KEY_MAP: Map<string, string> = new Map(
  ATTENDANCE_STATUS.map((s) => [s.value, s.labelKey]),
)
/** 协议码 → 徽章底色(词表外的新状态走灰档兜底) */
export const ATTENDANCE_COLOR_MAP: Map<string, string> = new Map(
  ATTENDANCE_STATUS.map((s) => [s.value, s.color]),
)

const LEAVE_TYPES = [
  { value: 'sick', labelKey: 'leaveTypeSick' },
  { value: 'personal', labelKey: 'leaveTypePersonal' },
  { value: 'emergency', labelKey: 'leaveTypeEmergency' },
  { value: 'other', labelKey: 'leaveTypeOther' },
] as const

const LEAVE_TYPE_KEY_MAP: Map<string, string> = new Map(
  LEAVE_TYPES.map((item) => [item.value, item.labelKey]),
)

/** 请假类型码取词:未知码(后端新增值)原样回显,不吞数据。 */
export function formatLeaveTypeLabel(leaveType: string, translate: (key: string) => string): string {
  const key = LEAVE_TYPE_KEY_MAP.get(leaveType)
  return key ? translate(key) : leaveType
}

export const LEAVE_STATUS = [
  { value: 'pending', labelKey: 'leaveStatusPending', color: 'bg-yellow-500' },
  { value: 'approved', labelKey: 'leaveStatusApproved', color: 'bg-green-500' },
  { value: 'rejected', labelKey: 'leaveStatusRejected', color: 'bg-red-500' },
  { value: 'cancelled', labelKey: 'leaveStatusCancelled', color: 'bg-gray-500' },
] as const

export const LEAVE_STATUS_KEY_MAP: Map<string, string> = new Map(
  LEAVE_STATUS.map((s) => [s.value, s.labelKey]),
)
export const LEAVE_STATUS_COLOR_MAP: Map<string, string> = new Map(
  LEAVE_STATUS.map((s) => [s.value, s.color]),
)

/**
 * 签到方式码 → eduAttendance 取词键;对象 key 是后端 checkInMethod 协议字面值。
 * 同样必须留在已登记源文件内(见上:家族 i18n 契约按文件面扫引用)。
 */
export const CHECK_IN_METHOD_KEYS: Record<string, string> = {
  manual: 'methodManual',
  face: 'methodFace',
  qrcode: 'methodQrcode',
  self: 'methodSelf',
}

/** 统计周期 → eduAttendance 取词键;对象 key 是 statsPeriod 协议字面值 */
export const STATS_PERIOD_KEYS: Record<'daily' | 'weekly' | 'monthly', string> = {
  daily: 'periodDaily',
  weekly: 'periodWeekly',
  monthly: 'periodMonthly',
}

/* ─── Check-in Dialog ─── */

/**
 * 代签表单态:没有 status(状态一律服务端按该班规则 + judgeStatus 现算,见 ./check-in-contract),
 * hm 是「该日内时刻」输入 —— 当日可留空(服务器落 now),回填非当日必填。
 */
interface CheckInFormState {
  studentId: string
  classId: string
  date: string
  /** 签到时刻 HH:mm;'' = 未填(仅当日合法,由服务器落 now) */
  hm: string
  checkInMethod: string
  remark: string
}

/** 导出只为给契约测试真渲染(取词面必须留在本文件,不得搬去新文件 ⇒ 见 ./check-in-contract 头注) */
export function CheckInDialog({
  open,
  onOpenChange,
  classId,
  defaultDate,
  today,
  onSave,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  classId: string
  defaultDate: string
  /** 上海业务日(与后端同日校验同口径),由页面单点算一次 */
  today: string
  onSave: (data: CheckInPayload) => Promise<void>
}) {
  const t = useTranslations('eduAttendance')
  const [form, setForm] = React.useState<CheckInFormState>({
    studentId: '',
    classId,
    date: defaultDate,
    hm: '',
    checkInMethod: 'manual',
    remark: '',
  })
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    if (open) {
      setForm((prev) => ({
        ...prev,
        classId,
        date: defaultDate,
        // 每次开弹窗都回到「未填时刻 = 当日由服务器落 now」,不沿用上一次回填用的时刻
        hm: '',
      }))
    }
  }, [open, classId, defaultDate])

  const update = (key: keyof CheckInFormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  /** 回填非当日却没给该日内时刻 ⇒ 当场拒发请求(不给后端吃 400),并把原因显示出来 */
  const momentMissing = backfillBlocked(form.date, today, form.hm)
  const payload = buildCheckInPayload({
    studentId: form.studentId.trim(),
    classId: form.classId,
    date: form.date,
    hm: form.hm,
    today,
    checkInMethod: form.checkInMethod,
    remark: form.remark,
  })
  const canSubmit = payload !== null && form.studentId.trim().length > 0

  const handleSave = async () => {
    if (!payload || !canSubmit || saving) return
    setSaving(true)
    try {
      await onSave(payload)
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('checkIn')}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid gap-1.5">
            <Label>{t('studentId')}</Label>
            <Input
              value={form.studentId}
              onChange={(e) => update('studentId', e.target.value)}
              placeholder={t('studentIdPlaceholder')}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t('date')}</Label>
              <Input
                type="date"
                value={form.date}
                onChange={(e) => update('date', e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('checkInAt')}</Label>
              <Input type="time" value={form.hm} onChange={(e) => update('hm', e.target.value)} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>{t('checkInMethod')}</Label>
            <Select value={form.checkInMethod} onValueChange={(v) => update('checkInMethod', v)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(CHECK_IN_METHOD_KEYS).map(([key, labelKey]) => (
                  <SelectItem key={key} value={key}>
                    {t(labelKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>{t('remark')}</Label>
            <Input
              value={form.remark}
              onChange={(e) => update('remark', e.target.value)}
              placeholder={t('remarkPlaceholder')}
            />
          </div>
          {momentMissing ? <Alert variant="warning" description={t('backfillNeedsTime')} /> : null}
        </div>
        <DialogFooter>
          <Button onClick={handleSave} disabled={saving || !canSubmit}>
            {saving ? <Loading iconOnly size="md" className="h-4 w-4" /> : null}
            <span>{t('confirmCheckIn')}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Leave Request Dialog ─── */

export interface LeaveFormData {
  studentId: string
  classId: string
  leaveType: string
  startDate: string
  endDate: string
  totalDays: number
  reason: string
  attachment: string
}

export function LeaveDialog({
  open,
  onOpenChange,
  classId,
  onSave,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  classId: string
  onSave: (data: LeaveFormData) => Promise<void>
}) {
  const t = useTranslations('eduAttendance')
  const [form, setForm] = React.useState<LeaveFormData>({
    studentId: '',
    classId,
    leaveType: 'sick',
    startDate: '',
    endDate: '',
    totalDays: 1,
    reason: '',
    attachment: '',
  })
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    if (open) {
      setForm((prev) => ({
        ...prev,
        classId,
      }))
    }
  }, [open, classId])

  const update = (key: keyof LeaveFormData, value: string | number) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  React.useEffect(() => {
    if (form.startDate && form.endDate) {
      const start = new Date(form.startDate)
      const end = new Date(form.endDate)
      const diff = Math.max(
        1,
        Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1,
      )
      update('totalDays', diff)
    }
  }, [form.startDate, form.endDate])

  const handleSave = async () => {
    if (!form.studentId.trim() || !form.reason.trim() || !form.startDate || !form.endDate) return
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
          <DialogTitle>{t('leaveDialogTitle')}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid gap-1.5">
            <Label>{t('studentId')}</Label>
            <Input
              value={form.studentId}
              onChange={(e) => update('studentId', e.target.value)}
              placeholder={t('studentIdPlaceholder')}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('leaveType')}</Label>
            <Select value={form.leaveType} onValueChange={(v) => update('leaveType', v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LEAVE_TYPES.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {t(item.labelKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t('startDate')}</Label>
              <Input
                type="date"
                value={form.startDate}
                onChange={(e) => update('startDate', e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('endDate')}</Label>
              <Input
                type="date"
                value={form.endDate}
                onChange={(e) => update('endDate', e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>{t('leaveDays')}</Label>
            <Input type="number" value={form.totalDays} readOnly className="bg-muted" />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('leaveReason')}</Label>
            <Input
              value={form.reason}
              onChange={(e) => update('reason', e.target.value)}
              placeholder={t('leaveReasonPlaceholder')}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('attachment')}</Label>
            <Input
              value={form.attachment}
              onChange={(e) => update('attachment', e.target.value)}
              placeholder={t('attachmentPlaceholder')}
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={handleSave}
            disabled={
              saving ||
              !form.studentId.trim() ||
              !form.reason.trim() ||
              !form.startDate ||
              !form.endDate
            }
          >
            {saving ? <Loading iconOnly size="md" className="h-4 w-4" /> : null}
            {t('submitApplication')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Approve Dialog ─── */

export function ApproveDialog({
  open,
  onOpenChange,
  leave,
  onApprove,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  leave: LeaveRequest | null
  onApprove: (id: string, status: 'approved' | 'rejected', remark: string) => Promise<void>
}) {
  const t = useTranslations('eduAttendance')
  const [remark, setRemark] = React.useState('')
  const [processing, setProcessing] = React.useState(false)

  React.useEffect(() => {
    if (open) setRemark('')
  }, [open])

  const handleAction = async (status: 'approved' | 'rejected') => {
    if (!leave) return
    setProcessing(true)
    try {
      await onApprove(leave.id, status, remark)
      onOpenChange(false)
    } finally {
      setProcessing(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('approveDialogTitle')}</DialogTitle>
        </DialogHeader>
        {leave && (
          <div className="space-y-3 py-2">
            <div className="rounded-md p-3 text-body space-y-1">
              <p>
                <span className="text-muted-foreground">{t('typeLabel')}</span>
                {formatLeaveTypeLabel(leave.leaveType, t)}
              </p>
              <p>
                <span className="text-muted-foreground">{t('dateLabel')}</span>
                {t('dateRangeDays', {
                  start: leave.startDate,
                  end: leave.endDate,
                  days: leave.totalDays,
                })}
              </p>
              <p>
                <span className="text-muted-foreground">{t('reasonLabel')}</span>
                {leave.reason}
              </p>
            </div>
            <div className="grid gap-1.5">
              <Label>{t('approveRemark')}</Label>
              <Input
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder={t('approveRemarkPlaceholder')}
              />
            </div>
          </div>
        )}
        <DialogFooter className="gap-2">
          <Button
            variant="destructive"
            onClick={() => handleAction('rejected')}
            disabled={processing}
          >
            {processing ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <XCircle className="mr-1 h-4 w-4" />
            )}
            {t('reject')}
          </Button>
          <Button variant="default" onClick={() => handleAction('approved')} disabled={processing}>
            {processing ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <CheckCircle2 className="mr-1 h-4 w-4" />
            )}
            {t('approve')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Main Page ─── */
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠