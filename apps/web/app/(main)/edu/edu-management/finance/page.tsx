// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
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
import { ErrorState } from '@/components/common/ErrorState'

/* ─── Types ─── */

import type {
  TuitionStandard,
  PaymentRecord,
  PaymentSummary,
  UnattributedPayment,
  LegacyCoursePay,
  RefundRecord,
  EduClass,
  Term,
  RosterItem,
  FeeReminder,
  ReminderStats,
} from './finance-shared'
import {
  BILLING_CYCLE_KEYS,
  TUITION_STATUS_KEYS,
  TUITION_STATUS_COLOR_MAP,
} from './finance-shared'

export default function FinancePage() {
  const t = useTranslations('eduFinance')
  const locale = useLocale()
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
      toast.success(t('paymentAdded'))
    } catch (err) {
      // 后端 400 的文案本身就在教操作者怎么补救(例如"请重新选择期次"),
      // 必须原样递到脸上 —— 否则表现是"点了没反应",而这一格此前正是这样坏掉的。
      toast.error(err instanceof Error ? err.message : t('paymentAddFailed'))
      throw err
    }
  }

  const handleAddRefund = async (data: RefundFormData) => {
    const res = await createRefund.mutateAsync(data)
    // 无归属退费 = 退了钱但任何期次的已缴额都没动,必须当场点名,不等对账。
    if (res.unattributed)
      toast.warning(t('refundUnattributed'))
  }

  const handleVoidPayment = async (p: PaymentRow) => {
    const ok = await confirmDialog({
      title: t('voidTitle'),
      content: t('voidContent', {
        student: p.studentName,
        amount: p.amount.toLocaleString(locale),
      }),
      confirmText: t('voidConfirm'),
      variant: 'danger',
    })
    if (!ok) return
    try {
      const res = await voidPayment.mutateAsync(p.id)
      toast.success(t('voidSuccess'))
      if (res.unattributed) toast.warning(t('voidUnattributed'))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('voidFailed'))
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
      const wxPart = reminderChannel === 'wechat' ? t('wxPart', { n: res.wxSent }) : ''
      const smsTally =
        reminderChannel === 'sms' && res.sms
          ? [
              res.sms.sent > 0 ? t('smsSent', { n: res.sms.sent }) : '',
              res.sms.no_phone > 0 ? t('smsNoPhone', { n: res.sms.no_phone }) : '',
              res.sms.not_configured > 0
                ? t('smsNotConfigured', { n: res.sms.not_configured })
                : '',
              res.sms.failed > 0 ? t('smsFailed', { n: res.sms.failed }) : '',
            ].filter(Boolean)
          : []
      const smsPart = smsTally.length
        ? `(${smsTally.join(t('listSeparator'))})`
        : ''
      const skippedPart = res.skipped.length > 0 ? t('skippedPart', { n: res.skipped.length }) : ''
      if (res.sent > 0) {
        toast.success(
          t('reminderSentSummary', {
            count: res.sent,
            extra: `${wxPart}${smsPart}${skippedPart}`,
          }),
        )
      } else {
        toast.warning(t('reminderNoneSummary', { extra: `${smsPart}${skippedPart}` }))
      }
    } finally {
      setSendingReminder(false)
    }
  }

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,自动带上「教育」返回 chip。
    // 本页无 i18n 命名空间,标题沿用页面既有文案(仅迁移,不新增硬编码中文)。
    <FeaturePageShell
      title={t('financeTitle')}
      description={t('financeDesc')}
      icon={Wallet}
      domain="edu"
    >
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="tuition">
            <Wallet className="mr-1.5 h-4 w-4" />
            {t('tabTuition')}
          </TabsTrigger>
          <TabsTrigger value="payments">
            <DollarSign className="mr-1.5 h-4 w-4" />
            {t('tabPayments')}
          </TabsTrigger>
          <TabsTrigger value="refunds">
            <TrendingUp className="mr-1.5 h-4 w-4" />
            {t('tabRefunds')}
          </TabsTrigger>
          <TabsTrigger value="schedules">
            <CalendarDays className="mr-1.5 h-4 w-4" />
            {t('tabSchedules')}
          </TabsTrigger>
          <TabsTrigger value="reminders">
            <Bell className="mr-1.5 h-4 w-4" />
            {t('tabReminders')}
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
                {t('addTuition')}
              </Button>
              {tuitionQuery.isLoading && (
                <div className="ml-auto flex items-center text-label text-muted-foreground">
                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  {t('loading')}
                </div>
              )}
            </CardContent>
          </Card>

          {tuitionQuery.error ? (
            <ErrorState
              message={t('tuitionLoadFailed')}
              onRetry={() => void tuitionQuery.refetch()}
              retryLabel={t('retry')}
              dense
            />
          ) : tuitionQuery.isLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                {t('loadingTuition')}
              </CardContent>
            </Card>
          ) : tuitions.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-body text-muted-foreground">
                {t('noTuition')}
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
                          {t('classLabel')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('termLabel')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('feeName')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('amount')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('billingCycle')}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {t('effectiveDate')}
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
                      {tuitions.map((item) => (
                        <tr key={item.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3 text-label">{item.className}</td>
                          <td className="px-4 py-3 text-label text-muted-foreground">
                            {item.termName}
                          </td>
                          <td className="px-4 py-3 text-label font-medium">{item.feeName}</td>
                          <td className="px-4 py-3 text-label">{item.amount.toLocaleString(locale)}</td>
                          <td className="px-4 py-3 text-label text-muted-foreground">
                            {BILLING_CYCLE_KEYS.get(item.billingCycle)
                              ? t(BILLING_CYCLE_KEYS.get(item.billingCycle)!)
                              : item.billingCycle}
                          </td>
                          <td className="px-4 py-3 text-label">{item.effectiveDate}</td>
                          <td className="px-4 py-3">
                            <Badge
                              variant="secondary"
                              className={cn(
                                'text-size-badge text-white',
                                TUITION_STATUS_COLOR_MAP.get(item.status) ?? 'bg-gray-500',
                              )}
                            >
                              {TUITION_STATUS_KEYS.get(item.status)
                                ? t(TUITION_STATUS_KEYS.get(item.status)!)
                                : item.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="xs"
                                className="text-label"
                                onClick={() => {
                                  setEditingTuition(item)
                                  setTuitionDialogOpen(true)
                                }}
                              >
                                <Pencil className="mr-1 h-3 w-3" />
                                {t('edit')}
                              </Button>
                              <Button
                                variant="ghost"
                                size="xs"
                                className="text-label text-red-500"
                                onClick={() => deleteTuition.mutate(item.id)}
                                disabled={deleteTuition.isPending}
                              >
                                <Trash2 className="mr-1 h-3 w-3" />
                                {t('delete')}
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
