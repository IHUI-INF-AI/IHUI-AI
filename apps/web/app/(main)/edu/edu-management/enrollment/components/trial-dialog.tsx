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
import {
  TrialFormData,
} from '../enrollment-shared'

export function TrialDialog({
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
