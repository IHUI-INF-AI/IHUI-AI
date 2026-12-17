// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  BarChart3,
  Users,
  BookOpen,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import { fetchApi } from '@/lib/api'
import {
  eduClassList,
  eduHomeworkSubmissionGrade,
  eduHomeworkSubmissionList,
  eduHomeworkSubmissionStats,
  eduTermList,
} from '@ihui/api-client'
import { TruncatedText } from '@/components/common'
import { FeaturePageShell } from '@/components/layout'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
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
  Badge,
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

interface HomeworkSubmission {
  id: string
  studentId: string
  studentName: string
  classId: string
  content: string
  status: 'submitted' | 'graded' | 'late' | 'resubmit'
  score: number | null
  comment: string | null
  submittedAt: string
  gradedAt: string | null
  gradedBy: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

interface HomeworkStats {
  totalSubmissions: number
  gradedCount: number
  averageScore: number
  completionRate: number
}

/* ─── API helper ─── */

/* ─── Constants ─── */

/** 提交状态码 → eduHomework 取词键;value 是与后端协议字面匹配的码,不得取词 */
const SUBMISSION_STATUS = [
  { value: 'submitted', labelKey: 'statusSubmitted', color: 'bg-blue-500 text-white' },
  { value: 'graded', labelKey: 'statusGraded', color: 'bg-green-500 text-white' },
  { value: 'late', labelKey: 'statusLate', color: 'bg-orange-500 text-white' },
  { value: 'resubmit', labelKey: 'statusResubmit', color: 'bg-purple-500 text-white' },
] as const

const SUBMISSION_STATUS_KEY_MAP = new Map(SUBMISSION_STATUS.map((s) => [s.value, s.labelKey]))
const SUBMISSION_COLOR_MAP = new Map(SUBMISSION_STATUS.map((s) => [s.value, s.color]))

/* ─── AI Grade Dialog ─── */

interface AiMarkingPreview {
  score: number
  comment: string
  strengths: string[]
  weaknesses: string[]
  suggestions: string[]
}

function asStringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
}

/**
 * AI 批改对话框(2026-12-10 替换手工评分)。
 *
 * 机主定档:「不要手工批改」—— 打开即由 AI 评阅这份提交(完成度/正确性/表达),
 * 老师只做「采纳并保存」或「重新批改」,分数与评语不再由人手填。
 * 写回落库仍走原 PUT /homework-submission/:id/grade(数据结构零变化)。
 */
