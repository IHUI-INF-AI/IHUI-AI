// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  UserCheck,
  ClipboardList,
  BarChart3,
  CheckCircle2,
  Clock,
  Plus,
  Calendar,
  CalendarDays,
  Users,
  TrendingUp,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  eduAttendanceCheckIn,
  eduAttendanceCheckOut,
  eduAttendanceDelete,
  eduAttendanceList,
  eduAttendanceStats,
  eduLeaveApprove,
  eduLeaveCreate,
  eduLeaveDelete,
  eduLeaveList,
} from '@ihui/api-client'
import { TruncatedText } from '@/components/common'
import { confirmDialog } from '@/components/feedback'
import { FeaturePageShell } from '@/components/layout/FeaturePageShell'
import {
  Loading,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Label,
  Badge,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@ihui/ui-react'
import { BatchCheckInDialog } from './BatchCheckInDialog'
import { ExportButton } from './ExportButton'
import { ClassSelect, useClasses } from './ClassSelect'
import {
  type AttendanceRecord,
  type LeaveRequest,
  type AttendanceStats,
  ATTENDANCE_STATUS,
  ATTENDANCE_STATUS_KEY_MAP,
  ATTENDANCE_COLOR_MAP,
  formatLeaveTypeLabel,
  LEAVE_STATUS,
  LEAVE_STATUS_KEY_MAP,
  LEAVE_STATUS_COLOR_MAP,
  CHECK_IN_METHOD_KEYS,
  STATS_PERIOD_KEYS,
  CheckInDialog,
  type LeaveFormData,
  LeaveDialog,
  ApproveDialog,
} from './attendance-dialog-panels'
import {
  AttendanceTrendChart,
  buildAttendanceTrendSeries,
  type AttendancePeriodRow,
  type AttendanceTrendSegmentKey,
} from './AttendanceTrendChart'
import { AttendanceRulePanel } from './AttendanceRulePanel'
import { CheckInQrPanel } from './CheckInQrPanel'
import { ErrorState } from '@/components/common/ErrorState'
import { bizDay, buildAttendanceListParams, type CheckInPayload } from './check-in-contract'

/* ─── Types ─── */

export default function AttendancePage() {
  const t = useTranslations('eduAttendance')
  const tc = useTranslations('common')
  const queryClient = useQueryClient()

  /* ── State ── */
  const [activeTab, setActiveTab] = React.useState('check')
  /** 「当日」只算一次(上海业务日,与后端同日校验同口径):日期初值与回填拦阻共用这一个真值 */
  const [today] = React.useState(bizDay)
  const [attendanceDate, setAttendanceDate] = React.useState(today)
  const [attendanceStatusFilter, setAttendanceStatusFilter] = React.useState('')
  const [statsPeriod, setStatsPeriod] = React.useState<'daily' | 'weekly' | 'monthly'>('daily')
  const [statsStartDate, setStatsStartDate] = React.useState(today)
  const [statsEndDate, setStatsEndDate] = React.useState(today)
  const [leaveStatusFilter, setLeaveStatusFilter] = React.useState('')
  const [leaveStartDate, setLeaveStartDate] = React.useState('')
  const [leaveEndDate, setLeaveEndDate] = React.useState('')
  const [selectedClassId, setSelectedClassId] = React.useState('')
  const [checkInOpen, setCheckInOpen] = React.useState(false)
  const [batchCheckInOpen, setBatchCheckInOpen] = React.useState(false)
  const [leaveOpen, setLeaveOpen] = React.useState(false)
  const [approveOpen, setApproveOpen] = React.useState(false)
  const [approvingLeave, setApprovingLeave] = React.useState<LeaveRequest | null>(null)

  /* ── Queries ── */
  const attendanceQuery = useQuery({
    queryKey: ['edu-ai-management', 'attendance', attendanceDate, attendanceStatusFilter],
    queryFn: async () => {
      const r = await eduAttendanceList<{ list: AttendanceRecord[] }>(
        buildAttendanceListParams(attendanceDate, attendanceStatusFilter),
      )
      return unwrapApiResult(r)
    },
  })

  // 统计口径三要素:班级 + 起止日期 + 时段粒度。
  // 趋势图的数据源就是这一次请求的 periodBreakdown(服务端已按 (时段, 状态) 聚合),
  // 出勤率与堆叠构成在客户端二次聚合得出 —— 记录清单接口 GET /attendance 只收单日
  // date(无区间参数、且分页 pageSize≤100),按天逐次请求即 N+1,故取数走 stats 接口。
  const statsQuery = useQuery({
    queryKey: [
      'edu-ai-management',
      'attendance-stats',
      statsPeriod,
      statsStartDate,
      statsEndDate,
      selectedClassId,
    ],
    queryFn: async () => {
      const r = await eduAttendanceStats<AttendanceStats>({
        period: statsPeriod,
        startDate: statsStartDate,
        endDate: statsEndDate,
        classId: selectedClassId || undefined,
      })
      return unwrapApiResult(r)
    },
  })

  const leaveQuery = useQuery({
    queryKey: ['edu-ai-management', 'leave', leaveStatusFilter, leaveStartDate, leaveEndDate],
    queryFn: async () => {
      const r = await eduLeaveList<{ list: LeaveRequest[] }>({
        status: leaveStatusFilter || undefined,
        startDate: leaveStartDate || undefined,
        endDate: leaveEndDate || undefined,
      })
      return unwrapApiResult(r)
    },
  })

  const records = (attendanceQuery.data?.list ?? []).filter((r) => !r.deletedAt)
  const leaves = (leaveQuery.data?.list ?? []).filter((l) => !l.deletedAt)

  /* ── Mutations ── */
  const invalidateAttendance = React.useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['edu-ai-management', 'attendance'] })
    queryClient.invalidateQueries({ queryKey: ['edu-ai-management', 'attendance-stats'] })
  }, [queryClient])

  const invalidateLeave = React.useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['edu-ai-management', 'leave'] })
  }, [queryClient])

  const checkInMutation = useMutation({
    mutationFn: async (data: CheckInPayload) => {
      const r = await eduAttendanceCheckIn(data)
      return unwrapApiResult(r)
    },
    onSuccess: invalidateAttendance,
  })

  const checkOutMutation = useMutation({
    mutationFn: async ({
      studentId,
      classId,
      date,
    }: {
      studentId: string
      classId: string
      date: string
    }) => {
      const r = await eduAttendanceCheckOut({ studentId, classId, date, checkOutMethod: 'manual' })
      return unwrapApiResult(r)
    },
    onSuccess: invalidateAttendance,
  })

  const deleteAttendanceMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduAttendanceDelete(id)
      return unwrapApiResult(r)
    },
    onSuccess: invalidateAttendance,
  })

  const createLeaveMutation = useMutation({
    mutationFn: async (data: LeaveFormData) => {
      const r = await eduLeaveCreate(data)
      return unwrapApiResult(r)
    },
    onSuccess: invalidateLeave,
  })

  const approveLeaveMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      remark,
    }: {
      id: string
      status: 'approved' | 'rejected'
      remark: string
    }) => {
      const r = await eduLeaveApprove(id, { status, approveRemark: remark || null })
      return unwrapApiResult(r)
    },
    onSuccess: invalidateLeave,
  })

  const deleteLeaveMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduLeaveDelete(id)
      return unwrapApiResult(r)
    },
    onSuccess: invalidateLeave,
  })

  /* ── Handlers ── */
  const handleCheckIn = async (data: CheckInPayload) => {
    await checkInMutation.mutateAsync(data)
  }

  const handleCheckOut = async (record: AttendanceRecord) => {
    if (!record.checkInTime) return
    await checkOutMutation.mutateAsync({
      studentId: record.studentId,
      classId: record.classId,
      date: record.date,
    })
  }

  const handleCreateLeave = async (data: LeaveFormData) => {
    await createLeaveMutation.mutateAsync(data)
  }

  const handleApprove = async (id: string, status: 'approved' | 'rejected', remark: string) => {
    await approveLeaveMutation.mutateAsync({ id, status, remark })
  }

  const handleDeleteLeave = async (id: string) => {
    await deleteLeaveMutation.mutateAsync(id)
  }

  /* ── Stats helpers ── */
  const stats = statsQuery.data
  const presentCount = stats?.statusBreakdown.find((s) => s.status === 'present')?.count ?? 0

  /** 趋势图与周期表共用同一份 (时段, 状态, 计数) 桶集:两处读数同源,不得各聚一遍 */
  const periodRows = React.useMemo<AttendancePeriodRow[]>(
    () => stats?.periodBreakdown ?? [],
    [stats],
  )

  /** 堆叠柱段名:5 枚协议码走 eduAttendance 取词,other 兜后端后续新增的状态码 */
  const trendSegmentLabels: Record<AttendanceTrendSegmentKey, string> = {
    present: t('statusPresent'),
    late: t('statusLate'),
    early: t('statusEarly'),
    absent: t('statusAbsent'),
    leave: t('statusLeave'),
    other: t('statusOther'),
  }

  /** 统计范围点名:班级下拉自动选中首个,清单没到货或未选时如实标"全部班级" */
  const { classes } = useClasses()
  const statsScopeLabel =
    classes.find((c) => c.id === selectedClassId)?.name ?? t('scopeAllClasses')

  /* ── 取词解析:未知码(后端新增值)原样回显,不吞协议数据 ── */
  const attendanceStatusLabel = (status: string): string => {
    const key = ATTENDANCE_STATUS_KEY_MAP.get(status)
    return key ? t(key) : status
  }
  const checkInMethodLabel = (method: string): string => {
    const key = CHECK_IN_METHOD_KEYS[method]
    return key ? t(key) : method
  }
  const leaveStatusLabel = (status: string): string => {
    const key = LEAVE_STATUS_KEY_MAP.get(status)
    return key ? t(key) : status
  }

  return (
    <FeaturePageShell
      title={t('pageTitle')}
      description={t('pageSubtitle')}
      icon={CalendarDays}
      domain="edu"
    >
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="check">
            <UserCheck className="mr-1.5 h-4 w-4" />
            <span>{t('tabCheck')}</span>
          </TabsTrigger>
          <TabsTrigger value="stats">
            <BarChart3 className="mr-1.5 h-4 w-4" />
            <span>{t('tabStats')}</span>
          </TabsTrigger>
          <TabsTrigger value="leave">
            <ClipboardList className="mr-1.5 h-4 w-4" />
            <span>{t('tabLeave')}</span>
          </TabsTrigger>
        </TabsList>

        {/* ════════════════ Tab 1: Check-in/out ════════════════ */}
        <TabsContent value="check" className="space-y-4">
          <Card>
            <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <Input
                  type="date"
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                  className="w-40"
                />
              </div>
              <div className="flex items-center gap-2">
                <Label className="font-[weight:inherit] text-label text-muted-foreground">
                  {t('classLabel')}
                </Label>
                <ClassSelect value={selectedClassId} onChange={setSelectedClassId} />
              </div>
              {/* 「全部状态」只是 UI 哨兵值,不得进 query:后端按枚举精确匹配,把哨兵值当状态
                  筛选传过去 = 列表恒空 ⇒ 与请假筛选同一写法,在 setState 处把它归一成空串 */}
              <Select
                value={attendanceStatusFilter}
                onValueChange={(v) => setAttendanceStatusFilter(v === 'all' ? '' : v)}
              >
                <SelectTrigger className="w-32">
                  <SelectValue placeholder={t('allStatus')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('allStatus')}</SelectItem>
                  {ATTENDANCE_STATUS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {t(s.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="sm" onClick={() => setCheckInOpen(true)}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                {t('checkIn')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setBatchCheckInOpen(true)}>
                <Users className="mr-1 h-3.5 w-3.5" />
                {t('batchCheckIn')}
              </Button>
              {attendanceQuery.isLoading && (
                <div className="ml-auto flex items-center text-label text-muted-foreground">
                  <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
                  {t('loading')}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 考勤规则配置 + 扫码签到(与上方工具栏共用班级口径,面板本体在新文件里) */}
          <AttendanceRulePanel classId={selectedClassId} onClassChange={setSelectedClassId} />
          <CheckInQrPanel classId={selectedClassId} onClassChange={setSelectedClassId} />

          {attendanceQuery.error ? (
            <ErrorState
              message={t('loadRecordsFailed')}
              onRetry={() => void attendanceQuery.refetch()}
              retryLabel={tc('retry')}
              dense
            />
          ) : attendanceQuery.isLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
                {t('loadingRecords')}
              </CardContent>
            </Card>
          ) : records.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-body text-muted-foreground">
                {t('emptyRecords')}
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
                          {t('studentId')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('checkInTime')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('checkOutTime')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('status')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('checkInMethod')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('remark')}
                        </th>
                        <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                          {t('actions')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {records.map((r) => (
                        <tr key={r.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3 text-label font-mono">
                            {r.studentId.slice(0, 8)}...
                          </td>
                          <td className="px-4 py-3">
                            {r.checkInTime ? (
                              <span className="inline-flex items-center gap-1 text-label">
                                <Clock className="h-3 w-3 text-green-500" />
                                {new Date(r.checkInTime).toLocaleTimeString('zh-CN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            ) : (
                              <span className="text-label text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {r.checkOutTime ? (
                              <span className="inline-flex items-center gap-1 text-label">
                                <Clock className="h-3 w-3 text-orange-500" />
                                {new Date(r.checkOutTime).toLocaleTimeString('zh-CN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            ) : (
                              <span className="text-label text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant="secondary"
                              className={cn(
                                'text-size-badge text-white',
                                ATTENDANCE_COLOR_MAP.get(r.status) ?? 'bg-gray-500',
                              )}
                            >
                              {attendanceStatusLabel(r.status)}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-label text-muted-foreground">
                            {checkInMethodLabel(r.checkInMethod)}
                          </td>
                          <td className="max-w-[120px] truncate px-4 py-3 text-label text-muted-foreground">
                            {r.remark ?? '-'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              {r.checkInMethod === 'self' && (
                                <Badge
                                  variant="secondary"
                                  className="text-size-badge text-muted-foreground"
                                >
                                  {t('methodSelf')}
                                </Badge>
                              )}
                              {/* 签退不看 checkInMethod:学生自签过的行仍须由教师签退,
                                  若按签到方式挡掉,这些行就永远没人能签退(自签徽章只是信息标记) */}
                              {!r.checkOutTime && r.checkInTime && (
                                <Button
                                  variant="outline"
                                  size="xs"
                                  className="text-label"
                                  onClick={() => handleCheckOut(r)}
                                  disabled={checkOutMutation.isPending}
                                >
                                  <Clock className="mr-1 h-3 w-3" />
                                  {t('checkOut')}
                                </Button>
                              )}
                              {!r.checkInTime && r.checkInMethod !== 'self' && (
                                <Button
                                  variant="outline"
                                  size="xs"
                                  className="text-label"
                                  onClick={() => {
                                    setCheckInOpen(true)
                                  }}
                                >
                                  <UserCheck className="mr-1 h-3 w-3" />
                                  {t('makeUpCheckIn')}
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="xs"
                                className="text-label text-red-500"
                                onClick={() => {
                                  void confirmDialog({
                                    title: t('deleteAction'),
                                    content: tc('confirmIrreversibleDesc'),
                                    confirmText: t('deleteAction'),
                                    variant: 'danger',
                                  }).then((ok) => {
                                    if (ok) deleteAttendanceMutation.mutate(r.id)
                                  })
                                }}
                                disabled={deleteAttendanceMutation.isPending}
                              >
                                {t('deleteAction')}
                              </Button>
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

        {/* ════════════════ Tab 2: Stats ════════════════ */}
        <TabsContent value="stats" className="space-y-4">
          <Card>
            <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
              <div className="flex items-center gap-1 rounded-md p-0.5">
                {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                  <Button
                    key={p}
                    variant={statsPeriod === p ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setStatsPeriod(p)}
                  >
                    {t(STATS_PERIOD_KEYS[p])}
                  </Button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Label className="font-[weight:inherit] text-label text-muted-foreground">
                  {t('classLabel')}
                </Label>
                <ClassSelect value={selectedClassId} onChange={setSelectedClassId} />
              </div>
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-muted-foreground" />
                <Input
                  type="date"
                  value={statsStartDate}
                  onChange={(e) => setStatsStartDate(e.target.value)}
                  className="w-36"
                />
                <span className="text-label text-muted-foreground">~</span>
                <Input
                  type="date"
                  value={statsEndDate}
                  onChange={(e) => setStatsEndDate(e.target.value)}
                  className="w-36"
                />
              </div>
              {statsQuery.isLoading && (
                <Loading iconOnly size="md" className="ml-auto h-4 w-4 text-muted-foreground" />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="min-[640px]:p-3 p-3">
              <ExportButton
                defaultStartDate={statsStartDate}
                defaultEndDate={statsEndDate}
                defaultClassId={selectedClassId}
              />
            </CardContent>
          </Card>

          {statsQuery.error ? (
            <ErrorState
              message={t('loadStatsFailed')}
              onRetry={() => void statsQuery.refetch()}
              retryLabel={tc('retry')}
              dense
            />
          ) : statsQuery.isLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
                {t('loadingStats')}
              </CardContent>
            </Card>
          ) : stats ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-body font-medium text-muted-foreground">
                      {t('statsTotal')}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-3xl font-bold">{stats.total}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-body font-medium text-muted-foreground">
                      {t('statsAttendanceRate')}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-3xl font-bold text-green-500">{stats.attendanceRate}%</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-body font-medium text-muted-foreground">
                      {t('statsNormalAttendance')}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-3xl font-bold">{presentCount}</p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-body font-medium">
                    <TrendingUp className="h-4 w-4" />
                    <span>{t('trendChartTitle')}</span>
                  </CardTitle>
                  <CardDescription className="text-label">
                    {t('trendChartScope', { scope: statsScopeLabel })} · {t('trendChartHint')}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <AttendanceTrendChart
                    breakdown={periodRows}
                    labels={trendSegmentLabels}
                    rateLabel={t('statsAttendanceRate')}
                    countAxisLabel={t('trendCountAxisLabel')}
                    ariaLabel={t('trendChartAria', { scope: statsScopeLabel })}
                    emptyLabel={t('emptyTrend')}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-body font-medium">{t('statusDistribution')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {ATTENDANCE_STATUS.map((s) => {
                      const count =
                        stats.statusBreakdown.find((b) => b.status === s.value)?.count ?? 0
                      const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0
                      return (
                        <div key={s.value} className="space-y-1">
                          <div className="flex items-center justify-between text-label">
                            <span className="flex items-center gap-1.5">
                              <span className={cn('inline-block h-2 w-2 rounded-md', s.color)} />
                              {t(s.labelKey)}
                            </span>
                            <span className="text-muted-foreground">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-xs bg-muted">
                            <div
                              className={cn('h-full rounded-md transition-all', s.color)}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>

              {periodRows.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-body font-medium">{t('trend')}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full text-body">
                        <thead>
                          <tr className="bg-muted/40">
                            <th className="px-3 py-2 text-left font-medium text-muted-foreground">
                              {t('period')}
                            </th>
                            {ATTENDANCE_STATUS.map((s) => (
                              <th
                                key={s.value}
                                className="px-3 py-2 text-right font-medium text-muted-foreground"
                              >
                                {t(s.labelKey)}
                              </th>
                            ))}
                            <th className="px-3 py-2 text-right font-medium text-muted-foreground">
                              {t('statsAttendanceRate')}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {/* 与上方趋势图同一个聚合出口:表与图不可能各说一套 */}
                          {buildAttendanceTrendSeries(periodRows).map((point) => (
                            <tr key={point.period} className="hover:bg-muted/30">
                              <td className="px-3 py-2 text-label font-medium">{point.period}</td>
                              {ATTENDANCE_STATUS.map((s) => (
                                <td
                                  key={s.value}
                                  className="px-3 py-2 text-right text-label tabular-nums whitespace-nowrap"
                                >
                                  {point[s.value]}
                                </td>
                              ))}
                              <td className="px-3 py-2 text-right text-label tabular-nums whitespace-nowrap">
                                {point.attendanceRate}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          ) : null}
        </TabsContent>

        {/* ════════════════ Tab 3: Leave Requests ════════════════ */}
        <TabsContent value="leave" className="space-y-4">
          <Card>
            <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
              <Select
                value={leaveStatusFilter}
                onValueChange={(v) => setLeaveStatusFilter(v === 'all' ? '' : v)}
              >
                <SelectTrigger className="w-32">
                  <SelectValue placeholder={t('allStatus')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('allStatus')}</SelectItem>
                  {LEAVE_STATUS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {t(s.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-muted-foreground" />
                <Input
                  type="date"
                  value={leaveStartDate}
                  onChange={(e) => setLeaveStartDate(e.target.value)}
                  className="w-36"
                />
                <span className="text-label text-muted-foreground">~</span>
                <Input
                  type="date"
                  value={leaveEndDate}
                  onChange={(e) => setLeaveEndDate(e.target.value)}
                  className="w-36"
                />
              </div>
              <Button size="sm" onClick={() => setLeaveOpen(true)}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                {t('submitLeave')}
              </Button>
              {leaveQuery.isLoading && (
                <div className="ml-auto flex items-center text-label text-muted-foreground">
                  <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
                  {t('loading')}
                </div>
              )}
            </CardContent>
          </Card>

          {leaveQuery.error ? (
            <ErrorState
              message={t('loadLeavesFailed')}
              onRetry={() => void leaveQuery.refetch()}
              retryLabel={tc('retry')}
              dense
            />
          ) : leaveQuery.isLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
                {t('loadingLeaves')}
              </CardContent>
            </Card>
          ) : leaves.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-body text-muted-foreground">
                {t('emptyLeaves')}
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
                          {t('studentId')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('type')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('dateRange')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('days')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('reason')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('status')}
                        </th>
                        <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                          {t('actions')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaves.map((l) => (
                        <tr key={l.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3 text-label font-mono">
                            {l.studentId.slice(0, 8)}...
                          </td>
                          <td className="px-4 py-3 text-label">{formatLeaveTypeLabel(l.leaveType, t)}</td>
                          <td className="px-4 py-3 text-label">
                            {l.startDate} ~ {l.endDate}
                          </td>
                          <td className="px-4 py-3 text-label">
                            {t('daysWithUnit', { count: l.totalDays })}
                          </td>
                          <td className="px-4 py-3 text-label text-muted-foreground">
                            <TruncatedText value={l.reason} className="max-w-[150px]" />
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant="secondary"
                              className={cn(
                                'text-size-badge text-white',
                                LEAVE_STATUS_COLOR_MAP.get(l.status) ?? 'bg-gray-500',
                              )}
                            >
                              {leaveStatusLabel(l.status)}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              {l.status === 'pending' && (
                                <Button
                                  variant="outline"
                                  size="xs"
                                  className="text-label"
                                  onClick={() => {
                                    setApprovingLeave(l)
                                    setApproveOpen(true)
                                  }}
                                >
                                  <CheckCircle2 className="mr-1 h-3 w-3" />
                                  {t('approveAction')}
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="xs"
                                className="text-label text-red-500"
                                onClick={() => handleDeleteLeave(l.id)}
                                disabled={deleteLeaveMutation.isPending}
                              >
                                {t('deleteAction')}
                              </Button>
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
      </Tabs>

      {/* Dialogs */}
      <CheckInDialog
        open={checkInOpen}
        onOpenChange={setCheckInOpen}
        classId={selectedClassId}
        defaultDate={attendanceDate}
        today={today}
        onSave={handleCheckIn}
      />

      <LeaveDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        classId={selectedClassId}
        onSave={handleCreateLeave}
      />

      <ApproveDialog
        open={approveOpen}
        onOpenChange={setApproveOpen}
        leave={approvingLeave}
        onApprove={handleApprove}
      />

      <BatchCheckInDialog
        open={batchCheckInOpen}
        onOpenChange={setBatchCheckInOpen}
        defaultDate={attendanceDate}
        defaultClassId={selectedClassId}
        today={today}
        onDone={invalidateAttendance}
      />
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
