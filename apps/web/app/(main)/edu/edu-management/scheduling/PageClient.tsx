// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import { eduTermListQueryOptions, eduClassListQueryOptions } from '../edu-queries'
import { unwrapApiResult } from '@/lib/api-result'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Plus, CheckCircle2, XCircle, Calendar, School, Users, BookOpen, Siren } from 'lucide-react'

import { cn } from '@/lib/utils'
import {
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
} from '@ihui/api-client'

import { AuthGatePrompt, TruncatedText, toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { FeaturePageShell } from '@/components/layout'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  Loading,
  Card,
  CardContent,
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
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@ihui/ui-react'
import {
  WEEKDAY_KEYS,
  SCHEDULE_CHANGE_STATUS_KEY_MAP,
  SCHEDULE_CHANGE_COLOR_MAP,
  RuleDialog,
  TeacherScheduleDialog,
  type EduClass,
  type SchedulingRule,
  type TeacherSchedule,
  type ScheduleChange,
  type EduTeacher,
  type RuleFormData,
  type TeacherScheduleFormData,
} from './scheduling-dialog-panels'
const MagicIcon = semanticIconComponent('aiMagic')

/* ─── Types ─── */

interface Term {
  id: string
  name: string
  startDate: string
  endDate: string
  isCurrent: boolean
}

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
  const { ready, allow } = useAuthGate()

  /* ── Queries ── */
  const {
    data: termsData,
    isLoading: termsLoading,
    error: termsError,
    refetch: refetchTerms,
  } = useQuery({
    ...eduTermListQueryOptions<{ list: Term[] }>(),
    enabled: allow,
  })
  const terms = React.useMemo(() => termsData?.list ?? [], [termsData])

  React.useEffect(() => {
    if (terms.length > 0 && !selectedTermId) {
      const current = terms.find((term) => term.isCurrent)
      setSelectedTermId(current?.id ?? terms[0]!.id)
    }
  }, [terms, selectedTermId])

  const { data: classesData } = useQuery({
    ...eduClassListQueryOptions<{ list: EduClass[] }>(selectedTermId),

    enabled: !!selectedTermId,
  })
  const classes = React.useMemo(() => classesData?.list ?? [], [classesData])

  const {
    data: rulesData,
    isLoading: rulesLoading,
    error: rulesError,
    refetch: refetchRules,
  } = useQuery({
    queryKey: ['edu-ai-management', 'scheduling', 'rule', selectedTermId],
    queryFn: async () => {
      const r = await eduSchedulingRuleList<{ list: SchedulingRule[] }>({
        termId: selectedTermId,
      })
      return unwrapApiResult(r)
    },
    enabled: !!selectedTermId,
  })
  const rules = rulesData?.list ?? []

  const { data: teachersData } = useQuery({
    queryKey: ['edu-ai-management', 'teachers'],
    enabled: allow,
    queryFn: async () => {
      const r = await eduTeacherList<{ list: EduTeacher[] }>()
      return unwrapApiResult(r)
    },
  })
  const teachers = React.useMemo(() => teachersData?.list ?? [], [teachersData])

  const {
    data: teacherSchedulesData,
    isLoading: teacherSchedulesLoading,
    error: teacherSchedulesError,
    refetch: refetchTeacherSchedules,
  } = useQuery({
    queryKey: ['edu-ai-management', 'scheduling', 'teacher-schedule', selectedTermId],
    queryFn: async () => {
      const r = await eduTeacherScheduleList<{ list: TeacherSchedule[] }>({
        termId: selectedTermId,
      })
      return unwrapApiResult(r)
    },
    enabled: !!selectedTermId,
  })
  const teacherSchedules = teacherSchedulesData?.list ?? []

  const {
    data: changesData,
    isLoading: changesLoading,
    error: changesError,
    refetch: refetchChanges,
  } = useQuery({
    queryKey: ['edu-ai-management', 'scheduling', 'change', selectedTermId],
    queryFn: async () => {
      const r = await eduScheduleChangeList<{ list: ScheduleChange[] }>({
        termId: selectedTermId,
      })
      return unwrapApiResult(r)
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
      return unwrapApiResult(r)
    },
    onSuccess: invalidate,
  })

  const updateRule = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: RuleFormData }) => {
      const r = await eduSchedulingRuleUpdate(id, data)
      return unwrapApiResult(r)
    },
    onSuccess: invalidate,
  })

  const deleteRule = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduSchedulingRuleDelete(id)
      return unwrapApiResult(r)
    },
    onSuccess: invalidate,
  })

  const autoGenerate = useMutation({
    mutationFn: async () => {
      const r = await eduSchedulingAutoGenerate<{ success: boolean; message: string }>({
        termId: selectedTermId,
      })
      return unwrapApiResult(r)
    },
    onSuccess: invalidate,
  })

  const checkConflicts = useMutation({
    mutationFn: async () => {
      const r = await eduSchedulingCheckConflicts<{ conflicts: string[] }>({
        termId: selectedTermId,
      })
      return unwrapApiResult(r)
    },
    onSuccess: (data) => {
      setConflicts(data.conflicts)
      setConflictDialogOpen(true)
    },
  })

  const createTeacherSchedule = useMutation({
    mutationFn: async (data: TeacherScheduleFormData) => {
      const r = await eduTeacherScheduleCreate({ ...data, termId: selectedTermId })
      return unwrapApiResult(r)
    },
    onSuccess: invalidate,
  })

  const updateTeacherSchedule = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: TeacherScheduleFormData }) => {
      const r = await eduTeacherScheduleUpdate(id, data)
      return unwrapApiResult(r)
    },
    onSuccess: invalidate,
  })

  const deleteTeacherSchedule = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduTeacherScheduleDelete(id)
      return unwrapApiResult(r)
    },
    onSuccess: invalidate,
  })

  const approveChange = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'approve' | 'reject' }) => {
      const r = await eduScheduleChangeAction(id, action, {})
      return unwrapApiResult(r)
    },
    onSuccess: invalidate,
  })

  /* ── Handlers ── */
  // 弹窗保存/删除失败时由这里弹提示并继续抛出，弹窗捕获后保持打开供用户重试
  const handleSaveRule = async (data: RuleFormData) => {
    try {
      if (editingRule) {
        await updateRule.mutateAsync({ id: editingRule.id, data })
      } else {
        await createRule.mutateAsync(data)
      }
    } catch (err) {
      toast.error(toFriendlyOr(err, t('saveFailed')))
      throw err
    }
  }

  const handleDeleteRule = async () => {
    if (!editingRule) return
    try {
      await deleteRule.mutateAsync(editingRule.id)
    } catch (err) {
      toast.error(toFriendlyOr(err, t('deleteFailed')))
      throw err
    }
  }

  const handleDeleteRuleRow = async (id: string) => {
    try {
      await deleteRule.mutateAsync(id)
    } catch (err) {
      toast.error(toFriendlyOr(err, t('deleteFailed')))
    }
  }

  const handleSaveTeacherSchedule = async (data: TeacherScheduleFormData) => {
    try {
      if (editingTeacherSchedule) {
        await updateTeacherSchedule.mutateAsync({ id: editingTeacherSchedule.id, data })
      } else {
        await createTeacherSchedule.mutateAsync(data)
      }
    } catch (err) {
      toast.error(toFriendlyOr(err, t('saveFailed')))
      throw err
    }
  }

  const handleDeleteTeacherSchedule = async () => {
    if (!editingTeacherSchedule) return
    try {
      await deleteTeacherSchedule.mutateAsync(editingTeacherSchedule.id)
    } catch (err) {
      toast.error(toFriendlyOr(err, t('deleteFailed')))
      throw err
    }
  }

  const handleDeleteTeacherScheduleRow = async (id: string) => {
    try {
      await deleteTeacherSchedule.mutateAsync(id)
    } catch (err) {
      toast.error(toFriendlyOr(err, t('deleteFailed')))
    }
  }

  const handleAutoGenerate = async () => {
    try {
      const result = await autoGenerate.mutateAsync()
      if (result?.message) toast.success(result.message)
    } catch (err) {
      toast.error(toFriendlyOr(err, t('autoScheduleFailed')))
    }
  }

  const handleCheckConflicts = async () => {
    try {
      await checkConflicts.mutateAsync()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('checkConflictsFailed')))
    }
  }

  const handleApproveChange = async (id: string, action: 'approve' | 'reject') => {
    try {
      await approveChange.mutateAsync({ id, action })
    } catch (err) {
      toast.error(toFriendlyOr(err, t('approveFailed')))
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

  if (!ready) {
    return (
      <FeaturePageShell
        title={t('title')}
        description={t('description')}
        icon={Calendar}
        domain="edu"
      >
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading.text')}
        </div>
      </FeaturePageShell>
    )
  }

  if (!allow) {
    return (
      <FeaturePageShell
        title={t('title')}
        description={t('description')}
        icon={Calendar}
        domain="edu"
      >
        <AuthGatePrompt message={t('needLogin')} />
      </FeaturePageShell>
    )
  }

  if (termsLoading) {
    return (
      <FeaturePageShell
        title={t('title')}
        description={t('description')}
        icon={Calendar}
        domain="edu"
      >
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading.text')}
        </div>
      </FeaturePageShell>
    )
  }

  if (termsError) {
    return (
      <FeaturePageShell
        title={t('title')}
        description={t('description')}
        icon={Calendar}
        domain="edu"
      >
        <ErrorState
          message={t('loadTermsFailed')}
          hint={toUserFriendlyMessage(termsError)}
          onRetry={() => void refetchTerms()}
          retryLabel={t('retry')}
        />
      </FeaturePageShell>
    )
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
                onClick={() => void handleAutoGenerate()}
                disabled={autoGenerate.isPending || !selectedTermId}
              >
                {autoGenerate.isPending ? (
                  <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
                ) : (
                  <MagicIcon className="mr-1 h-3.5 w-3.5" />
                )}
                {t('actions.autoSchedule')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleCheckConflicts()}
                disabled={checkConflicts.isPending || !selectedTermId}
              >
                {checkConflicts.isPending ? (
                  <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
                ) : (
                  <Siren className="mr-1 h-3.5 w-3.5" />
                )}
                {t('actions.checkConflicts')}
              </Button>
              {rulesLoading && (
                <div className="ml-auto flex items-center text-label text-muted-foreground">
                  <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
                  {t('loading.text')}
                </div>
              )}
            </CardContent>
          </Card>

          {rulesLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
                {t('loading.rules')}
              </CardContent>
            </Card>
          ) : rulesError ? (
            <Card>
              <CardContent>
                <ErrorState
                  dense
                  message={t('loadRulesFailed')}
                  hint={toUserFriendlyMessage(rulesError)}
                  onRetry={() => void refetchRules()}
                  retryLabel={t('retry')}
                />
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
                              onClick={() => void handleDeleteRuleRow(r.id)}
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
                  <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
                  {t('loading.text')}
                </div>
              )}
            </CardContent>
          </Card>

          {teacherSchedulesLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
                {t('loading.teachers')}
              </CardContent>
            </Card>
          ) : teacherSchedulesError ? (
            <Card>
              <CardContent>
                <ErrorState
                  dense
                  message={t('loadTeachersFailed')}
                  hint={toUserFriendlyMessage(teacherSchedulesError)}
                  onRetry={() => void refetchTeacherSchedules()}
                  retryLabel={t('retry')}
                />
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
                              onClick={() => void handleDeleteTeacherScheduleRow(s.id)}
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
                <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
                {t('loading.changes')}
              </CardContent>
            </Card>
          ) : changesError ? (
            <Card>
              <CardContent>
                <ErrorState
                  dense
                  message={t('loadChangesFailed')}
                  hint={toUserFriendlyMessage(changesError)}
                  onRetry={() => void refetchChanges()}
                  retryLabel={t('retry')}
                />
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
                                  onClick={() => void handleApproveChange(c.id, 'approve')}
                                >
                                  <CheckCircle2 className="mr-1 h-3 w-3 text-green-500" />
                                  {t('actions.approve')}
                                </Button>
                                <Button
                                  variant="outline"
                                  size="xs"
                                  className="text-label"
                                  onClick={() => void handleApproveChange(c.id, 'reject')}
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
