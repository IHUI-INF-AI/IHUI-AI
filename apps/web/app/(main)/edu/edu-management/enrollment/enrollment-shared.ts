// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { EDU_BUSINESS_LINES, type EduBusinessLine } from '@ihui/types'
export interface Lead {
  id: string
  name: string
  phone: string
  studentName: string
  studentAge: number
  source: string
  status: string
  follower: string
  nextFollowUp: string | null
  remark: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface TrialReservation {
  id: string
  studentName: string
  parentName: string
  parentPhone: string
  trialDate: string
  trialTime: string
  subject: string
  teacher: string
  classroom: string
  status: string
  remark: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface EnrollmentRecord {
  id: string
  studentId: string
  studentName: string
  classId: string
  className: string
  termId: string
  termName: string
  enrollDate: string
  totalFee: number
  paidAmount: number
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

/* ─── API helper ─── */

/* ─── Constants ─── */

const BUSINESS_LINE_LABELS: Record<EduBusinessLine, string> = {
  after_school_care: '托管',
  kindergarten: '幼儿园',
  academic: '文化课',
  ai_course: 'AI课',
  other: '其他',
}
export const BUSINESS_LINES = EDU_BUSINESS_LINES.map((value) => ({
  value,
  label: BUSINESS_LINE_LABELS[value],
}))
export const BUSINESS_LINE_MAP: Map<string, string> = new Map(
  BUSINESS_LINES.map((b) => [b.value, b.label]),
)

export const LEAD_SOURCES = [
  { value: 'wechat', label: '微信' },
  { value: 'phone', label: '电话' },
  { value: 'visit', label: '上门' },
  { value: 'referral', label: '转介绍' },
  { value: 'ad', label: '广告' },
  { value: 'other', label: '其他' },
] as const

export const LEAD_SOURCE_MAP: Map<string, string> = new Map(
  LEAD_SOURCES.map((s) => [s.value, s.label]),
)

export const LEAD_STATUSES = [
  { value: 'new', label: '新建', color: 'bg-blue-500' },
  { value: 'contacted', label: '已联系', color: 'bg-yellow-500' },
  { value: 'trial', label: '试听中', color: 'bg-purple-500' },
  { value: 'enrolled', label: '已报名', color: 'bg-green-500' },
  { value: 'lost', label: '已流失', color: 'bg-gray-500' },
] as const

export const LEAD_STATUS_MAP: Map<string, string> = new Map(
  LEAD_STATUSES.map((s) => [s.value, s.label]),
)
export const LEAD_STATUS_COLOR_MAP: Map<string, string> = new Map(
  LEAD_STATUSES.map((s) => [s.value, s.color]),
)

export const STATUS_ORDER: string[] = LEAD_STATUSES.map((s) => s.value)

export const TRIAL_STATUSES = [
  { value: 'pending', label: '待确认', color: 'bg-yellow-500' },
  { value: 'confirmed', label: '已确认', color: 'bg-green-500' },
  { value: 'completed', label: '已完成', color: 'bg-blue-500' },
  { value: 'cancelled', label: '已取消', color: 'bg-gray-500' },
] as const

export const TRIAL_STATUS_MAP: Map<string, string> = new Map(
  TRIAL_STATUSES.map((s) => [s.value, s.label]),
)
export const TRIAL_STATUS_COLOR_MAP: Map<string, string> = new Map(
  TRIAL_STATUSES.map((s) => [s.value, s.color]),
)

export const ENROLLMENT_STATUSES = [
  { value: 'enrolled', label: '在读', color: 'bg-green-500' },
  { value: 'withdrawn', label: '已退学', color: 'bg-gray-500' },
  { value: 'graduate', label: '已毕业', color: 'bg-blue-500' },
] as const

export const ENROLLMENT_STATUS_MAP: Map<string, string> = new Map(
  ENROLLMENT_STATUSES.map((s) => [s.value, s.label]),
)
export const ENROLLMENT_STATUS_COLOR_MAP: Map<string, string> = new Map(
  ENROLLMENT_STATUSES.map((s) => [s.value, s.color]),
)

/* ─── Lead Dialog ─── */

export interface LeadFormData {
  name: string
  phone: string
  studentName: string
  studentAge: number
  source: string
  follower: string
  remark: string
}

export interface TrialFormData {
  studentName: string
  parentName: string
  parentPhone: string
  trialDate: string
  trialTime: string
  subject: string
  teacher: string
  classroom: string
  remark: string
}

export interface EnrollmentFormData {
  studentId: string
  studentName: string
  classId: string
  termId: string
  enrollDate: string
  totalFee: number
  paidAmount: number
  remark: string
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
