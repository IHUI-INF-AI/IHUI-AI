// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Plus,
  Loader2,
  DollarSign,
  Pencil,
  Trash2,
  Wallet,
  TrendingUp,
  Bell,
  CalendarDays,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  eduClassList,
  eduFeeReminderBatch,
  eduFeeReminderList,
  eduFeeReminderStats,
  eduPaymentRecordCreate,
  eduPaymentRecordDelete,
  eduPaymentRecordList,
  eduPaymentRecordSummary,
  eduPaymentRecordUnattributed,
  eduRefundApprove,
  eduRefundCreate,
  eduRefundList,
  eduStudentRoster,
  eduTermList,
  eduTuitionStandardCreate,
  eduTuitionStandardDelete,
  eduTuitionStandardList,
  eduTuitionStandardUpdate,
} from '@ihui/api-client'
import { toast } from 'sonner'
import { FeaturePageShell } from '@/components/layout'
import { ApproveRefundDialog, type ApproveRefundTarget } from './components/approve-refund-dialog'
import { RefundDialog } from './components/refund-dialog'
import { PaymentDialog } from './components/payment-dialog'
import { TuitionDialog } from './components/tuition-dialog'
import { PaymentsTab, type PaymentRow } from './components/payments-tab'
import { RemindersTab } from './components/reminders-tab'
import { RefundsTab } from './components/refunds-tab'
import { BILLING_CYCLES } from './constants'
import type { PaymentFormData, RefundFormData, TuitionFormData } from './types'
import { SchedulePanel } from './components/schedule-panel'
import {
  Card,
  CardContent,
  Button,
  Badge,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@ihui/ui-react'
import { confirmDialog } from '@/components/feedback'
import { AiAlert } from '@/components/ai/ai-assist'

/* ─── Types ─── */

interface TuitionStandard {
  id: string
  classId: string
  termId: string
  className: string
  termName: string
  feeName: string
  amount: number
  billingCycle: string
  effectiveDate: string
  status: string
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

interface PaymentRecord {
  id: string
  studentName: string
  className: string
  feeName: string
  amount: number
  paymentDate: string
  paymentMethod: string
  status: string
  receiptNo: string
  remark: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

interface PaymentSummary {
  totalIncome: number
  paidStudentCount: number
  arrearsCount: number
  arrearsTotal: number
}

/* 无归属缴费流水(GET /payment-record/unattributed):没挂到期次的钱,不计入任何期次已缴额 */
interface UnattributedPayment {
  id: string
  studentId: string
  classId: string
  amount: number
  paymentDate: string
}

/* 遗留课程平台历史账段(GET /payment-record 响应的 legacy 字段,G-816106 ⑤):
   旧表 zhs_course_pay(+zhs_course_pay_log)的历史支付,拍板=数据归属维持遗留表,
   这里只读展示;user_uuid 为旧平台标识,与新学员无映射,不参与欠费/汇总口径 */
interface LegacyCoursePay {
  payId: number
  userUuid: string
  courseId: number
  orderNo: string | null
  amount: number
  status: number
  createTime: string | null
  source: 'legacy'
  logs: Array<{ action: string; detail: string | null; createTime: string | null }>
}

interface RefundRecord {
  id: string
  studentName: string
  className: string
  amount: number
  refundDate: string
  refundMethod: string
  reason: string
  status: string
  remark: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

interface EduClass {
  id: string
  name: string
  grade: string | null
}

interface Term {
  id: string
  name: string
  startDate: string
  endDate: string
  isCurrent: boolean
}

interface RosterItem {
  enrollmentId: string
  studentId: string
  studentName: string
  studentPhone: string | null
  classId: string
  className: string
  businessLine: string
  grade: string | null
  termId: string
  enrollDate: string
  totalFee: number
  paidAmount: number
  dueAmount: number
  status: string
}

interface FeeReminder {
  id: string
  studentId: string
  enrollmentId: string | null
  classId: string | null
  dueAmount: number
  channel: string
  status: string
  message: string | null
  operatorId: string | null
  createdAt: string
  updatedAt: string
}

/* 催缴留痕统计(GET /fee-reminder/stats,2026-09-29 起 delivery 列随三条写路径落逐收件人回执) */
interface ReminderStats {
  days: number
  total: number
  byChannel: Array<{ channel: string; status: string; n: number }>
  byDay: Array<{ day: string; n: number }>
  delivery: {
    buckets: Record<string, number>
    unknownReminders: number
    remindersWithDelivery: number
  }
  caveat: string
}

/* ─── Constants (催费) ─── */


/* ─── API helper ─── */

/* ─── Constants ─── */


const BILLING_CYCLE_MAP: Map<string, string> = new Map(
  BILLING_CYCLES.map((c) => [c.value, c.label]),
)





const TUITION_STATUSES = [
  { value: 'active', label: '生效', color: 'bg-green-500' },
  { value: 'inactive', label: '失效', color: 'bg-gray-500' },
] as const

const TUITION_STATUS_MAP: Map<string, string> = new Map(
  TUITION_STATUSES.map((s) => [s.value, s.label]),
)
const TUITION_STATUS_COLOR_MAP: Map<string, string> = new Map(
  TUITION_STATUSES.map((s) => [s.value, s.color]),
)

/* ─── Tuition Standard Dialog ─── */


/* ─── Payment Dialog ─── */


/* ─── 账期(缴费计划)面板 ─── */

/* ─── Refund Dialog ─── */


/* ─── Approve Refund Dialog ─── */


/* ─── Main Page ─── */

export default function FinancePage() {
  const queryClient = useQueryClient()

  /* ── State ── */
  const [activeTab, setActiveTab] = React.useState('tuition')
  const [paymentClassFilter, setPaymentClassFilter] = React.useState('')
  const [paymentStatusFilter, setPaymentStatusFilter] = React.useState('')
  const [tuitionDialogOpen, setTuitionDialogOpen] = React.useState(false)
  const [editingTuition, setEditingTuition] = React.useState<TuitionStandard | null>(null)
  const [paymentDialogOpen, setPaymentDialogOpen] = React.useState(false)
  const [refundDialogOpen, setRefundDialogOpen] = React.useState(false)
  const [approveRefundOpen, setApproveRefundOpen] = React.useState(false)
  const [approvingRefund, setApprovingRefund] = React.useState<ApproveRefundTarget | null>(null)
  const [reminderBusinessLine, setReminderBusinessLine] = React.useState('')
  const [reminderClassFilter, setReminderClassFilter] = React.useState('')
  const [reminderRecordChannel, setReminderRecordChannel] = React.useState('')
  const [reminderSelected, setReminderSelected] = React.useState<Set<string>>(new Set())
  const [reminderDialogOpen, setReminderDialogOpen] = React.useState(false)
  const [reminderChannel, setReminderChannel] = React.useState('in_app')
  const [reminderMessage, setReminderMessage] = React.useState('')
  const [sendingReminder, setSendingReminder] = React.useState(false)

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

  const { data: classesData } = useQuery({
    queryKey: ['edu-ai-management', 'class'],
    queryFn: async () => {
      const r = await eduClassList<{ list: EduClass[] }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const classes = React.useMemo(() => classesData?.list ?? [], [classesData])

  const tuitionQuery = useQuery({
    queryKey: ['edu-ai-management', 'tuition-standard'],
    queryFn: async () => {
      const r = await eduTuitionStandardList<{ list: TuitionStandard[] }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const tuitions = (tuitionQuery.data?.list ?? []).filter((t) => !t.deletedAt)

  const paymentQuery = useQuery({
    queryKey: ['edu-ai-management', 'payment-record', paymentClassFilter, paymentStatusFilter],
    queryFn: async () => {
      const r = await eduPaymentRecordList<{
        list: PaymentRecord[]
        legacy?: { source: string; total: number; list: LegacyCoursePay[] }
      }>({
        classId: paymentClassFilter || undefined,
        status: paymentStatusFilter || undefined,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const payments = (paymentQuery.data?.list ?? []).filter((p) => !p.deletedAt)
  /* 遗留表历史账段:只读展示,复用同一张列表的表格样式,不另起 UI */
  const legacyPayments = paymentQuery.data?.legacy?.list ?? []
  const legacyTotal = paymentQuery.data?.legacy?.total ?? 0

  const summaryQuery = useQuery({
    queryKey: ['edu-ai-management', 'payment-record', 'summary', paymentClassFilter],
    queryFn: async () => {
      const r = await eduPaymentRecordSummary<PaymentSummary>({
        classId: paymentClassFilter || undefined,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const summary = summaryQuery.data

  // 无归属流水点名:只有缴费记录 tab 打开才拉;N>0 时亮警示条,0 时不占位。
  const unattributedQuery = useQuery({
    queryKey: ['edu-ai-management', 'payment-record', 'unattributed'],
    queryFn: async () => {
      const r = await eduPaymentRecordUnattributed<{
        list: UnattributedPayment[]
        total: number
      }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: activeTab === 'payments',
  })
  const unattributedPayments = unattributedQuery.data?.list ?? []

  const refundQuery = useQuery({
    queryKey: ['edu-ai-management', 'refund'],
    queryFn: async () => {
      const r = await eduRefundList<{ list: RefundRecord[] }>()
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const refunds = (refundQuery.data?.list ?? []).filter((r) => !r.deletedAt)

  const arrearsQuery = useQuery({
    queryKey: [
      'edu-ai-management',
      'student-roster',
      'arrears',
      reminderBusinessLine,
      reminderClassFilter,
    ],
    queryFn: async () => {
      const r = await eduStudentRoster<{ list: RosterItem[]; total: number }>({
        arrearsOnly: '1',
        businessLine: reminderBusinessLine || undefined,
        classId: reminderClassFilter || undefined,
        page: 1,
        pageSize: 100,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const arrearsList = arrearsQuery.data?.list ?? []

  /**
   * 缴费登记与退费都要能"选到哪一期"。名册端点已按报名递 studentId/classId/dueAmount
   * (欠费额由账目出口统一算),所以这里不再自己拼名字去猜归属。
   * pageSize 必须落在该端点 schema 允许的上限内 —— 写 200 会拿到 400,
   * 表现为"下拉是空的",而 400 被 useQuery 吞掉时界面上看不出任何异常。
   */
  const payableRosterQuery = useQuery({
    queryKey: ['edu-ai-management', 'student-roster', 'payable'],
    queryFn: async () => {
      const r = await eduStudentRoster<{ list: RosterItem[]; total: number }>({
        page: 1,
        pageSize: 100,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const payableEnrollments = payableRosterQuery.data?.list ?? []

  const reminderRecordsQuery = useQuery({
    queryKey: ['edu-ai-management', 'fee-reminder', reminderRecordChannel],
    queryFn: async () => {
      const r = await eduFeeReminderList<{ list: FeeReminder[]; total: number }>({
        channel: reminderRecordChannel || undefined,
        page: 1,
        pageSize: 50,
      })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const reminderRecords = reminderRecordsQuery.data?.list ?? []

  // 催缴触达统计(近30天):只有催缴 tab 打开才拉,不在其余四个 tab 上白付一次报表查询。
  const reminderStatsQuery = useQuery({
    queryKey: ['edu-ai-management', 'fee-reminder', 'stats'],
    queryFn: async () => {
      const r = await eduFeeReminderStats<ReminderStats>({ days: 30 })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: activeTab === 'reminders',
  })
  const reminderStats = reminderStatsQuery.data

  /* ── Mutations ── */
  const invalidate = React.useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['edu-ai-management'] })
  }, [queryClient])

  const createTuition = useMutation({
    mutationFn: async (data: TuitionFormData) => {
      const r = await eduTuitionStandardCreate(data)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const updateTuition = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: TuitionFormData }) => {
      const r = await eduTuitionStandardUpdate(id, data)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const deleteTuition = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduTuitionStandardDelete(id)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const createPayment = useMutation({
    mutationFn: async (data: PaymentFormData) => {
      const r = await eduPaymentRecordCreate(data)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  /* 退费登记响应带 unattributed: true ⇒ 这笔退费没挂到期次,不会从任何期次的已缴额扣减。
     该信号必须当场递到操作者脸上,否则错账要到对账时才被发现。
     (响应里还有 refundRecord/enrollmentId,前端只用 unattributed,类型只声明用到的。) */
  const createRefund = useMutation({
    mutationFn: async (data: RefundFormData) => {
      const r = await eduRefundCreate<{ unattributed: boolean }>(data)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  /* 撤销缴费(软删 + 重算):后端 DELETE /payment-record/:id 早已建成,此前前端没有入口,
     错录的流水只能永远挂着。响应 unattributed=true ⇒ 被撤流水本来就没挂期次。 */
  const voidPayment = useMutation({
    mutationFn: async (id: string) => {
      const r = await eduPaymentRecordDelete<{ deleted: boolean; unattributed: boolean }>(id)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const approveRefund = useMutation({
    mutationFn: async ({
      id,
      status,
      remark,
    }: {
      id: string
      status: 'approved' | 'rejected'
      remark: string
    }) => {
      const r = await eduRefundApprove(id, { status, approveRemark: remark || null })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  const sendFeeReminder = useMutation({
    mutationFn: async (data: { enrollmentIds: string[]; channel: string; message?: string }) => {
      const r = await eduFeeReminderBatch<{
        sent: number
        total: number
        wxSent: number
        // 短信四档聚合(后端批量端点;dueList 为空时不带该字段)
        sms?: { sent: number; failed: number; not_configured: number; no_phone: number }
        skipped: Array<{ enrollmentId: string; reason: string }>
      }>(data)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: invalidate,
  })

  /* ── Handlers ── */
  const handleAddTuition = async (data: TuitionFormData) => {
    await createTuition.mutateAsync(data)
  }

  const handleEditTuition = async (data: TuitionFormData) => {
    if (editingTuition) {
      await updateTuition.mutateAsync({ id: editingTuition.id, data })
    }
  }

  const handleDeleteTuition = async () => {
    if (editingTuition) {
      await deleteTuition.mutateAsync(editingTuition.id)
    }
  }

  const handleAddPayment = async (data: PaymentFormData) => {
    try {
      await createPayment.mutateAsync(data)
      toast.success('缴费已登记,欠费数字已同步重算')
    } catch (err) {
      // 后端 400 的文案本身就在教操作者怎么补救(例如"请重新选择期次"),
      // 必须原样递到脸上 —— 否则表现是"点了没反应",而这一格此前正是这样坏掉的。
      toast.error(err instanceof Error ? err.message : '缴费登记失败')
      throw err
    }
  }

  const handleAddRefund = async (data: RefundFormData) => {
    const res = await createRefund.mutateAsync(data)
    // 无归属退费 = 退了钱但任何期次的已缴额都没动,必须当场点名,不等对账。
    if (res.unattributed)
      toast.warning(
        '这笔退费没有挂到期次(未关联缴费流水,且该学员在该班有多条报名),不会从任何期次的已缴额中扣减',
      )
  }

  const handleVoidPayment = async (p: PaymentRow) => {
    const ok = await confirmDialog({
      title: '撤销缴费',
      content: `撤销 ${p.studentName} 的缴费 ${p.amount.toLocaleString()} 元?撤销后该笔流水作废,对应期次的已缴额与欠费会立即重算。`,
      confirmText: '撤销',
      variant: 'danger',
    })
    if (!ok) return
    try {
      const res = await voidPayment.mutateAsync(p.id)
      toast.success('缴费已撤销,账目已重算')
      if (res.unattributed) toast.warning('该流水原本就没有挂到期次,撤销不改变任何期次的账目')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '撤销缴费失败')
    }
  }

  const handleApproveRefund = async (
    id: string,
    status: 'approved' | 'rejected',
    remark: string,
  ) => {
    await approveRefund.mutateAsync({ id, status, remark })
  }

  const toggleReminderSelect = (id: string) => {
    setReminderSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleSendReminder = async () => {
    setSendingReminder(true)
    try {
      const res = await sendFeeReminder.mutateAsync({
        enrollmentIds: [...reminderSelected],
        channel: reminderChannel,
        ...(reminderMessage.trim() ? { message: reminderMessage.trim() } : {}),
      })
      setReminderDialogOpen(false)
      setReminderSelected(new Set())
      setReminderMessage('')
      // 2026-09-19: 展示发送结果,含微信订阅消息实际推送条数(未授权/未订阅的家长会被跳过)
      // 2026-09-30: 短信通道当场读出四档(送达/未留手机号/服务未配置/失败) —— 只报总数时,
      // "发出去了 0 条"与"服务端没配短信模板"在 toast 上同形,真因要等翻报表才知道。
      const wxPart = reminderChannel === 'wechat' ? `，微信推送 ${res.wxSent} 条` : ''
      const smsTally =
        reminderChannel === 'sms' && res.sms
          ? [
              res.sms.sent > 0 ? `短信送达 ${res.sms.sent} 条` : '',
              res.sms.no_phone > 0 ? `${res.sms.no_phone} 条收件人未留手机号` : '',
              res.sms.not_configured > 0
                ? `${res.sms.not_configured} 条因短信服务未配置未发出`
                : '',
              res.sms.failed > 0 ? `${res.sms.failed} 条发送失败` : '',
            ].filter(Boolean)
          : []
      const smsPart = smsTally.length ? `（${smsTally.join('，')}）` : ''
      const skippedPart = res.skipped.length > 0 ? `，跳过 ${res.skipped.length} 条` : ''
      if (res.sent > 0) {
        toast.success(`催费已发送 ${res.sent} 条${wxPart}${smsPart}${skippedPart}`)
      } else {
        toast.warning(`没有成功发送的催费${smsPart}${skippedPart}`)
      }
    } finally {
      setSendingReminder(false)
    }
  }

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,自动带上「教育」返回 chip。
    // 本页无 i18n 命名空间,标题沿用页面既有文案(仅迁移,不新增硬编码中文)。
    <FeaturePageShell
      title="财务管理"
      description="管理学费标准、缴费记录和退费申请"
      icon={Wallet}
      domain="edu"
    >
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="tuition">
            <Wallet className="mr-1.5 h-4 w-4" />
            学费标准
          </TabsTrigger>
          <TabsTrigger value="payments">
            <DollarSign className="mr-1.5 h-4 w-4" />
            缴费记录
          </TabsTrigger>
          <TabsTrigger value="refunds">
            <TrendingUp className="mr-1.5 h-4 w-4" />
            退费管理
          </TabsTrigger>
          <TabsTrigger value="schedules">
            <CalendarDays className="mr-1.5 h-4 w-4" />
            账期管理
          </TabsTrigger>
          <TabsTrigger value="reminders">
            <Bell className="mr-1.5 h-4 w-4" />
            催费管理
          </TabsTrigger>
        </TabsList>

        {/* ════════════════ Tab 1: Tuition Standards ════════════════ */}
        <TabsContent value="tuition" className="space-y-4">
          <Card>
            <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
              <Button
                size="sm"
                onClick={() => {
                  setEditingTuition(null)
                  setTuitionDialogOpen(true)
                }}
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                添加学费标准
              </Button>
              {tuitionQuery.isLoading && (
                <div className="ml-auto flex items-center meta-text">
                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  加载中...
                </div>
              )}
            </CardContent>
          </Card>

          {tuitionQuery.error ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.edu-management.finance.error' }}
              variant="danger"
              description="加载学费标准失败，请稍后重试"
            />
          ) : tuitionQuery.isLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                加载学费标准...
              </CardContent>
            </Card>
          ) : tuitions.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center body-muted">
                暂无学费标准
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
                          班级
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          学期
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          费用名称
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          金额
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          计费周期
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          生效日期
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          状态
                        </th>
                        <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                          操作
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {tuitions.map((t) => (
                        <tr key={t.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3 text-label">{t.className}</td>
                          <td className="px-4 py-3 meta-text">
                            {t.termName}
                          </td>
                          <td className="px-4 py-3 text-label font-medium">{t.feeName}</td>
                          <td className="px-4 py-3 text-label">{t.amount.toLocaleString()}</td>
                          <td className="px-4 py-3 meta-text">
                            {BILLING_CYCLE_MAP.get(t.billingCycle) ?? t.billingCycle}
                          </td>
                          <td className="px-4 py-3 text-label">{t.effectiveDate}</td>
                          <td className="px-4 py-3">
                            <Badge
                              variant="secondary"
                              className={cn(
                                'text-size-badge text-white',
                                TUITION_STATUS_COLOR_MAP.get(t.status) ?? 'bg-gray-500',
                              )}
                            >
                              {TUITION_STATUS_MAP.get(t.status) ?? t.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="xs"
                                className="text-label"
                                onClick={() => {
                                  setEditingTuition(t)
                                  setTuitionDialogOpen(true)
                                }}
                              >
                                <Pencil className="mr-1 h-3 w-3" />
                                编辑
                              </Button>
                              <Button
                                variant="ghost"
                                size="xs"
                                className="text-label text-red-500"
                                onClick={() => deleteTuition.mutate(t.id)}
                                disabled={deleteTuition.isPending}
                              >
                                <Trash2 className="mr-1 h-3 w-3" />
                                删除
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

        {/* ════════════════ Tab 2: Payments ════════════════ */}
        <TabsContent value="payments" className="space-y-4">
          <PaymentsTab
            summary={summary ?? null}
            classes={classes}
            classFilter={paymentClassFilter}
            onClassFilterChange={setPaymentClassFilter}
            statusFilter={paymentStatusFilter}
            onStatusFilterChange={setPaymentStatusFilter}
            isLoading={paymentQuery.isLoading}
            isError={!!paymentQuery.error}
            payments={payments}
            unattributedCount={unattributedQuery.data?.total ?? 0}
            unattributedAmount={unattributedPayments.reduce((s, r) => s + r.amount, 0)}
            legacyPayments={legacyPayments}
            legacyTotal={legacyTotal}
            voidPending={voidPayment.isPending}
            onAdd={() => setPaymentDialogOpen(true)}
            onVoid={handleVoidPayment}
          />
        </TabsContent>

        {/* ════════════════ Tab 3: Refunds ════════════════ */}
        <TabsContent value="schedules" className="space-y-4">
          <SchedulePanel enrollments={payableEnrollments} />
        </TabsContent>

        <TabsContent value="refunds" className="space-y-4">
          <RefundsTab
            refunds={refunds}
            isLoading={refundQuery.isLoading}
            isError={!!refundQuery.error}
            onApply={() => setRefundDialogOpen(true)}
            onApprove={(r) => {
              setApprovingRefund(r)
              setApproveRefundOpen(true)
            }}
          />
        </TabsContent>

        {/* ════════════════ Tab 4: Fee Reminders ════════════════ */}
        <TabsContent value="reminders" className="space-y-4">
          <RemindersTab
            classes={classes}
            arrears={arrearsList}
            arrearsLoading={arrearsQuery.isLoading}
            arrearsError={!!arrearsQuery.error}
            businessLine={reminderBusinessLine}
            classFilter={reminderClassFilter}
            selected={reminderSelected}
            onBusinessLineChange={(v) => {
              setReminderBusinessLine(v)
              setReminderSelected(new Set())
            }}
            onClassFilterChange={(v) => {
              setReminderClassFilter(v)
              setReminderSelected(new Set())
            }}
            onToggleSelect={toggleReminderSelect}
            stats={reminderStats}
            statsLoading={reminderStatsQuery.isLoading}
            statsError={!!reminderStatsQuery.error}
            records={reminderRecords}
            recordChannel={reminderRecordChannel}
            onRecordChannelChange={setReminderRecordChannel}
            recordsLoading={reminderRecordsQuery.isLoading}
            recordsError={!!reminderRecordsQuery.error}
            dialogOpen={reminderDialogOpen}
            onDialogOpenChange={setReminderDialogOpen}
            sendChannel={reminderChannel}
            onSendChannelChange={setReminderChannel}
            message={reminderMessage}
            onMessageChange={setReminderMessage}
            sending={sendingReminder}
            onSend={handleSendReminder}
          />
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      <TuitionDialog
        open={tuitionDialogOpen}
        onOpenChange={setTuitionDialogOpen}
        initial={editingTuition}
        classes={classes}
        terms={terms}
        onSave={editingTuition ? handleEditTuition : handleAddTuition}
        onDelete={editingTuition ? handleDeleteTuition : undefined}
      />

      <PaymentDialog
        open={paymentDialogOpen}
        onOpenChange={setPaymentDialogOpen}
        onSave={handleAddPayment}
        enrollments={payableEnrollments}
      />

      <RefundDialog
        open={refundDialogOpen}
        onOpenChange={setRefundDialogOpen}
        onSave={handleAddRefund}
      />

      <ApproveRefundDialog
        open={approveRefundOpen}
        onOpenChange={setApproveRefundOpen}
        refund={approvingRefund}
        onApprove={handleApproveRefund}
      />
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
