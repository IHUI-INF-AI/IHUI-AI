// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
  Search,
  Utensils,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react'

import { FeaturePageShell } from '@/components/layout'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@ihui/ui-react'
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

const DAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const MEAL_NAMES: Record<string, string> = {
  breakfast: '早餐',
  snack: '间点',
  lunch: '午餐',
  afternoon_snack: '午点',
  dinner: '晚餐',
}

const CATEGORY_NAMES: Record<string, string> = {
  leads: '招生线索',
  payments: '缴费',
  attendance: '出勤',
  meals: '食谱',
}

function money(value: unknown): string {
  const n = Number(value ?? 0)
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
}

function dateText(value: unknown): string {
  if (!value) return '—'
  return String(value).slice(0, 10)
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'accepted') return <Badge className="bg-emerald-600">已确认</Badge>
  if (status === 'needs_review') return <Badge className="bg-amber-500">待复核</Badge>
  if (status === 'rejected') return <Badge className="bg-rose-600">已驳回</Badge>
  return <Badge variant="secondary">{status || '未知'}</Badge>
}

function AttendanceBadge({ status }: { status: string }) {
  if (status === 'present') return <Badge className="bg-emerald-600">出勤</Badge>
  if (status === 'absent') return <Badge className="bg-rose-600">缺勤</Badge>
  if (status === 'leave') return <Badge className="bg-amber-500">请假</Badge>
  if (status === 'late') return <Badge className="bg-sky-600">迟到</Badge>
  if (status === 'early') return <Badge className="bg-violet-600">早退</Badge>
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
  if (totalPages <= 1) return null
  return (
    <div className="flex items-center justify-end gap-2 pt-2">
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        上一页
      </Button>
      <span className="font-[weight:inherit] text-body text-muted-foreground">
        {page} / {totalPages}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        下一页
      </Button>
    </div>
  )
}

function TableShell({ children }: { children: React.ReactNode }) {
  return <div className="overflow-x-auto rounded-lg border">{children}</div>
}

