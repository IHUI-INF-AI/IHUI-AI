// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
  Utensils,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react'

import { FeaturePageShell } from '@/components/layout'
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Tabs, TabsContent, TabsList, TabsTrigger } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import {
  eduClassList,
  eduHistoryAttendance,
  eduHistoryIssues,
  eduHistoryMeals,
  eduHistoryOverview,
  eduHistoryPayments,
  eduHistoryResolveIssue,
  eduHistorySources,
  eduHistoryStudents,
} from '@ihui/api-client'
import { ListPager } from '@/components/common'

interface Overview {
  sourceCount: number
  physicalRows: number
  nonemptyRows: number
  students: number
  enrollments: number
  paymentFacts: number
  acceptedAmount: number
  pendingAmount: number
  pendingCount: number
  paymentRecords: number
  paymentRecordAmount: number
  attendanceFacts: number
  attendanceRecords: number
  mealTemplates: number
  openIssues: number
  ignoredIssues: number
  classes: Array<{
    class_name: string
    enrollments: number
    total_fee: string
    paid_amount: string
  }>
  categories: Array<{
    category: string
    sources: number
    physical_rows: number
    nonempty_rows: number
  }>
  latestBatch: {
    id: string
    status: string
    finished_at: string | null
    normalization_stats: Record<string, unknown>
  } | null
}

interface ClassRow {
  id: string
  name: string
  businessLine: string
}

interface StudentRow {
  student_id: string
  student_name: string
  phone: string | null
  class_id: string
  class_name: string
  enrollment_id: string
  enroll_date: string | null
  total_fee: string
  paid_amount: string
  status: string
  attendance_total: number
  attendance_present: number
  attendanceRate: number | null
}

interface PaymentRow {
  id: string
  student_name: string
  class_name: string
  fee_category: string
  fee_item: string
  amount: string
  occurred_on: string | null
  date_precision: string
  raw_date_text: string | null
  raw_amount_text: string | null
  confidence: string
  review_status: string
  source_sheet: string
  source_row_no: number
  remark: string | null
}

interface AttendanceRow {
  id: string
  student_name: string
  class_name: string
  date: string
  status: string
  raw_status: string
  remark: string | null
  source_sheet: string
  source_row_no: number
}

interface SourceRow {
  id: string
  category: string
  workbook_title: string
  sheet_name: string
  is_hidden: boolean
  actual_range: string
  physical_rows: number
  col_count: number
  nonempty_rows: number
  source_url?: string | null
}

interface IssueRow {
  id: string
  source_sheet: string | null
  source_row_no: number | null
  entity: string
  severity: string
  code: string
  message: string
  payload: Record<string, unknown>
  status: string
  resolved_at: string | null
}

interface MealWeek {
  weekIndex: number
  days: Array<{ dayOfWeek: number; meals: Record<string, string[]> }>
}

const DAY_KEYS = [
  'dayMon',
  'dayTue',
  'dayWed',
  'dayThu',
  'dayFri',
  'daySat',
  'daySun',
] as const
const MEAL_KEYS: Record<string, string> = {
  breakfast: 'mealBreakfast',
  snack: 'mealSnack',
  lunch: 'mealLunch',
  afternoon_snack: 'mealAfternoonSnack',
  dinner: 'mealDinner',
}

const CATEGORY_KEYS: Record<string, string> = {
  leads: 'catLeads',
  payments: 'catPayments',
  attendance: 'catAttendance',
  meals: 'catMeals',
}

function money(value: unknown): string {
  const n = Number(value ?? 0)
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 })
}

function dateText(value: unknown): string {
  if (!value) return '—'
  return String(value).slice(0, 10)
}

