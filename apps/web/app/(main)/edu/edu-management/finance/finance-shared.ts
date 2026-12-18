// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


import { BILLING_CYCLES } from './constants'

export interface TuitionStandard {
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

export interface PaymentRecord {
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

export interface PaymentSummary {
  totalIncome: number
  paidStudentCount: number
  arrearsCount: number
  arrearsTotal: number
}

/* 无归属缴费流水(GET /payment-record/unattributed):没挂到期次的钱,不计入任何期次已缴额 */
export interface UnattributedPayment {
  id: string
  studentId: string
  classId: string
  amount: number
  paymentDate: string
}

/* 遗留课程平台历史账段(GET /payment-record 响应的 legacy 字段,G-816106 ⑤):
   旧表 zhs_course_pay(+zhs_course_pay_log)的历史支付,拍板=数据归属维持遗留表,
   这里只读展示;user_uuid 为旧平台标识,与新学员无映射,不参与欠费/汇总口径 */
export interface LegacyCoursePay {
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

export interface RefundRecord {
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

export interface EduClass {
  id: string
  name: string
  grade: string | null
}

export interface Term {
  id: string
  name: string
  startDate: string
  endDate: string
  isCurrent: boolean
}

export interface RosterItem {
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

export interface FeeReminder {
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
export interface ReminderStats {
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


export const BILLING_CYCLE_KEYS: Map<string, string> = new Map(
  BILLING_CYCLES.map((c) => [c.value, c.labelKey]),
)





export const TUITION_STATUSES = [
  { value: 'active', labelKey: 'tuitionActive', color: 'bg-green-500' },
  { value: 'inactive', labelKey: 'tuitionInactive', color: 'bg-gray-500' },
] as const

export const TUITION_STATUS_KEYS: Map<string, string> = new Map(
  TUITION_STATUSES.map((s) => [s.value, s.labelKey]),
)
export const TUITION_STATUS_COLOR_MAP: Map<string, string> = new Map(
  TUITION_STATUSES.map((s) => [s.value, s.color]),
)

/* ─── Tuition Standard Dialog ─── */


/* ─── Payment Dialog ─── */


/* ─── 账期(缴费计划)面板 ─── */

/* ─── Refund Dialog ─── */


/* ─── Approve Refund Dialog ─── */


/* ─── Main Page ─── */
