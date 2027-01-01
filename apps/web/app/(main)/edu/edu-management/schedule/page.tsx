// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import { eduTermListQueryOptions, eduClassListQueryOptions } from '../edu-queries'
import { unwrapApiResult } from '@/lib/api-result'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Calendar, CalendarDays, ChevronLeft, ChevronRight, Plus, School, Users, Copy, Download } from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  eduClassCreate,
  eduScheduleCopyLastWeek,
  eduScheduleCreate,
  eduScheduleDelete,
  eduScheduleExport,
  eduScheduleList,
  eduScheduleUpdate,
  eduTermCreate,
  eduTermUpdate,
} from '@ihui/api-client'
import { toast, AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { FeaturePageShell } from '@/components/layout'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  Loading,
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
  TapTarget,
} from '@ihui/ui-react'

import { type EduClass, type Term } from '../study-plan/types'
import {
  WEEKDAY_KEYS,
  TIME_SLOTS,
  getMonday,
  formatDate,
  getDaysInMonth,
  getMonthFirstWeekday,
  ScheduleEditDialog,
  TermDialog,
  ClassDialog,
  type ScheduleEntry,
  type ScheduleFormData,
} from './schedule-dialogs'

/* ─── Types ─── */

export default function SchedulePage() {
  const t = useTranslations('eduSchedule')
  const queryClient = useQueryClient()
  // 2026-10-15 登录态门:未就绪/未登录不发注定 401 的请求,改显登录引导
  const tGate = useTranslations('chatHistory')
  const tc = useTranslations('common')
  const { ready, allow } = useAuthGate()

  /* ── State ── */
  const [selectedTermId, setSelectedTermId] = React.useState('')
  const [selectedClassId, setSelectedClassId] = React.useState('')
  const [viewMode, setViewMode] = React.useState<'week' | 'month'>('week')
  const [weekOffset, setWeekOffset] = React.useState(0)
  const [monthOffset, setMonthOffset] = React.useState(0)
  const [scheduleEditOpen, setScheduleEditOpen] = React.useState(false)
  const [editingSchedule, setEditingSchedule] = React.useState<ScheduleEntry | null>(null)
  const [editWeekday, setEditWeekday] = React.useState(1)
  const [termDialogOpen, setTermDialogOpen] = React.useState(false)
  const [classDialogOpen, setClassDialogOpen] = React.useState(false)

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

  // Auto-select the first term (current term preferred)
  React.useEffect(() => {
    if (terms.length > 0 && !selectedTermId) {
      const current = terms.find((term) => term.isCurrent)
      setSelectedTermId(current?.id ?? terms[0]!.id)
    }
  }, [terms, selectedTermId])

  const {
    data: classesData,
    isLoading: classesLoading,
    error: classesError,
    refetch: refetchClasses,
  } = useQuery({
    ...eduClassListQueryOptions<{ list: EduClass[] }>(selectedTermId),

    enabled: allow && !!selectedTermId,
  })

  const classes = React.useMemo(() => classesData?.list ?? [], [classesData])

  // Auto-select first class
  React.useEffect(() => {
    if (classes.length > 0 && !selectedClassId) {
      setSelectedClassId(classes[0]!.id)
    }
  }, [classes, selectedClassId])

  const {
    data: schedulesData,
    isLoading: schedulesLoading,
    error: schedulesError,
    refetch: refetchSchedules,
  } = useQuery({
    queryKey: ['edu-ai-management', 'schedule', selectedTermId, selectedClassId],
    queryFn: async () => {
      const r = await eduScheduleList<{ list: ScheduleEntry[] }>({
        termId: selectedTermId,
        classId: selectedClassId,
      })
      return unwrapApiResult(r)
    },
    enabled: allow && !!selectedTermId && !!selectedClassId,
  })

  const schedules = (schedulesData?.list ?? []).filter((s) => !s.deletedAt)

  /* ── Mutations ── */
  const invalidate = React.useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['edu-ai-management'] })
  }, [queryClient])

  const createSchedule = useMutation({
    mutationFn: async (data: ScheduleFormData) => {
      const r = await eduScheduleCreate({
        termId: selectedTermId,
        classId: selectedClassId,
        courseName: data.courseName,
        teacher: data.teacher || null,
        weekday: data.weekday,
        startTime: data.startTime,
        endTime: data.endTime,
        classroom: data.classroom || null,
        color: data.color || null,
      })
      return unwrapApiResult(r)
    },
    onSuccess: invalidate,
  })

  const updateSchedule = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: ScheduleFormData }) => {
      const r = await eduScheduleUpdate(id, {
        courseName: data.courseName,
        teacher: data.teacher || null,
        weekday: data.weekday,
        startTime: data.startTime,
        endTime: data.endTime,
        classroom: data.classroom || null,
        color: data.color || null,
      })
      return unwrapApiResult(r)
    },
    onSuccess: invalidate,
  })

  const deleteSchedule = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduScheduleDelete(id)
      return unwrapApiResult(r)
    },
    onSuccess: invalidate,
  })

  const saveTerm = useMutation({
    mutationFn: async (data: Partial<Term>) => {
      if (data.id) {
        const r = await eduTermUpdate(data.id, data)
        return unwrapApiResult(r)
      }
      const r = await eduTermCreate(data)
      return unwrapApiResult(r)
    },
    onSuccess: invalidate,
  })

  const saveClass = useMutation({
    mutationFn: async (data: { name: string; grade: string }) => {
      const r = await eduClassCreate({ ...data, termId: selectedTermId })
      return unwrapApiResult(r)
    },
    onSuccess: invalidate,
  })

  /* ── Copy last week & Export ── */
  const [copyingLastWeek, setCopyingLastWeek] = React.useState(false)
  const [exporting, setExporting] = React.useState(false)

  const handleCopyLastWeek = async () => {
    if (!selectedClassId) return
    setCopyingLastWeek(true)
    try {
      const r = await eduScheduleCopyLastWeek<{ count: number }>({
        classId: selectedClassId,
        targetWeekStart: formatDate(currentMonday),
      })
      if (!r.success) throw new Error(r.error)
      const result = r.data
      invalidate()
      toast.success(t('copiedCourses', { count: result.count }))
    } catch (e: unknown) {
      toast.error(toFriendlyOr(e, t('copyFailed')))
    } finally {
      setCopyingLastWeek(false)
    }
  }

  const handleExport = async () => {
    if (!selectedClassId) return
    setExporting(true)
    try {
      const r = await eduScheduleExport<{
        schedules: ScheduleEntry[]
        class: { name: string } | null
        dateRange: { startDate: string; endDate: string }
        totalCount: number
      }>({
        classId: selectedClassId,
        startDate: formatDate(weekDays[0]!),
        endDate: formatDate(weekDays[6]!),
      })
      if (!r.success) throw new Error(r.error)
      const data = r.data
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${t('exportFilePrefix')}_${data.class?.name ?? 'unknown'}_${data.dateRange.startDate}_${data.dateRange.endDate}.json`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e: unknown) {
      toast.error(toFriendlyOr(e, t('exportFailed')))
    } finally {
      setExporting(false)
    }
  }

  /* ── Week / Month helpers ── */
  const today = React.useMemo(() => new Date(), [])
  const currentMonday = React.useMemo(() => {
    const m = getMonday(today)
    m.setDate(m.getDate() + weekOffset * 7)
    return m
  }, [today, weekOffset])

  const weekDays = React.useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(currentMonday)
      d.setDate(d.getDate() + i)
      return d
    })
  }, [currentMonday])

  const currentMonth = React.useMemo(() => {
    const d = new Date(today)
    d.setMonth(d.getMonth() + monthOffset)
    return d
  }, [today, monthOffset])

  const monthGrid = React.useMemo(() => {
    const year = currentMonth.getFullYear()
    const month = currentMonth.getMonth()
    const daysInMonth = getDaysInMonth(year, month)
    const firstWeekday = getMonthFirstWeekday(year, month)
    const cells: Array<{ day: number | null; date: Date | null }> = []
    // Fill leading blanks
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, date: null })
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d)
      cells.push({ day: d, date })
    }
    return cells
  }, [currentMonth])

  /* ── Group schedules by weekday for week view ── */
  const scheduleMap = React.useMemo(() => {
    const map = new Map<number, ScheduleEntry[]>()
    for (const s of schedules) {
      const list = map.get(s.weekday) ?? []
      list.push(s)
      map.set(s.weekday, list)
    }
    // Sort each list by startTime
    for (const [, list] of map) {
      list.sort((a, b) => a.startTime.localeCompare(b.startTime))
    }
    return map
  }, [schedules])

  /* ── Edit handlers ── */
  const handleAddSchedule = (weekday: number) => {
    setEditingSchedule(null)
    setEditWeekday(weekday)
    setScheduleEditOpen(true)
  }

  const handleEditSchedule = (entry: ScheduleEntry) => {
    setEditingSchedule(entry)
    setEditWeekday(entry.weekday)
    setScheduleEditOpen(true)
  }

  const handleSaveSchedule = async (data: ScheduleFormData) => {
    try {
      if (editingSchedule) {
        await updateSchedule.mutateAsync({ id: editingSchedule.id, data })
      } else {
        await createSchedule.mutateAsync(data)
      }
    } catch (err) {
      toast.error(toFriendlyOr(err, t('saveFailed')))
      throw err
    }
  }

  const handleDeleteSchedule = async () => {
    if (!editingSchedule) return
    try {
      await deleteSchedule.mutateAsync(editingSchedule.id)
    } catch (err) {
      toast.error(toFriendlyOr(err, t('deleteFailed')))
      throw err
    }
  }

  const handleSaveTerm = async (data: Partial<Term>) => {
    try {
      await saveTerm.mutateAsync(data)
    } catch (err) {
      toast.error(toFriendlyOr(err, t('saveTermFailed')))
      throw err
    }
  }

  const handleSaveClass = async (data: { name: string; grade: string }) => {
    try {
      await saveClass.mutateAsync(data)
    } catch (err) {
      toast.error(toFriendlyOr(err, t('saveClassFailed')))
      throw err
    }
  }

  /* ── Render helpers ── */
  const renderScheduleCard = (entry: ScheduleEntry) => {
    const bgColor = entry.color ?? 'bg-blue-500'
    return (
      <TapTarget
        key={entry.id}
        type="button"
        className={cn(
          'w-full ui-control rounded-md px-2 py-1 text-left text-label text-white transition-opacity hover:opacity-90',
          bgColor,
        )}
        onClick={() => handleEditSchedule(entry)}
      >
        <div className="truncate font-medium">{entry.courseName}</div>
        <div className="truncate opacity-80">
          {entry.startTime}
          {entry.endTime ? `-${entry.endTime}` : ''}
        </div>
      </TapTarget>
    )
  }

  const renderScheduleCount = (weekday: number) => {
    const list = scheduleMap.get(weekday)
    if (!list?.length) return null
    return (
      <div className="flex flex-wrap gap-1">
        {list.slice(0, 3).map((s) => (
          <span
            key={s.id}
            className={cn(
              'inline-block rounded px-1.5 py-0.5 text-size-badge text-white',
              s.color ?? 'bg-blue-500',
            )}
          >
            {s.courseName}
          </span>
        ))}
        {list.length > 3 && (
          <span className="text-size-badge text-muted-foreground">+{list.length - 3}</span>
        )}
      </div>
    )
  }

  /* ── Loading / Error states ── */
  if (!ready) {
    return (
      <PageShell className="space-y-4">
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('checkingAuth')}
        </div>
      </PageShell>
    )
  }

  if (!allow) {
    return (
      <PageShell className="space-y-4">
        <AuthGatePrompt message={tGate('loginRequired')} />
      </PageShell>
    )
  }

  if (termsLoading) {
    return (
      <PageShell className="space-y-4">
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      </PageShell>
    )
  }

  if (termsError) {
    return (
      <PageShell className="space-y-4">
        <ErrorState
          message={t('loadTermsFailed')}
          hint={toUserFriendlyMessage(termsError)}
          onRetry={() => void refetchTerms()}
          retryLabel={tc('retry')}
        />
      </PageShell>
    )
  }

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 自动带上「教育」返回 chip(取 eduHub.title,与域入口页大标题恒等)。
    <FeaturePageShell
      title={t('title')}
      description={t('description')}
      icon={CalendarDays}
      domain="edu"
    >
      {/* Toolbar */}
      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
          {/* Term selector */}
          <div className="flex items-center gap-2">
            <School className="h-4 w-4 text-muted-foreground" />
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
                    {term.isCurrent ? t('currentTermSuffix') : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="icon"
              aria-label={t('createTerm')}
              onClick={() => setTermDialogOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>

          {/* Class selector */}
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" />
            <Select
              value={selectedClassId}
              onValueChange={setSelectedClassId}
              disabled={!selectedTermId || classes.length === 0}
            >
              <SelectTrigger className="w-44">
                <SelectValue
                  placeholder={
                    classesLoading
                      ? t('loading')
                      : selectedTermId
                        ? t('selectClass')
                        : t('selectTermFirst')
                  }
                />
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
            <Button
              variant="outline"
              size="icon"
              aria-label={t('createClass')}
              onClick={() => setClassDialogOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>

          {/* Copy last week & Export */}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyLastWeek}
              disabled={copyingLastWeek || !selectedClassId}
            >
              {copyingLastWeek ? (
                <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
              ) : (
                <Copy className="mr-1 h-3.5 w-3.5" />
              )}
              {t('copyLastWeek')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
              disabled={exporting || !selectedClassId}
            >
              {exporting ? (
                <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
              ) : (
                <Download className="mr-1 h-3.5 w-3.5" />
              )}
              {t('export')}
            </Button>
          </div>

          {/* View toggle */}
          <div className="ml-auto flex items-center gap-1 rounded-md p-0.5">
            <Button
              variant={viewMode === 'week' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('week')}
            >
              <Calendar className="mr-1 h-3.5 w-3.5" />
              {t('weekView')}
            </Button>
            <Button
              variant={viewMode === 'month' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('month')}
            >
              <CalendarDays className="mr-1 h-3.5 w-3.5" />
              {t('monthView')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Schedule area */}
      <Card>
        {classesError && !selectedClassId ? (
          <div className="p-4">
            <ErrorState
              dense
              message={t('loadClassesFailed')}
              hint={toUserFriendlyMessage(classesError)}
              onRetry={() => void refetchClasses()}
              retryLabel={tc('retry')}
            />
          </div>
        ) : schedulesLoading ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('loadingSchedule')}
          </div>
        ) : schedulesError ? (
          <div className="p-4">
            <ErrorState
              dense
              message={t('loadScheduleFailed')}
              hint={toUserFriendlyMessage(schedulesError)}
              onRetry={() => void refetchSchedules()}
              retryLabel={tc('retry')}
            />
          </div>
        ) : !selectedClassId ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <AlertCircle className="mb-2 h-8 w-8" />
            <p className="text-body">{t('selectTermAndClass')}</p>
          </div>
        ) : viewMode === 'week' ? (
          <>
            {/* Week navigation */}
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-body font-medium">
                {weekDays[0] && weekDays[6]
                  ? `${formatDate(weekDays[0])} ~ ${formatDate(weekDays[6])}`
                  : ''}
              </CardTitle>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('prevWeek')}
                  onClick={() => setWeekOffset((o) => o - 1)}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setWeekOffset(0)}
                  disabled={weekOffset === 0}
                >
                  {t('thisWeek')}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('nextWeek')}
                  onClick={() => setWeekOffset((o) => o + 1)}
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </CardHeader>

            {/* Week grid */}
            <CardContent className="overflow-x-auto p-0">
              <div
                className="grid min-w-[700px]"
                style={{ gridTemplateColumns: '60px repeat(7, 1fr)' }}
              >
                {/* Header row */}
                <div className="sticky left-0 bg-background p-2 text-label text-muted-foreground" />
                {WEEKDAY_KEYS.map((key, i) => {
                  const d = weekDays[i]
                  const isToday = d && formatDate(d) === formatDate(today)
                  return (
                    <div
                      key={key}
                      className={cn(
                        'border-b border-r p-2 text-center text-label font-medium',
                        isToday && 'bg-muted-soft',
                      )}
                    >
                      <div>{t(key)}</div>
                      <div className={cn('text-muted-foreground', isToday && 'text-primary')}>
                        {d ? d.getDate() : ''}
                      </div>
                    </div>
                  )
                })}

                {/* Time slots */}
                {TIME_SLOTS.map((time) => (
                  <React.Fragment key={time}>
                    <div className="sticky left-0 flex items-start justify-end bg-background pr-2 pt-2 text-label text-muted-foreground">
                      {time}
                    </div>
                    {WEEKDAY_KEYS.map((_, wi) => {
                      const weekday = wi + 1
                      const entries = scheduleMap.get(weekday) ?? []
                      const slotEntries = entries.filter((e) => {
                        const slotHour = Number.parseInt(time.split(':')[0]!, 10)
                        const startHour = Number.parseInt(e.startTime.split(':')[0]!, 10)
                        const endHour = Number.parseInt(e.endTime.split(':')[0]!, 10)
                        return startHour <= slotHour && slotHour < endHour
                      })
                      const isFirstSlot =
                        slotEntries.length > 0 &&
                        slotEntries.some((e) => {
                          const startHour = Number.parseInt(e.startTime.split(':')[0]!, 10)
                          const slotHour = Number.parseInt(time.split(':')[0]!, 10)
                          return startHour === slotHour
                        })
                      return (
                        <TapTarget asChild><div
                          key={`${time}-${wi}`}
                          role="button"
                          tabIndex={0}
                          className={cn(
                            'relative min-h-[60px] border-b border-r p-1 transition-colors hover:bg-accent/30',
                          )}
                          onClick={() => {
                            if (slotEntries.length === 0) handleAddSchedule(weekday)
                          }}
                          onKeyDown={(e) => {
                            if ((e.key === 'Enter' || e.key === ' ') && slotEntries.length === 0)
                              handleAddSchedule(weekday)
                          }}
                        >
                          {isFirstSlot && slotEntries.map((e) => renderScheduleCard(e))}
                        </div></TapTarget>
                      )
                    })}
                  </React.Fragment>
                ))}
              </div>
            </CardContent>
          </>
        ) : (
          <>
            {/* Month navigation */}
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-body font-medium">
                {t('monthTitle', {
                  year: currentMonth.getFullYear(),
                  month: currentMonth.getMonth() + 1,
                })}
              </CardTitle>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('prevMonth')}
                  onClick={() => setMonthOffset((o) => o - 1)}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setMonthOffset(0)}
                  disabled={monthOffset === 0}
                >
                  {t('thisMonth')}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('nextMonth')}
                  onClick={() => setMonthOffset((o) => o + 1)}
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </CardHeader>

            {/* Month grid */}
            <CardContent className="overflow-x-auto p-0">
              <div className="grid min-w-[600px] grid-cols-7">
                {WEEKDAY_KEYS.map((key) => (
                  <div
                    key={key}
                    className="border-b border-r p-2 text-center text-label font-medium text-muted-foreground"
                  >
                    {t(key)}
                  </div>
                ))}
                {monthGrid.map((cell, i) => {
                  if (!cell.day || !cell.date) {
                    return <div key={`empty-${i}`} className="border-b border-r bg-muted-soft" />
                  }
                  const isToday = formatDate(cell.date) === formatDate(today)
                  const weekday = cell.date.getDay() === 0 ? 7 : cell.date.getDay()
                  return (
                    <div
                      key={cell.day}
                      className={cn(
                        'min-h-[80px] border-b border-r p-1.5',
                        isToday && 'bg-muted-soft',
                      )}
                    >
                      <div
                        className={cn(
                          'mb-1 text-label font-medium',
                          isToday ? 'text-primary' : 'text-muted-foreground',
                        )}
                      >
                        {cell.day}
                      </div>
                      {renderScheduleCount(weekday)}
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </>
        )}
      </Card>

      {/* Schedule Edit Dialog */}
      <ScheduleEditDialog
        open={scheduleEditOpen}
        onOpenChange={setScheduleEditOpen}
        initial={editingSchedule}
        weekday={editWeekday}
        onSave={handleSaveSchedule}
        onDelete={editingSchedule ? handleDeleteSchedule : undefined}
      />

      {/* Term Dialog */}
      <TermDialog
        open={termDialogOpen}
        onOpenChange={setTermDialogOpen}
        terms={terms}
        onSave={handleSaveTerm}
      />

      {/* Class Dialog */}
      <ClassDialog
        open={classDialogOpen}
        onOpenChange={setClassDialogOpen}
        classes={classes}
        onSave={handleSaveClass}
      />
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