function StatusBadge({ status }: { status: string }) {
  const t = useTranslations('eduHistory')
  if (status === 'accepted') return <Badge className="bg-emerald-600">{t('statusAccepted')}</Badge>
  if (status === 'needs_review')
    return <Badge className="bg-amber-500">{t('statusNeedsReview')}</Badge>
  if (status === 'rejected') return <Badge className="bg-rose-600">{t('statusRejected')}</Badge>
  return <Badge variant="secondary">{status || t('statusUnknown')}</Badge>
}

function AttendanceBadge({ status }: { status: string }) {
  const t = useTranslations('eduHistory')
  if (status === 'present') return <Badge className="bg-emerald-600">{t('attPresent')}</Badge>
  if (status === 'absent') return <Badge className="bg-rose-600">{t('attAbsent')}</Badge>
  if (status === 'leave') return <Badge className="bg-amber-500">{t('attLeave')}</Badge>
  if (status === 'late') return <Badge className="bg-sky-600">{t('attLate')}</Badge>
  if (status === 'early') return <Badge className="bg-violet-600">{t('attEarly')}</Badge>
  return <Badge variant="secondary">{status}</Badge>
}

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string
  value: string
  hint?: string
  icon: React.ComponentType<{ className?: string }>
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between p-4">
        <div>
          <p className="font-[weight:inherit] text-body text-muted-foreground">{label}</p>
          <p className="mt-1 text-display font-semibold tabular-nums">{value}</p>
          {hint ? (
            <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">{hint}</p>
          ) : null}
        </div>
        <div className="rounded-lg bg-muted p-2">
          <Icon className="h-5 w-5 text-muted-foreground" />
        </div>
      </CardContent>
    </Card>
  )
}

function Pager({
  page,
  totalPages,
  onChange,
}: {
  page: number
  totalPages: number
  onChange: (p: number) => void
}) {
  const t = useTranslations('eduHistory')
  if (totalPages <= 1) return null
  return (
    <ListPager
      summary=""
      page={page}
      totalPages={totalPages}
      pageLabel={`${page} / ${totalPages}`}
      prevLabel={t('prevPage')}
      nextLabel={t('nextPage')}
      onPrev={() => onChange(page - 1)}
      onNext={() => onChange(page + 1)}
    />
  )
}

function TableShell({ children }: { children: React.ReactNode }) {
  return <div className="table-shell">{children}</div>
}