export default function PageClient() {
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

  const classSelect = (value: string, onChange: (v: string) => void, placeholder = '全部班级') => (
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
      title="公司历史数据"
      description="飞书知识库 31 张工作表归一化后的学生、缴费、出勤、食谱与待复核问题；原始单元格仍保留在归档层。"
      icon={Database}
      domain="edu"
    >
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <StatCard
            label="历史学生"
            value={String(overview?.students ?? '—')}
            hint={`${overview?.enrollments ?? 0} 条报名关系`}
            icon={Users}
          />
          <StatCard
            label="已确认缴费"
            value={`¥${money(overview?.acceptedAmount)}`}
            hint={`${overview?.paymentRecords ?? 0} 条可入账流水`}
            icon={Wallet}
          />
          <StatCard
            label="历史出勤"
            value={String(overview?.attendanceRecords ?? '—')}
            hint="已同步到考勤记录"
            icon={CalendarCheck}
          />
          <StatCard
            label="食谱模板"
            value={String(overview?.mealTemplates ?? '—')}
            hint="按周/星期/餐次保存"
            icon={Utensils}
          />
          <StatCard
            label="待复核"
            value={String(overview?.openIssues ?? '—')}
            hint={`涉及 ¥${money(overview?.pendingAmount)} 未确认金额；另有 ${overview?.ignoredIssues ?? 0} 条仅归档`}
            icon={AlertTriangle}
          />
        </div>

        {overviewQuery.isError ? (
          <Card>
            <CardContent className="font-[weight:inherit] p-4 text-body text-destructive">
              总览加载失败：{String((overviewQuery.error as Error).message)}
            </CardContent>
          </Card>
        ) : null}

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="flex h-auto flex-wrap justify-start">
            <TabsTrigger value="overview">概览</TabsTrigger>
            <TabsTrigger value="students">学生</TabsTrigger>
            <TabsTrigger value="payments">缴费</TabsTrigger>
            <TabsTrigger value="attendance">出勤</TabsTrigger>
            <TabsTrigger value="meals">食谱</TabsTrigger>
            <TabsTrigger value="sources">来源表</TabsTrigger>
            <TabsTrigger value="issues">待复核</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>归档与归一化口径</CardTitle>
                <CardDescription>
                  原始归档 {overview?.sourceCount ?? 0} 张表、{overview?.physicalRows ?? 0}{' '}
                  行，其中非空 {overview?.nonemptyRows ?? 0}{' '}
                  行。能确认的进业务表，不能确认的进待复核，不猜日期和金额。
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 md:grid-cols-2">
                <div className="rounded-lg border p-3">
                  <p className="text-body font-medium">最近归一化批次</p>
                  <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                    {overview?.latestBatch
                      ? `${overview.latestBatch.status} · ${dateText(overview.latestBatch.finished_at)}`
                      : '暂无批次'}
                  </p>
                  {!overview?.latestBatch && (
                    <div className="mt-2">
                      <AiAssistButton ctx={{ channel: 'list', errorCode: 'edu.batch_empty' }} />
                    </div>
                  )}
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-body font-medium">金额口径</p>
                  <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                    已确认 ¥{money(overview?.acceptedAmount)}；待复核 ¥
                    {money(overview?.pendingAmount)}。 未确认日期的金额不会写进日结/月结。
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>班级分布</CardTitle>
                <CardDescription>归一化后的报名与缴费汇总</CardDescription>
              </CardHeader>
              <CardContent>
                <TableShell>
                  <table className="font-[weight:inherit] w-full text-body">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-3 py-2 text-left">班级</th>
                        <th className="px-3 py-2 text-right">报名</th>
                        <th className="px-3 py-2 text-right">应收</th>
                        <th className="px-3 py-2 text-right">已收</th>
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
                <CardTitle>来源分类</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {(overview?.categories ?? []).map((c) => (
                  <div key={c.category} className="rounded-lg border p-3">
                    <p className="text-body font-medium">
                      {CATEGORY_NAMES[c.category] ?? c.category}
                    </p>
                    <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                      {c.sources} 张表 · {c.nonempty_rows} 行非空
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="students" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>历史学生名册</CardTitle>
                <CardDescription>
                  姓名已按历史写法去重；手机号只登记在家庭第一个孩子，兄弟姐妹共用家庭。
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      className="w-[240px] pl-8"
                      value={studentInput}
                      placeholder="搜索姓名 / 手机号"
                      onChange={(e) => setStudentInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          setStudentPage(1)
                          setStudentKeyword(studentInput.trim())
                        }
                      }}
                    />
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setStudentPage(1)
                      setStudentKeyword(studentInput.trim())
                    }}
                  >
                    搜索
                  </Button>
                  {classSelect(studentClassId, setStudentClassId)}
                </div>

                {studentsQuery.isLoading ? (
                  <div className="font-[weight:inherit] flex items-center gap-2 text-body text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> 加载中
                  </div>
                ) : (
                  <TableShell>
                    <table className="font-[weight:inherit] w-full text-body">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="px-3 py-2 text-left">学生</th>
                          <th className="px-3 py-2 text-left">班级</th>
                          <th className="px-3 py-2 text-right">报名日期</th>
                          <th className="px-3 py-2 text-right">应收</th>
                          <th className="px-3 py-2 text-right">已收</th>
                          <th className="px-3 py-2 text-right">出勤率</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(studentsQuery.data?.list ?? []).map((s) => (
                          <tr key={s.enrollment_id} className="even:bg-muted/30">
                            <td className="px-3 py-2">
                              <div className="font-medium">{s.student_name}</div>
                              <div className="font-[weight:inherit] text-label text-muted-foreground">
                                {s.phone ? '已登记手机号' : '未登记手机号'}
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
                <CardTitle>历史缴费事实</CardTitle>
                <CardDescription>
                  一条只对应一个最小可核对单元；确认的已同步到财务流水，待复核的保留原文日期/金额。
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
                      <SelectItem value="all">全部状态</SelectItem>
                      <SelectItem value="accepted">已确认</SelectItem>
                      <SelectItem value="needs_review">待复核</SelectItem>
                    </SelectContent>
                  </Select>
                  <span className="font-[weight:inherit] self-center text-body text-muted-foreground">
                    合计 ¥{money(paymentsQuery.data?.sumAmount)} · {paymentsQuery.data?.total ?? 0}{' '}
                    条
                  </span>
                </div>
                {paymentsQuery.isLoading ? (
                  <div className="font-[weight:inherit] flex items-center gap-2 text-body text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> 加载中
                  </div>
                ) : (
                  <TableShell>
                    <table className="font-[weight:inherit] w-full text-body">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="px-3 py-2 text-left">学生</th>
                          <th className="px-3 py-2 text-left">班级</th>
                          <th className="px-3 py-2 text-left">项目</th>
                          <th className="px-3 py-2 text-right">金额</th>
                          <th className="px-3 py-2 text-right">日期</th>
                          <th className="px-3 py-2 text-left">状态</th>
                          <th className="px-3 py-2 text-left">来源</th>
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
                                : p.raw_date_text || '日期未知'}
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
                <CardTitle>历史出勤</CardTitle>
                <CardDescription>
                  休息日不生成缺勤记录；请假、缺勤、出勤按原文状态映射。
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
                      <SelectItem value="all">全部状态</SelectItem>
                      <SelectItem value="present">出勤</SelectItem>
                      <SelectItem value="absent">缺勤</SelectItem>
                      <SelectItem value="leave">请假</SelectItem>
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
                    {attendanceQuery.data?.total ?? 0} 条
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
                    <Loader2 className="h-4 w-4 animate-spin" /> 加载中
                  </div>
                ) : (
                  <TableShell>
                    <table className="font-[weight:inherit] w-full text-body">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="px-3 py-2 text-left">学生</th>
                          <th className="px-3 py-2 text-left">班级</th>
                          <th className="px-3 py-2 text-right">日期</th>
                          <th className="px-3 py-2 text-left">状态</th>
                          <th className="px-3 py-2 text-left">原文</th>
                          <th className="px-3 py-2 text-left">来源</th>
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
                <CardTitle>幼儿园食谱周模板</CardTitle>
                <CardDescription>
                  原表没有具体日期，这里按“第几周 / 星期几 /
                  餐次”保存，不把模板伪装成某天的实际菜单。
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {mealsQuery.isLoading ? (
                  <div className="font-[weight:inherit] flex items-center gap-2 text-body text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> 加载中
                  </div>
                ) : (
                  (mealsQuery.data?.weeks ?? []).map((week) => (
                    <div key={week.weekIndex} className="space-y-2">
                      <p className="text-body font-semibold">第 {week.weekIndex} 周</p>
                      <TableShell>
                        <table className="font-[weight:inherit] w-full table-fixed text-label">
                          <thead className="bg-muted/50">
                            <tr>
                              <th className="w-16 px-2 py-2 text-left">餐次</th>
                              {DAY_NAMES.map((d) => (
                                <th key={d} className="px-2 py-2 text-left">
                                  {d}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {Object.entries(MEAL_NAMES).map(([mealKey, mealLabel]) => (
                              <tr key={mealKey} className="align-top even:bg-muted/30">
                                <td className="px-2 py-2 font-medium">{mealLabel}</td>
                                {DAY_NAMES.map((_, idx) => {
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
                <CardTitle>来源工作表</CardTitle>
                <CardDescription>
                  原始表 31 张，隐藏表也在归档内；每张表都能回到飞书链接。
                </CardDescription>
              </CardHeader>
              <CardContent>
                {sourcesQuery.isLoading ? (
                  <div className="font-[weight:inherit] flex items-center gap-2 text-body text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> 加载中
                  </div>
                ) : (
                  <TableShell>
                    <table className="font-[weight:inherit] w-full text-body">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="px-3 py-2 text-left">分类</th>
                          <th className="px-3 py-2 text-left">工作表</th>
                          <th className="px-3 py-2 text-left">范围</th>
                          <th className="px-3 py-2 text-right">物理行</th>
                          <th className="px-3 py-2 text-right">非空行</th>
                          <th className="px-3 py-2 text-left">隐藏</th>
                          <th className="px-3 py-2 text-left">飞书原表</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(sourcesQuery.data?.list ?? []).map((s) => (
                          <tr key={s.id} className="even:bg-muted/30">
                            <td className="px-3 py-2">
                              {CATEGORY_NAMES[s.category] ?? s.category}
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
                            <td className="px-3 py-2">{s.is_hidden ? '是' : '否'}</td>
                            <td className="px-3 py-2">
                              {s.source_url ? (
                                <a
                                  className="font-[weight:inherit] text-label text-primary underline underline-offset-4"
                                  href={s.source_url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  打开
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
                <CardTitle>待复核问题</CardTitle>
                <CardDescription>
                  缺日期、金额无法结构化、姓名对不上等都在这里；已确认数据不受影响。
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {issuesQuery.isLoading ? (
                  <div className="font-[weight:inherit] flex items-center gap-2 text-body text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> 加载中
                  </div>
                ) : (issuesQuery.data?.list ?? []).length === 0 ? (
                  <div className="font-[weight:inherit] flex items-center gap-2 text-body text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" /> 没有待复核问题
                  </div>
                ) : (
                  <TableShell>
                    <table className="font-[weight:inherit] w-full text-body">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="px-3 py-2 text-left">来源</th>
                          <th className="px-3 py-2 text-left">问题</th>
                          <th className="px-3 py-2 text-left">原文</th>
                          <th className="px-3 py-2 text-right">操作</th>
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
                                  <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> 已处理
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={resolveMutation.isPending}
                                  onClick={() =>
                                    resolveMutation.mutate({ id: i.id, status: 'ignored' })
                                  }
                                >
                                  <XCircle className="mr-1 h-3.5 w-3.5" /> 忽略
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
                  仅归档说明（已忽略）
                  {ignoredIssuesQuery.data?.total ? ` · ${ignoredIssuesQuery.data.total} 条` : ''}
                </CardTitle>
                <CardDescription>
                  这些工作表或汇总行没有生成业务事实，只保留原始归档；列在这里是为了让“没进业务表”的原因可查，而不是静默消失。
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {ignoredIssuesQuery.isLoading ? (
                  <div className="font-[weight:inherit] flex items-center gap-2 text-body text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> 加载中
                  </div>
                ) : (ignoredIssuesQuery.data?.list ?? []).length === 0 ? (
                  <div className="font-[weight:inherit] text-body text-muted-foreground">
                    没有仅归档的忽略项
                  </div>
                ) : (
                  <TableShell>
                    <table className="font-[weight:inherit] w-full text-body">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="px-3 py-2 text-left">来源</th>
                          <th className="px-3 py-2 text-left">仅归档原因</th>
                          <th className="px-3 py-2 text-left">原文</th>
                          <th className="px-3 py-2 text-right">操作</th>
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
                                <RefreshCw className="mr-1 h-3.5 w-3.5" /> 重新打开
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
