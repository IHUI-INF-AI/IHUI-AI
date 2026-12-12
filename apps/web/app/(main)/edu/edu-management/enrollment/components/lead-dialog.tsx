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
  LEAD_SOURCES,
  LeadFormData,
} from '../enrollment-shared'

export function LeadDialog({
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