function GradeDialog({
  open,
  onOpenChange,
  submission,
  onSave,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  submission: HomeworkSubmission | null
  onSave: (id: string, score: number, comment: string) => Promise<void>
}) {
  const t = useTranslations('eduHomework')
  const [result, setResult] = React.useState<AiMarkingPreview | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const submissionId = submission?.id ?? ''
  const content = submission?.content ?? ''

  const runAi = React.useCallback(async () => {
    if (!submissionId || !content.trim()) return
    setLoading(true)
    setError(null)
    try {
      const r = await fetchApi<AiMarkingPreview>('/api/ai-marking/grade', {
        method: 'POST',
        body: JSON.stringify({
          question: '请以任课老师视角评阅这份学生作业,判断完成度、正确性与表达质量。',
          studentAnswer: content,
          subject: undefined,
          maxScore: 100,
        }),
      })
      if (!r.success) throw new Error(r.error)
      const raw = r.data as unknown as Record<string, unknown>
      if (typeof raw['error'] === 'string' && raw['error']) throw new Error(raw['error'])
      setResult({
        score: typeof raw['score'] === 'number' ? raw['score'] : 0,
        comment: typeof raw['comment'] === 'string' ? raw['comment'] : '',
        strengths: asStringList(raw['strengths']),
        weaknesses: asStringList(raw['weaknesses']),
        suggestions: asStringList(raw['suggestions']),
      })
    } catch (e) {
      setError((e as Error).message)
      setResult(null)
    } finally {
      setLoading(false)
    }
  }, [submissionId, content])

  React.useEffect(() => {
    if (!open || !submissionId) return
    setResult(null)
    setError(null)
    void runAi()
  }, [open, submissionId, runAi])

  const handleSave = async () => {
    if (!submission || !result) return
    setSaving(true)
    try {
      await onSave(submission.id, result.score, result.comment)
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('gradeDialogTitle')}</DialogTitle>
        </DialogHeader>
        {submission && (
          <div className="space-y-3 py-2">
            <div className="space-y-1 rounded-md border border-stroke-default p-3 text-body">
              <p>
                <span className="text-muted-foreground">{t('studentLabel')}</span>
                {submission.studentName}
              </p>
              <p className="whitespace-pre-wrap">
                <span className="text-muted-foreground">{t('contentLabel')}</span>
                {submission.content}
              </p>
              <p>
                <span className="text-muted-foreground">{t('submittedAtLabel')}</span>
                {new Date(submission.submittedAt).toLocaleString('zh-CN')}
              </p>
            </div>

            <p className="text-label text-muted-foreground">{t('aiHint')}</p>

            {loading ? (
              <div className="flex items-center gap-2 rounded-md border border-stroke-default border-dashed p-3 text-body text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('aiGrading')}
              </div>
            ) : error ? (
              <div className="rounded-md border border-stroke-default border-dashed p-3 text-body text-rose-600">
                {error}
              </div>
            ) : result ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3 rounded-md border border-stroke-default p-3">
                  <span className="text-label text-muted-foreground">{t('score')}</span>
                  <span className="text-display font-bold tabular-nums">{result.score}</span>
                  <span className="text-label text-muted-foreground">/ 100</span>
                </div>
                <div className="space-y-1">
                  <p className="text-label text-muted-foreground">{t('comment')}</p>
                  <p className="whitespace-pre-wrap text-body">
                    {result.comment || t('aiNoComment')}
                  </p>
                </div>
                {result.strengths.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-label text-muted-foreground">{t('aiStrengths')}</p>
                    <ul className="list-disc space-y-1 pl-5 text-body">
                      {result.strengths.map((s, i) => (
                        <li key={`s-${i}`}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {result.weaknesses.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-label text-muted-foreground">{t('aiWeaknesses')}</p>
                    <ul className="list-disc space-y-1 pl-5 text-body">
                      {result.weaknesses.map((s, i) => (
                        <li key={`w-${i}`}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {result.suggestions.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-label text-muted-foreground">{t('aiSuggestions')}</p>
                    <ul className="list-disc space-y-1 pl-5 text-body">
                      {result.suggestions.map((s, i) => (
                        <li key={`g-${i}`}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => void runAi()} disabled={loading || saving}>
            {t('aiReGrade')}
          </Button>
          <Button onClick={handleSave} disabled={!result || saving || loading}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {t('aiAdopt')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Main Page ─── */

export default function HomeworkPage() {
  const t = useTranslations('eduHomework')
  const queryClient = useQueryClient()

  /* ── State ── */
  const [selectedTermId, setSelectedTermId] = React.useState('')
  const [selectedClassId, setSelectedClassId] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState('')
  const [gradeOpen, setGradeOpen] = React.useState(false)
  const [gradingSubmission, setGradingSubmission] = React.useState<HomeworkSubmission | null>(null)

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

  const { data: statsData, isLoading: statsLoading } = useQuery({
    queryKey: ['edu-ai-management', 'homework-submission', 'stats', selectedClassId],
    queryFn: async () => {
      const r = await eduHomeworkSubmissionStats<HomeworkStats>({ classId: selectedClassId })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: !!selectedClassId,
  })

  const { data: submissionsData, isLoading: submissionsLoading } = useQuery({
    queryKey: ['edu-ai-management', 'homework-submission', selectedClassId, statusFilter],
    queryFn: async () => {
      const r = await eduHomeworkSubmissionList<{ list: HomeworkSubmission[] }>({
        classId: selectedClassId,
        status: statusFilter || undefined,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: !!selectedClassId,
  })
  const submissions = (submissionsData?.list ?? []).filter((s) => !s.deletedAt)

  /* ── Mutations ── */
  const invalidate = React.useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['edu-ai-management', 'homework-submission'] })
  }, [queryClient])

  const gradeMutation = useMutation({
    mutationFn: async ({ id, score, comment }: { id: string; score: number; comment: string }) => {
      const r = await eduHomeworkSubmissionGrade(id, { score, comment: comment || null })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  /* ── Handlers ── */
  const handleGrade = async (id: string, score: number, comment: string) => {
    await gradeMutation.mutateAsync({ id, score, comment })
  }

  /* ── Stats cards ── */
  const avgScore = statsData?.averageScore
  const completionRate = statsData?.completionRate
  const statsCards = [
    {
      label: t('statsTotalSubmissions'),
      value: statsData?.totalSubmissions ?? '-',
      icon: FileText,
      color: 'text-blue-600',
    },
    {
      label: t('statsGradedCount'),
      value: statsData?.gradedCount ?? '-',
      icon: CheckCircle2,
      color: 'text-green-600',
    },
    {
      label: t('statsAvgScore'),
      value:
        avgScore !== undefined && avgScore !== null ? t('scoreWithUnit', { score: avgScore }) : '-',
      icon: BarChart3,
      color: 'text-purple-600',
    },
    {
      label: t('statsCompletionRate'),
      value: completionRate !== undefined && completionRate !== null ? `${completionRate}%` : '-',
      icon: Users,
      color: 'text-orange-600',
    },
  ]

  /** 状态码取词:未知码(后端新增值)原样回显,不吞数据 */
  const submissionStatusLabel = (status: HomeworkSubmission['status']): string => {
    const labelKey = SUBMISSION_STATUS_KEY_MAP.get(status)
    return labelKey ? t(labelKey) : status
  }

  return (
    <FeaturePageShell
      title={t('pageTitle')}
      description={t('pageSubtitle')}
      icon={BookOpen}
      domain="edu"
    >
      {/* Class Selector */}
      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-muted-foreground" />
            <Select
              value={selectedTermId}
              onValueChange={(v) => {
                setSelectedTermId(v)
                setSelectedClassId('')
              }}
            >
              <SelectTrigger className="w-44">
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
              }}
              disabled={!selectedTermId || classes.length === 0}
            >
              <SelectTrigger className="w-44">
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

      {/* Stats Cards */}
      {selectedClassId && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {statsCards.map((card) => {
            const Icon = card.icon
            return (
              <Card key={card.label}>
                <CardContent className="min-[640px]:p-3 p-3">
                  <div className="flex items-center gap-2">
                    <Icon className={cn('h-4 w-4', card.color)} />
                    <span className="text-label text-muted-foreground">{card.label}</span>
                  </div>
                  <p className="mt-1 text-display font-bold">
                    {statsLoading ? (
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    ) : (
                      card.value
                    )}
                  </p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Submissions List */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-body font-medium">{t('submissionsTitle')}</CardTitle>
          <div className="flex items-center gap-2">
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v === 'all' ? '' : v)}
            >
              <SelectTrigger className="h-8 w-32">
                <SelectValue placeholder={t('allStatus')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('allStatus')}</SelectItem>
                {SUBMISSION_STATUS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {t(s.labelKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {submissionsLoading && (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {!selectedClassId ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <AlertCircle className="mb-2 h-8 w-8" />
              <p className="text-body">{t('selectClassFirst')}</p>
            </div>
          ) : submissionsLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              {t('loadingSubmissions')}
            </div>
          ) : submissions.length === 0 ? (
            <div className="py-12 text-center text-body text-muted-foreground">
              {t('emptySubmissions')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead>
                  <tr className="bg-muted/40">
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('thStudentName')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('thContent')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('thSubmittedAt')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('thStatus')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('score')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('comment')}
                    </th>
                    <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                      {t('thActions')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((s) => (
                    <tr key={s.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 text-label font-medium">{s.studentName}</td>
                      <td className="px-4 py-3 text-label">
                        <TruncatedText value={s.content} className="max-w-[200px]" />
                      </td>
                      <td className="px-4 py-3 text-label">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          {new Date(s.submittedAt).toLocaleString('zh-CN', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant="secondary"
                          className={cn(
                            'text-size-badge text-white',
                            SUBMISSION_COLOR_MAP.get(s.status) ?? 'bg-gray-500',
                          )}
                        >
                          {submissionStatusLabel(s.status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-label font-medium">
                        {s.score !== null ? (
                          <span className={cn(s.score >= 60 ? 'text-green-600' : 'text-red-600')}>
                            {s.score}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-label text-muted-foreground">
                        <TruncatedText value={s.comment ?? '-'} className="max-w-[120px]" />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {s.status !== 'graded' && (
                          <Button
                            variant="outline"
                            size="xs"
                            className="text-label"
                            onClick={() => {
                              setGradingSubmission(s)
                              setGradeOpen(true)
                            }}
                          >
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            {t('grade')}
                          </Button>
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

      {/* Grade Dialog */}
      <GradeDialog
        open={gradeOpen}
        onOpenChange={setGradeOpen}
        submission={gradingSubmission}
        onSave={handleGrade}
      />
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
