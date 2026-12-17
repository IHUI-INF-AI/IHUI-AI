// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  Plus,
  Loader2,
  School,
  Users,
  ArrowUp,
  ArrowDown,
  Minus,
  TrendingUp,
  Download,
  Camera,
  AlertCircle,
  BarChart3,
  BookOpen,
  Trophy,
} from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import Link from 'next/link'

import { cn } from '@/lib/utils'
import {
  eduClassList,
  eduExamScoreCreate,
  eduExamScoreDelete,
  eduExamScoreList,
  eduExamScoreRanking,
  eduExamScoreSnapshot,
  eduExamScoreStats,
  eduTermList,
} from '@ihui/api-client'
import { rankBadgeText } from '@ihui/shared'
import { neutralizeFormulaCell } from '@/lib/export-utils'
import { FeaturePageShell } from '@/components/layout'
import { useConfirm } from '@/hooks/use-confirm'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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

interface EduExamScore {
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

interface ScoreStats {
  avgScore: number
  maxScore: number
  minScore: number
  totalCount: number
  passRate: number
  distribution: Array<{ range: string; count: number }>
}

interface RankingEntry {
  studentId: string
  totalScore: number
  examCount: number
  rank: number
}

/* ─── API helper ─── */

/* ─── Score Entry Dialog ─── */

interface ScoreFormData {
  studentId: string
  subject: string
  examName: string
  score: number
  totalScore: number
  examDate: string
  remark: string
}

function ScoreEntryDialog({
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

function BatchScoreEntry({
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
      <div className="overflow-x-auto rounded-md border border-stroke-default">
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

export default function GradesPage() {
  const queryClient = useQueryClient()
  const t = useTranslations('eduGrades')
  const { confirm, ConfirmDialogRenderer } = useConfirm()

  /* ── State ── */
  const [selectedTermId, setSelectedTermId] = React.useState('')
  const [selectedClassId, setSelectedClassId] = React.useState('')
  const [selectedSubject, setSelectedSubject] = React.useState('')
  const [selectedExamName, setSelectedExamName] = React.useState('')
  const [activeTab, setActiveTab] = React.useState<'entry' | 'list' | 'ranking' | 'stats'>('entry')
  const [scoreEntryOpen, setScoreEntryOpen] = React.useState(false)

  /* Filter state for score list */
  const [filterSubject, setFilterSubject] = React.useState('')
  const [filterExamName, setFilterExamName] = React.useState('')
  const [sortField, setSortField] = React.useState<'score' | 'examDate'>('examDate')
  const [sortDir, setSortDir] = React.useState<'asc' | 'desc'>('desc')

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

  React.useEffect(() => {
    if (classes.length > 0 && !selectedClassId) {
      setSelectedClassId(classes[0]!.id)
    }
  }, [classes, selectedClassId])

  const { data: scoresData, isLoading: scoresLoading } = useQuery({
    queryKey: ['edu-ai-management', 'exam-score', selectedClassId, filterSubject, filterExamName],
    queryFn: async () => {
      const r = await eduExamScoreList<{ list: EduExamScore[] }>({
        classId: selectedClassId || undefined,
        subject: filterSubject || undefined,
        examName: filterExamName || undefined,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: !!selectedClassId,
  })
  const scores = React.useMemo(() => scoresData?.list ?? [], [scoresData])

  const { data: statsData } = useQuery({
    queryKey: ['edu-ai-management', 'exam-score', 'stats', selectedClassId],
    queryFn: async () => {
      const r = await eduExamScoreStats<ScoreStats>({
        classId: selectedClassId || undefined,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: !!selectedClassId,
  })

  const { data: rankingData } = useQuery({
    queryKey: ['edu-ai-management', 'exam-score', 'ranking', selectedClassId, selectedExamName],
    queryFn: async () => {
      const r = await eduExamScoreRanking<{
        ranking: RankingEntry[]
        totalStudents: number
      }>({
        classId: selectedClassId || undefined,
        examName: selectedExamName || undefined,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: !!selectedClassId && !!selectedExamName,
  })

  /* ── Derived ── */
  const subjects = React.useMemo(() => {
    const set = new Set(scores.map((s) => s.subject))
    return Array.from(set).sort()
  }, [scores])

  const examNames = React.useMemo(() => {
    const set = new Set(scores.map((s) => s.examName))
    return Array.from(set).sort()
  }, [scores])

  // Determine rank change by comparing with scores
  const rankWithChange = React.useMemo(() => {
    if (!rankingData?.ranking) return []
    return rankingData.ranking.map((r) => ({
      ...r,
      change: 0 as number, // No previous snapshot to compare in this simple version
    }))
  }, [rankingData])

  /* ── Mutations ── */
  const invalidate = React.useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['edu-ai-management'] })
  }, [queryClient])

  const createScore = useMutation({
    mutationFn: async (data: ScoreFormData) => {
      const r = await eduExamScoreCreate(data)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const batchCreateScores = useMutation({
    mutationFn: (entries: Array<{ studentId: string; subject: string; score: number }>) =>
      Promise.all(
        entries.map(async (e) => {
          const r = await eduExamScoreCreate({
            ...e,
            classId: selectedClassId,
            examName: selectedExamName,
            examDate: new Date().toISOString().split('T')[0]!,
          })
          if (!r.success) throw new Error(r.error)
          return r.data
        }),
      ),
    onSuccess: invalidate,
  })

  const deleteScore = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduExamScoreDelete(id)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const createSnapshot = useMutation({
    mutationFn: async () => {
      const r = await eduExamScoreSnapshot({ classId: selectedClassId, examName: selectedExamName })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  /* ── Handlers ── */
  const handleExportCSV = () => {
    const headers = [
      t('studentId'),
      t('subject'),
      t('examName'),
      t('score'),
      t('totalScore'),
      t('date'),
    ]
    const rows = scores.map((s) => [
      s.studentId,
      s.subject,
      s.examName,
      s.score,
      s.totalScore,
      s.examDate,
    ])
    // G-815997:subject/examName 可携不可信文本,逐格过唯一出口中和(分数等数字原样直通)
    const csv = [headers, ...rows].map((r) => r.map(neutralizeFormulaCell).join(',')).join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = t('csvFileName', { date: new Date().toISOString().split('T')[0] ?? '' })
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleDeleteScore = async (id: string) => {
    if (await confirm({ title: t('confirmDeleteScore'), variant: 'destructive' })) {
      await deleteScore.mutateAsync(id)
    }
  }

  /* ── Sorted scores ── */
  const sortedScores = React.useMemo(() => {
    return [...scores].sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1
      if (sortField === 'score') return (a.score - b.score) * mul
      return a.examDate.localeCompare(b.examDate) * mul
    })
  }, [scores, sortField, sortDir])

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir('desc')
    }
  }

  /* ── Tabs ── */
  const tabs = [
    { key: 'entry' as const, label: t('tabEntry'), icon: Plus },
    { key: 'list' as const, label: t('tabList'), icon: BookOpen },
    { key: 'ranking' as const, label: t('ranking'), icon: Trophy },
    { key: 'stats' as const, label: t('tabStats'), icon: BarChart3 },
  ]

  return (
    <FeaturePageShell
      title={t('pageTitle')}
      description={t('pageSubtitle')}
      icon={BarChart3}
      domain="edu"
    >
      {/* Class/Subject Selector */}
      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
          <div className="flex items-center gap-2">
            <School className="h-4 w-4 text-muted-foreground" />
            <Select
              value={selectedTermId}
              onValueChange={(v) => {
                setSelectedTermId(v)
                setSelectedClassId('')
              }}
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder={t('selectTerm')} />
              </SelectTrigger>
              <SelectContent>
                {terms.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    {term.name}
                    {term.isCurrent ? t('currentTermTag') : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" />
            <Select
              value={selectedClassId}
              onValueChange={(v) => {
                setSelectedClassId(v)
                setSelectedSubject('')
                setSelectedExamName('')
              }}
              disabled={!selectedTermId || classes.length === 0}
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder={t('selectClass')} />
              </SelectTrigger>
              <SelectContent>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                    {c.grade ? ` (${c.grade})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Tab Navigation */}
      <div className="flex gap-1 rounded-md border border-stroke-default p-0.5">
        {tabs.map((tab) => {
          const Icon = tab.icon
          return (
            <Button
              key={tab.key}
              variant={activeTab === tab.key ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveTab(tab.key)}
            >
              <Icon className="mr-1 h-3.5 w-3.5" />
              {tab.label}
            </Button>
          )
        })}
      </div>

      {/* Section 1: Score Entry */}
      {activeTab === 'entry' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-body font-medium">{t('tabEntry')}</CardTitle>
            <div className="flex items-center gap-2">
              <Input
                className="h-8 w-36"
                placeholder={t('examName')}
                value={selectedExamName}
                onChange={(e) => setSelectedExamName(e.target.value)}
              />
              <Input
                className="h-8 w-36"
                placeholder={t('subjectsInputPlaceholder')}
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
              />
              <Button size="sm" onClick={() => setScoreEntryOpen(true)} disabled={!selectedClassId}>
                <Plus className="h-3.5 w-3.5" />
                <span>{t('singleEntry')}</span>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {!selectedClassId ? (
              <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                <AlertCircle className="mb-2 h-8 w-8" />
                <p className="text-body">{t('selectClassFirst')}</p>
              </div>
            ) : selectedExamName && selectedSubject ? (
              <BatchScoreEntry
                students={[]}
                subjects={selectedSubject
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)}
                onSave={async (entries) => {
                  await batchCreateScores.mutateAsync(entries)
                }}
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                <AlertCircle className="mb-2 h-8 w-8" />
                <p className="text-body">{t('enterExamAndSubjects')}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Section 2: Score List */}
      {activeTab === 'list' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-body font-medium">{t('tabList')}</CardTitle>
            <div className="flex items-center gap-2">
              <Select value={filterSubject} onValueChange={setFilterSubject}>
                <SelectTrigger className="h-8 w-32">
                  <SelectValue placeholder={t('allSubjects')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('allSubjects')}</SelectItem>
                  {subjects.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterExamName} onValueChange={setFilterExamName}>
                <SelectTrigger className="h-8 w-32">
                  <SelectValue placeholder={t('allExams')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('allExams')}</SelectItem>
                  {examNames.map((n) => (
                    <SelectItem key={n} value={n}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportCSV}
                disabled={scores.length === 0}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t('exportCsv')}</span>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {scoresLoading ? (
              <div className="flex items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                <span>{t('loading')}</span>
              </div>
            ) : sortedScores.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <AlertCircle className="mb-2 h-8 w-8" />
                <p className="text-body">{t('emptyScores')}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-body">
                  <thead>
                    <tr className="bg-muted/50">
                      <th className="px-3 py-2 text-left font-medium">{t('student')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('subject')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('examName')}</th>
                      <th
                        className="cursor-pointer px-3 py-2 text-left font-medium hover:text-foreground"
                        onClick={() => toggleSort('score')}
                      >
                        {t('score')} {sortField === 'score' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                      </th>
                      <th className="px-3 py-2 text-left font-medium">{t('totalScore')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('percentage')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('ranking')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('date')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedScores.map((s, i) => {
                      const pct = Math.round((s.score / s.totalScore) * 100)
                      return (
                        <tr key={s.id} className="hover:bg-muted/30">
                          <td className="px-3 py-2">
                            <Link
                              href={`/edu/edu-management/grades/trend/${s.studentId}`}
                              className="font-medium hover:text-primary"
                            >
                              {s.studentId.slice(0, 8)}
                            </Link>
                          </td>
                          <td className="px-3 py-2">{s.subject}</td>
                          <td className="px-3 py-2">{s.examName}</td>
                          <td className="px-3 py-2 font-medium">{s.score}</td>
                          <td className="px-3 py-2 text-muted-foreground">{s.totalScore}</td>
                          <td className="px-3 py-2">
                            <span className={cn(pct >= 60 ? 'text-green-600' : 'text-red-600')}>
                              {pct}%
                            </span>
                          </td>
                          <td className="px-3 py-2 text-muted-foreground">
                            {rankBadgeText(i + 1)}
                          </td>
                          <td className="px-3 py-2 text-muted-foreground">{s.examDate}</td>
                          <td className="px-3 py-2">
                            <Button
                              variant="ghost"
                              size="xs"
                              className="text-red-500 hover:text-red-600"
                              onClick={() => handleDeleteScore(s.id)}
                            >
                              <span>{t('delete')}</span>
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Section 3: Ranking */}
      {activeTab === 'ranking' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-body font-medium">{t('classRanking')}</CardTitle>
            <div className="flex items-center gap-2">
              <Select value={selectedExamName} onValueChange={setSelectedExamName}>
                <SelectTrigger className="h-8 w-36">
                  <SelectValue placeholder={t('selectExam')} />
                </SelectTrigger>
                <SelectContent>
                  {examNames.map((n) => (
                    <SelectItem key={n} value={n}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="sm"
                onClick={() => createSnapshot.mutateAsync()}
                disabled={!selectedExamName || createSnapshot.isPending}
              >
                <Camera className="h-3.5 w-3.5" />
                <span>{t('takeSnapshot')}</span>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {!selectedExamName ? (
              <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                <AlertCircle className="mb-2 h-8 w-8" />
                <p className="text-body">{t('selectExamForRanking')}</p>
              </div>
            ) : !rankingData ? (
              <div className="flex items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                <span>{t('loadingRanking')}</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-body">
                  <thead>
                    <tr className="bg-muted/50">
                      <th className="px-3 py-2 text-left font-medium">{t('ranking')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('student')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('totalScore')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('examCount')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('change')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankWithChange.map((r) => (
                      <tr key={r.studentId} className="hover:bg-muted/30">
                        <td className="px-3 py-2">
                          <span
                            className={cn(
                              'inline-flex h-6 w-6 items-center justify-center rounded-md text-label font-medium',
                              r.rank <= 3
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-muted text-muted-foreground',
                            )}
                          >
                            {r.rank}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-medium">
                          <Link
                            href={`/edu/edu-management/grades/trend/${r.studentId}`}
                            className="hover:text-primary"
                          >
                            {r.studentId.slice(0, 8)}
                          </Link>
                        </td>
                        <td className="px-3 py-2 font-medium">{r.totalScore}</td>
                        <td className="px-3 py-2 text-muted-foreground">{r.examCount}</td>
                        <td className="px-3 py-2">
                          {r.change === 0 ? (
                            <Minus className="h-4 w-4 text-muted-foreground" />
                          ) : r.change > 0 ? (
                            <span className="flex items-center gap-1 text-green-600">
                              <ArrowUp className="h-4 w-4" />+{r.change}
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-red-600">
                              <ArrowDown className="h-4 w-4" />
                              {r.change}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Section 4: Statistics */}
      {activeTab === 'stats' && (
        <div className="space-y-4">
          {/* Stats Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="min-[640px]:p-3 p-3">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                  <span className="text-label text-muted-foreground">{t('avgScore')}</span>
                </div>
                <p className="mt-1 text-display font-bold">{statsData?.avgScore ?? '-'}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="min-[640px]:p-3 p-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                  <span className="text-label text-muted-foreground">{t('maxScore')}</span>
                </div>
                <p className="mt-1 text-display font-bold text-green-600">
                  {statsData?.maxScore ?? '-'}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="min-[640px]:p-3 p-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                  <span className="text-label text-muted-foreground">{t('minScore')}</span>
                </div>
                <p className="mt-1 text-display font-bold text-red-600">
                  {statsData?.minScore ?? '-'}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="min-[640px]:p-3 p-3">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-muted-foreground" />
                  <span className="text-label text-muted-foreground">{t('passRate')}</span>
                </div>
                <p className="mt-1 text-display font-bold">{statsData?.passRate ?? '-'}%</p>
              </CardContent>
            </Card>
          </div>

          {/* Score Distribution */}
          <Card>
            <CardHeader>
              <CardTitle className="text-body font-medium">{t('scoreDistribution')}</CardTitle>
            </CardHeader>
            <CardContent>
              {statsData?.distribution && statsData.distribution.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={statsData.distribution}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-stroke-default" />
                      <XAxis dataKey="range" className="text-label" />
                      <YAxis className="text-label" allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="count" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="empty-state-center">
                  <p className="text-body">{t('emptyStats')}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Top/Bottom 5 */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-body font-medium">{t('top5')}</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {rankWithChange.slice(0, 5).map((r) => (
                  <div
                    key={r.studentId}
                    className="flex items-center justify-between px-4 py-2 text-body"
                  >
                    <span className="font-medium">
                      {rankBadgeText(r.rank)} {r.studentId.slice(0, 8)}
                    </span>
                    <span className="text-muted-foreground">
                      {t('scoreWithUnit', { score: r.totalScore })}
                    </span>
                  </div>
                ))}
                {rankWithChange.length === 0 && (
                  <p className="px-4 py-4 text-center text-body text-muted-foreground">
                    {t('emptyData')}
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-body font-medium">{t('bottom5')}</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {rankWithChange
                  .slice(-5)
                  .reverse()
                  .map((r) => (
                    <div
                      key={r.studentId}
                      className="flex items-center justify-between px-4 py-2 text-body"
                    >
                      <span className="font-medium">
                        {rankBadgeText(r.rank)} {r.studentId.slice(0, 8)}
                      </span>
                      <span className="text-muted-foreground">
                        {t('scoreWithUnit', { score: r.totalScore })}
                      </span>
                    </div>
                  ))}
                {rankWithChange.length === 0 && (
                  <p className="px-4 py-4 text-center text-body text-muted-foreground">
                    {t('emptyData')}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Score Entry Dialog */}
      <ScoreEntryDialog
        open={scoreEntryOpen}
        onOpenChange={setScoreEntryOpen}
        students={[]}
        onSave={async (data) => {
          await createScore.mutateAsync(data)
        }}
      />

      <ConfirmDialogRenderer />
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