export default function PageClient() {
  const t = useTranslations('eduHistory')
  const qc = useQueryClient()
  const [tab, setTab] = React.useState('overview')
  const [studentPage, setStudentPage] = React.useState(1)
  const [studentInput, setStudentInput] = React.useState('')
  const [studentKeyword, setStudentKeyword] = React.useState('')
  const [studentClassId, setStudentClassId] = React.useState('all')
  const [paymentPage, setPaymentPage] = React.useState(1)
  const [paymentStatus, setPaymentStatus] = React.useState('all')
  const [paymentClassId, setPaymentClassId] = React.useState('all')
  const [attendancePage, setAttendancePage] = React.useState(1)
  const [attendanceStatus, setAttendanceStatus] = React.useState('all')
  const [attendanceClassId, setAttendanceClassId] = React.useState('all')
  const [attendanceFrom, setAttendanceFrom] = React.useState('')
  const [attendanceTo, setAttendanceTo] = React.useState('')

  const overviewQuery = useQuery({
    queryKey: ['edu-history', 'overview'],
    queryFn: async () => {
      const r = await eduHistoryOverview<Overview>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const classesQuery = useQuery({
    queryKey: ['edu-history', 'classes'],
    queryFn: async () => {
      const r = await eduClassList<{ list: ClassRow[] }>({ page: 1, pageSize: 100 })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const studentsQuery = useQuery({
    queryKey: ['edu-history', 'students', studentPage, studentKeyword, studentClassId],
    enabled: tab === 'students',
    queryFn: async () => {
      const r = await eduHistoryStudents<{ list: StudentRow[]; total: number; totalPages: number }>(
        {
          page: studentPage,
          pageSize: 50,
          keyword: studentKeyword || undefined,
          classId: studentClassId === 'all' ? undefined : studentClassId,
        },
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const paymentsQuery = useQuery({
    queryKey: ['edu-history', 'payments', paymentPage, paymentStatus, paymentClassId],
    enabled: tab === 'payments',
    queryFn: async () => {
      const r = await eduHistoryPayments<{
        list: PaymentRow[]
        total: number
        totalPages: number
        sumAmount: number
      }>({
        page: paymentPage,
        pageSize: 50,
        status: paymentStatus,
        classId: paymentClassId === 'all' ? undefined : paymentClassId,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const attendanceQuery = useQuery({
    queryKey: [
      'edu-history',
      'attendance',
      attendancePage,
      attendanceStatus,
      attendanceClassId,
      attendanceFrom,
      attendanceTo,
    ],
    enabled: tab === 'attendance',
    queryFn: async () => {
      const r = await eduHistoryAttendance<{
        list: AttendanceRow[]
        total: number
        totalPages: number
        stats: Array<{ status: string; count: number }>
      }>({
        page: attendancePage,
        pageSize: 50,
        status: attendanceStatus,
        classId: attendanceClassId === 'all' ? undefined : attendanceClassId,
        from: attendanceFrom || undefined,
        to: attendanceTo || undefined,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const mealsQuery = useQuery({
    queryKey: ['edu-history', 'meals'],
    enabled: tab === 'meals',
    queryFn: async () => {
      const r = await eduHistoryMeals<{ weeks: MealWeek[]; total: number }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const sourcesQuery = useQuery({
    queryKey: ['edu-history', 'sources'],
    enabled: tab === 'sources',
    queryFn: async () => {
      const r = await eduHistorySources<{ list: SourceRow[]; total: number }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const issuesQuery = useQuery({
    queryKey: ['edu-history', 'issues'],
    queryFn: async () => {
      const r = await eduHistoryIssues<{ list: IssueRow[]; total: number }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const ignoredIssuesQuery = useQuery({
    queryKey: ['edu-history', 'issues', 'ignored'],
    queryFn: async () => {
      const r = await eduHistoryIssues<{ list: IssueRow[]; total: number }>({ status: 'ignored' })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const resolveMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'open' | 'resolved' | 'ignored' }) => {
      const r = await eduHistoryResolveIssue(id, status)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['edu-history', 'issues'] }),
        qc.invalidateQueries({ queryKey: ['edu-history', 'overview'] }),
      ])
    },
  })

  const overview = overviewQuery.data
  const classes = classesQuery.data?.list ?? []

  const classSelect = (
    value: string,
    onChange: (v: string) => void,
    placeholder = t('allClasses'),
  ) => (
    <Select
      value={value}
      onValueChange={(v) => {
        onChange(v)
        setStudentPage(1)
        setPaymentPage(1)
        setAttendancePage(1)
      }}
    >
      <SelectTrigger className="w-[180px]">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{placeholder}</SelectItem>
        {classes.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {c.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )

  return (
    <FeaturePageShell
      title={t('title')}
      description={t('description')}
      icon={Database}
      domain="edu"
    >
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <StatCard
            label={t('statStudents')}
            value={String(overview?.students ?? '—')}
            hint={t('statStudentsHint', { count: overview?.enrollments ?? 0 })}
            icon={Users}
          />
          <StatCard
            label={t('statPayments')}
            value={`¥${money(overview?.acceptedAmount)}`}
            hint={t('statPaymentsHint', { count: overview?.paymentRecords ?? 0 })}
            icon={Wallet}
          />
          <StatCard
            label={t('statAttendance')}
            value={String(overview?.attendanceRecords ?? '—')}
            hint={t('statAttendanceHint')}
            icon={CalendarCheck}
          />
          <StatCard
            label={t('statMeals')}
            value={String(overview?.mealTemplates ?? '—')}
            hint={t('statMealsHint')}
            icon={Utensils}
          />
          <StatCard
            label={t('statReview')}
            value={String(overview?.openIssues ?? '—')}
            hint={t('statReviewHint', {
              amount: money(overview?.pendingAmount),
              count: overview?.ignoredIssues ?? 0,
            })}
            icon={AlertTriangle}
          />
        </div>

        {overviewQuery.isError ? (
          <Card>
            <CardContent className="font-[weight:inherit] p-4 text-body text-destructive">
              {t('overviewLoadFailed', { message: String((overviewQuery.error as Error).message) })}
            </CardContent>
          </Card>
        ) : null}

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="flex h-auto flex-wrap justify-start">
            <TabsTrigger value="overview">{t('tabOverview')}</TabsTrigger>
            <TabsTrigger value="students">{t('tabStudents')}</TabsTrigger>
            <TabsTrigger value="payments">{t('tabPayments')}</TabsTrigger>
            <TabsTrigger value="attendance">{t('tabAttendance')}</TabsTrigger>
            <TabsTrigger value="meals">{t('tabMeals')}</TabsTrigger>
            <TabsTrigger value="sources">{t('tabSources')}</TabsTrigger>
            <TabsTrigger value="issues">{t('tabIssues')}</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{t('archiveTitle')}</CardTitle>
                <CardDescription>
                  {t('archiveDesc', {
                    sources: overview?.sourceCount ?? 0,
                    physical: overview?.physicalRows ?? 0,
                    nonempty: overview?.nonemptyRows ?? 0,
                  })}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 md:grid-cols-2">
                <div className="rounded-lg p-3">
                  <p className="text-body font-medium">{t('latestBatch')}</p>
                  <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                    {overview?.latestBatch
                      ? `${overview.latestBatch.status} · ${dateText(overview.latestBatch.finished_at)}`
                       : t('noBatch')}
                  </p>
                  {!overview?.latestBatch && (
                    <div className="mt-2">
                      <AiAssistButton ctx={{ channel: 'list', errorCode: 'edu.batch_empty' }} />
                    </div>
                  )}
                </div>
                <div className="rounded-lg p-3">
                  <p className="text-body font-medium">{t('amountBasis')}</p>
                  <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                    {t('amountBasisDesc', {
                      accepted: money(overview?.acceptedAmount),
                      pending: money(overview?.pendingAmount),
                    })}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('classDistTitle')}</CardTitle>
                <CardDescription>{t('classDistDesc')}</CardDescription>
              </CardHeader>
              <CardContent>
                <TableShell>
                  <table className="font-[weight:inherit] w-full text-body">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-3 py-2 text-left">{t('colClass')}</th>
                        <th className="px-3 py-2 text-right">{t('colEnrollment')}</th>
                        <th className="px-3 py-2 text-right">{t('colReceivable')}</th>
                        <th className="px-3 py-2 text-right">{t('colReceived')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(overview?.classes ?? []).map((c) => (
                        <tr key={c.class_name} className="even:bg-muted/30">
                          <td className="px-3 py-2">{c.class_name}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{c.enrollments}</td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            ¥{money(c.total_fee)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            ¥{money(c.paid_amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableShell>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('sourceCatTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {(overview?.categories ?? []).map((c) => (
                  <div key={c.category} className="rounded-lg p-3">
                    <p className="text-body font-medium">
                      {CATEGORY_KEYS[c.category] ? t(CATEGORY_KEYS[c.category]!) : c.category}
                    </p>
                    <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                      {t('sourceCatLine', { sources: c.sources, rows: c.nonempty_rows })}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="students" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{t('studentsTitle')}</CardTitle>
                <CardDescription>
                  {t('studentsDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <SearchInput
                    value={studentInput}
                    placeholder={t('searchStudents')}
                    onChange={(e) => setStudentInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        setStudentPage(1)
                        setStudentKeyword(studentInput.trim())
                      }
                    }}
                    wrapperClassName="w-[240px]"
                  />
                  <Button
                    variant="outline"
                    onClick={() => {
                      setStudentPage(1)
                      setStudentKeyword(studentInput.trim())
                    }}
                  >
                    {t('search')}
                  </Button>
                  {classSelect(studentClassId, setStudentClassId)}
                </div>

                {studentsQuery.isLoading ? (
                  <div className="font-[weight:inherit] flex items-center gap-2 text-body text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> {t('loadingShort')}
                  </div>
                ) : (
                  <TableShell>
                    <table className="font-[weight:inherit] w-full text-body">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="px-3 py-2 text-left">{t('colStudent')}</th>
                          <th className="px-3 py-2 text-left">{t('colClass')}</th>
                          <th className="px-3 py-2 text-right">{t('colEnrollDate')}</th>
                          <th className="px-3 py-2 text-right">{t('colReceivable')}</th>
                          <th className="px-3 py-2 text-right">{t('colReceived')}</th>
                          <th className="px-3 py-2 text-right">{t('colAttendanceRate')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(studentsQuery.data?.list ?? []).map((s) => (
                          <tr key={s.enrollment_id} className="even:bg-muted/30">
                            <td className="px-3 py-2">
                              <div className="font-medium">{s.student_name}</div>
                              <div className="font-[weight:inherit] text-label text-muted-foreground">
                                {s.phone ? t('phoneRegistered') : t('phoneMissing')}
                              </div>
                            </td>
                            <td className="px-3 py-2">{s.class_name}</td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {dateText(s.enroll_date)}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              ¥{money(s.total_fee)}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              ¥{money(s.paid_amount)}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {s.attendanceRate === null || s.attendanceRate === undefined
                                ? '—'
                                : `${s.attendanceRate}%`}
                              <span className="font-[weight:inherit] ml-1 text-label text-muted-foreground">
                                ({s.attendance_present}/{s.attendance_total})
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </TableShell>
                )}
                <Pager
                  page={studentPage}
                  totalPages={studentsQuery.data?.totalPages ?? 0}
                  onChange={setStudentPage}
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="payments" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{t('paymentsTitle')}</CardTitle>
                <CardDescription>
                  {t('paymentsDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {classSelect(paymentClassId, setPaymentClassId)}
                  <Select
                    value={paymentStatus}
                    onValueChange={(v) => {
                      setPaymentStatus(v)
                      setPaymentPage(1)
                    }}
                  >
                    <SelectTrigger className="w-[160px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('allStatuses')}</SelectItem>
                      <SelectItem value="accepted">{t('filterAccepted')}</SelectItem>
                      <SelectItem value="needs_review">{t('filterNeedsReview')}</SelectItem>
                    </SelectContent>
                  </Select>
                  <span className="font-[weight:inherit] self-center text-body text-muted-foreground">
                    {t('paymentTotal', {
                      amount: money(paymentsQuery.data?.sumAmount),
                      count: paymentsQuery.data?.total ?? 0,
                    })}
                  </span>
                </div>
                {paymentsQuery.isLoading ? (
                  <div className="font-[weight:inherit] flex items-center gap-2 text-body text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> {t('loadingShort')}
                  </div>
                ) : (
                  <TableShell>
                    <table className="font-[weight:inherit] w-full text-body">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="px-3 py-2 text-left">{t('colStudent')}</th>
                          <th className="px-3 py-2 text-left">{t('colClass')}</th>
                          <th className="px-3 py-2 text-left">{t('colItem')}</th>
                          <th className="px-3 py-2 text-right">{t('colAmount')}</th>
                          <th className="px-3 py-2 text-right">{t('colDate')}</th>
                          <th className="px-3 py-2 text-left">{t('colStatus')}</th>
                          <th className="px-3 py-2 text-left">{t('colSource')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(paymentsQuery.data?.list ?? []).map((p) => (
                          <tr key={p.id} className="even:bg-muted/30">
                            <td className="px-3 py-2 font-medium">{p.student_name}</td>
                            <td className="px-3 py-2">{p.class_name}</td>
                            <td className="px-3 py-2">
                              <div>{p.fee_item}</div>
                              <div className="font-[weight:inherit] text-label text-muted-foreground">
                                {p.fee_category}
                              </div>
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              ¥{money(p.amount)}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {p.occurred_on
                                ? dateText(p.occurred_on)
                                : p.raw_date_text || t('unknownDate')}
                            </td>
                            <td className="px-3 py-2">
                              <StatusBadge status={p.review_status} />
                            </td>
                            <td className="font-[weight:inherit] px-3 py-2 text-label text-muted-foreground">
                              {p.source_sheet} #{p.source_row_no}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </TableShell>
                )}
                <Pager
                  page={paymentPage}
                  totalPages={paymentsQuery.data?.totalPages ?? 0}
                  onChange={setPaymentPage}
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="attendance" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{t('attendanceTitle')}</CardTitle>
                <CardDescription>
                  {t('attendanceDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {classSelect(attendanceClassId, setAttendanceClassId)}
                  <Select
                    value={attendanceStatus}
                    onValueChange={(v) => {
                      setAttendanceStatus(v)
                      setAttendancePage(1)
                    }}
                  >
                    <SelectTrigger className="w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('allStatuses')}</SelectItem>
                      <SelectItem value="present">{t('filterPresent')}</SelectItem>
                      <SelectItem value="absent">{t('filterAbsent')}</SelectItem>
                      <SelectItem value="leave">{t('filterLeave')}</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    type="date"
                    className="w-[150px]"
                    value={attendanceFrom}
                    onChange={(e) => {
                      setAttendanceFrom(e.target.value)
                      setAttendancePage(1)
                    }}
                  />
                  <Input
                    type="date"
                    className="w-[150px]"
                    value={attendanceTo}
                    onChange={(e) => {
                      setAttendanceTo(e.target.value)
                      setAttendancePage(1)
                    }}
                  />
                  <span className="font-[weight:inherit] self-center text-body text-muted-foreground">
                    {t('attendanceTotal', { count: attendanceQuery.data?.total ?? 0 })}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(attendanceQuery.data?.stats ?? []).map((s) => (
                    <Badge key={s.status} variant="secondary">
                      {s.status} {s.count}
                    </Badge>
                  ))}
                </div>
                {attendanceQuery.isLoading ? (
                  <div className="font-[weight:inherit] flex items-center gap-2 text-body text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> {t('loadingShort')}
                  </div>
                ) : (
                  <TableShell>
                    <table className="font-[weight:inherit] w-full text-body">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="px-3 py-2 text-left">{t('colStudent')}</th>
                          <th className="px-3 py-2 text-left">{t('colClass')}</th>
                          <th className="px-3 py-2 text-right">{t('colDate')}</th>
                          <th className="px-3 py-2 text-left">{t('colStatus')}</th>
                          <th className="px-3 py-2 text-left">{t('colRaw')}</th>
                          <th className="px-3 py-2 text-left">{t('colSource')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(attendanceQuery.data?.list ?? []).map((a) => (
                          <tr key={a.id} className="even:bg-muted/30">
                            <td className="px-3 py-2 font-medium">{a.student_name}</td>
                            <td className="px-3 py-2">{a.class_name}</td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {dateText(a.date)}
                            </td>
                            <td className="px-3 py-2">
                              <AttendanceBadge status={a.status} />
                            </td>
                            <td className="font-[weight:inherit] px-3 py-2 text-label text-muted-foreground">
                              {a.raw_status}
                            </td>
                            <td className="font-[weight:inherit] px-3 py-2 text-label text-muted-foreground">
                              {a.source_sheet} #{a.source_row_no}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </TableShell>
                )}
                <Pager
                  page={attendancePage}
                  totalPages={attendanceQuery.data?.totalPages ?? 0}
                  onChange={setAttendancePage}
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="meals" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{t('mealsTitle')}</CardTitle>
                <CardDescription>
                  {t('mealsDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {mealsQuery.isLoading ? (
                  <div className="font-[weight:inherit] flex items-center gap-2 text-body text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> {t('loadingShort')}
                  </div>
                ) : (
                  (mealsQuery.data?.weeks ?? []).map((week) => (
                    <div key={week.weekIndex} className="space-y-2">
                      <p className="section-title-sm">{t('weekLabel', { week: week.weekIndex })}</p>
                      <TableShell>
                        <table className="font-[weight:inherit] w-full table-fixed text-label">
                          <thead className="bg-muted/50">
                            <tr>
                              <th className="w-16 px-2 py-2 text-left">{t('colMeal')}</th>
                              {DAY_KEYS.map((d) => (
                                <th key={d} className="px-2 py-2 text-left">
                                  {t(d)}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {Object.entries(MEAL_KEYS).map(([mealKey, mealLabelKey]) => (
                              <tr key={mealKey} className="align-top even:bg-muted/30">
                                <td className="px-2 py-2 font-medium">{t(mealLabelKey)}</td>
                                {DAY_KEYS.map((_, idx) => {
                                  const day = week.days.find((x) => x.dayOfWeek === idx + 1)
                                  const dishes = day?.meals?.[mealKey] ?? []
                                  return (
                                    <td key={idx} className="px-2 py-2 text-muted-foreground">
                                      {dishes.length ? dishes.join('、') : '—'}
                                    </td>
                                  )
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </TableShell>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sources" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{t('sourcesTitle')}</CardTitle>
                <CardDescription>
                  {t('sourcesDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {sourcesQuery.isLoading ? (
                  <div className="font-[weight:inherit] flex items-center gap-2 text-body text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> {t('loadingShort')}
                  </div>
                ) : (
                  <TableShell>
                    <table className="font-[weight:inherit] w-full text-body">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="px-3 py-2 text-left">{t('colCategory')}</th>
                          <th className="px-3 py-2 text-left">{t('colWorksheet')}</th>
                          <th className="px-3 py-2 text-left">{t('colRange')}</th>
                          <th className="px-3 py-2 text-right">{t('colPhysicalRows')}</th>
                          <th className="px-3 py-2 text-right">{t('colNonemptyRows')}</th>
                          <th className="px-3 py-2 text-left">{t('colHidden')}</th>
                          <th className="px-3 py-2 text-left">{t('colFeishu')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(sourcesQuery.data?.list ?? []).map((s) => (
                          <tr key={s.id} className="even:bg-muted/30">
                            <td className="px-3 py-2">
                              {CATEGORY_KEYS[s.category] ? t(CATEGORY_KEYS[s.category]!) : s.category}
                            </td>
                            <td className="px-3 py-2">
                              <div className="font-medium">{s.sheet_name}</div>
                              <div className="font-[weight:inherit] text-label text-muted-foreground">
                                {s.workbook_title}
                              </div>
                            </td>
                            <td className="font-[weight:inherit] px-3 py-2 text-label text-muted-foreground">
                              {s.actual_range}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">{s.physical_rows}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{s.nonempty_rows}</td>
                            <td className="px-3 py-2">{s.is_hidden ? t('yes') : t('no')}</td>
                            <td className="px-3 py-2">
                              {s.source_url ? (
                                <a
                                  className="font-[weight:inherit] text-label text-primary underline underline-offset-4"
                                  href={s.source_url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {t('open')}
                                </a>
                              ) : (
                                <span className="font-[weight:inherit] text-label text-muted-foreground">
                                  —
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </TableShell>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="issues" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{t('issuesTitle')}</CardTitle>
                <CardDescription>
                  {t('issuesDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {issuesQuery.isLoading ? (
                  <div className="font-[weight:inherit] flex items-center gap-2 text-body text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> {t('loadingShort')}
                  </div>
                ) : (issuesQuery.data?.list ?? []).length === 0 ? (
                  <div className="font-[weight:inherit] flex items-center gap-2 text-body text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" /> {t('noIssues')}
                  </div>
                ) : (
                  <TableShell>
                    <table className="font-[weight:inherit] w-full text-body">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="px-3 py-2 text-left">{t('colSource')}</th>
                          <th className="px-3 py-2 text-left">{t('colIssue')}</th>
                          <th className="px-3 py-2 text-left">{t('colRaw')}</th>
                          <th className="px-3 py-2 text-right">{t('actions')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(issuesQuery.data?.list ?? []).map((i) => (
                          <tr key={i.id} className="align-top even:bg-muted/30">
                            <td className="font-[weight:inherit] px-3 py-2 text-label text-muted-foreground">
                              {i.source_sheet} {i.source_row_no ? `#${i.source_row_no}` : ''}
                            </td>
                            <td className="px-3 py-2">
                              <div className="font-medium">{i.message}</div>
                              <div className="font-[weight:inherit] text-label text-muted-foreground">
                                {i.code}
                              </div>
                            </td>
                            <td className="font-[weight:inherit] max-w-[360px] px-3 py-2 text-label text-muted-foreground">
                              <div className="line-clamp-2 break-all">
                                {JSON.stringify(i.payload)}
                              </div>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={resolveMutation.isPending}
                                  onClick={() =>
                                    resolveMutation.mutate({ id: i.id, status: 'resolved' })
                                  }
                                >
                                  <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> {t('resolved')}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={resolveMutation.isPending}
                                  onClick={() =>
                                    resolveMutation.mutate({ id: i.id, status: 'ignored' })
                                  }
                                >
                                  <XCircle className="mr-1 h-3.5 w-3.5" /> {t('ignore')}
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </TableShell>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>
                  {t('ignoredTitle')}
                  {ignoredIssuesQuery.data?.total
                    ? t('ignoredExtra', { count: ignoredIssuesQuery.data.total })
                    : ''}
                </CardTitle>
                <CardDescription>
                  {t('ignoredDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {ignoredIssuesQuery.isLoading ? (
                  <div className="font-[weight:inherit] flex items-center gap-2 text-body text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> {t('loadingShort')}
                  </div>
                ) : (ignoredIssuesQuery.data?.list ?? []).length === 0 ? (
                  <div className="font-[weight:inherit] text-body text-muted-foreground">
                    {t('noIgnored')}
                  </div>
                ) : (
                  <TableShell>
                    <table className="font-[weight:inherit] w-full text-body">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="px-3 py-2 text-left">{t('colSource')}</th>
                          <th className="px-3 py-2 text-left">{t('colArchiveReason')}</th>
                          <th className="px-3 py-2 text-left">{t('colRaw')}</th>
                          <th className="px-3 py-2 text-right">{t('actions')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(ignoredIssuesQuery.data?.list ?? []).map((i) => (
                          <tr key={i.id} className="align-top even:bg-muted/30">
                            <td className="font-[weight:inherit] px-3 py-2 text-label text-muted-foreground">
                              {i.source_sheet} {i.source_row_no ? `#${i.source_row_no}` : ''}
                            </td>
                            <td className="px-3 py-2">
                              <div className="font-medium">{i.message}</div>
                              <div className="font-[weight:inherit] text-label text-muted-foreground">
                                {i.code}
                              </div>
                            </td>
                            <td className="font-[weight:inherit] max-w-[360px] px-3 py-2 text-label text-muted-foreground">
                              <div className="line-clamp-2 break-all">
                                {JSON.stringify(i.payload)}
                              </div>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={resolveMutation.isPending}
                                onClick={() => resolveMutation.mutate({ id: i.id, status: 'open' })}
                              >
                                <RefreshCw className="mr-1 h-3.5 w-3.5" /> {t('reopen')}
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </TableShell>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
