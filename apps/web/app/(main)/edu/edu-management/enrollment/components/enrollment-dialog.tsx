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
  EduClass,
  Term,
  EnrollmentFormData,
} from '../enrollment-shared'

export function EnrollmentDialog({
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
