// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


'use client'

import * as React from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Plus, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { eduExamScoreCreate, eduExamScoreDelete, eduTermList } from '@ihui/api-client'
import {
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

export interface Term {
  id: string
  name: string
  startDate: string
  endDate: string
  isCurrent: boolean
}

export interface EduClass {
  id: string
  name: string
  grade: string | null
}

export interface EduExamScore {
  id: string
  studentId: string
  classId: string
  subject: string
  examName: string
  score: number
  totalScore: number
  examDate: string
  remark: string | null
  recordedBy: string | null
  createdAt: string
  updatedAt: string
}

export interface ScoreStats {
  avgScore: number
  maxScore: number
  minScore: number
  totalCount: number
  passRate: number
  distribution: Array<{ range: string; count: number }>
}

export interface RankingEntry {
  studentId: string
  totalScore: number
  examCount: number
  rank: number
}

/* ─── API helper ─── */

/* ─── Score Entry Dialog ─── */

export interface ScoreFormData {
  studentId: string
  subject: string
  examName: string
  score: number
  totalScore: number
  examDate: string
  remark: string
}

export function ScoreEntryDialog({
  open,
  onOpenChange,
  students,
  onSave,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  students: Array<{ id: string; name: string }>
  onSave: (data: ScoreFormData) => Promise<void>
}) {
  const t = useTranslations('eduGrades')
  const [form, setForm] = React.useState<ScoreFormData>({
    studentId: '',
    subject: '',
    examName: '',
    score: 0,
    totalScore: 100,
    examDate: new Date().toISOString().split('T')[0]!,
    remark: '',
  })
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    if (open) {
      setForm({
        studentId: students[0]?.id ?? '',
        subject: '',
        examName: '',
        score: 0,
        totalScore: 100,
        examDate: new Date().toISOString().split('T')[0]!,
        remark: '',
      })
    }
  }, [open, students])

  const update = (key: keyof ScoreFormData, value: string | number) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    if (!form.studentId || !form.subject.trim() || !form.examName.trim()) return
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
          <DialogTitle>{t('dialogEntryTitle')}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid gap-1.5">
            <Label>{t('student')}</Label>
            <Select value={form.studentId} onValueChange={(v) => update('studentId', v)}>
              <SelectTrigger>
                <SelectValue placeholder={t('selectStudent')} />
              </SelectTrigger>
              <SelectContent>
                {students.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t('subject')}</Label>
              <Input
                value={form.subject}
                onChange={(e) => update('subject', e.target.value)}
                placeholder={t('subjectExample')}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('examName')}</Label>
              <Input
                value={form.examName}
                onChange={(e) => update('examName', e.target.value)}
                placeholder={t('examNameExample')}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t('score')}</Label>
              <Input
                type="number"
                min={0}
                value={form.score}
                onChange={(e) => update('score', Number(e.target.value))}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('totalScore')}</Label>
              <Input
                type="number"
                min={1}
                value={form.totalScore}
                onChange={(e) => update('totalScore', Number(e.target.value))}
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>{t('examDate')}</Label>
            <Input
              type="date"
              value={form.examDate}
              onChange={(e) => update('examDate', e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('remark')}</Label>
            <Input
              value={form.remark}
              onChange={(e) => update('remark', e.target.value)}
              placeholder={t('remarkOptional')}
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={handleSave}
            disabled={saving || !form.studentId || !form.subject.trim() || !form.examName.trim()}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{t('save')}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Batch Score Entry ─── */

export function BatchScoreEntry({
  students,
  subjects,
  onSave,
}: {
  students: Array<{ id: string; name: string }>
  subjects: string[]
  onSave: (scores: Array<{ studentId: string; subject: string; score: number }>) => Promise<void>
}) {
  const t = useTranslations('eduGrades')
  const [scores, setScores] = React.useState<Record<string, Record<string, string>>>({})
  const [saving, setSaving] = React.useState(false)

  const updateScore = (studentId: string, subject: string, value: string) => {
    setScores((prev) => ({
      ...prev,
      [studentId]: { ...(prev[studentId] ?? {}), [subject]: value },
    }))
  }

  const handleBatchSave = async () => {
    const entries: Array<{ studentId: string; subject: string; score: number }> = []
    for (const student of students) {
      for (const subject of subjects) {
        const val = scores[student.id]?.[subject]
        if (val !== undefined && val !== '') {
          entries.push({ studentId: student.id, subject, score: Number(val) })
        }
      }
    }
    if (entries.length === 0) return
    setSaving(true)
    try {
      await onSave(entries)
      setScores({})
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-md border border-line-container">
        <table className="w-full text-body">
          <thead>
            <tr className="bg-muted/50">
              <th className="px-3 py-2 text-left font-medium">{t('student')}</th>
              {subjects.map((s) => (
                <th key={s} className="px-3 py-2 text-left font-medium">
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {students.map((student) => (
              <tr key={student.id}>
                <td className="px-3 py-2 font-medium">{student.name}</td>
                {subjects.map((subject) => (
                  <td key={subject} className="px-3 py-2">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      className="h-8 w-20"
                      value={scores[student.id]?.[subject] ?? ''}
                      onChange={(e) => updateScore(student.id, subject, e.target.value)}
                      placeholder={t('score')}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button onClick={handleBatchSave} disabled={saving}>
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        <span>{t('batchSave')}</span>
      </Button>
    </div>
  )
}

/* ─── Main Page ─── */
